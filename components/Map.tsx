"use client";
import { useEffect, useMemo, useRef } from "react";
import { usePolygon } from "@/contexts/PolygonContext";
import { computePolygonAreaSqM, formatHectares } from "@/utils/areaSummary";

type MapMarker = {
  id?: string;
  latitude: number;
  longitude: number;
  label?: string;
};

type MapCircle = {
  id?: string;
  latitude: number;
  longitude: number;
  radiusMeters: number; // e.g., 1000 for 1 km
  color?: string;
  label?: string;
};

type MapPolygon = {
  id?: string;
  points: Array<{ latitude: number; longitude: number }>;
  color?: string;
  label?: string;
};

type MapProps = {
  markers?: MapMarker[];
  circles?: MapCircle[];
  polygons?: MapPolygon[];
  zoom?: number;
  className?: string;
  height?: number | string; // e.g., 320 or "300px" or "50vh"
  tileProvider?:
    | "osm"
    | "opentopo"
    | "terrain"
    | "esri"
    | "maptiler"
    | "mapbox"
    | "satelliteHybrid"; // terrain uses OpenTopo
  terrainOverlay?: boolean; // add hillshade/terrain overlay
  onPolygonClick?: (polygonId?: string) => void;
};

function escapeHtml(text: string) {
  return text.replace(/[&<>"']/g, (ch) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch] as string)
  );
}

// Load Leaflet from CDN to avoid adding dependencies
function ensureLeafletLoaded(): Promise<any> {
  if (typeof window === "undefined") return Promise.resolve(null);
  const w = window as unknown as { L?: any };
  if (w.L) return Promise.resolve(w.L);

  const existing = document.querySelector<HTMLScriptElement>(
    'script[data-sprout="leaflet-js"]'
  );
  const existingCss = document.querySelector<HTMLLinkElement>(
    'link[data-sprout="leaflet-css"]'
  );

  return new Promise((resolve, reject) => {
    const onReady = () => {
      const L = (window as any).L;
      if (L) resolve(L);
      else reject(new Error("Leaflet failed to load"));
    };

    if (!existingCss) {
      const link = document.createElement("link");
      link.rel = "stylesheet";
      link.href = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.css";
      link.integrity = "sha256-p4NxAoJBhIIN+hmNHrzRCf9tD/miZyoHS5obTRR9BMY=";
      link.crossOrigin = "";
      link.setAttribute("data-sprout", "leaflet-css");
      document.head.appendChild(link);
    }

    if (existing) {
      if ((window as any).L) onReady();
      else existing.addEventListener("load", onReady, { once: true });
      return;
    }

    const script = document.createElement("script");
    script.src = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.js";
    script.integrity = "sha256-20nQCchB9co0qIjJZRGuk2/Z9VM+kNiyxNV1lvTlZBo=";
    script.crossOrigin = "";
    script.async = true;
    script.defer = true;
    script.setAttribute("data-sprout", "leaflet-js");
    script.addEventListener("load", onReady, { once: true });
    script.addEventListener(
      "error",
      () => reject(new Error("Leaflet script failed")),
      { once: true }
    );
    document.body.appendChild(script);
  });
}

export default function Map({
  markers = [],
  circles = [],
  polygons = [],
  zoom = 11,
  className,
  height = 320,
  tileProvider = "opentopo",
  terrainOverlay = false,
  onPolygonClick,
}: MapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<any>(null);
  const layerRef = useRef<any>(null);
  const tileLayerRef = useRef<any>(null);
  const overlayRef = useRef<any>(null);
  const drawnGroupRef = useRef<any>(null);
  const drawControlRef = useRef<any>(null);
  const drawHandlerRef = useRef<any>(null);
  const { polygon: customPolygon, setPolygon: setCustomPolygon } = usePolygon();
  // Single base layer only; no separate labels overlay when using MapTiler Hybrid

  const center = useMemo(() => {
    const first = markers?.[0] || circles?.[0];
    return first ? [first.latitude, first.longitude] : [0, 0];
  }, [markers, circles]);

  useEffect(() => {
    let canceled = false;
    ensureLeafletLoaded()
      .then((L) => {
        if (canceled || !containerRef.current) return;
        if (!mapRef.current) {
          mapRef.current = L.map(containerRef.current).setView(center, zoom);
        } else {
          mapRef.current.setView(center, zoom);
        }

        const maptilerKey = process.env.NEXT_PUBLIC_MAPTILER_KEY || "";
        // const mapboxToken = process.env.NEXT_PUBLIC_MAPBOX_TOKEN || "";
        const providers: Record<string, { url: string; options: any }> = {
          osm: {
            url: "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
            options: {
              attribution: "&copy; OpenStreetMap contributors",
              maxZoom: 19,
            },
          },
          opentopo: {
            url: "https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png",
            options: {
              attribution:
                "Map data: &copy; OpenStreetMap contributors, SRTM | Map style: &copy; OpenTopoMap (CC-BY-SA)",
              maxZoom: 17,
            },
          },
          terrain: {
            url: "https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png",
            options: {
              attribution:
                "Map data: &copy; OpenStreetMap contributors, SRTM | Map style: &copy; OpenTopoMap (CC-BY-SA)",
              maxZoom: 17,
            },
          },
          esri: {
            // ESRI World Imagery (satellite)
            url: "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
            options: {
              attribution: "Tiles &copy; Esri",
              maxZoom: 19,
            },
          },
          maptiler: {
            // MapTiler Satellite (requires key via NEXT_PUBLIC_MAPTILER_KEY)
            url: `https://api.maptiler.com/tiles/satellite/{z}/{x}/{y}.jpg?key=${maptilerKey}`,
            options: {
              attribution: "&copy; MapTiler & OpenStreetMap contributors",
              maxZoom: 20,
            },
          },
          // mapbox: {
          //   // Mapbox Satellite (requires NEXT_PUBLIC_MAPBOX_TOKEN)
          //   url: `https://api.mapbox.com/styles/v1/mapbox/satellite-v9/tiles/512/{z}/{x}/{y}?access_token=${mapboxToken}`,
          //   options: {
          //     attribution: "&copy; Mapbox & OpenStreetMap contributors",
          //     maxZoom: 22,
          //     tileSize: 512,
          //     zoomOffset: -1,
          //   },
          // },
          satelliteHybrid: {
            // MapTiler Hybrid combines satellite + transparent labels in one layer
            url: `https://api.maptiler.com/maps/hybrid/{z}/{x}/{y}.jpg?key=${maptilerKey}`,
            options: {
              attribution: "&copy; MapTiler &copy; OpenStreetMap contributors",
              maxZoom: 20,
            },
          },
        };

        let selectedKey = tileProvider || "osm";
        // Graceful fallback if keys missing
        if (
          (selectedKey === "maptiler" || selectedKey === "satelliteHybrid") &&
          !maptilerKey
        ) {
          console.warn("MapTiler key missing; falling back to Esri imagery.");
          selectedKey = "esri";
        }
        // if (selectedKey === "mapbox" && !mapboxToken) {
        //   console.warn("Mapbox token missing; falling back to Esri imagery.");
        //   selectedKey = "esri";
        // }
        const selected = providers[selectedKey] || providers.osm;
        if (tileLayerRef.current) {
          mapRef.current.removeLayer(tileLayerRef.current);
          tileLayerRef.current = null;
        }
        tileLayerRef.current = L.tileLayer(selected.url, {
          ...selected.options,
          updateWhenIdle: true,
          keepBuffer: 2,
          opacity: 1.0,
        });
        tileLayerRef.current.addTo(mapRef.current);

        // Optional terrain/hillshade overlay (ESRI World Hillshade)
        if (overlayRef.current) {
          mapRef.current.removeLayer(overlayRef.current);
          overlayRef.current = null;
        }
        if (terrainOverlay) {
          overlayRef.current = L.tileLayer(
            "https://server.arcgisonline.com/ArcGIS/rest/services/Elevation/World_Hillshade/MapServer/tile/{z}/{y}/{x}",
            {
              attribution: "Hillshade &copy; Esri",
              maxZoom: 19,
              opacity: 0,
            }
          );
          overlayRef.current.addTo(mapRef.current);
        }

        // No separate labels overlay; MapTiler Hybrid already contains labels

        // Prepare drawn items layer (for custom farm polygon)
        if (!drawnGroupRef.current) {
          drawnGroupRef.current = L.featureGroup().addTo(mapRef.current);
        }

        // Load Leaflet.Draw and add controls (polygon edit/remove)
        const ensureDrawLoaded = async () => {
          if ((window as any).L?.Draw) return true;
          // CSS
          if (!document.getElementById("leaflet-draw-css")) {
            const link = document.createElement("link");
            link.id = "leaflet-draw-css";
            link.rel = "stylesheet";
            link.href =
              "https://unpkg.com/leaflet-draw@1.0.4/dist/leaflet.draw.css";
            document.head.appendChild(link);
          }
          // JS
          await new Promise<void>((resolve) => {
            const existing = document.getElementById("leaflet-draw-js");
            if (existing) return resolve();
            const script = document.createElement("script");
            script.id = "leaflet-draw-js";
            script.src =
              "https://unpkg.com/leaflet-draw@1.0.4/dist/leaflet.draw.js";
            script.async = true;
            script.defer = true;
            script.onload = () => resolve();
            script.onerror = () => resolve();
            document.body.appendChild(script);
          });
          return !!(window as any).L?.Draw;
        };

        // Load Turf.js for accurate area calculation (optional)
        const ensureTurfLoaded = async () => {
          if ((window as any).turf) return true;
          await new Promise<void>((resolve) => {
            const existing = document.getElementById("turf-js");
            if (existing) return resolve();
            const script = document.createElement("script");
            script.id = "turf-js";
            script.src = "https://unpkg.com/@turf/turf@6.5.0/turf.min.js";
            script.async = true;
            script.defer = true;
            script.onload = () => resolve();
            script.onerror = () => resolve();
            document.body.appendChild(script);
          });
          return !!(window as any).turf;
        };

        // eslint-disable-next-line @typescript-eslint/no-floating-promises
        (async () => {
          const ready = await ensureDrawLoaded();
          if (!ready) return;
          // Turf load in background
          // eslint-disable-next-line @typescript-eslint/no-floating-promises
          ensureTurfLoaded();
          // Add draw control once
          if (!drawControlRef.current) {
            drawControlRef.current = new (L as any).Control.Draw({
              position: "topleft",
              draw: {
                polygon: {
                  allowIntersection: false,
                  showArea: false,
                  shapeOptions: {
                    color: "#10b981",
                    weight: 2,
                    fillColor: "#10b981",
                    fillOpacity: 0.15,
                  },
                },
                marker: false,
                polyline: false,
                circle: false,
                circlemarker: false,
                rectangle: false,
              },
              edit: {
                featureGroup: drawnGroupRef.current,
                remove: true,
              },
            });
            mapRef.current.addControl(drawControlRef.current);

            // Custom lightweight toggle button for draw mode (pen icon)
            if (!document.getElementById("sprout-draw-toggle")) {
              const btn = document.createElement("button");
              btn.id = "sprout-draw-toggle";
              btn.type = "button";
              btn.title = "Draw Farm";
              btn.setAttribute("aria-label", "Draw Farm");
              btn.style.position = "absolute";
              btn.style.top = "10px";
              btn.style.right = "10px";
              btn.style.zIndex = "600";
              btn.style.background = "white";
              btn.style.border = "1px solid #e5e7eb";
              btn.style.borderRadius = "6px";
              btn.style.padding = "6px 8px";
              btn.style.boxShadow = "0 1px 2px rgba(0,0,0,0.05)";
              btn.style.cursor = "pointer";
              btn.textContent = "✏️ Draw";
              btn.onclick = () => {
                const Ldraw = (window as any).L?.Draw;
                if (!Ldraw) return;
                if (drawHandlerRef.current) {
                  drawHandlerRef.current.disable();
                  drawHandlerRef.current = null;
                  btn.textContent = "✏️ Draw";
                } else {
                  drawHandlerRef.current = new Ldraw.Polygon(mapRef.current, {
                    allowIntersection: false,
                    showArea: false,
                    shapeOptions: {
                      color: "#10b981",
                      weight: 2,
                      fillColor: "#10b981",
                      fillOpacity: 0.15,
                    },
                  });
                  drawHandlerRef.current.enable();
                  btn.textContent = "✅ Finish";
                }
              };
              containerRef.current?.appendChild(btn);
            }

            // Handle create
            mapRef.current.on((L as any).Draw.Event.CREATED, (e: any) => {
              // Clear previous
              drawnGroupRef.current.clearLayers();
              const layer = e.layer;
              drawnGroupRef.current.addLayer(layer);
              const latlngs: Array<{ lat: number; lng: number }> =
                layer.getLatLngs()[0] || [];
              const points = latlngs.map((p) => ({
                latitude: p.lat,
                longitude: p.lng,
              }));
              // Prefer Turf for area if available
              let areaSqM = computePolygonAreaSqM(points as any);
              try {
                const turf = (window as any).turf;
                if (turf && points.length >= 3) {
                  const coords = points.map((p) => [p.longitude, p.latitude]);
                  coords.push([points[0].longitude, points[0].latitude]);
                  const poly = turf.polygon([coords]);
                  areaSqM = turf.area(poly);
                }
              } catch {}
              setCustomPolygon(points, areaSqM);
              const ha = formatHectares(areaSqM);
              layer.bindPopup(`Custom Farm Area • ${ha}`).openPopup();
              // Reset button text if active
              const btn = document.getElementById("sprout-draw-toggle");
              if (btn) btn.textContent = "✏️ Draw";
              if (drawHandlerRef.current) {
                drawHandlerRef.current.disable();
                drawHandlerRef.current = null;
              }
              // Snackbar
              const id = "sprout-toast";
              let toast = document.getElementById(id) as HTMLDivElement | null;
              if (!toast && containerRef.current) {
                toast = document.createElement("div");
                toast.id = id;
                toast.style.position = "absolute";
                toast.style.bottom = "10px";
                toast.style.left = "50%";
                toast.style.transform = "translateX(-50%)";
                toast.style.background = "rgba(17,24,39,0.9)"; // gray-900
                toast.style.color = "white";
                toast.style.padding = "6px 10px";
                toast.style.borderRadius = "6px";
                toast.style.fontSize = "12px";
                toast.style.transition = "opacity 0.3s";
                toast.style.opacity = "0";
                containerRef.current.appendChild(toast);
              }
              if (toast) {
                toast.textContent = "Farm polygon saved";
                toast.style.opacity = "1";
                setTimeout(() => {
                  if (toast) toast.style.opacity = "0";
                }, 1500);
              }
            });

            // Handle edit
            mapRef.current.on((L as any).Draw.Event.EDITED, () => {
              const layers = drawnGroupRef.current.getLayers();
              if (!layers.length) return;
              const layer = layers[0];
              const latlngs: Array<{ lat: number; lng: number }> =
                layer.getLatLngs()[0] || [];
              const points = latlngs.map((p: any) => ({
                latitude: p.lat,
                longitude: p.lng,
              }));
              let areaSqM = computePolygonAreaSqM(points as any);
              try {
                const turf = (window as any).turf;
                if (turf && points.length >= 3) {
                  const coords = points.map((p) => [p.longitude, p.latitude]);
                  coords.push([points[0].longitude, points[0].latitude]);
                  const poly = turf.polygon([coords]);
                  areaSqM = turf.area(poly);
                }
              } catch {}
              setCustomPolygon(points, areaSqM);
              const ha = formatHectares(areaSqM);
              layer.bindPopup(`Custom Farm Area • ${ha}`);
            });

            // Handle delete
            mapRef.current.on((L as any).Draw.Event.DELETED, () => {
              setCustomPolygon(null);
            });
          }

          // If there is a polygon in state, render it
          drawnGroupRef.current.clearLayers();
          if (customPolygon?.length) {
            const latlngs = customPolygon.map((p) => [p.latitude, p.longitude]);
            const layer = (L as any).polygon(latlngs, {
              color: "#10b981",
              weight: 2,
              fillColor: "#10b981",
              fillOpacity: 0.15,
            });
            const areaSqM = computePolygonAreaSqM(customPolygon as any);
            const ha = formatHectares(areaSqM);
            layer.bindPopup(`Custom Farm Area • ${ha}`);
            drawnGroupRef.current.addLayer(layer);
          }
        })();

        // Reset markers/circles layer
        if (layerRef.current) {
          layerRef.current.clearLayers();
        } else {
          layerRef.current = L.layerGroup().addTo(mapRef.current);
        }

        markers?.forEach((m) => {
          const marker = L.marker([m.latitude, m.longitude]);
          if (m.label) marker.bindPopup(escapeHtml(m.label));
          marker.addTo(layerRef.current);
        });

        circles?.forEach((c) => {
          const circle = L.circle([c.latitude, c.longitude], {
            radius: c.radiusMeters,
            color: c.color || "#059669", // emerald-600
            weight: 2,
            fillColor: c.color || "#059669",
            fillOpacity: 0.1,
          });
          if (c.label) circle.bindPopup(escapeHtml(c.label));
          circle.addTo(layerRef.current);
        });

        polygons?.forEach((p) => {
          const latlngs = p.points.map((pt) => [pt.latitude, pt.longitude]);
          const poly = L.polygon(latlngs as any, {
            color: p.color || "#2563eb", // blue-600
            weight: 2,
            fillColor: p.color || "#2563eb",
            fillOpacity: 0.1,
          });
          if (p.label) poly.bindPopup(escapeHtml(p.label));
          if (onPolygonClick) {
            poly.on("click", () => onPolygonClick(p.id));
          }
          poly.addTo(layerRef.current);
        });

        // Fit bounds if multiple overlays
        const points: [number, number][] = [];
        markers?.forEach((m) => points.push([m.latitude, m.longitude]));
        circles?.forEach((c) => points.push([c.latitude, c.longitude]));
        polygons?.forEach((p) =>
          p.points.forEach((pt) => points.push([pt.latitude, pt.longitude]))
        );
        if (points.length > 1) {
          const bounds = L.latLngBounds(points);
          mapRef.current.fitBounds(bounds.pad(0.2));
        }
      })
      .catch(() => {
        // swallow errors to avoid breaking UI
      });

    return () => {
      canceled = true;
    };
  }, [
    center[0],
    center[1],
    zoom,
    JSON.stringify(markers),
    JSON.stringify(circles),
    JSON.stringify(polygons),
    tileProvider,
    terrainOverlay,
  ]);

  const containerStyle = useMemo(() => {
    const h = typeof height === "number" ? `${height}px` : height;
    return { height: h, width: "100%" } as const;
  }, [height]);

  return (
    <div
      ref={containerRef}
      className={`farm-map ${className ?? ""}`}
      style={containerStyle}
      aria-label="Farm map"
      role="region"
    />
  );
}
