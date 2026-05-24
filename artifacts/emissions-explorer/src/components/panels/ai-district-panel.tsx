import { useMemo, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Brain, AlertTriangle, Zap, Sliders, TrendingUp, TrendingDown, Minus, ChevronDown, ChevronUp } from "lucide-react";
import { GlassCard } from "../ui/glass-card";
import type { DistrictEmission } from "@/lib/district-hooks";
import {
  predictDistrictRisk,
  renewableSuitabilityScore,
  detectDistrictAnomalies,
  whatIfSimulate,
  type WhatIfSliders,
} from "@/lib/ai-ml";

interface Props {
  district: DistrictEmission;
  stateCode: string;
  allDistricts: DistrictEmission[];
}

const RISK_COLORS: Record<string, string> = {
  Low:      "#22C55E",
  Moderate: "#EAB308",
  High:     "#F97316",
  Critical: "#EF4444",
};

function PulseRing({ color }: { color: string }) {
  return (
    <span className="relative flex h-3 w-3">
      <span className="animate-ping absolute inline-flex h-full w-full rounded-full opacity-60" style={{ backgroundColor: color }} />
      <span className="relative inline-flex rounded-full h-3 w-3" style={{ backgroundColor: color }} />
    </span>
  );
}

function Section({ title, icon, children, defaultOpen = true }: { title: string; icon: React.ReactNode; children: React.ReactNode; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="border border-white/8 rounded-xl overflow-hidden">
      <button
        className="w-full flex items-center justify-between px-4 py-3 bg-white/5 hover:bg-white/8 transition-colors text-left"
        onClick={() => setOpen((o) => !o)}
      >
        <div className="flex items-center gap-2 text-xs font-semibold text-muted-foreground uppercase tracking-wider">
          {icon} {title}
        </div>
        {open ? <ChevronUp className="w-3.5 h-3.5 text-muted-foreground" /> : <ChevronDown className="w-3.5 h-3.5 text-muted-foreground" />}
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.25 }}
            className="overflow-hidden"
          >
            <div className="p-4">{children}</div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export function AIDistrictPanel({ district, stateCode, allDistricts }: Props) {
  // ── Run all AI algorithms ──────────────────────────────────
  const risk = useMemo(() => predictDistrictRisk(district), [district]);

  const renewable = useMemo(
    () => renewableSuitabilityScore(district, stateCode),
    [district, stateCode]
  );

  const anomaly = useMemo(() => {
    const results = detectDistrictAnomalies(allDistricts);
    return results.find((r) => r.districtId === district.districtId) ?? null;
  }, [district, allDistricts]);

  // ── What-If Simulator state ─────────────────────────────────
  const [sliders, setSliders] = useState<WhatIfSliders>({
    renewablesPercent: 30,
    evAdoptionPercent: 20,
    publicTransportPercent: 25,
    industrialGrowthPercent: 0,
  });

  const whatIf = useMemo(
    () => whatIfSimulate(district.estimatedEmissions, district.sectors, sliders),
    [district, sliders]
  );

  const riskColor = RISK_COLORS[risk.riskLevel];

  return (
    <motion.div
      key={district.districtId}
      initial={{ opacity: 0, x: 30 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: 30 }}
      transition={{ duration: 0.3 }}
      className="flex flex-col gap-3 overflow-y-auto custom-scrollbar pb-4"
    >
      {/* Header */}
      <div className="flex items-start gap-3 px-1">
        <div>
          <h3 className="text-base font-bold text-white">{district.name}</h3>
          <p className="text-[11px] text-muted-foreground">
            {(district.estimatedEmissions).toFixed(1)} MtCO₂e ·{" "}
            {(district.population / 1e6).toFixed(1)}M people
          </p>
        </div>
      </div>

      {/* ── Early Warning ─────────────────────────────────── */}
      <Section
        title="AI Early Warning"
        icon={<Brain className="w-3.5 h-3.5 text-violet-400" />}
      >
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <PulseRing color={riskColor} />
            <span className="text-sm font-bold" style={{ color: riskColor }}>
              {risk.riskLevel} Risk
            </span>
          </div>
          <div className="text-right">
            <div className="text-2xl font-bold" style={{ color: riskColor }}>
              {risk.riskProbability}%
            </div>
            <div className="text-[9px] text-muted-foreground">risk probability</div>
          </div>
        </div>

        {/* Risk bar */}
        <div className="h-2 w-full bg-white/8 rounded-full mb-3 overflow-hidden">
          <div
            className="h-full rounded-full transition-all duration-700"
            style={{ width: `${risk.riskProbability}%`, backgroundColor: riskColor }}
          />
        </div>

        {/* Trend */}
        <div className="flex items-center gap-1.5 mb-3">
          {risk.trend === "rising" ? (
            <TrendingUp className="w-3.5 h-3.5 text-red-400" />
          ) : risk.trend === "declining" ? (
            <TrendingDown className="w-3.5 h-3.5 text-green-400" />
          ) : (
            <Minus className="w-3.5 h-3.5 text-yellow-400" />
          )}
          <span className="text-xs text-muted-foreground capitalize">
            Emissions <strong className="text-foreground">{risk.trend}</strong>
          </span>
          <span className="ml-auto text-[10px] text-muted-foreground">
            {risk.confidence}% confidence
          </span>
        </div>

        {/* Top factors */}
        <div className="space-y-1.5 mb-3">
          {risk.topFactors.map((f) => (
            <div key={f} className="flex items-center gap-2 text-[11px] text-muted-foreground">
              <span className="w-1.5 h-1.5 rounded-full flex-shrink-0" style={{ backgroundColor: riskColor }} />
              {f}
            </div>
          ))}
        </div>

        {/* Alert for Critical/High */}
        {(risk.riskLevel === "Critical" || risk.riskLevel === "High") && (
          <div
            className="flex items-start gap-2 p-2.5 rounded-lg text-[11px]"
            style={{ background: riskColor + "18", border: `1px solid ${riskColor}40` }}
          >
            <AlertTriangle className="w-3.5 h-3.5 flex-shrink-0 mt-0.5" style={{ color: riskColor }} />
            <p style={{ color: riskColor }}>{risk.explanation}</p>
          </div>
        )}
        {(risk.riskLevel === "Low" || risk.riskLevel === "Moderate") && (
          <p className="text-[11px] text-muted-foreground leading-relaxed">{risk.explanation}</p>
        )}
      </Section>

      {/* ── Renewable Advisor ─────────────────────────────── */}
      <Section
        title="Renewable Advisor"
        icon={<Zap className="w-3.5 h-3.5 text-yellow-400" />}
      >
        <div className="flex items-center gap-3 mb-3">
          <div className="text-3xl">{renewable.icon}</div>
          <div>
            <div className="text-sm font-bold text-white">{renewable.bestOption}</div>
            <div className="text-[10px] text-muted-foreground">{renewable.confidence}% suitability</div>
          </div>
          <div className="ml-auto text-right">
            <div className="text-lg font-bold text-green-400">↓{renewable.co2ReductionPotential}%</div>
            <div className="text-[9px] text-muted-foreground">CO₂ reduction</div>
          </div>
        </div>

        {/* Suitability bar */}
        <div className="h-1.5 w-full bg-white/8 rounded-full mb-3">
          <div className="h-full rounded-full bg-yellow-400/70" style={{ width: `${renewable.confidence}%` }} />
        </div>

        <p className="text-[11px] text-muted-foreground leading-relaxed mb-3">{renewable.reasoning}</p>

        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-[10px] text-muted-foreground">Also suitable:</span>
          {renewable.secondaryOptions.map((opt) => (
            <span key={opt} className="text-[10px] px-2 py-0.5 rounded-full bg-white/8 text-foreground/70">
              {opt}
            </span>
          ))}
        </div>
      </Section>

      {/* ── Anomaly Detection ─────────────────────────────── */}
      {anomaly && (
        <Section
          title="Anomaly Detection"
          icon={<AlertTriangle className="w-3.5 h-3.5 text-sky-400" />}
          defaultOpen={anomaly.isAnomaly}
        >
          <div className="flex items-center gap-2 mb-2">
            {anomaly.isAnomaly ? (
              <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${
                anomaly.direction === "high"
                  ? "bg-red-500/15 text-red-400 border border-red-500/30"
                  : "bg-green-500/15 text-green-400 border border-green-500/30"
              }`}>
                {anomaly.direction === "high" ? "⚠ Emission Anomaly" : "✓ Unusually Clean"}
              </span>
            ) : (
              <span className="text-xs text-muted-foreground px-2 py-0.5 rounded-full bg-white/5 border border-white/10">
                Normal Range
              </span>
            )}
            <span className="ml-auto text-[11px] font-mono text-muted-foreground">
              z = {anomaly.zScore > 0 ? "+" : ""}{anomaly.zScore}
            </span>
          </div>
          <p className="text-[11px] text-muted-foreground leading-relaxed">{anomaly.message}</p>
        </Section>
      )}

      {/* ── What-If Simulator ─────────────────────────────── */}
      <Section
        title="What-If Simulator"
        icon={<Sliders className="w-3.5 h-3.5 text-sky-400" />}
        defaultOpen={false}
      >
        <div className="space-y-4">
          {[
            { key: "renewablesPercent" as const, label: "🌞 Renewables adoption", unit: "%" },
            { key: "evAdoptionPercent" as const, label: "⚡ EV adoption", unit: "%" },
            { key: "publicTransportPercent" as const, label: "🚌 Public transport", unit: "%" },
          ].map(({ key, label, unit }) => (
            <div key={key}>
              <div className="flex justify-between text-[11px] mb-1">
                <span className="text-muted-foreground">{label}</span>
                <span className="font-mono text-foreground">{sliders[key]}{unit}</span>
              </div>
              <input
                type="range" min={0} max={100} step={5}
                value={sliders[key]}
                onChange={(e) => setSliders((s) => ({ ...s, [key]: Number(e.target.value) }))}
                className="w-full h-1.5 rounded-full appearance-none cursor-pointer accent-sky-400"
              />
            </div>
          ))}
          {/* Industrial growth (can be negative) */}
          <div>
            <div className="flex justify-between text-[11px] mb-1">
              <span className="text-muted-foreground">🏭 Industrial growth</span>
              <span className={`font-mono ${sliders.industrialGrowthPercent > 0 ? "text-red-400" : "text-green-400"}`}>
                {sliders.industrialGrowthPercent > 0 ? "+" : ""}{sliders.industrialGrowthPercent}%
              </span>
            </div>
            <input
              type="range" min={-50} max={50} step={5}
              value={sliders.industrialGrowthPercent}
              onChange={(e) => setSliders((s) => ({ ...s, industrialGrowthPercent: Number(e.target.value) }))}
              className="w-full h-1.5 rounded-full appearance-none cursor-pointer accent-orange-400"
            />
          </div>
        </div>

        {/* Result */}
        <div className={`mt-4 p-3 rounded-xl border ${whatIf.isReduction ? "bg-green-500/10 border-green-500/25" : "bg-red-500/10 border-red-500/25"}`}>
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] text-muted-foreground">Projected emissions</span>
            <span className={`text-sm font-bold ${whatIf.isReduction ? "text-green-400" : "text-red-400"}`}>
              {whatIf.projectedEmissions.toFixed(1)} Mt
            </span>
          </div>
          <div className="flex items-center gap-2">
            <div className={`text-lg font-bold ${whatIf.isReduction ? "text-green-400" : "text-red-400"}`}>
              {whatIf.isReduction ? "↓" : "↑"}{Math.abs(whatIf.reductionPercent)}%
            </div>
            <span className="text-[11px] text-muted-foreground">
              vs current {whatIf.baseEmissions.toFixed(1)} Mt
            </span>
          </div>
          {/* Category bars */}
          <div className="mt-3 space-y-1.5">
            {whatIf.breakdown.map((b) => (
              <div key={b.category} className="flex items-center gap-2 text-[10px]">
                <span className="w-14 text-muted-foreground">{b.category}</span>
                <div className="flex-1 h-1.5 bg-white/8 rounded-full overflow-hidden">
                  <div
                    className="h-full rounded-full bg-sky-500/60"
                    style={{ width: `${Math.min(100, (b.after / whatIf.baseEmissions) * 100)}%` }}
                  />
                </div>
                <span className={b.change < 0 ? "text-green-400" : b.change > 0 ? "text-red-400" : "text-muted-foreground"}>
                  {b.change > 0 ? "+" : ""}{b.change.toFixed(1)}
                </span>
              </div>
            ))}
          </div>
        </div>
      </Section>
    </motion.div>
  );
}
