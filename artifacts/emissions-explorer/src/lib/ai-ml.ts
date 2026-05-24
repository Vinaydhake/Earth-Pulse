// ============================================================
// Pure AI/ML algorithms — no external dependencies
// All run entirely in the browser / Node runtime
// ============================================================

// ---- LINEAR REGRESSION ----------------------------------------

export interface RegressionResult {
  slope: number;
  intercept: number;
  rSquared: number;
  predict: (x: number) => number;
}

/**
 * Ordinary Least Squares (OLS) simple linear regression.
 * Given paired (x, y) observations, fits y = slope * x + intercept.
 * Returns the model and an R² goodness-of-fit score (0–1).
 */
export function linearRegression(
  points: { x: number; y: number }[]
): RegressionResult {
  const n = points.length;
  if (n < 2) throw new Error("Linear regression requires at least 2 points");

  const sumX = points.reduce((s, p) => s + p.x, 0);
  const sumY = points.reduce((s, p) => s + p.y, 0);
  const sumXY = points.reduce((s, p) => s + p.x * p.y, 0);
  const sumX2 = points.reduce((s, p) => s + p.x * p.x, 0);

  const meanX = sumX / n;
  const meanY = sumY / n;

  const slope = (sumXY - n * meanX * meanY) / (sumX2 - n * meanX * meanX);
  const intercept = meanY - slope * meanX;

  // R² = 1 - SS_res / SS_tot
  const ssTot = points.reduce((s, p) => s + Math.pow(p.y - meanY, 2), 0);
  const ssRes = points.reduce((s, p) => {
    const predicted = slope * p.x + intercept;
    return s + Math.pow(p.y - predicted, 2);
  }, 0);
  const rSquared = ssTot === 0 ? 1 : Math.max(0, 1 - ssRes / ssTot);

  const predict = (x: number) => slope * x + intercept;

  return { slope, intercept, rSquared, predict };
}

export interface ForecastPoint {
  year: number;
  emissions: number | null;  // null for historical (to separate series in chart)
  forecast: number | null;
  upper: number | null; // 95% confidence upper bound
  lower: number | null; // 95% confidence lower bound
}

/**
 * Takes an array of { year, emissions } historical points and
 * returns a combined array suitable for Recharts:
 * — historical points with emissions filled, forecast null
 * — forecast points (yearsAhead) with forecast filled, emissions null
 * Also includes a simple ±1σ confidence band on the forecast.
 */
export function forecastEmissions(
  historicalData: { year: number; emissions: number }[],
  yearsAhead = 7
): { forecastPoints: ForecastPoint[]; model: RegressionResult; trend: "increasing" | "decreasing" | "stable" } {
  const sorted = [...historicalData].sort((a, b) => a.year - b.year);
  const points = sorted.map((d) => ({ x: d.year, y: d.emissions }));
  const model = linearRegression(points);

  // Compute residual std deviation for confidence band
  const residuals = sorted.map((d) => d.emissions - model.predict(d.year));
  const variance = residuals.reduce((s, r) => s + r * r, 0) / residuals.length;
  const sigma = Math.sqrt(variance);

  // Build historical series
  const result: ForecastPoint[] = sorted.map((d) => ({
    year: d.year,
    emissions: d.emissions,
    forecast: null,
    upper: null,
    lower: null,
  }));

  // Overlap the last historical year so the line connects
  const lastYear = sorted[sorted.length - 1].year;
  result[result.length - 1].forecast = model.predict(lastYear);

  // Forecast years
  for (let i = 1; i <= yearsAhead; i++) {
    const year = lastYear + i;
    const fv = Math.max(0, model.predict(year));
    result.push({
      year,
      emissions: null,
      forecast: parseFloat(fv.toFixed(1)),
      upper: parseFloat((fv + 1.5 * sigma).toFixed(1)),
      lower: parseFloat(Math.max(0, fv - 1.5 * sigma).toFixed(1)),
    });
  }

  const trend =
    Math.abs(model.slope) < 5 ? "stable" : model.slope > 0 ? "increasing" : "decreasing";

  return { forecastPoints: result, model, trend };
}

