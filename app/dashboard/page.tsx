"use client";
import { useMemo } from "react";
import {
  CloudRain,
  Droplets,
  Gauge,
  Layers,
  Leaf,
  MapPin,
  Ruler,
  Sprout,
  Thermometer,
  Wind,
} from "lucide-react";
import AuthGate from "@components/AuthGate";
import FarmMap from "@components/FarmMap";
import PlaceAutocomplete from "@components/PlaceAutocomplete";
import Botanical from "@components/ui/Botanical";
import Tile, { Skeleton, TileLabel } from "@components/ui/Tile";
import { useAuth } from "@hooks/useAuth";
import { useFarm } from "@/contexts/FarmContext";
import { usePolygonData } from "@/hooks/usePolygonData";
import { computePolygonAreaSqM, formatHectares } from "@/utils/areaSummary";
import { phNote } from "@/lib/soil";
import Link from "next/link";

function ndviNote(v?: number | null) {
  if (v == null) return "Waiting for a satellite pass";
  if (v < 0.2) return "Bare soil or sparse cover";
  if (v < 0.4) return "Light vegetation";
  if (v < 0.6) return "Healthy, growing crop";
  return "Dense, vigorous canopy";
}

function moistureNote(v?: number | null) {
  if (v == null) return "No reading yet";
  if (v < 15) return "Dry — irrigation likely needed";
  if (v < 30) return "Adequate";
  return "Moist — hold irrigation";
}

function fmt(v: unknown, digits = 1) {
  return typeof v === "number" && Number.isFinite(v) ? v.toFixed(digits) : "—";
}

export default function DashboardPage() {
  return (
    <AuthGate what="your field">
      <Dashboard />
    </AuthGate>
  );
}

