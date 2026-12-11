"use client";
import { useEffect, useMemo, useState } from "react";
import {
  createCirclePolygon,
  fetchAgro,
  fetchSoil,
  fetchWeather,
  fetchCropRecs,
} from "@/services/agroMonitoring";
import { soilTexture } from "@/lib/soil";

export function usePolygonData(params: {
  farmId: string;
  latitude?: number;
  longitude?: number;
  enabled?: boolean;
  maxAmount?: number | null;
  affordableRange?: [number, number] | null;
  language?: string;
}) {
  const {
    farmId,
    latitude,
    longitude,
    enabled = true,
    maxAmount,
    affordableRange,
    language,
  } = params;
  const [agro, setAgro] = useState<any>(null);
  const [soil, setSoil] = useState<any>(null);
  const [weather, setWeather] = useState<any>(null);
  const [crops, setCrops] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const polygon = useMemo(() => {
    if (latitude == null || longitude == null)
      return [] as Array<{ latitude: number; longitude: number }>;
    return createCirclePolygon({ latitude, longitude }, 500, 48);
  }, [latitude, longitude]);

  useEffect(() => {
    let active = true;
    if (!enabled || latitude == null || longitude == null) return;
    setLoading(true);
    setError(null);
    (async () => {
      try {
        const [agroData, soilData, weatherData] = await Promise.all([
          fetchAgro({ farmId, latitude, longitude }).catch(() => null),
          fetchSoil({ farmId, latitude, longitude }).catch(() => null),
          fetchWeather({ farmId, latitude, longitude }).catch(() => null),
        ]);
        if (!active) return;
        setAgro(agroData);
        // copy before enriching — the object is shared with the API cache
        setSoil(
          soilData
            ? {
                ...soilData,
                texture:
                  soilData.texture ??
                  soilTexture(soilData.sand, soilData.silt, soilData.clay),
              }
            : null
        );
        setWeather(weatherData);

        const temps: number[] = weatherData?.hourly?.temperature_2m || [];
        const avgTemp = temps.length
          ? temps.reduce((a: number, b: number) => a + b, 0) / temps.length
          : undefined;
        const recs = await fetchCropRecs({
          farmId,
          latitude,
          longitude,
          waterAvailability: (
            soilData?.texture ??
            soilTexture(soilData?.sand, soilData?.silt, soilData?.clay) ??
            ""
          ).includes("sand")
            ? "low"
            : "medium",
          history: [],
          maxCostIndex: 3,
          maxAmount: maxAmount ?? null,
          affordableRange: affordableRange ?? null,
          language: language || "en",
          avgTemp,
        }).catch(() => ({ recommendations: [] }));
        if (!active) return;
        setCrops(recs?.recommendations || []);
      } catch (e: any) {
        if (!active) return;
        setError(e?.message || "Failed to load polygon data");
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, farmId, latitude, longitude]);

  const serverPolygon =
    (agro?.polygon as Array<{ latitude: number; longitude: number }> | null) ||
    null;
  const effectivePolygon = serverPolygon?.length ? serverPolygon : polygon;

  return {
    polygon: effectivePolygon,
    agro,
    soil,
    weather,
    crops,
    loading,
    error,
  } as const;
}
