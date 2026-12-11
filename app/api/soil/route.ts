import { NextResponse } from "next/server";

// Simple in-memory LRU cache with TTL
type SoilResponse = {
  ph: number | null;
  organicCarbon: number | null; // percent
  clay: number | null; // percent
  silt: number | null; // percent
  sand: number | null; // percent
  bulkDensity: number | null; // g/cm3
};

type CacheValue = {
  data: SoilResponse;
  expiresAt: number;
};

const soilCache = new Map<string, CacheValue>();
const TTL_MS = 10 * 60 * 1000; // 10 minutes
const MAX_ENTRIES = 500;

function lruGet(key: string): CacheValue | undefined {
  const value = soilCache.get(key);
  if (!value) return undefined;
  if (Date.now() > value.expiresAt) {
    soilCache.delete(key);
    return undefined;
  }
  soilCache.delete(key);
  soilCache.set(key, value);
  return value;
}

function lruSet(key: string, value: CacheValue) {
  if (soilCache.has(key)) soilCache.delete(key);
  soilCache.set(key, value);
  if (soilCache.size > MAX_ENTRIES) {
    const oldestKey = soilCache.keys().next().value as string | undefined;
    if (oldestKey) soilCache.delete(oldestKey);
  }
}

// Normalize helper: convert g/kg to % if value seems high; clamp precision
function toPercent(value: number | null | undefined): number | null {
  if (value == null || !isFinite(value)) return null;
  if (value > 100) return Number((value / 10).toFixed(2)); // assume g/kg => %
  return Number(value.toFixed(2));
}

// Normalize bulk density: kg/m3 -> g/cm3
function toBulkDensityGPerCm3(value: number | null | undefined): number | null {
  if (value == null || !isFinite(value)) return null;
  return Number((value / 1000).toFixed(3));
}

// Build a 500 m circle polygon around a center for visualization
function createCircle500m(latitude: number, longitude: number) {
  const R = 6371000;
  const radiusMeters = 500;
  const numPoints = 48;
  const d = radiusMeters / R;
  const latRad = (latitude * Math.PI) / 180;
  const lonRad = (longitude * Math.PI) / 180;
  const latlng: Array<{ latitude: number; longitude: number }> = [];
  for (let i = 0; i < numPoints; i++) {
    const brng = (2 * Math.PI * i) / numPoints;
    const lat2 = Math.asin(
      Math.sin(latRad) * Math.cos(d) +
        Math.cos(latRad) * Math.sin(d) * Math.cos(brng)
    );
    const lon2 =
      lonRad +
      Math.atan2(
        Math.sin(brng) * Math.sin(d) * Math.cos(latRad),
        Math.cos(d) - Math.sin(latRad) * Math.sin(lat2)
      );
    const latDeg = (lat2 * 180) / Math.PI;
    const lonDeg = (lon2 * 180) / Math.PI;
    latlng.push({ latitude: latDeg, longitude: lonDeg });
  }
  return latlng;
}

type DepthLabel =
  | "0-5cm"
  | "5-15cm"
  | "15-30cm"
  | "30-60cm"
  | "60-100cm"
  | "100-200cm";

