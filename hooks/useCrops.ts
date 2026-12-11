"use client";
import { useEffect, useState } from "react";
import {
  fetchCropRecommendations,
  type CropRecommendation,
} from "@/services/crops";

export function useCrops(params: {
  farmId: string;
  regionLabel?: string | null;
  latitude?: number;
  longitude?: number;
  areaSqM?: number | null;
  maxAmount?: number | null;
  affordableRange?: [number, number] | null;
  language?: string;
  avgTemp?: number;
  waterAvailability?: "low" | "medium" | "high";
  enabled?: boolean;
}) {
  const {
    farmId,
    regionLabel,
    latitude,
    longitude,
    areaSqM,
    maxAmount,
    affordableRange,
    language = "en",
    avgTemp,
    waterAvailability,
    enabled = true,
  } = params;
  const [rangeMin, rangeMax] = affordableRange ?? [1, 3];

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<CropRecommendation[]>([]);

  useEffect(() => {
    let active = true;
    if (!enabled || latitude == null || longitude == null) return;
    setLoading(true);
    setError(null);
    fetchCropRecommendations({
      farmId,
      regionLabel,
      latitude,
      longitude,
      areaSqM: areaSqM ?? null,
      maxAmount: maxAmount ?? null,
      affordableRange: [rangeMin, rangeMax],
      language,
      avgTemp,
      waterAvailability,
    })
      .then((recs) => {
        if (!active) return;
        setData(recs);
      })
      .catch((e) => {
        if (!active) return;
        setError(e?.message || "Failed to load recommendations");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [
    farmId,
    regionLabel,
    latitude,
    longitude,
    areaSqM,
    maxAmount,
    rangeMin,
    rangeMax,
    language,
    avgTemp,
    waterAvailability,
    enabled,
  ]);

  return { data, loading, error } as const;
}