function Dashboard() {
  const { user } = useAuth();
  const { farmId, location, geoError, placeLabel, locating } = useFarm();

  const { polygon, agro, soil, weather, crops, loading } = usePolygonData({
    farmId,
    latitude: location?.latitude,
    longitude: location?.longitude,
    enabled: !!location,
  });

  const area = useMemo(
    () => (polygon?.length ? formatHectares(computePolygonAreaSqM(polygon)) : "—"),
    [polygon]
  );

  // next 24 hours of hourly temperature from "now"
  const next24 = useMemo(() => {
    const times: string[] = weather?.hourly?.time || [];
    const temps: number[] = weather?.hourly?.temperature_2m || [];
    const rain: number[] = weather?.hourly?.precipitation || [];
    if (!times.length) return null;
    const now = Date.now();
    let start = times.findIndex((t) => new Date(t).getTime() >= now - 3600_000);
    if (start < 0) start = 0;
    const t = temps.slice(start, start + 24);
    const r = rain.slice(start, start + 24);
    return {
      temps: t,
      min: Math.min(...t),
      max: Math.max(...t),
      rain: r.reduce((a, b) => a + (b || 0), 0),
      hours: times.slice(start, start + 24),
    };
  }, [weather]);

  const busy = loading || (!agro && !soil && !weather && !!location);
  const ndvi: number | null = agro?.ndvi?.value ?? null;
  const [sand, silt, clay] = [soil?.sand, soil?.silt, soil?.clay];
  const hasComposition = [sand, silt, clay].every((v) => typeof v === "number");

  return (
    <div className="bento pt-2">
      {/* greeting */}
      <Tile tone="cream" leaf className="sm:col-span-6 lg:col-span-8 flex flex-col justify-between min-h-[220px]" i={0}>
        <Botanical variant="fern" size={300} className="-right-10 -bottom-20 text-fern !opacity-25" />
        <TileLabel icon={MapPin}>{placeLabel || (location ? `${location.latitude.toFixed(3)}, ${location.longitude.toFixed(3)}` : "No location yet")}</TileLabel>
        <h1 className="display mt-8 text-[clamp(2.5rem,6vw,4.5rem)]">
          Welcome, <em>{user?.name?.split(" ")[0] || "farmer"}</em>
        </h1>
        <p className="muted mt-2">
          {location ? "Here's how your field looks today." : "Set your farm location to start reading your field."}
        </p>
      </Tile>

      {/* location */}
      <Tile tone="sprout" className="sm:col-span-6 lg:col-span-4 !overflow-visible z-10" i={1}>
        <PlaceAutocomplete label="Change farm location" />
        {geoError && !location && <p className="mt-3 text-sm">{geoError}</p>}
        {locating && <p className="mt-3 text-sm">Finding your location…</p>}
        <p className="mt-4 text-sm opacity-75">
          We read a 500 m radius around this point. Draw your own boundary on the map with the polygon tool.
        </p>
      </Tile>

      {/* map */}
      <Tile className="sm:col-span-6 lg:col-span-8 lg:row-span-2 !p-3 md:!p-3" i={2} aria-label="Farm map">
        {location ? (
          <FarmMap polygon={polygon} soil={soil} height="min(62vh, 520px)" />
        ) : (
          <div className="grid h-[360px] place-items-center rounded-[20px] bg-paper text-center">
            <div>
              <MapPin size={28} strokeWidth={1.5} className="mx-auto" aria-hidden />
              <p className="mt-3 font-semibold">Your map appears here</p>
              <p className="muted text-sm">Search for your farm above, or use your current location.</p>
            </div>
          </div>
        )}
      </Tile>

      {/* stats 2×2 */}
      <StatTile i={3} tone="moss" icon={Leaf} label="NDVI" value={fmt(ndvi, 2)} note={ndviNote(ndvi)} busy={busy} />
      <StatTile i={4} tone="clay" icon={Droplets} label="Soil moisture" value={fmt(agro?.moisturePercent, 0)} unit="%" note={moistureNote(agro?.moisturePercent)} busy={busy} />
      <StatTile i={5} tone="pollen" icon={Thermometer} label="Surface temp" value={fmt(agro?.surfaceTempC)} unit="°C" note={agro?.temp10C != null ? `${fmt(agro.temp10C)} °C at 10 cm` : "Topsoil reading"} busy={busy} />
      <StatTile i={6} tone="paper" icon={Ruler} label="Field area" value={area.replace(" ha", "")} unit="ha" note="Monitored boundary" busy={false} />

      {/* weather */}
      <Tile tone="ink" className="sm:col-span-6 lg:col-span-7" i={7} aria-busy={busy}>
        <Botanical variant="leaf" size={240} className="-right-12 -bottom-16 text-sprout !opacity-15" />
        <div className="flex flex-wrap items-start justify-between gap-4">
          <TileLabel icon={CloudRain}>Next 24 hours</TileLabel>
          <span className="muted text-sm">Open-Meteo</span>
        </div>
        {busy && !weather ? (
          <div className="mt-6 grid gap-3"><Skeleton className="h-12 w-40" /><Skeleton className="h-20 w-full" /></div>
        ) : next24 ? (
          <>
            <div className="mt-5 flex flex-wrap items-end gap-x-8 gap-y-3">
              <p className="stat">
                {fmt(weather?.current?.temperature_2m ?? next24.temps[0], 0)}
                <small>°C now</small>
              </p>
              <dl className="flex flex-wrap gap-x-6 gap-y-1 text-sm">
                <div className="flex items-center gap-1.5"><dt className="sr-only">Range</dt><Gauge size={16} strokeWidth={1.75} aria-hidden /><dd>{fmt(next24.min, 0)}° – {fmt(next24.max, 0)}°</dd></div>
                <div className="flex items-center gap-1.5"><dt className="sr-only">Rain</dt><CloudRain size={16} strokeWidth={1.75} aria-hidden /><dd>{fmt(next24.rain)} mm rain</dd></div>
                {weather?.current?.wind_speed_10m != null && (
                  <div className="flex items-center gap-1.5"><dt className="sr-only">Wind</dt><Wind size={16} strokeWidth={1.75} aria-hidden /><dd>{fmt(weather.current.wind_speed_10m, 0)} km/h</dd></div>
                )}
              </dl>
            </div>
            <TempStrip temps={next24.temps} hours={next24.hours} min={next24.min} max={next24.max} />
          </>
        ) : (
          <p className="muted mt-6">Forecast unavailable right now. It refreshes when you reload.</p>
        )}
      </Tile>

      {/* soil */}
      <Tile tone="bloom" className="sm:col-span-6 lg:col-span-5" i={8} aria-busy={busy}>
        <Botanical variant="sprout" size={220} className="-right-8 -bottom-10" />
        <TileLabel icon={Layers}>Topsoil · 0–5 cm</TileLabel>
        {busy && !soil ? (
          <div className="mt-6 grid gap-3"><Skeleton className="h-12 w-28" /><Skeleton className="h-4 w-full" /></div>
        ) : (
          <>
            <div className="mt-5 flex items-end gap-6">
              <p className="stat">{fmt(soil?.ph)}<small>pH</small></p>
              <p className="pb-1 text-sm font-semibold capitalize">{soil?.texture || "Texture unknown"}</p>
            </div>
            <p className="mt-1 text-sm opacity-75">{phNote(soil?.ph)} · Organic carbon {fmt(soil?.organicCarbon)}%</p>
            {hasComposition && (
              <div className="mt-5">
                <div className="flex h-3 overflow-hidden rounded-full" role="img" aria-label={`Sand ${fmt(sand, 0)}%, silt ${fmt(silt, 0)}%, clay ${fmt(clay, 0)}%`}>
                  <span style={{ width: `${sand}%` }} className="bg-pollen" />
                  <span style={{ width: `${silt}%` }} className="bg-bark/60" />
                  <span style={{ width: `${clay}%` }} className="bg-clay" />
                </div>
                <div className="mt-2 flex justify-between text-xs font-medium">
                  <span>Sand {fmt(sand, 0)}%</span><span>Silt {fmt(silt, 0)}%</span><span>Clay {fmt(clay, 0)}%</span>
                </div>
              </div>
            )}
          </>
        )}
      </Tile>

      {/* crops */}
      <Tile tone="paper" className="sm:col-span-6 lg:col-span-12" i={9}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <TileLabel icon={Sprout}>Best fits for this field</TileLabel>
          <Link href="/crops" className="btn btn--ghost !min-h-[40px]">Open recommender</Link>
        </div>
        {busy && !crops?.length ? (
          <div className="mt-5 grid gap-3 sm:grid-cols-3"><Skeleton className="h-24" /><Skeleton className="h-24" /><Skeleton className="h-24" /></div>
        ) : crops?.length ? (
          <ol className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {crops.slice(0, 5).map((c: { key: string; crop: string; score: number; hints?: { water?: string } }, idx: number) => (
              <li key={c.key} className="rounded-[20px] border border-[var(--line)] bg-cream p-4">
                <div className="flex items-baseline justify-between">
                  <span className="display text-2xl">{c.crop}</span>
                  <span className="eyebrow muted">#{idx + 1}</span>
                </div>
                <div className="meter mt-3"><span style={{ width: `${c.score}%` }} /></div>
                <p className="muted mt-2 text-sm">Fit {c.score}/100 · {c.hints?.water} water</p>
              </li>
            ))}
          </ol>
        ) : (
          <p className="muted mt-4">Recommendations appear once your field data loads.</p>
        )}
      </Tile>
    </div>
  );
}