const DEPTHS: DepthLabel[] = [
  "0-5cm",
  "5-15cm",
  "15-30cm",
  "30-60cm",
  "60-100cm",
  "100-200cm",
];

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const latitude = searchParams.get("latitude");
    const longitude = searchParams.get("longitude");

    if (!latitude || !longitude) {
      return NextResponse.json(
        { error: "latitude and longitude are required" },
        { status: 400 }
      );
    }

    const lat = Number(latitude);
    const lon = Number(longitude);
    if (
      !isFinite(lat) ||
      !isFinite(lon) ||
      lat < -90 ||
      lat > 90 ||
      lon < -180 ||
      lon > 180
    ) {
      return NextResponse.json(
        { error: "Invalid latitude or longitude values" },
        { status: 400 }
      );
    }

    // Cache key with rounding to prevent duplicate nearby lookups
    const rlat = Number(lat.toFixed(4));
    const rlon = Number(lon.toFixed(4));
    const cacheKey = `${rlat},${rlon}`;

    const cached = lruGet(cacheKey);
    if (cached) {
      return NextResponse.json({
        ...cached.data,
        provider: "soilgrids",
        cached: true,
        location: { latitude: rlat, longitude: rlon },
        polygon: createCircle500m(rlat, rlon),
      });
    }

    // Build SoilGrids query (single batch request supports multiple properties)
    const base = `https://rest.isric.org/soilgrids/v2.0/properties/query`;
    const params = new URLSearchParams();
    params.set("lat", String(rlat));
    params.set("lon", String(rlon));
    for (const p of ["phh2o", "sand", "silt", "clay", "bdod", "soc"]) {
      params.append("property", p);
    }
    for (const d of DEPTHS) params.append("depth", d);
    params.set("value", "mean");

    // Parallelizable structure (single provider for now)
    const [soilRes] = await Promise.all([
      fetch(`${base}?${params.toString()}`, {
        headers: { Accept: "application/json" },
        cache: "no-store",
      }),
    ]);

    if (!soilRes.ok) {
      console.error(
        "SoilGrids request failed:",
        soilRes.status,
        soilRes.statusText
      );
      const safe: SoilResponse = {
        ph: null,
        organicCarbon: null,
        clay: null,
        silt: null,
        sand: null,
        bulkDensity: null,
      };
      return NextResponse.json(
        {
          ...safe,
          provider: "soilgrids",
          cached: false,
          location: { latitude: rlat, longitude: rlon },
          polygon: createCircle500m(rlat, rlon),
        },
        { status: 200 }
      );
    }

    const json = await soilRes.json();
    const layers = Array.isArray(json?.properties?.layers)
      ? json.properties.layers
      : [];

    function readMeansByDepth(name: string): Record<DepthLabel, number | null> {
      const layer = layers.find((l: any) => l?.name === name);
      const result: Record<DepthLabel, number | null> = {
        "0-5cm": null,
        "5-15cm": null,
        "15-30cm": null,
        "30-60cm": null,
        "60-100cm": null,
        "100-200cm": null,
      };
      const depths = Array.isArray(layer?.depths) ? layer.depths : [];
      for (const d of depths) {
        const label = DEPTHS.find((x) => x === d?.label) as
          | DepthLabel
          | undefined;
        const mean = d?.values?.mean;
        if (label && typeof mean === "number" && isFinite(mean)) {
          result[label] = mean;
        }
      }
      return result;
    }

    const phByDepth = readMeansByDepth("phh2o");
    const sandByDepth = readMeansByDepth("sand");
    const siltByDepth = readMeansByDepth("silt");
    const clayByDepth = readMeansByDepth("clay");
    const bdodByDepth = readMeansByDepth("bdod");
    const socByDepth = readMeansByDepth("soc");

    // Use top layer 0-5cm and normalize/limit fields
    const payload: SoilResponse = {
      ph: phByDepth["0-5cm"] ?? null,
      organicCarbon: toPercent(socByDepth["0-5cm"]),
      clay: toPercent(clayByDepth["0-5cm"]),
      silt: toPercent(siltByDepth["0-5cm"]),
      sand: toPercent(sandByDepth["0-5cm"]),
      bulkDensity: toBulkDensityGPerCm3(bdodByDepth["0-5cm"]),
    };

    lruSet(cacheKey, { data: payload, expiresAt: Date.now() + TTL_MS });

    return NextResponse.json({
      ...payload,
      provider: "soilgrids",
      cached: false,
      location: { latitude: rlat, longitude: rlon },
      polygon: createCircle500m(rlat, rlon),
    });
  } catch (error) {
    console.error("/api/soil unexpected error:", error);
    const safe: SoilResponse = {
      ph: null,
      organicCarbon: null,
      clay: null,
      silt: null,
      sand: null,
      bulkDensity: null,
    };
    return NextResponse.json(safe, { status: 200 });
  }
}
