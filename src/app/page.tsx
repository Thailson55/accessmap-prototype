"use client";

import dynamic from "next/dynamic";
import { useState } from "react";
import styles from "./page.module.css";

type UserProfile = "wheelchair" | "elderly" | "general";

type RouteOption = {
  id: string;
  label: string;
  distanceMeters: number;
  averageFi: number;
  penaltyFactor: number;
  totalCost: number;
  criticalObstacles: string[];
  coordinates: [number, number][];
};

type MockApiResponse = {
  origin: string;
  destination: string;
  profile: UserProfile;
  selectedRouteId: string;
  routes: RouteOption[];
};

const MapView = dynamic(() => import("@/components/map-view"), {
  ssr: false,
});

const places = [
  "Terminal",
  "Praça Central",
  "Hospital",
  "Prefeitura",
  "Parque",
  "Centro Cultural",
  "Biblioteca Municipal",
  "Universidade",
  "Estação de Trem",
  "Shopping",
  "Ginásio",
  "Rodoviária",
];

export default function Home() {
  const [origin, setOrigin] = useState("Terminal");
  const [destination, setDestination] = useState("Prefeitura");
  const [profile, setProfile] = useState<UserProfile>("wheelchair");
  const [data, setData] = useState<MockApiResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function findRoute() {
    setLoading(true);
    setError(null);

    try {
      const params = new URLSearchParams({ origin, destination, profile });
      const response = await fetch(`/api/mock-route?${params.toString()}`);

      if (!response.ok) {
        throw new Error("Falha ao carregar rotas mock.");
      }

      const payload: MockApiResponse = await response.json();
      setData(payload);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro inesperado.");
      setData(null);
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className={styles.page}>
      <section className={styles.hero}>
        <p className={styles.kicker}>AccessMap Prototype</p>

        <h1>Rotas Inteligentes para Acessibilidade.</h1>

        <p>
          Selecione origem, destino e perfil para comparar rota curta vs rota acessível.
        </p>
      </section>

      <section className={styles.panel}>
        <div className={styles.controlsGrid}>
          <label>
            Origem
            <select value={origin} onChange={(event) => setOrigin(event.target.value)}>
              {places.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </label>

          <label>
            Destino
            <select
              value={destination}
              onChange={(event) => setDestination(event.target.value)}
            >
              {places.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </label>

          <label>
            Perfil
            <select
              value={profile}
              onChange={(event) => setProfile(event.target.value as UserProfile)}
            >
              <option value="wheelchair">Cadeirante</option>
              <option value="elderly">Idoso</option>
              <option value="general">Sem restrição</option>
            </select>
          </label>

          <button onClick={findRoute} disabled={loading}>
            {loading ? "Calculando..." : "Calcular rota"}
          </button>
        </div>

        {error ? <p className={styles.error}>{error}</p> : null}
      </section>

      <section className={styles.mapWrapper}>
        <MapView routes={data?.routes ?? []} selectedRouteId={data?.selectedRouteId ?? null} />
      </section>

      <section className={styles.cardsGrid}>
        {data?.routes.map((route) => {
          const isSelected = route.id === data.selectedRouteId;
          return (
            <article
              key={route.id}
              className={`${styles.routeCard} ${isSelected ? styles.selected : ""}`}
            >
              <h2>{route.label}</h2>
              <p>Distância: {route.distanceMeters} m</p>
              <p>FI médio: {route.averageFi.toFixed(2)}</p>
              <p>Penalidade: {route.penaltyFactor}</p>
              <p>
                Custo total: <strong>{route.totalCost.toFixed(0)}</strong>
              </p>
              <p>
                Obstáculos críticos: {route.criticalObstacles.length > 0 ? route.criticalObstacles.join(", ") : "Nenhum"}
              </p>
            </article>
          );
        })}
      </section>
    </main>
  );
}