function StatTile({
  i,
  tone,
  icon,
  label,
  value,
  unit,
  note,
  busy,
}: {
  i: number;
  tone: "moss" | "clay" | "pollen" | "paper";
  icon: React.ComponentType<{ size?: number; strokeWidth?: number; "aria-hidden"?: boolean }>;
  label: string;
  value: string;
  unit?: string;
  note: string;
  busy: boolean;
}) {
  return (
    <Tile tone={tone} className="sm:col-span-3 lg:col-span-2 flex min-h-[180px] flex-col justify-between" i={i} aria-busy={busy}>
      <TileLabel icon={icon}>{label}</TileLabel>
      {busy ? (
        <div className="grid gap-2"><Skeleton className="h-10 w-20" /><Skeleton className="h-3 w-full" /></div>
      ) : (
        <div>
          <p className="stat">
            {value}
            {unit && value !== "—" && <small>{unit}</small>}
          </p>
          <p className="muted mt-2 text-sm leading-snug">{note}</p>
        </div>
      )}
    </Tile>
  );
}

function TempStrip({
  temps,
  hours,
  min,
  max,
}: {
  temps: number[];
  hours: string[];
  min: number;
  max: number;
}) {
  const span = Math.max(1, max - min);
  return (
    <figure className="mt-6">
      <div
        className="flex h-20 items-end gap-[3px]"
        role="img"
        aria-label={`Hourly temperature from ${min.toFixed(0)} to ${max.toFixed(0)} degrees over the next 24 hours`}
      >
        {temps.map((t, idx) => (
          <span
            key={idx}
            title={`${new Date(hours[idx]).getHours()}:00 · ${t.toFixed(1)}°C`}
            className="flex-1 rounded-t-[4px] bg-sprout"
            style={{ height: `${20 + ((t - min) / span) * 80}%`, opacity: 0.55 + ((t - min) / span) * 0.45 }}
          />
        ))}
      </div>
      <figcaption className="muted mt-2 flex justify-between text-xs">
        <span>Now</span>
        <span>+12 h</span>
        <span>+24 h</span>
      </figcaption>
    </figure>
  );
}
