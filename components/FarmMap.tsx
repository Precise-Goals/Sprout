"use client";
import Map from "@/components/Map";
import { useFarm } from "@/contexts/FarmContext";

type LatLng = { latitude: number; longitude: number };

type Props = {
  polygon?: LatLng[];
  soil?: { polygon?: LatLng[]; ph?: number | null; texture?: string | null } | null;
  height?: number | string;
  className?: string;
};

export default function FarmMap({ polygon = [], soil, height = 320, className = "" }: Props) {
  const { location, placeLabel } = useFarm();

  const polygons: Array<{ id: string; points: LatLng[]; color: string; label: string }> = [];
  if (polygon.length) {
    polygons.push({ id: "agro", points: polygon, color: "#c4e06a", label: "Field boundary (500 m)" });
  }
  if (soil?.polygon?.length && !polygon.length) {
    polygons.push({
      id: "soil",
      points: soil.polygon,
      color: "#f1c84b",
      label: `Soil sample area${soil.ph != null ? ` · pH ${soil.ph}` : ""}`,
    });
  }

  return (
    <div className={className}>
      <Map
        height={height}
        markers={
          location
            ? [{ latitude: location.latitude, longitude: location.longitude, label: placeLabel || "Farm centre" }]
            : []
        }
        polygons={polygons}
        zoom={15}
        tileProvider="satelliteHybrid"
      />
    </div>
  );
}
