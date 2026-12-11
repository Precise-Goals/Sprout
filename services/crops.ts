export type CropRecommendation = {
  key: string;
  crop: string;
  score: number;
  hints?: { water?: string; notes?: string };
  localized?: { name?: string; notes?: string };
  estimatedCost?: number;
};

export async function fetchCropRecommendations(params: {
  farmId: string;
  regionLabel?: string | null;
  latitude: number;
  longitude: number;
  areaSqM?: number | null;
  maxAmount?: number | null;
  affordableRange?: [number, number] | null;
  language?: string;
  avgTemp?: number;
  waterAvailability?: "low" | "medium" | "high";
}) {
  const res = await fetch("/api/crops", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      farmId: params.farmId,
      location: { latitude: params.latitude, longitude: params.longitude },
      region: params.regionLabel || undefined,
      areaSqM: params.areaSqM ?? undefined,
      affordability: {
        maxAmount: params.maxAmount ?? undefined,
        range: params.affordableRange ?? undefined,
      },
      language: params.language || "en",
      avgTemp: params.avgTemp,
      waterAvailability: params.waterAvailability,
    }),
  });
  if (!res.ok) throw new Error("Failed to fetch crop recommendations");
  const json = await res.json();
  return (json?.recommendations || []) as CropRecommendation[];
}