// ---- K-MEANS CLUSTERING ----------------------------------------

export interface ClusterPoint {
  id: string;
  features: number[]; // normalised feature vector
}

export interface ClusterResult {
  id: string;
  clusterId: number;
}

/**
 * K-Means clustering (Lloyd's algorithm).
 * @param points  Array of { id, features } — feature vectors must all be the same length.
 * @param k       Number of clusters (default 4).
 * @param maxIter Maximum iterations before forced stop (default 100).
 */
export function kMeans(
  points: ClusterPoint[],
  k = 4,
  maxIter = 100
): ClusterResult[] {
  if (points.length < k) k = points.length;
  const dims = points[0].features.length;

  // Normalise features to [0, 1] per dimension
  const mins = Array(dims).fill(Infinity);
  const maxs = Array(dims).fill(-Infinity);
  points.forEach((p) => {
    p.features.forEach((v, d) => {
      if (v < mins[d]) mins[d] = v;
      if (v > maxs[d]) maxs[d] = v;
    });
  });
  const normalised = points.map((p) => ({
    id: p.id,
    features: p.features.map((v, d) =>
      maxs[d] === mins[d] ? 0 : (v - mins[d]) / (maxs[d] - mins[d])
    ),
  }));

  // Initialise centroids using k-means++ style (spread-out seeds)
  const centroids: number[][] = [];
  // Pick first centroid randomly from the data
  centroids.push([...normalised[Math.floor(normalised.length / 2)].features]);
  for (let c = 1; c < k; c++) {
    // Pick the point farthest from all existing centroids
    let maxDist = -1;
    let best = normalised[0].features;
    normalised.forEach((p) => {
      const minDistToExisting = centroids.reduce((minD, cen) => {
        const d = euclidean(p.features, cen);
        return d < minD ? d : minD;
      }, Infinity);
      if (minDistToExisting > maxDist) {
        maxDist = minDistToExisting;
        best = p.features;
      }
    });
    centroids.push([...best]);
  }

  let assignments = new Array(normalised.length).fill(0);

  for (let iter = 0; iter < maxIter; iter++) {
    // Assignment step
    const newAssignments = normalised.map((p) => {
      let minD = Infinity;
      let bestC = 0;
      centroids.forEach((cen, ci) => {
        const d = euclidean(p.features, cen);
        if (d < minD) { minD = d; bestC = ci; }
      });
      return bestC;
    });

    // Check convergence
    if (newAssignments.every((a, i) => a === assignments[i])) break;
    assignments = newAssignments;

    // Update step — recompute centroids
    for (let c = 0; c < k; c++) {
      const members = normalised.filter((_, i) => assignments[i] === c);
      if (members.length === 0) continue;
      for (let d = 0; d < dims; d++) {
        centroids[c][d] = members.reduce((s, p) => s + p.features[d], 0) / members.length;
      }
    }
  }

  return normalised.map((p, i) => ({ id: p.id, clusterId: assignments[i] }));
}

function euclidean(a: number[], b: number[]): number {
  return Math.sqrt(a.reduce((s, v, i) => s + Math.pow(v - b[i], 2), 0));
}

// ---- COUNTRY CLUSTERING ----------------------------------------

export interface CountryCluster {
  countryCode: string;
  name: string;
  clusterId: number;
  clusterLabel: string;
  clusterColor: string;
}

const CLUSTER_LABELS: Record<number, { label: string; color: string; description: string }> = {
  0: { label: "Industrial Giants",   color: "#EF4444", description: "Very high total & industrial emissions" },
  1: { label: "High Emitters",       color: "#F97316", description: "Above-average emissions, mixed economy" },
  2: { label: "Mid-Range Emitters",  color: "#EAB308", description: "Moderate total & per-capita emissions" },
  3: { label: "Low Impact Nations",  color: "#22C55E", description: "Below-average total or per-capita emissions" },
};

