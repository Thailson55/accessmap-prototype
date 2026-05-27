"use client";

import "leaflet/dist/leaflet.css";
import { useEffect } from "react";
import { CircleMarker, MapContainer, Polyline, TileLayer, Tooltip, useMap } from "react-leaflet";

type RouteOption = {
  id: string;
  label: string;
  coordinates: [number, number][];
};

type MapViewProps = {
  routes: RouteOption[];
  selectedRouteId: string | null;
};

const colors = {
  shortest: "#f57c00",
  accessible: "#2e7d32",
};

const AnyMapContainer = MapContainer as any;
const AnyTileLayer = TileLayer as any;
const AnyPolyline = Polyline as any;
const AnyCircleMarker = CircleMarker as any;
const AnyTooltip = Tooltip as any;

function FitToRoutes({ routes }: { routes: RouteOption[] }) {
  const map = useMap();

  useEffect(() => {
    const points = routes.flatMap((route) => route.coordinates);
    if (points.length === 0) {
      return;
    }

    map.fitBounds(points as any, {
      padding: [28, 28],
      maxZoom: 17,
    });
  }, [routes, map]);

  return null;
}

export default function MapView({ routes, selectedRouteId }: MapViewProps) {
  const mapProps = {
    center: [-22.739, -47.331] as [number, number],
    zoom: 15,
    style: { height: "420px", width: "100%" },
    scrollWheelZoom: true,
  } as const;

  const selectedRoute = routes.find((route) => route.id === selectedRouteId) ?? null;
  const originPoint = selectedRoute?.coordinates[0] ?? null;
  const destinationPoint = selectedRoute
    ? selectedRoute.coordinates[selectedRoute.coordinates.length - 1]
    : null;

  return (
    <div style={{ position: "relative" }}>
      <AnyMapContainer {...mapProps}>
        <AnyTileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />

        <FitToRoutes routes={routes} />

        {routes.map((route) => {
          const isSelected = route.id === selectedRouteId;
          const isShortest = route.id === "shortest";
          const baseColor = isShortest ? colors.shortest : colors.accessible;

          return (
            <AnyPolyline
              key={route.id}
              pathOptions={{
                color: baseColor,
                weight: isSelected ? 8 : 6,
                opacity: isSelected ? 0.96 : 0.82,
                dashArray: isShortest ? "10 8" : undefined,
              }}
              positions={route.coordinates}
            />
          );
        })}

        {originPoint ? (
          <AnyCircleMarker
            center={originPoint}
            pathOptions={{ color: "#0d47a1", fillColor: "#1e88e5", fillOpacity: 0.95 }}
            radius={8}
          >
            <AnyTooltip direction="top" offset={[0, -8]} permanent>
              Origem
            </AnyTooltip>
          </AnyCircleMarker>
        ) : null}

        {destinationPoint ? (
          <AnyCircleMarker
            center={destinationPoint}
            pathOptions={{ color: "#b71c1c", fillColor: "#e53935", fillOpacity: 0.95 }}
            radius={8}
          >
            <AnyTooltip direction="top" offset={[0, -8]} permanent>
              Destino
            </AnyTooltip>
          </AnyCircleMarker>
        ) : null}
      </AnyMapContainer>

      <div
        style={{
          position: "absolute",
          right: 12,
          top: 12,
          zIndex: 500,
          background: "rgba(255,255,255,0.95)",
          border: "1px solid #d8d8d8",
          borderRadius: "10px",
          padding: "8px 10px",
          fontSize: "12px",
          lineHeight: 1.4,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 4 }}>
          <span
            style={{
              width: 22,
              height: 0,
              borderTop: "3px dashed #f57c00",
              display: "inline-block",
            }}
          />
          Rota mais curta
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
          <span
            style={{
              width: 22,
              height: 0,
              borderTop: "4px solid #2e7d32",
              display: "inline-block",
            }}
          />
          Rota mais acessível
        </div>
      </div>
    </div>
  );
}
