import { Router, type IRouter } from "express";
import { countryEmissions, getCountryByCode, getAllCountrySummaries } from "../data/country_emissions.js";
import { getStatesByCountry, getStateByCode } from "../data/state_emissions.js";
import { getCitiesByState } from "../data/city_emissions.js";
import { getDistrictsByState } from "../data/district_emissions.js";

const router: IRouter = Router();

router.get("/countries", (_req, res) => {
  const summaries = getAllCountrySummaries();
  res.json(summaries);
});

router.get("/countries/:countryCode", (req, res) => {
  const { countryCode } = req.params;
  const country = getCountryByCode(countryCode.toUpperCase());
  if (!country) {
    res.status(404).json({ error: "not_found", message: `Country ${countryCode} not found` });
    return;
  }
  res.json(country);
});

router.get("/countries/:countryCode/states", (req, res) => {
  const { countryCode } = req.params;
  const country = getCountryByCode(countryCode.toUpperCase());
  if (!country) {
    res.status(404).json({ error: "not_found", message: `Country ${countryCode} not found` });
    return;
  }
  const states = getStatesByCountry(countryCode.toUpperCase());
  res.json(states);
});

router.get("/countries/:countryCode/states/:stateCode/cities", (req, res) => {
  const { countryCode, stateCode } = req.params;
  const state = getStateByCode(countryCode.toUpperCase(), stateCode.toUpperCase());
  if (!state) {
    res.status(404).json({ error: "not_found", message: `State ${stateCode} not found in ${countryCode}` });
    return;
  }
  const cities = getCitiesByState(countryCode.toUpperCase(), stateCode.toUpperCase());
  res.json(cities);
});

router.get("/countries/:countryCode/states/:stateCode/districts", (req, res) => {
  const { countryCode, stateCode } = req.params;
  const districts = getDistrictsByState(stateCode.toUpperCase());
  res.json(districts);
});

router.get("/global-stats", (_req, res) => {
  const totalGlobalEmissions = countryEmissions.reduce((sum, c) => sum + c.totalEmissions, 0);
  const topEmitters = [...countryEmissions]
    .sort((a, b) => b.totalEmissions - a.totalEmissions)
    .slice(0, 10)
    .map((c) => ({
      countryCode: c.countryCode,
      name: c.name,
      emissions: c.totalEmissions,
      percentage: parseFloat(((c.totalEmissions / totalGlobalEmissions) * 100).toFixed(1)),
    }));

  const sectorTotals: Record<string, number> = {};
  countryEmissions.forEach((country) => {
    country.sectors.forEach((sector) => {
      sectorTotals[sector.name] = (sectorTotals[sector.name] || 0) + sector.amount;
    });
  });

  const sectorBreakdown = Object.entries(sectorTotals)
    .map(([name, amount]) => ({
      name,
      amount: parseFloat(amount.toFixed(1)),
      percentage: parseFloat(((amount / totalGlobalEmissions) * 100).toFixed(1)),
    }))
    .sort((a, b) => b.percentage - a.percentage);

  res.json({
    totalGlobalEmissions: parseFloat(totalGlobalEmissions.toFixed(1)),
    topEmitters,
    yearOverYearChange: 1.8,
    year: 2023,
    sectorBreakdown,
  });
});

export default router;