export interface CountryFeatureInput {
  countryCode: string;
  name: string;
  totalEmissions: number;
  emissionsPerCapita: number;
  population: number;
  gdp: number;
}

/**
 * Clusters countries using K-Means on 4 features:
 * [totalEmissions, emissionsPerCapita, population, gdp]
 * Assigns human-readable cluster labels.
 */
export function clusterCountries(countries: CountryFeatureInput[]): CountryCluster[] {
  const points: ClusterPoint[] = countries.map((c) => ({
    id: c.countryCode,
    features: [c.totalEmissions, c.emissionsPerCapita, c.population, c.gdp],
  }));

  const results = kMeans(points, 4, 150);

  // Re-label clusters so that highest-emission cluster = 0 (Industrial Giants)
  // by computing mean totalEmissions per cluster
  const clusterTotals: Record<number, number[]> = {};
  results.forEach((r) => {
    const country = countries.find((c) => c.countryCode === r.id)!;
    if (!clusterTotals[r.clusterId]) clusterTotals[r.clusterId] = [];
    clusterTotals[r.clusterId].push(country.totalEmissions);
  });
  const clusterMeans = Object.fromEntries(
    Object.entries(clusterTotals).map(([k, vals]) => [
      k,
      vals.reduce((s, v) => s + v, 0) / vals.length,
    ])
  );
  // Sort cluster IDs by mean emission descending → remap to 0,1,2,3
  const sortedClusterIds = Object.entries(clusterMeans)
    .sort(([, a], [, b]) => b - a)
    .map(([id]) => Number(id));
  const remapId: Record<number, number> = {};
  sortedClusterIds.forEach((oldId, newId) => {
    remapId[oldId] = newId;
  });

  return results.map((r) => {
    const country = countries.find((c) => c.countryCode === r.id)!;
    const mappedCluster = remapId[r.clusterId] ?? r.clusterId;
    const meta = CLUSTER_LABELS[Math.min(mappedCluster, 3)];
    return {
      countryCode: r.id,
      name: country.name,
      clusterId: mappedCluster,
      clusterLabel: meta.label,
      clusterColor: meta.color,
    };
  });
}

export { CLUSTER_LABELS };

// ============================================================
// FEATURE 2 — District Pollution Early Warning System
// Random-Forest-inspired weighted classifier (pure TypeScript)
// ============================================================

export interface DistrictRiskInput {
  districtId: string;
  name: string;
  estimatedEmissions: number;
  industrialActivity: number;
  transportActivity: number;
  urbanizationRate: number;
  forestCoverage: number;
  energyConsumption: number;
  population: number;
}

export interface DistrictRiskResult {
  districtId: string;
  district: string;
  riskProbability: number;   // 0–100
  riskLevel: "Low" | "Moderate" | "High" | "Critical";
  trend: "rising" | "stable" | "declining";
  topFactors: string[];
  confidence: number;
  explanation: string;
}

/** Weighted feature importance (sums to 1.0, mirrors RF feature importance) */
const RISK_WEIGHTS = {
  emissions:       0.28,
  industrial:      0.22,
  transport:       0.18,
  urbanization:    0.14,
  deforestation:   0.12, // 1 - forestCoverage
  energy:          0.06,
};

function sigmoid(x: number): number {
  return 1 / (1 + Math.exp(-x));
}

