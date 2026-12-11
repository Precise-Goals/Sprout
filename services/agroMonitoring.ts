import { cached, coordKey } from "@/lib/apiCache";

export type LatLng = { latitude: number; longitude: number };
export type FarmPolygon = Array<LatLng>;

const AGRO_API = "/api/agro"; // server route already proxies soil & ndvi
const WEATHER_API = "/api/weather";
const SOIL_API = "/api/soil";
const CROPS_API = "/api/crops";

// How long each kind of data stays fresh in the client cache.
const TTL = {
  agro: 30 * 60 * 1000, // satellite/soil moisture updates a few times a day
  soil: 24 * 60 * 60 * 1000, // soil composition is effectively static
  weather: 15 * 60 * 1000,
  crops: 30 * 60 * 1000,
};

type Point = { farmId: string; latitude: number; longitude: number };

async function getJson(url: string, what: string) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Failed to fetch ${what}`);
  return res.json();
}

function pointQuery(p: Point, extra: Record<string, string> = {}) {
  return new URLSearchParams({
    farmId: p.farmId,
    latitude: String(p.latitude),
    longitude: String(p.longitude),
    ...extra,
  }).toString();
}

export function fetchAgro(params: Point & { polyId?: string }) {
  const key = `agro:${params.farmId}:${coordKey(params.latitude, params.longitude)}:${params.polyId ?? ""}`;
  return cached(
    key,
    () =>
      getJson(
        `${AGRO_API}?${pointQuery(params, params.polyId ? { polyId: params.polyId } : {})}`,
        "agro"
      ),
    TTL.agro
  );
}

export function fetchWeather(params: Point) {
  const key = `weather:${coordKey(params.latitude, params.longitude)}`;
  return cached(key, () => getJson(`${WEATHER_API}?${pointQuery(params)}`, "weather"), TTL.weather);
}

export function fetchSoil(params: Point) {
  const key = `soil:${coordKey(params.latitude, params.longitude)}`;
  return cached(key, () => getJson(`${SOIL_API}?${pointQuery(params)}`, "soil"), TTL.soil);
}

export function fetchCropRecs(params: {
  farmId: string;
  latitude: number;
  longitude: number;
  waterAvailability?: "low" | "medium" | "high";
  history?: Array<{ crop: string; year?: number }>;
  maxCostIndex?: number;
  maxAmount?: number | null;
  affordableRange?: [number, number] | null;
  language?: string;
  avgTemp?: number;
}) {
  const body = JSON.stringify({
    farmId: params.farmId,
    location: { latitude: params.latitude, longitude: params.longitude },
    waterAvailability: params.waterAvailability,
    history: params.history || [],
    affordability: {
      maxCostIndex: params.maxCostIndex ?? 3,
      maxAmount: params.maxAmount ?? undefined,
      range: params.affordableRange ?? undefined,
    },
    language: params.language || "en",
    avgTemp: params.avgTemp != null ? Math.round(params.avgTemp) : undefined,
  });
  return cached(
    `crops:${body}`,
    async () => {
      const res = await fetch(CROPS_API, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body,
      });
      if (!res.ok) throw new Error("Failed to fetch crop recommendations");
      return res.json();
    },
    TTL.crops
  );
}

// Utility to create a rough circle polygon (~1km radius) around a center
export function createCirclePolygon(
  center: LatLng,
  radiusMeters = 500,
  numPoints = 48
) {
  const R = 6371000; // Earth radius
  const d = radiusMeters / R;
  const lat = (center.latitude * Math.PI) / 180;
  const lon = (center.longitude * Math.PI) / 180;
  const points = [] as Array<{ latitude: number; longitude: number }>;
  for (let i = 0; i < numPoints; i++) {
    const brng = (2 * Math.PI * i) / numPoints;
    const lat2 = Math.asin(
      Math.sin(lat) * Math.cos(d) + Math.cos(lat) * Math.sin(d) * Math.cos(brng)
    );
    const lon2 =
      lon +
      Math.atan2(
        Math.sin(brng) * Math.sin(d) * Math.cos(lat),
        Math.cos(d) - Math.sin(lat) * Math.sin(lat2)
      );
    points.push({
      latitude: (lat2 * 180) / Math.PI,
      longitude: (lon2 * 180) / Math.PI,
    });
  }
  return points;
}

export function getFarmPolygon(
  center: LatLng,
  radiusMeters = 500,
  numPoints = 48
): FarmPolygon {
  return createCirclePolygon(center, radiusMeters, numPoints);
}
