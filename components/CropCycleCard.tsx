"use client";
import { useMemo } from "react";
import { CalendarRange } from "lucide-react";
import Tile, { TileLabel } from "@components/ui/Tile";
import Botanical from "@components/ui/Botanical";

type WeatherData = {
  hourly?: { time?: string[]; temperature_2m?: number[] };
};

type SoilData = {
  ph?: number | null;
  organicMatter?: number | null; // %
  texture?: string | null;
};

type Props = {
  crop: string;
  weather?: WeatherData;
  soil?: SoilData;
  plantingWindowStart?: string; // ISO date
  className?: string;
};

function average(numbers: number[] = []): number | null {
  const filtered = numbers.filter((n) => Number.isFinite(n));
  if (!filtered.length) return null;
  return filtered.reduce((a, b) => a + b, 0) / filtered.length;
}

function addDays(date: Date, days: number): Date {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  return d;
}

function format(date: Date): string {
  return date.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

function estimateDaysToMaturity(
  crop: string,
  avgTemp: number | null,
  soil?: SoilData
): number {
  const baseByCrop: Record<string, number> = {
    corn: 110,
    maize: 110,
    wheat: 120,
    rice: 135,
    soybean: 105,
    barley: 95,
  };
  let days = baseByCrop[crop.toLowerCase()] ?? 100;

  if (avgTemp != null) {
    if (avgTemp >= 18 && avgTemp <= 25) days *= 0.9;
    else if (avgTemp < 10) days *= 1.2;
    else if (avgTemp > 30) days *= 1.1;
  }

  if (soil) {
    if (soil.organicMatter != null && soil.organicMatter > 4) days *= 0.95;
    if (soil.ph != null && (soil.ph < 5.5 || soil.ph > 7.5)) days *= 1.05;
  }

  return Math.max(60, Math.round(days));
}

function buildCalendarTicks(
  start: Date,
  end: Date
): { label: string; left: string }[] {
  const ticks: { label: string; left: string }[] = [];
  const total = end.getTime() - start.getTime();
  if (total <= 0) return ticks;
  const temp = new Date(start);
  temp.setDate(1);
  temp.setMonth(temp.getMonth() + 1);
  temp.setHours(0, 0, 0, 0);
  while (temp < end) {
    const left = ((temp.getTime() - start.getTime()) / total) * 100;
    ticks.push({
      label: temp.toLocaleDateString(undefined, { month: "short" }),
      left: `${left}%`,
    });
    temp.setMonth(temp.getMonth() + 1);
  }
  return ticks;
}

export default function CropCycleCard({
  crop,
  weather,
  soil,
  plantingWindowStart,
  className,
}: Props) {
  const avgTemp = useMemo(
    () => average(weather?.hourly?.temperature_2m || []),
    [weather]
  );
  const start = useMemo(
    () => new Date(plantingWindowStart || new Date()),
    [plantingWindowStart]
  );
  const days = useMemo(
    () => estimateDaysToMaturity(crop, avgTemp, soil),
    [crop, avgTemp, soil]
  );
  const end = useMemo(() => addDays(start, days), [start, days]);
  const ticks = useMemo(() => buildCalendarTicks(start, end), [start, end]);

  const today = Date.now();
  const progress = Math.min(
    100,
    Math.max(0, ((today - start.getTime()) / (end.getTime() - start.getTime())) * 100)
  );
  const phases = [
    { label: "Plant", date: start, at: 0 },
    { label: "Establish", date: addDays(start, Math.round(days * 0.2)), at: 20 },
    { label: "Mid-season", date: addDays(start, Math.round(days / 2)), at: 50 },
    { label: "Ripen", date: addDays(start, Math.round(days * 0.85)), at: 85 },
    { label: "Harvest", date: end, at: 100 },
  ];

  return (
    <Tile tone="ink" className={className} i={10} aria-label={`${crop} crop cycle`}>
      <Botanical variant="wheat" size={260} className="-right-8 -top-10 text-sprout !opacity-15" />
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <TileLabel icon={CalendarRange}>Crop cycle · if planted today</TileLabel>
          <h2 className="display mt-3 text-4xl lg:text-5xl">
            {crop}, <em>~{days} days</em>
          </h2>
        </div>
        <dl className="flex flex-wrap gap-x-8 gap-y-2 text-sm">
          <div>
            <dt className="muted">Avg temp</dt>
            <dd className="font-semibold">{avgTemp != null ? `${avgTemp.toFixed(1)} °C` : "—"}</dd>
          </div>
          <div>
            <dt className="muted">Soil pH</dt>
            <dd className="font-semibold">{soil?.ph ?? "—"}</dd>
          </div>
          <div>
            <dt className="muted">Harvest</dt>
            <dd className="font-semibold">{format(end)}</dd>
          </div>
        </dl>
      </div>

      <div className="relative mt-10 mb-2">
        <div className="h-2 rounded-full bg-white/15">
          <div className="h-full rounded-full bg-sprout" style={{ width: `${Math.max(progress, 1.5)}%` }} />
        </div>
        {ticks.map((t, idx) => (
          <span
            key={idx}
            aria-hidden
            className="absolute -top-6 -translate-x-1/2 text-[11px] uppercase tracking-wider opacity-50"
            style={{ left: t.left }}
          >
            {t.label}
          </span>
        ))}
      </div>
      <ol className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-5">
        {phases.map((p) => (
          <li key={p.label} className="rounded-[18px] border border-white/15 p-3">
            <div className="eyebrow muted">{p.label}</div>
            <div className="mt-1 font-semibold">{format(p.date)}</div>
          </li>
        ))}
      </ol>
    </Tile>
  );
}