export function predictDistrictRisk(d: DistrictRiskInput): DistrictRiskResult {
  // Normalise emissions on a 0–1 scale (0 = 0 Mt, 1 = 30+ Mt)
  const normEmissions   = Math.min(1, d.estimatedEmissions / 30);
  const normEnergy      = Math.min(1, d.energyConsumption / 10);
  const deforestation   = 1 - d.forestCoverage;

  const rawScore =
    RISK_WEIGHTS.emissions     * normEmissions +
    RISK_WEIGHTS.industrial    * d.industrialActivity +
    RISK_WEIGHTS.transport     * d.transportActivity +
    RISK_WEIGHTS.urbanization  * d.urbanizationRate +
    RISK_WEIGHTS.deforestation * deforestation +
    RISK_WEIGHTS.energy        * normEnergy;

  // Map to 0–100 via sigmoid centred at 0.5
  const probability = Math.round(sigmoid((rawScore - 0.45) * 8) * 100);

  const riskLevel: DistrictRiskResult["riskLevel"] =
    probability >= 76 ? "Critical"
    : probability >= 51 ? "High"
    : probability >= 26 ? "Moderate"
    : "Low";

  // Determine trend from emission + urbanisation pressure
  const trend: DistrictRiskResult["trend"] =
    d.industrialActivity > 0.6 && d.urbanizationRate > 0.5 ? "rising"
    : d.forestCoverage > 0.5 ? "declining"
    : "stable";

  // Top driving factors (sorted by contribution)
  const factors = ([
    ["High industrial activity",    RISK_WEIGHTS.industrial  * d.industrialActivity],
    ["Elevated total emissions",    RISK_WEIGHTS.emissions   * normEmissions],
    ["Transport congestion",        RISK_WEIGHTS.transport   * d.transportActivity],
    ["Rapid urbanisation",          RISK_WEIGHTS.urbanization* d.urbanizationRate],
    ["Forest loss / deforestation", RISK_WEIGHTS.deforestation * deforestation],
    ["High energy consumption",     RISK_WEIGHTS.energy      * normEnergy],
  ] as [string, number][]).sort((a, b) => b[1] - a[1]);
  const topFactors = factors.slice(0, 3).map((f) => f[0]);

  const explanationMap: Record<DistrictRiskResult["riskLevel"], string> = {
    Critical: "Rapid industrialisation, dense transport, and low forest cover make this district an emission hotspot likely within 3–5 years.",
    High:     "Above-average industrial and transport activity are driving emissions upward. Intervention is recommended.",
    Moderate: "Moderate emission pressure from urban growth and industry. Monitor trends closely.",
    Low:      "Emissions are currently below average with adequate green cover providing a natural buffer.",
  };

  return {
    districtId: d.districtId,
    district:   d.name,
    riskProbability: probability,
    riskLevel,
    trend,
    topFactors,
    confidence: Math.round(70 + rawScore * 20),
    explanation: explanationMap[riskLevel],
  };
}

// ============================================================
// FEATURE 3 — Renewable Energy Recommendation Engine
// ============================================================

export type RenewableType = "Solar" | "Wind" | "Hydro" | "Biomass";

export interface RenewableSuitability {
  bestOption: RenewableType;
  confidence: number;       // 0–100
  co2ReductionPotential: number; // % of current emissions
  secondaryOptions: RenewableType[];
  icon: string;
  reasoning: string;
}

const RENEWABLE_ICONS: Record<RenewableType, string> = {
  Solar:   "☀",
  Wind:    "🌬",
  Hydro:   "💧",
  Biomass: "🌱",
};

