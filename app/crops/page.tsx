"use client";
import { useEffect, useMemo, useState } from "react";
import { Coins, Droplets, Languages, SlidersHorizontal, Sprout, Trophy } from "lucide-react";
import AuthGate from "@components/AuthGate";
import CropCycleCard from "@components/CropCycleCard";
import PlaceAutocomplete from "@components/PlaceAutocomplete";
import Botanical from "@components/ui/Botanical";
import Tile, { Skeleton, TileLabel } from "@components/ui/Tile";
import { useFarm } from "@/contexts/FarmContext";
import { useCrops } from "@/hooks/useCrops";
import { usePolygonData } from "@/hooks/usePolygonData";
import { computePolygonAreaSqM, formatHectares } from "@/utils/areaSummary";

const LANGS = [
  { code: "en", label: "English" },
  { code: "es", label: "Español" },
  { code: "fr", label: "Français" },
  { code: "hi", label: "हिन्दी" },
  { code: "sw", label: "Kiswahili" },
];

const COST_LEVELS = [
  { value: 1, label: "Low" },
  { value: 2, label: "Medium" },
  { value: 3, label: "High" },
];

const TONES = ["sprout", "pollen", "bloom", "cream", "cream", "cream"] as const;

export default function CropsPage() {
  return (
    <AuthGate what="crop recommendations">
      <Crops />
    </AuthGate>
  );
}

