import { useState, useCallback } from "react";
import { useRoute, Link } from "wouter";
import { TopNav } from "@/components/layout/top-nav";
import { CountryMap, StateCityMap } from "@/components/visualizations/country-map";
import { GlassCard } from "@/components/ui/glass-card";
import { BottomLegend } from "@/components/layout/legend";
import { ArrowLeft, ChevronRight, MapPin, Map, Building2, Brain, X } from "lucide-react";
import { useGetCountryEmissionDetail, useGetStateEmissions } from "@workspace/api-client-react";
import { useGetDistrictEmissions, type DistrictEmission } from "@/lib/district-hooks";
import { AIDistrictPanel } from "@/components/panels/ai-district-panel";
import { motion, AnimatePresence } from "framer-motion";
import { getIntensityColor, getIntensityTextClass } from "@/lib/utils";

type DrillLevel = "country" | "state";

interface StateInfo {
  stateCode: string;
  stateName: string;
}

export default function MapView() {
  const [, params] = useRoute("/country/:code/map");
  const countryCode = params?.code ?? "";
  const [drillLevel, setDrillLevel] = useState<DrillLevel>("country");
  const [selectedState, setSelectedState] = useState<StateInfo | null>(null);
  const [selectedDistrict, setSelectedDistrict] = useState<DistrictEmission | null>(null);
  const [aiPanelOpen, setAiPanelOpen] = useState(false);

  const { data: countryData } = useGetCountryEmissionDetail(countryCode);
  const { data: statesData } = useGetStateEmissions(countryCode);

  // Fetch all districts for the selected state (needed for anomaly z-scores)
  const { data: allDistricts } = useGetDistrictEmissions(
    countryCode,
    selectedState?.stateCode ?? ""
  );

  const handleStateClick = useCallback((stateCode: string, stateName: string) => {
    setSelectedState({ stateCode, stateName });
    setDrillLevel("state");
    setSelectedDistrict(null);
    setAiPanelOpen(false);
  }, []);

  const handleBackToCountry = useCallback(() => {
    setDrillLevel("country");
    setSelectedState(null);
    setSelectedDistrict(null);
    setAiPanelOpen(false);
  }, []);

  const handleDistrictSelect = useCallback((d: DistrictEmission | null) => {
    if (d) {
      setSelectedDistrict(d);
      setAiPanelOpen(true);
    }
  }, []);

  const stateEmission = selectedState
    ? statesData?.find((s) => s.stateCode === selectedState.stateCode)
    : null;

  if (!countryCode) return null;

  return (
    <div className="w-full h-screen relative bg-background overflow-hidden flex flex-col">
      <TopNav />

      <main className="flex-1 relative mt-16 md:mt-20">
        {/* Map Area */}
        <AnimatePresence mode="wait">
          {drillLevel === "country" ? (
            <motion.div
              key="country-map"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.4 }}
              className="w-full h-full absolute inset-0"
            >
              <CountryMap countryCode={countryCode} onStateClick={handleStateClick} />
            </motion.div>
          ) : (
            <motion.div
              key="state-map"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.4 }}
              className="w-full h-full absolute inset-0"
            >
              {selectedState && (
                <StateCityMap
                  countryCode={countryCode}
                  stateCode={selectedState.stateCode}
                  onDistrictSelect={handleDistrictSelect}
                />
              )}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Overlay: Breadcrumb + Info Panel */}
        <div className="absolute top-4 left-4 z-30 flex flex-col gap-3 max-w-xs">
          {/* Breadcrumb */}
          <div className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-panel/80 backdrop-blur-md border border-white/10 text-sm">
            <Link href="/">
              <span className="text-muted-foreground hover:text-white transition-colors cursor-pointer text-xs">Globe</span>
            </Link>
            <ChevronRight className="w-3 h-3 text-muted-foreground" />
            <Link href={`/country/${countryCode}`}>
              <span className="text-muted-foreground hover:text-white transition-colors cursor-pointer text-xs">{countryData?.name ?? countryCode}</span>
            </Link>
            <ChevronRight className="w-3 h-3 text-muted-foreground" />
            {drillLevel === "country" ? (
              <span className="text-primary text-xs font-medium flex items-center gap-1">
                <Map className="w-3 h-3" /> State Map
              </span>
            ) : (
              <>
                <button
                  onClick={handleBackToCountry}
                  className="text-muted-foreground hover:text-white transition-colors text-xs"
                >
                  State Map
                </button>
                <ChevronRight className="w-3 h-3 text-muted-foreground" />
                <span className="text-primary text-xs font-medium flex items-center gap-1">
                  <Building2 className="w-3 h-3" /> {selectedState?.stateName}
                </span>
              </>
            )}
          </div>

          {/* Back button */}
          {drillLevel === "state" ? (
            <button
              onClick={handleBackToCountry}
              className="flex items-center gap-2 px-4 py-2 rounded-full bg-panel/80 backdrop-blur-md border border-white/10 text-muted-foreground hover:text-white hover:bg-panel transition-all group w-fit"
            >
              <ArrowLeft className="w-4 h-4 group-hover:-translate-x-1 transition-transform" />
              <span className="text-sm font-medium">Back to {countryData?.name ?? "Country"}</span>
            </button>
          ) : (
            <Link href={`/country/${countryCode}`}>
              <button className="flex items-center gap-2 px-4 py-2 rounded-full bg-panel/80 backdrop-blur-md border border-white/10 text-muted-foreground hover:text-white hover:bg-panel transition-all group w-fit">
                <ArrowLeft className="w-4 h-4 group-hover:-translate-x-1 transition-transform" />
                <span className="text-sm font-medium">Back to Globe</span>
              </button>
            </Link>
          )}

          {/* Info card */}
          <AnimatePresence mode="wait">
            {drillLevel === "country" && countryData && (
              <motion.div
                key="country-info"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 8 }}
                transition={{ duration: 0.3 }}
              >
                <GlassCard className="p-5 w-72">
                  <div className="flex items-center gap-3 mb-3 pb-3 border-b border-white/10">
                    <div className="w-9 h-9 rounded-lg bg-primary/20 flex items-center justify-center border border-primary/30">
                      <MapPin className="w-4 h-4 text-primary" />
                    </div>
                    <div>
                      <h2 className="text-lg font-bold text-white leading-tight">{countryData.name}</h2>
                      <p className="text-xs text-muted-foreground">State Emissions Map</p>
                    </div>
                  </div>
                  <p className="text-xs text-muted-foreground leading-relaxed mb-3">
                    Each region is color-graded by emission intensity. <strong className="text-foreground">Click any state</strong> to explore its cities.
                  </p>
                  <div className="flex gap-3">
                    <div className="flex-1 text-center p-2 bg-white/5 rounded-lg">
                      <div className="text-[10px] text-muted-foreground mb-1">States</div>
                      <div className="text-lg font-bold text-primary">{statesData?.length ?? "—"}</div>
                    </div>
                    <div className="flex-1 text-center p-2 bg-white/5 rounded-lg">
                      <div className="text-[10px] text-muted-foreground mb-1">Total Emissions</div>
                      <div className="text-sm font-bold text-foreground">{countryData.totalEmissions.toLocaleString()} Mt</div>
                    </div>
                  </div>
                </GlassCard>
              </motion.div>
            )}

            {drillLevel === "state" && selectedState && stateEmission && (
              <motion.div
                key="state-info"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 8 }}
                transition={{ duration: 0.3 }}
              >
                <GlassCard className="p-5 w-72">
                  <div className="flex items-center gap-3 mb-3 pb-3 border-b border-white/10">
                    <div
                      className="w-9 h-9 rounded-lg flex items-center justify-center border"
                      style={{
                        background: getIntensityColor(stateEmission.intensityLevel) + "20",
                        borderColor: getIntensityColor(stateEmission.intensityLevel) + "40",
                      }}
                    >
                      <Building2
                        className="w-4 h-4"
                        style={{ color: getIntensityColor(stateEmission.intensityLevel) }}
                      />
                    </div>
                    <div>
                      <h2 className="text-lg font-bold text-white leading-tight">{stateEmission.name}</h2>
                      <p
                        className={`text-xs font-medium uppercase tracking-wider ${getIntensityTextClass(stateEmission.intensityLevel)}`}
                      >
                        {stateEmission.intensityLevel} intensity
                      </p>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2 mb-3">
                    <div className="p-2 bg-white/5 rounded-lg">
                      <div className="text-[10px] text-muted-foreground mb-0.5">GHG Emissions</div>
                      <div
                        className="text-base font-bold"
                        style={{ color: getIntensityColor(stateEmission.intensityLevel) }}
                      >
                        {stateEmission.totalEmissions} Mt
                      </div>
                    </div>
                    <div className="p-2 bg-white/5 rounded-lg">
                      <div className="text-[10px] text-muted-foreground mb-0.5">Per Capita</div>
                      <div className="text-base font-bold text-white">
                        {stateEmission.emissionsPerCapita} t
                      </div>
                    </div>
                    <div className="p-2 bg-white/5 rounded-lg">
                      <div className="text-[10px] text-muted-foreground mb-0.5">Population</div>
                      <div className="text-sm font-bold text-white">
                        {(stateEmission.population / 1e6).toFixed(1)}M
                      </div>
                    </div>
                    <div className="p-2 bg-white/5 rounded-lg">
                      <div className="text-[10px] text-muted-foreground mb-0.5">Rank</div>
                      <div className="text-base font-bold text-primary">#{stateEmission.rank}</div>
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <p className="text-[10px] text-muted-foreground uppercase tracking-wider">Sector Breakdown</p>
                    {stateEmission.sectors.slice(0, 4).map((sector) => (
                      <div key={sector.name} className="flex items-center gap-2">
                        <span className="text-[10px] text-gray-400 w-20 truncate">{sector.name}</span>
                        <div className="flex-1 h-1.5 bg-white/10 rounded-full overflow-hidden">
                          <div
                            className="h-full rounded-full"
                            style={{
                              width: `${sector.percentage}%`,
                              backgroundColor: getIntensityColor(stateEmission.intensityLevel),
                            }}
                          />
                        </div>
                        <span className="text-[10px] font-mono text-gray-300 w-8 text-right">{sector.percentage}%</span>
                      </div>
                    ))}
                  </div>
                </GlassCard>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Legend */}
        <BottomLegend />

        {/* AI District Intelligence Panel — right side drawer */}
        <AnimatePresence>
          {aiPanelOpen && selectedDistrict && allDistricts && allDistricts.length > 0 && (
            <motion.div
              key="ai-panel"
              initial={{ opacity: 0, x: 40 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 40 }}
              transition={{ duration: 0.35 }}
              className="absolute top-4 right-4 bottom-20 z-40 w-80 flex flex-col"
            >
              <div className="rounded-2xl border border-white/10 bg-panel/90 backdrop-blur-xl shadow-2xl overflow-hidden flex flex-col h-full">
                {/* Panel header */}
                <div className="flex items-center gap-2 px-4 py-3 border-b border-white/8 bg-white/3 flex-shrink-0">
                  <Brain className="w-4 h-4 text-violet-400" />
                  <span className="text-xs font-semibold text-white uppercase tracking-wider">AI District Intelligence</span>
                  <button
                    className="ml-auto text-muted-foreground hover:text-white transition-colors"
                    onClick={() => setAiPanelOpen(false)}
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
                {/* Panel body — scrollable */}
                <div className="flex-1 overflow-y-auto p-3">
                  <AIDistrictPanel
                    district={selectedDistrict}
                    stateCode={selectedState?.stateCode ?? ""}
                    allDistricts={allDistricts}
                  />
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </main>
    </div>
  );
}