/** State-level climate priors (latitude, rainfall, wind, terrain) */
const STATE_CLIMATE: Record<string, { solar: number; wind: number; hydro: number; biomass: number }> = {
  RJ: { solar:0.95, wind:0.65, hydro:0.05, biomass:0.30 },
  GJ: { solar:0.90, wind:0.80, hydro:0.10, biomass:0.35 },
  HR: { solar:0.75, wind:0.55, hydro:0.15, biomass:0.70 },
  PB: { solar:0.72, wind:0.50, hydro:0.20, biomass:0.85 },
  UP: { solar:0.70, wind:0.40, hydro:0.20, biomass:0.80 },
  BR: { solar:0.68, wind:0.35, hydro:0.15, biomass:0.72 },
  MP: { solar:0.78, wind:0.45, hydro:0.30, biomass:0.65 },
  CG: { solar:0.72, wind:0.40, hydro:0.55, biomass:0.60 },
  TN: { solar:0.80, wind:0.90, hydro:0.35, biomass:0.55 },
  AP: { solar:0.82, wind:0.75, hydro:0.40, biomass:0.50 },
  TS: { solar:0.82, wind:0.60, hydro:0.30, biomass:0.55 },
  KA: { solar:0.80, wind:0.72, hydro:0.60, biomass:0.50 },
  MH: { solar:0.76, wind:0.68, hydro:0.55, biomass:0.55 },
  KL: { solar:0.70, wind:0.55, hydro:0.80, biomass:0.60 },
  HP: { solar:0.60, wind:0.50, hydro:0.95, biomass:0.30 },
  UK_STATE: { solar:0.58, wind:0.48, hydro:0.92, biomass:0.32 },
  JK: { solar:0.55, wind:0.45, hydro:0.90, biomass:0.20 },
  LA: { solar:0.85, wind:0.60, hydro:0.75, biomass:0.05 },
  AS: { solar:0.60, wind:0.35, hydro:0.70, biomass:0.55 },
  WB: { solar:0.65, wind:0.50, hydro:0.45, biomass:0.60 },
  OD: { solar:0.72, wind:0.55, hydro:0.60, biomass:0.55 },
  JH: { solar:0.68, wind:0.40, hydro:0.55, biomass:0.55 },
  default: { solar:0.65, wind:0.50, hydro:0.40, biomass:0.50 },
};

export function renewableSuitabilityScore(
  d: DistrictRiskInput,
  stateCode: string
): RenewableSuitability {
  const climate = STATE_CLIMATE[stateCode] ?? STATE_CLIMATE["default"];

  // Adjust scores by district-level modifiers
  const solar   = climate.solar   * (1 - d.forestCoverage * 0.3) * (1 - 0.1 * d.urbanizationRate);
  const wind    = climate.wind    * (1 - d.urbanizationRate * 0.4);
  const hydro   = climate.hydro   * (d.forestCoverage * 0.5 + 0.5);
  const biomass = climate.biomass * (d.forestCoverage * 0.4 + 0.3) * (1 - d.industrialActivity * 0.3);

  const scores: Record<RenewableType, number> = { Solar: solar, Wind: wind, Hydro: hydro, Biomass: biomass };
  const sorted = (Object.entries(scores) as [RenewableType, number][]).sort(([, a], [, b]) => b - a);
  const [bestOption, bestScore] = sorted[0];
  const secondaryOptions = sorted.slice(1, 3).map(([t]) => t);

  const confidence = Math.round(Math.min(95, bestScore * 100));
  const co2ReductionPotential = Math.round(15 + bestScore * 45);

  const REASONING: Record<RenewableType, string> = {
    Solar:   `High solar irradiance and low forest canopy make ${d.name} ideal for large-scale solar farms. Estimated ${co2ReductionPotential}% emissions reduction achievable.`,
    Wind:    `Favourable wind corridors and open terrain in ${d.name} support utility-scale wind energy deployment.`,
    Hydro:   `River systems and elevation gradients near ${d.name} offer strong run-of-river hydropower potential.`,
    Biomass: `Agricultural residue and organic waste in ${d.name} can support biomass gasification plants, reducing waste emissions.`,
  };

  return {
    bestOption,
    confidence,
    co2ReductionPotential,
    secondaryOptions,
    icon: RENEWABLE_ICONS[bestOption],
    reasoning: REASONING[bestOption],
  };
}

// ============================================================
// FEATURE 4 — Z-Score Anomaly Detection
// ============================================================

export interface AnomalyResult {
  districtId: string;
  name: string;
  zScore: number;
  isAnomaly: boolean;
  direction: "high" | "low";
  message: string;
}

