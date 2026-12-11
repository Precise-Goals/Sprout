type WeatherData = {
  hourly?: {
    time?: string[];
    temperature_2m?: number[];
    precipitation?: number[];
  };
};

type SoilData = {
  texture?: string | null; // sand, loam, clay
  organicMatter?: number | null;
  ph?: number | null;
};



function average(arr: number[] = []): number | null {
  const f = arr.filter((n) => Number.isFinite(n));
  if (!f.length) return null;
  return f.reduce((a, b) => a + b, 0) / f.length;
}

function sum(arr: number[] = []): number {
  return arr.filter((n) => Number.isFinite(n)).reduce((a, b) => a + b, 0);
}

function kcForCrop(crop: string): number {
  const map: Record<string, number> = {
    corn: 1.1,
    maize: 1.1,
    wheat: 1.0,
    rice: 1.05,
    soybean: 1.05,
    barley: 0.95,
    default: 0.95,
  };
  return map[crop.toLowerCase()] ?? map.default;
}

function rootingDepthForCrop(crop: string): number {
  const map: Record<string, number> = {
    corn: 0.6,
    maize: 0.6,
    wheat: 0.5,
    rice: 0.4,
    soybean: 0.5,
    barley: 0.5,
    default: 0.5,
  };
  return map[crop.toLowerCase()] ?? map.default; // meters
}

function tawByTexture(texture?: string | null): number {
  const t = (texture || "").toLowerCase();
  if (t.includes("sand")) return 80; // mm/m
  if (t.includes("clay")) return 140; // mm/m
  return 120; // loam-ish, mm/m
}

/**
 * FAO-56 style rule-of-thumb irrigation plan from forecast temperature,
 * forecast rain and soil texture. Heuristic — calibrate with local ET data.
 */
export function computeIrrigation(crop: string, weather?: WeatherData, soil?: SoilData) {
  const temps = weather?.hourly?.temperature_2m || [];
  const rains = weather?.hourly?.precipitation || [];
  const avgTemp = average(temps);
  const forecastRain = sum(rains);
  const forecastDays = Math.max(1, rains.length / 24);

  const et0 = avgTemp == null ? 4 : Math.max(2, Math.min(8, 0.1 * (avgTemp + 10)));
  const kc = kcForCrop(crop);
  const rd = rootingDepthForCrop(crop);
  const taw = tawByTexture(soil?.texture);
  const raw = 0.5 * taw * rd; // readily available water, mm
  const etc = et0 * kc; // crop ET, mm/day

  const depthPerEvent = Math.round(Math.max(10, Math.min(40, raw * 0.6)));
  const weeklyEt = etc * 7;
  const weeklyRain = (forecastRain / forecastDays) * 7 * 0.8; // 80% effective
  const weeklyNeed = Math.max(0, Math.round(weeklyEt - weeklyRain));
  const eventsPerWeek = weeklyNeed === 0 ? 0 : Math.max(1, Math.round(weeklyNeed / depthPerEvent));
  const daysToDepletion = Math.max(1, Math.round(raw / Math.max(1, etc)));
  const next = new Date();
  next.setDate(next.getDate() + daysToDepletion);

  return {
    avgTemp,
    forecastRain,
    forecastDays,
    et0,
    kc,
    etc,
    raw,
    taw,
    depthPerEvent,
    weeklyEt,
    weeklyNeed,
    eventsPerWeek,
    daysToDepletion,
    nextDate: next,
  };
}
