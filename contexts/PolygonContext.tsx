"use client";
import { createContext, useCallback, useContext, useEffect, useState } from "react";

export type LatLng = { latitude: number; longitude: number };

type PolygonContextValue = {
  polygon: LatLng[] | null;
  areaSqM: number | null;
  setPolygon: (points: LatLng[] | null, areaSqM?: number | null) => void;
};

const PolygonContext = createContext<PolygonContextValue | undefined>(
  undefined
);

const POLY_KEY = "sprout_custom_polygon";
const AREA_KEY = "sprout_custom_polygon_area";

export function PolygonProvider({ children }: { children: React.ReactNode }) {
  const [polygon, _setPolygon] = useState<LatLng[] | null>(null);
  const [areaSqM, _setAreaSqM] = useState<number | null>(null);

  // Read storage after mount — sessionStorage doesn't exist during SSR,
  // and reading it in a useState initializer causes hydration mismatches.
  useEffect(() => {
    try {
      const saved = sessionStorage.getItem(POLY_KEY);
      const savedArea = sessionStorage.getItem(AREA_KEY);
      if (saved) _setPolygon(JSON.parse(saved) as LatLng[]);
      if (savedArea) _setAreaSqM(Number(savedArea));
    } catch {}
  }, []);

  const setPolygon = useCallback(
    (points: LatLng[] | null, area?: number | null) => {
      _setPolygon(points);
      if (typeof area === "number" || area === null) _setAreaSqM(area ?? null);
      try {
        if (points && points.length) {
          sessionStorage.setItem(POLY_KEY, JSON.stringify(points));
          if (typeof area === "number")
            sessionStorage.setItem(AREA_KEY, String(area));
        } else {
          sessionStorage.removeItem(POLY_KEY);
          sessionStorage.removeItem(AREA_KEY);
        }
      } catch {}
    },
    []
  );

  return (
    <PolygonContext.Provider value={{ polygon, areaSqM, setPolygon }}>
      {children}
    </PolygonContext.Provider>
  );
}

export function usePolygon() {
  const ctx = useContext(PolygonContext);
  if (!ctx) throw new Error("usePolygon must be used within PolygonProvider");
  return ctx;
}