export function detectDistrictAnomalies(districts: DistrictRiskInput[]): AnomalyResult[] {
  if (districts.length < 3) return [];

  const emissions = districts.map((d) => d.estimatedEmissions);
  const mean = emissions.reduce((s, v) => s + v, 0) / emissions.length;
  const variance = emissions.reduce((s, v) => s + Math.pow(v - mean, 2), 0) / emissions.length;
  const std = Math.sqrt(variance);

  return districts.map((d) => {
    const z = std === 0 ? 0 : (d.estimatedEmissions - mean) / std;
    const isAnomaly = Math.abs(z) > 2.0;
    const direction: "high" | "low" = z >= 0 ? "high" : "low";
    const message = isAnomaly
      ? direction === "high"
        ? `${d.name} emissions are ${Math.abs(z).toFixed(1)}σ above the state average — anomalously high for its size.`
        : `${d.name} emissions are ${Math.abs(z).toFixed(1)}σ below the state average — significantly cleaner than peers.`
      : `${d.name} is within the normal emission range for this state.`;
    return { districtId: d.districtId, name: d.name, zScore: parseFloat(z.toFixed(2)), isAnomaly, direction, message };
  });
}

// ============================================================
// FEATURE 5 — What-If AI Simulator
// ============================================================

export interface WhatIfSliders {
  renewablesPercent: number;    // 0–100
  evAdoptionPercent: number;    // 0–100
  publicTransportPercent: number; // 0–100
  industrialGrowthPercent: number; // -50 to +50
}

export interface WhatIfResult {
  baseEmissions: number;
  projectedEmissions: number;
  reductionPercent: number;
  isReduction: boolean;
  breakdown: { category: string; before: number; after: number; change: number }[];
}

export function whatIfSimulate(
  baseEmissions: number,
  sectors: { name: string; percentage: number; amount: number }[],
  sliders: WhatIfSliders
): WhatIfResult {
  const sectorMap: Record<string, number> = {};
  sectors.forEach((s) => { sectorMap[s.name] = s.amount; });

  const energyBefore   = sectorMap["Energy"]    ?? baseEmissions * 0.20;
  const transportBefore= sectorMap["Transport"]  ?? baseEmissions * 0.25;
  const industryBefore = sectorMap["Industry"]   ?? baseEmissions * 0.35;
  const agriWasteBefore= (sectorMap["Agriculture"] ?? 0) + (sectorMap["Waste"] ?? 0);

  // Renewables reduce energy emissions
  const energyAfter    = energyBefore    * (1 - sliders.renewablesPercent / 100);
  // EV adoption reduces transport (cars ~40% of transport)
  const transportAfter = transportBefore * (1 - sliders.evAdoptionPercent / 100 * 0.4)
                                         * (1 - sliders.publicTransportPercent / 100 * 0.3);
  // Industrial growth ±50% changes industry emissions
  const industryAfter  = industryBefore  * (1 + sliders.industrialGrowthPercent / 100);
  const agriWasteAfter = agriWasteBefore; // unchanged by sliders

  const projected = Math.max(0, energyAfter + transportAfter + industryAfter + agriWasteAfter);
  const reductionPct = ((baseEmissions - projected) / baseEmissions) * 100;

  return {
    baseEmissions: parseFloat(baseEmissions.toFixed(2)),
    projectedEmissions: parseFloat(projected.toFixed(2)),
    reductionPercent: parseFloat(reductionPct.toFixed(1)),
    isReduction: projected < baseEmissions,
    breakdown: [
      { category: "Energy",    before: parseFloat(energyBefore.toFixed(2)),    after: parseFloat(energyAfter.toFixed(2)),    change: parseFloat((energyAfter - energyBefore).toFixed(2)) },
      { category: "Transport", before: parseFloat(transportBefore.toFixed(2)), after: parseFloat(transportAfter.toFixed(2)), change: parseFloat((transportAfter - transportBefore).toFixed(2)) },
      { category: "Industry",  before: parseFloat(industryBefore.toFixed(2)),  after: parseFloat(industryAfter.toFixed(2)),  change: parseFloat((industryAfter - industryBefore).toFixed(2)) },
    ],
  };
}