function Crops() {
  const { farmId, location, placeLabel } = useFarm();
  const [budget, setBudget] = useState("");
  const [maxCost, setMaxCost] = useState(3);
  const [language, setLanguage] = useState("en");

  const { polygon, weather, soil } = usePolygonData({
    farmId,
    latitude: location?.latitude,
    longitude: location?.longitude,
    enabled: !!location,
  });

  const areaSqM = useMemo(
    () => (polygon?.length ? computePolygonAreaSqM(polygon) : Math.PI * 500 * 500),
    [polygon]
  );

  const avgTemp = useMemo(() => {
    const t: number[] = weather?.hourly?.temperature_2m || [];
    return t.length ? Math.round((t.reduce((a, b) => a + b, 0) / t.length) * 10) / 10 : undefined;
  }, [weather]);

  // wait until typing pauses before asking for new recommendations
  const [debouncedBudget, setDebouncedBudget] = useState(budget);
  useEffect(() => {
    const t = setTimeout(() => setDebouncedBudget(budget), 400);
    return () => clearTimeout(t);
  }, [budget]);
  const budgetNum =
    debouncedBudget.trim() === "" ? null : Math.max(0, Number(debouncedBudget));

  const { data: crops, loading, error } = useCrops({
    farmId,
    regionLabel: placeLabel,
    latitude: location?.latitude,
    longitude: location?.longitude,
    areaSqM,
    maxAmount: budgetNum,
    affordableRange: [1, maxCost],
    language,
    avgTemp,
    waterAvailability: soil?.texture?.includes("sand") ? "low" : "medium",
    enabled: !!location,
  });

  const top = crops?.[0];

  return (
    <div className="bento pt-2">
      <Tile tone="moss" leaf className="sm:col-span-6 lg:col-span-7 flex min-h-[260px] flex-col justify-between" i={0}>
        <Botanical variant="sprout" size={340} className="-right-16 -bottom-16 text-sprout !opacity-20" />
        <TileLabel icon={Sprout}>Crop recommender</TileLabel>
        <div>
          <h1 className="display text-[clamp(2.5rem,6vw,4.75rem)]">
            What should <em>grow here?</em>
          </h1>
          <p className="muted mt-3 max-w-[52ch]">
            Ranked from your local temperature, soil texture, water and budget across{" "}
            {formatHectares(areaSqM)}
            {avgTemp != null ? ` · avg ${avgTemp} °C this week` : ""}.
          </p>
        </div>
      </Tile>

      <Tile tone="sprout" className="sm:col-span-6 lg:col-span-5 !overflow-visible z-10" i={1}>
        <PlaceAutocomplete label="Region" />
        {!location && <p className="mt-3 text-sm">Pick a place to get recommendations.</p>}
      </Tile>

      {/* filters */}
      <Tile tone="paper" as="section" className="sm:col-span-6 lg:col-span-4" i={2} aria-label="Filters">
        <TileLabel icon={SlidersHorizontal}>Filters</TileLabel>
        <div className="mt-5 grid gap-5">
          <div className="field">
            <label htmlFor="budget" className="field__label flex items-center gap-2">
              <Coins size={16} strokeWidth={1.75} aria-hidden /> Budget for this field
            </label>
            <input
              id="budget"
              type="number"
              inputMode="numeric"
              min={0}
              className="input"
              value={budget}
              onChange={(e) => setBudget(e.target.value)}
              aria-describedby="budget-hint"
            />
            <span id="budget-hint" className="field__hint">Total spend on seed, fertiliser and inputs. Leave empty for no limit.</span>
          </div>

          <fieldset className="field">
            <legend className="field__label mb-1.5">Highest input cost</legend>
            <div className="segmented" role="group" aria-label="Highest input cost">
              {COST_LEVELS.map((c) => (
                <button key={c.value} type="button" aria-pressed={maxCost === c.value} onClick={() => setMaxCost(c.value)}>
                  {c.label}
                </button>
              ))}
            </div>
          </fieldset>

          <div className="field">
            <label htmlFor="lang" className="field__label flex items-center gap-2">
              <Languages size={16} strokeWidth={1.75} aria-hidden /> Language
            </label>
            <select id="lang" className="select" value={language} onChange={(e) => setLanguage(e.target.value)}>
              {LANGS.map((l) => (
                <option key={l.code} value={l.code}>{l.label}</option>
              ))}
            </select>
          </div>
        </div>
      </Tile>

      {/* results */}
      <section className="sm:col-span-6 lg:col-span-8 grid gap-3 sm:grid-cols-2 content-start" aria-live="polite" aria-busy={loading}>
        {error && <p className="alert sm:col-span-2" role="alert">Couldn&apos;t load recommendations. Change a filter or reload to try again.</p>}
        {loading && !crops.length &&
          [0, 1, 2, 3].map((k) => (
            <Tile key={k} className="min-h-[150px]"><Skeleton className="h-8 w-1/2" /><Skeleton className="mt-4 h-3 w-full" /><Skeleton className="mt-2 h-3 w-2/3" /></Tile>
          ))}
        {!loading && !error && location && crops.length === 0 && (
          <Tile tone="cream" className="sm:col-span-2">
            <p className="display text-3xl">Nothing fits <em>these filters.</em></p>
            <p className="muted mt-2">Raise the budget or allow higher input costs.</p>
            <button type="button" className="btn mt-4" onClick={() => { setBudget(""); setMaxCost(3); }}>
              Reset filters
            </button>
          </Tile>
        )}
        {crops.map((r, idx) => (
          <Tile
            key={r.key}
            tone={TONES[idx] ?? "cream"}
            className={`${idx === 0 ? "sm:col-span-2" : ""} flex min-h-[160px] flex-col justify-between`}
            i={idx + 3}
          >
            {idx === 0 && <Botanical variant="wheat" size={220} className="-right-6 -bottom-10" />}
            <div className="flex items-start justify-between gap-3">
              <div>
                {idx === 0 && <TileLabel icon={Trophy}>Top pick</TileLabel>}
                <h2 className={`display ${idx === 0 ? "mt-3 text-5xl" : "text-3xl"}`}>{r.localized?.name || r.crop}</h2>
              </div>
              <p className="stat !text-[2rem]">{r.score}<small>/100</small></p>
            </div>
            <div className="mt-4">
              <div className="meter"><span style={{ width: `${r.score}%`, background: "var(--moss)" }} /></div>
              <p className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm opacity-80">
                <span className="inline-flex items-center gap-1.5"><Droplets size={14} strokeWidth={1.75} aria-hidden />{r.localized?.notes || r.hints?.water}</span>
                {r.estimatedCost != null && (
                  <span className="inline-flex items-center gap-1.5"><Coins size={14} strokeWidth={1.75} aria-hidden />~{r.estimatedCost.toLocaleString()} inputs</span>
                )}
              </p>
            </div>
          </Tile>
        ))}
      </section>

      {top && (
        <CropCycleCard
          crop={top.crop}
          weather={weather ?? undefined}
          soil={soil ? { ph: soil.ph, organicMatter: soil.organicCarbon != null ? soil.organicCarbon * 1.72 : null, texture: soil.texture } : undefined}
          className="sm:col-span-6 lg:col-span-12"
        />
      )}
    </div>
  );
}
