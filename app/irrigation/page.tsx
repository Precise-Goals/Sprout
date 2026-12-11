"use client";
import { useMemo, useState } from "react";
import { CalendarClock, CloudRain, Droplets, Layers, Sun, Waves } from "lucide-react";
import AuthGate from "@components/AuthGate";
import PlaceAutocomplete from "@components/PlaceAutocomplete";
import Botanical from "@components/ui/Botanical";
import Tile, { Skeleton, TileLabel } from "@components/ui/Tile";
import { useFarm } from "@/contexts/FarmContext";
import { usePolygonData } from "@/hooks/usePolygonData";
import { computeIrrigation } from "@/lib/irrigation";

const CROPS = ["Corn", "Wheat", "Rice", "Soybean", "Barley", "Sorghum"];

export default function IrrigationPage() {
  return (
    <AuthGate what="your irrigation plan">
      <Irrigation />
    </AuthGate>
  );
}

function Irrigation() {
  const { farmId, location } = useFarm();
  const [crop, setCrop] = useState("Corn");

  const { weather, soil, agro, loading } = usePolygonData({
    farmId,
    latitude: location?.latitude,
    longitude: location?.longitude,
    enabled: !!location,
  });

  const plan = useMemo(
    () => computeIrrigation(crop, weather ?? undefined, soil ? { texture: soil.texture } : undefined),
    [crop, weather, soil]
  );

  const moisture: number | null = agro?.moisturePercent ?? null;
  const ready = !!weather && !loading;
  const verdict =
    moisture != null && moisture >= 30
      ? { title: "Hold off", body: "The topsoil is already moist. Check again in a couple of days." }
      : plan.eventsPerWeek === 0
        ? { title: "Rain has it covered", body: "Forecast rain meets this week's crop demand." }
        : { title: `Water in ${plan.daysToDepletion} day${plan.daysToDepletion > 1 ? "s" : ""}`, body: `Apply about ${plan.depthPerEvent} mm on ${plan.nextDate.toLocaleDateString(undefined, { weekday: "long", month: "short", day: "numeric" })}.` };

  return (
    <div className="bento pt-2">
      <Tile tone="clay" leaf className="sm:col-span-6 lg:col-span-8 flex min-h-[280px] flex-col justify-between" i={0} aria-live="polite">
        <Botanical variant="leaf" size={340} className="-right-16 -bottom-20 text-cream !opacity-20" />
        <TileLabel icon={CalendarClock}>Irrigation · {crop}</TileLabel>
        {location && !ready ? (
          <div className="grid gap-3"><Skeleton className="h-16 w-2/3" /><Skeleton className="h-5 w-1/2" /></div>
        ) : !location ? (
          <h1 className="display text-5xl">Set your farm <em>location first.</em></h1>
        ) : (
          <div>
            <h1 className="display text-[clamp(2.75rem,7vw,5.5rem)]">{verdict.title}</h1>
            <p className="muted mt-3 max-w-[48ch] text-lg">{verdict.body}</p>
          </div>
        )}
      </Tile>

      <Tile tone="paper" className="sm:col-span-6 lg:col-span-4 !overflow-visible z-10" i={1}>
        <div className="field">
          <span className="field__label" id="crop-label">Crop</span>
          <div className="flex flex-wrap gap-2" role="group" aria-labelledby="crop-label">
            {CROPS.map((c) => (
              <button
                key={c}
                type="button"
                aria-pressed={crop === c}
                onClick={() => setCrop(c)}
                className={`btn !min-h-[40px] !px-4 ${crop === c ? "" : "btn--ghost"}`}
              >
                {c}
              </button>
            ))}
          </div>
        </div>
        <div className="mt-5">
          <PlaceAutocomplete label="Farm location" />
        </div>
      </Tile>

      <Metric i={2} tone="moss" icon={Waves} label="Sessions / week" value={ready ? String(plan.eventsPerWeek) : null} note={`${plan.weeklyNeed} mm net need`} />
      <Metric i={3} tone="sprout" icon={Droplets} label="Per session" value={ready ? String(plan.depthPerEvent) : null} unit="mm" note={`≈ ${(plan.depthPerEvent * 10).toLocaleString()} L per 1,000 m²`} />
      <Metric i={4} tone="pollen" icon={Sun} label="Crop water use" value={ready ? plan.etc.toFixed(1) : null} unit="mm/d" note={`ET₀ ${plan.et0.toFixed(1)} × Kc ${plan.kc.toFixed(2)}`} />
      <Metric i={5} tone="bloom" icon={CloudRain} label="Forecast rain" value={ready ? plan.forecastRain.toFixed(1) : null} unit="mm" note={`next ${Math.round(plan.forecastDays)} days`} />

      <Tile tone="cream" className="sm:col-span-6 lg:col-span-12" i={6}>
        <TileLabel icon={Layers}>How this was worked out</TileLabel>
        <dl className="mt-5 grid gap-4 text-sm sm:grid-cols-2 lg:grid-cols-4">
          <div><dt className="muted">Soil texture</dt><dd className="mt-1 font-semibold capitalize">{soil?.texture || "Assumed loam"}</dd></div>
          <div><dt className="muted">Readily available water</dt><dd className="mt-1 font-semibold">{Math.round(plan.raw)} mm in the root zone</dd></div>
          <div><dt className="muted">Soil moisture (satellite)</dt><dd className="mt-1 font-semibold">{moisture != null ? `${moisture.toFixed(0)}%` : "No reading"}</dd></div>
          <div><dt className="muted">Average temperature</dt><dd className="mt-1 font-semibold">{plan.avgTemp != null ? `${plan.avgTemp.toFixed(1)} °C` : "—"}</dd></div>
        </dl>
        <p className="muted mt-5 text-sm">
          A rule-of-thumb plan using FAO-56 crop coefficients. Treat it as a starting point and adjust to what you see in the field.
        </p>
      </Tile>
    </div>
  );
}

function Metric({
  i,
  tone,
  icon,
  label,
  value,
  unit,
  note,
}: {
  i: number;
  tone: "moss" | "sprout" | "pollen" | "bloom";
  icon: React.ComponentType<{ size?: number; strokeWidth?: number; "aria-hidden"?: boolean }>;
  label: string;
  value: string | null;
  unit?: string;
  note: string;
}) {
  return (
    <Tile tone={tone} className="sm:col-span-3 lg:col-span-3 flex min-h-[180px] flex-col justify-between" i={i}>
      <TileLabel icon={icon}>{label}</TileLabel>
      {value == null ? (
        <div className="grid gap-2"><Skeleton className="h-10 w-20" /><Skeleton className="h-3 w-2/3" /></div>
      ) : (
        <div>
          <p className="stat">{value}{unit && <small>{unit}</small>}</p>
          <p className="muted mt-2 text-sm">{note}</p>
        </div>
      )}
    </Tile>
  );
}
