"use client";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { Loader2, LocateFixed, MapPin, Search, X } from "lucide-react";
import { useFarm } from "@/contexts/FarmContext";
import { cached } from "@/lib/apiCache";

export type PlaceSuggestion = {
  label: string;
  latitude: number;
  longitude: number;
  language?: string;
};

type Feature = {
  place_name?: string;
  text?: string;
  center?: [number, number];
  properties?: { name?: string };
};

const KEY = process.env.NEXT_PUBLIC_MAPTILER_KEY || "";

/**
 * Searches places with MapTiler geocoding and writes the chosen place into
 * the shared farm context. Keyboard: ↑/↓ to move, Enter to pick, Esc to close.
 */
export default function PlaceAutocomplete({
  label = "Farm location",
}: {
  label?: string;
}) {
  const { placeLabel, setPlaceLabel, setPlaceLanguage, setLocation } = useFarm();
  const [query, setQuery] = useState(placeLabel || "");
  const [suggestions, setSuggestions] = useState<PlaceSuggestion[]>([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [loading, setLoading] = useState(false);
  const [locating, setLocating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const skipNextSearch = useRef(false);
  const listId = useId();
  const inputId = useId();

  const lang = useMemo(() => {
    if (typeof navigator === "undefined") return "en";
    return (navigator.language || "en").split("-")[0];
  }, []);

  // keep the field in sync if another page changes the place
  useEffect(() => {
    if (placeLabel && placeLabel !== query) {
      skipNextSearch.current = true;
      setQuery(placeLabel);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [placeLabel]);

  useEffect(() => {
    if (skipNextSearch.current) {
      skipNextSearch.current = false;
      return;
    }
    const q = query.trim();
    abortRef.current?.abort();
    if (q.length < 2) {
      setSuggestions([]);
      setOpen(false);
      return;
    }
    if (!KEY) {
      setError("Place search needs a MapTiler key (NEXT_PUBLIC_MAPTILER_KEY).");
      setOpen(true);
      return;
    }
    const t = setTimeout(async () => {
      const ctrl = new AbortController();
      abortRef.current = ctrl;
      setLoading(true);
      setError(null);
      try {
        const json = await cached(
          `geocode:${lang}:${q.toLowerCase()}`,
          async () => {
            const res = await fetch(
              `https://api.maptiler.com/geocoding/${encodeURIComponent(q)}.json?key=${KEY}&language=${lang}&limit=6`,
              { signal: ctrl.signal }
            );
            if (!res.ok) throw new Error(String(res.status));
            return res.json();
          },
          24 * 60 * 60 * 1000
        );
        const feats: Feature[] = Array.isArray(json?.features) ? json.features : [];
        setSuggestions(
          feats
            .map((f) => ({
              label: f.place_name || f.text || f.properties?.name || "Unknown place",
              latitude: f.center?.[1] as number,
              longitude: f.center?.[0] as number,
              language: lang,
            }))
            .filter((p) => Number.isFinite(p.latitude) && Number.isFinite(p.longitude))
        );
        setActive(-1);
        setOpen(true);
      } catch (e) {
        if ((e as Error).name === "AbortError") return;
        setError("Couldn't load places. Check your connection and keep typing to retry.");
        setOpen(true);
      } finally {
        setLoading(false);
      }
    }, 250);
    return () => clearTimeout(t);
  }, [query, lang]);

  function choose(p: PlaceSuggestion) {
    skipNextSearch.current = true;
    setQuery(p.label);
    setPlaceLabel(p.label);
    setPlaceLanguage(p.language || lang);
    setLocation({ latitude: p.latitude, longitude: p.longitude });
    setOpen(false);
  }

  function locate() {
    if (!navigator?.geolocation) {
      setError("Your browser can't share location. Search by name instead.");
      setOpen(true);
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      async ({ coords }) => {
        let label = "My location";
        if (KEY) {
          try {
            const res = await fetch(
              `https://api.maptiler.com/geocoding/${coords.longitude},${coords.latitude}.json?key=${KEY}&language=${lang}`
            );
            const json = await res.json();
            label = json?.features?.[0]?.place_name || label;
          } catch {}
        }
        choose({ label, latitude: coords.latitude, longitude: coords.longitude, language: lang });
        setLocating(false);
      },
      () => {
        setError("Location access was blocked. Search by name instead.");
        setOpen(true);
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (!open || !suggestions.length) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((i) => (i + 1) % suggestions.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((i) => (i <= 0 ? suggestions.length - 1 : i - 1));
    } else if (e.key === "Enter" && active >= 0) {
      e.preventDefault();
      choose(suggestions[active]);
    } else if (e.key === "Escape") {
      setOpen(false);
    }
  }

  return (
    <div className="place">
      <label htmlFor={inputId} className="field__label mb-1.5 block">
        {label}
      </label>
      <div className="place__row">
        <div className="place__input-wrap">
          <Search className="place__search" size={18} strokeWidth={1.75} aria-hidden />
          <input
            id={inputId}
            className="input"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={onKeyDown}
            onFocus={() => suggestions.length && setOpen(true)}
            onBlur={() => setTimeout(() => setOpen(false), 120)}
            placeholder="Village, town or district"
            role="combobox"
            aria-autocomplete="list"
            aria-expanded={open}
            aria-controls={listId}
            aria-activedescendant={active >= 0 ? `${listId}-${active}` : undefined}
            autoComplete="off"
          />
          {query && (
            <button
              type="button"
              className="place__clear"
              aria-label="Clear search"
              onClick={() => {
                setQuery("");
                setSuggestions([]);
              }}
            >
              <X size={16} strokeWidth={2} aria-hidden />
            </button>
          )}
        </div>
        <button
          type="button"
          className="icon-btn icon-btn--solid !h-12 !w-12"
          onClick={locate}
          disabled={locating}
          aria-label="Use my current location"
          title="Use my current location"
        >
          {locating ? (
            <Loader2 size={18} className="animate-spin" aria-hidden />
          ) : (
            <LocateFixed size={18} strokeWidth={1.75} aria-hidden />
          )}
        </button>
      </div>

      {open && (
        <ul id={listId} role="listbox" className="place__list">
          {loading && <li className="place__status">Searching…</li>}
          {error && !loading && <li className="place__status">{error}</li>}
          {!loading && !error && suggestions.length === 0 && (
            <li className="place__status">No places match “{query}”. Try a nearby town.</li>
          )}
          {suggestions.map((s, i) => (
            <li
              key={`${s.label}-${i}`}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={i === active}
              className="place__option"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => choose(s)}
            >
              <MapPin size={16} strokeWidth={1.75} className="mt-0.5 flex-none" aria-hidden />
              <span>{s.label}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
