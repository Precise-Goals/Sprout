import { NextResponse } from "next/server";
import { db } from "@lib/firebase";
import { doc, setDoc, getDoc } from "firebase/firestore";

const AGRO_API_KEY = process.env.AGRO_API_KEY || "";

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const farmId = searchParams.get("farmId");
    const latitude = searchParams.get("latitude");
    const longitude = searchParams.get("longitude");
    let polyId = searchParams.get("polyId"); // optional polygon id for NDVI
    const store =
      (searchParams.get("store") || "true").toLowerCase() !== "false";

    if (!latitude || !longitude) {
      return NextResponse.json(
        { error: "latitude and longitude are required" },
        { status: 400 }
      );
    }

    if (!AGRO_API_KEY) {
      return NextResponse.json(
        { error: "AGRO_API_KEY environment variable is required" },
        { status: 500 }
      );
    }

    const lat = Number(latitude);
    const lon = Number(longitude);

    // Validate coordinates
    if (
      isNaN(lat) ||
      isNaN(lon) ||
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

    // Helper: 500 m circle polygon (returns [lon, lat] and LatLng arrays)
    function createCircle500m(lati: number, longi: number) {
      const R = 6371000; // Earth's radius in meters
      const radiusMeters = 500;
      const numPoints = 48;
      const d = radiusMeters / R;
      const latRad = (lati * Math.PI) / 180;
      const lonRad = (longi * Math.PI) / 180;
      const ptsLatLng: Array<{ latitude: number; longitude: number }> = [];
      const ptsLonLat: Array<[number, number]> = [];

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
        ptsLatLng.push({ latitude: latDeg, longitude: lonDeg });
        ptsLonLat.push([lonDeg, latDeg]);
      }
      // Close polygon
      if (ptsLonLat.length) ptsLonLat.push(ptsLonLat[0]);
      return { latlng: ptsLatLng, lonlat: ptsLonLat } as const;
    }

    // Resolve or create polygon on Agro Monitoring (cache by farm and center)
    let polygonPoints: Array<{ latitude: number; longitude: number }> | null =
      null;

    try {
      const key = `${farmId || "demo"}:${lat.toFixed(4)},${lon.toFixed(
        4
      )}:r500`;
      const ref = doc(db, "agroPolys", key);
      const snap = await getDoc(ref);

      if (snap.exists()) {
        const data = snap.data() as {
          polyId?: string;
          points?: Array<{ latitude: number; longitude: number }>;
        };
        if (!polyId && data?.polyId) polyId = data.polyId;
        if (data?.points?.length) polygonPoints = data.points;
      }

      if (!polygonPoints) {
        const circle = createCircle500m(lat, lon);
        polygonPoints = circle.latlng;

        // Create polygon on AgroMonitoring
        try {
          const body = {
            name: `sprout-${Date.now()}`,
            geo_json: {
              type: "Feature",
              properties: {},
              geometry: { type: "Polygon", coordinates: [circle.lonlat] },
            },
          };

          const createRes = await fetch(
            `https://api.agromonitoring.com/agro/1.0/polygons?appid=${AGRO_API_KEY}`,
            {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(body),
            }
          );

          if (createRes.ok) {
            const created = (await createRes.json()) as { id?: string };
            if (created?.id) polyId = created.id;
          } else {
            console.warn(
              `Failed to create polygon: ${createRes.status} ${createRes.statusText}`
            );
          }
        } catch (createError) {
          console.warn("Error creating polygon:", createError);
        }

        // Cache the polygon data
        if (farmId) {
          try {
            await setDoc(
              ref,
              {
                farmId,
                center: { lat, lon },
                radius: 500,
                polyId: polyId || null,
                points: polygonPoints,
                createdAt: new Date().toISOString(),
              },
              { merge: true }
            );
          } catch (cacheError) {
            console.warn("Error caching polygon data:", cacheError);
          }
        }
      }
    } catch (polygonError) {
      console.warn("Error handling polygon data:", polygonError);
      // Continue without polygon data
    }

    // 1) Fetch soil data from Agromonitoring
    let soilJson: any = null;
    try {
      const soilUrl = `https://api.agromonitoring.com/agro/1.0/soil?lat=${lat}&lon=${lon}&appid=${AGRO_API_KEY}`;
      const soilRes = await fetch(soilUrl, {
        headers: {
          Accept: "application/json",
        },
      });

      if (!soilRes.ok) {
        throw new Error(
          `Soil API error: ${soilRes.status} ${soilRes.statusText}`
        );
      }

      soilJson = await soilRes.json();
    } catch (soilError) {
      console.error("Error fetching soil data:", soilError);
      return NextResponse.json(
        { error: "Failed to fetch soil data from AgroMonitoring API" },
        { status: 502 }
      );
    }

    // 2) Fetch NDVI data (optional, requires polygon)
    let ndvi: { date?: number; value?: number } | null = null;
    if (polyId) {
      try {
        const end = Math.floor(Date.now() / 1000);
        const start = end - 30 * 24 * 60 * 60; // last 30 days
        const ndviUrl = `https://api.agromonitoring.com/agro/1.0/ndvi/history?polyid=${encodeURIComponent(
          polyId
        )}&start=${start}&end=${end}&appid=${AGRO_API_KEY}`;

        const ndviRes = await fetch(ndviUrl, {
          headers: {
            Accept: "application/json",
          },
        });

        if (ndviRes.ok) {
          const ndviData = await ndviRes.json();
          if (Array.isArray(ndviData) && ndviData.length > 0) {
            const latest = ndviData[ndviData.length - 1];
            const value = latest?.data?.mean;
            ndvi = {
              date: latest?.dt,
              value:
                typeof value === "number"
                  ? Number(value.toFixed(3))
                  : undefined,
            };
          }
        } else {
          console.warn(
            `NDVI fetch failed: ${ndviRes.status} ${ndviRes.statusText}`
          );
        }
      } catch (ndviError) {
        console.warn("Error fetching NDVI data:", ndviError);
      }
    }

    // Process soil data
    const moisture =
      typeof soilJson?.moisture === "number"
        ? Number((soilJson.moisture * 100).toFixed(2))
        : null; // convert m3/m3 -> %

    const t0 = soilJson?.t0 ?? null; // surface temp K
    const t10 = soilJson?.t10 ?? null; // 10cm depth temp K
    const surfaceTempC =
      typeof t0 === "number" ? Number((t0 - 273.15).toFixed(1)) : null;
    const temp10C =
      typeof t10 === "number" ? Number((t10 - 273.15).toFixed(1)) : null;

    const cropHealth = {
      latitude: lat,
      longitude: lon,
      fetchedAt: new Date().toISOString(),
      moisturePercent: moisture,
      surfaceTempC,
      temp10C,
      ndvi,
      polygon: polygonPoints || null,
      polyId: polyId || null,
      provider: "agromonitoring",
      sources: {
        soil: `soil data (lat: ${lat}, lon: ${lon})`,
        ndvi: polyId ? "ndvi-history" : null,
      },
      rawData: {
        soil: soilJson,
      },
    } as const;

    // Store data if requested
    if (farmId && store) {
      try {
        await setDoc(
          doc(db, "agroData", farmId),
          {
            farmId,
            last: cropHealth,
            updatedAt: new Date().toISOString(),
          },
          { merge: true }
        );
      } catch (storeError) {
        console.warn("Error storing crop health data:", storeError);
      }
    }

    return NextResponse.json(cropHealth);
  } catch (error) {
    console.error("Unexpected error in agro API:", error);
    const message = error instanceof Error ? error.message : "Unexpected error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
