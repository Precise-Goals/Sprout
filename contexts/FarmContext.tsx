"use client";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { useAuth } from "@hooks/useAuth";

export type Coordinates = { latitude: number; longitude: number } | null;

type FarmContextValue = {
  farmId: string;
  location: Coordinates;
  setLocation: (coords: Coordinates) => void;
  placeLabel: string | null;
  setPlaceLabel: (label: string | null) => void;
  placeLanguage: string | null;
  setPlaceLanguage: (lang: string | null) => void;
  geoError: string | null;
  locating: boolean;
  locateDevice: () => void;
};

const FarmContext = createContext<FarmContextValue | undefined>(undefined);

const LOC_KEY = "sprout_location";
const LABEL_KEY = "sprout_place_label";
const LANG_KEY = "sprout_place_lang";

function store(key: string, value: string | null) {
  try {
    if (value == null) sessionStorage.removeItem(key);
    else sessionStorage.setItem(key, value);
  } catch {}
}

export function FarmProvider({ children }: { children: React.ReactNode }) {
  const { user, isAuthenticated } = useAuth();
  const [location, _setLocation] = useState<Coordinates>(null);
  const [geoError, setGeoError] = useState<string | null>(null);
  const [placeLabel, _setPlaceLabel] = useState<string | null>(null);
  const [placeLanguage, _setPlaceLanguage] = useState<string | null>(null);
  const [locating, setLocating] = useState(false);

  const setLocation = useCallback((coords: Coordinates) => {
    _setLocation(coords);
    store(LOC_KEY, coords ? JSON.stringify(coords) : null);
    if (coords) setGeoError(null);
  }, []);

  const setPlaceLabel = useCallback((label: string | null) => {
    _setPlaceLabel(label);
    store(LABEL_KEY, label);
  }, []);

  const setPlaceLanguage = useCallback((lang: string | null) => {
    _setPlaceLanguage(lang);
    store(LANG_KEY, lang);
  }, []);

  const locateDevice = useCallback(() => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setGeoError("Your browser can't share location. Search for your farm instead.");
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocation({
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
        });
        setLocating(false);
      },
      () => {
        setGeoError(
          "Location access was blocked. Search for your farm by name instead."
        );
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  }, [setLocation]);

  useEffect(() => {
    if (!isAuthenticated) return;
    try {
      const saved = sessionStorage.getItem(LOC_KEY);
      const savedLabel = sessionStorage.getItem(LABEL_KEY);
      const savedLang = sessionStorage.getItem(LANG_KEY);
      if (savedLabel) _setPlaceLabel(savedLabel);
      if (savedLang) _setPlaceLanguage(savedLang);
      if (saved) {
        _setLocation(JSON.parse(saved));
        return;
      }
    } catch {}
    // fall back to the location saved on the farmer's profile
    const lat = user?.location?.latitude;
    const lon = user?.location?.longitude;
    if (typeof lat === "number" && typeof lon === "number") {
      setLocation({ latitude: lat, longitude: lon });
      return;
    }
    locateDevice();
  }, [isAuthenticated, user?.location?.latitude, user?.location?.longitude, locateDevice, setLocation]);

  const farmId = user?.uid || "demo";

  const value = useMemo(
    () => ({
      farmId,
      location,
      setLocation,
      placeLabel,
      setPlaceLabel,
      placeLanguage,
      setPlaceLanguage,
      geoError,
      locating,
      locateDevice,
    }),
    [
      farmId,
      location,
      setLocation,
      placeLabel,
      setPlaceLabel,
      placeLanguage,
      setPlaceLanguage,
      geoError,
      locating,
      locateDevice,
    ]
  );

  return <FarmContext.Provider value={value}>{children}</FarmContext.Provider>;
}

export function useFarm() {
  const ctx = useContext(FarmContext);
  if (!ctx) throw new Error("useFarm must be used within FarmProvider");
  return ctx;
}
