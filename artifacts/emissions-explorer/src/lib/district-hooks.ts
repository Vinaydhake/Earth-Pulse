import { useQuery } from "@tanstack/react-query";

export interface DistrictEmission {
  districtId: string;
  name: string;
  stateCode: string;
  countryCode: string;
  estimatedEmissions: number;
  population: number;
  latitude: number;
  longitude: number;
  industrialActivity: number;
  transportActivity: number;
  urbanizationRate: number;
  forestCoverage: number;
  energyConsumption: number;
  sectors: { name: string; percentage: number; amount: number }[];
}

const BASE = "";

export function useGetDistrictEmissions(countryCode: string, stateCode: string) {
  return useQuery<DistrictEmission[]>({
    queryKey: ["districts", countryCode, stateCode],
    queryFn: async () => {
      const res = await fetch(
        `${BASE}/api/emissions/countries/${countryCode}/states/${stateCode}/districts`
      );
      if (!res.ok) throw new Error("Failed to fetch districts");
      return res.json();
    },
    enabled: Boolean(countryCode && stateCode),
    staleTime: 5 * 60 * 1000,
  });
}
