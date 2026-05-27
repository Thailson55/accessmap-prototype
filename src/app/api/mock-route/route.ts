import { NextRequest, NextResponse } from "next/server";

type UserProfile = "wheelchair" | "elderly" | "general";

type RouteOption = {
  id: "shortest" | "accessible";
  label: string;
  distanceMeters: number;
  averageFi: number;
  criticalObstacles: string[];
  coordinates: [number, number][];
};

type Point = [number, number];

const placeCoordinates: Record<string, Point> = {
  Terminal: [-22.7396, -47.3334],
  "Praça Central": [-22.7403, -47.3317],
  Hospital: [-22.7379, -47.3326],
  Prefeitura: [-22.7388, -47.3295],
  Parque: [-22.7412, -47.3298],
  "Centro Cultural": [-22.7391, -47.3304],
  "Biblioteca Municipal": [-22.7409, -47.3329],
  Universidade: [-22.7421, -47.3338],
  "Estação de Trem": [-22.7368, -47.3314],
  Shopping: [-22.7372, -47.3291],
  "Ginásio": [-22.7417, -47.3311],
  "Rodoviária": [-22.7384, -47.3342],
};

const profilePenalty: Record<UserProfile, number> = {
  wheelchair: 500,
  elderly: 350,
  general: 180,
};

const profileSeverity: Record<UserProfile, number> = {
  wheelchair: 1.35,
  elderly: 1.12,
  general: 0.95,
};

const profileDetour: Record<UserProfile, number> = {
  wheelchair: 1.4,
  elderly: 1.05,
  general: 0.75,
};

function interpolate(start: Point, end: Point, t: number): Point {
  return [start[0] + (end[0] - start[0]) * t, start[1] + (end[1] - start[1]) * t];
}

function metersBetween(a: Point, b: Point): number {
  const latFactor = 111_320;
  const lonFactor = 102_900;
  const dLat = (b[0] - a[0]) * latFactor;
  const dLon = (b[1] - a[1]) * lonFactor;

  return Math.sqrt(dLat * dLat + dLon * dLon);
}

function polylineLengthMeters(points: Point[]): number {
  let total = 0;
  for (let i = 1; i < points.length; i += 1) {
    total += metersBetween(points[i - 1], points[i]);
  }
  return Math.round(total);
}

function hashSeed(input: string): number {
  let hash = 0;
  for (let i = 0; i < input.length; i += 1) {
    hash = (hash * 31 + input.charCodeAt(i)) >>> 0;
  }
  return hash;
}

function normalizeSeed(seed: number): number {
  return (seed % 1000) / 1000;
}

function shortestRouteCoordinates(start: Point, end: Point, detourFactor: number): Point[] {
  const mid = interpolate(start, end, 0.5);
  const jog: Point = [
    mid[0] + 0.00035 * detourFactor,
    mid[1] - 0.0002 * Math.max(detourFactor * 0.9, 0.6),
  ];

  return [start, interpolate(start, end, 0.25), jog, interpolate(start, end, 0.75), end];
}

function accessibleRouteCoordinates(
  start: Point,
  end: Point,
  detourFactor: number
): Point[] {
  const quarter = interpolate(start, end, 0.25);
  const half = interpolate(start, end, 0.5);
  const threeQuarters = interpolate(start, end, 0.75);
  const factor = Math.max(detourFactor, 0.65);

  return [
    start,
    [quarter[0] - 0.00035 * factor, quarter[1] - 0.0001 * factor],
    [half[0] - 0.0005 * factor, half[1] + 0.00025 * factor],
    [threeQuarters[0] - 0.00025 * factor, threeQuarters[1] + 0.00035 * factor],
    end,
  ];
}

const criticalObstaclePool = [
  "Escada",
  "Trecho sem rampa",
  "Calçada com buracos",
  "Obra sem passagem lateral",
  "Inclinação acima de 10%",
  "Meio-fio sem rebaixo",
  "Piso tátil interrompido",
  "Poste no centro da calçada",
];

function pickCriticalObstacles(seed: number): string[] {
  const first = criticalObstaclePool[seed % criticalObstaclePool.length];
  const second = criticalObstaclePool[(seed + 3) % criticalObstaclePool.length];
  const maybeThird = criticalObstaclePool[(seed + 5) % criticalObstaclePool.length];

  return seed % 2 === 0 ? [first, second] : [first, second, maybeThird];
}

function buildRoutes(origin: string, destination: string, profile: UserProfile): RouteOption[] {
  const start = placeCoordinates[origin] ?? placeCoordinates.Terminal;
  const end = placeCoordinates[destination] ?? placeCoordinates.Prefeitura;
  const seed = hashSeed(`${origin}|${destination}`);
  const ratio = normalizeSeed(seed);
  const severity = profileSeverity[profile];
  const detourFactor = profileDetour[profile];

  const shortestCoordinates = shortestRouteCoordinates(start, end, detourFactor * 0.9);
  const accessibleCoordinates = accessibleRouteCoordinates(start, end, detourFactor);

  const shortestBaseFi = (0.58 + ratio * 0.32) * severity;
  const accessibleBaseFi = (0.07 + (1 - ratio) * 0.2) * (0.75 + severity * 0.1);
  const shortestFi = Math.min(1, Number(shortestBaseFi.toFixed(2)));
  const accessibleFi = Math.min(1, Number(accessibleBaseFi.toFixed(2)));

  const shortestObstacles = pickCriticalObstacles(seed);
  const accessibleObstacles =
    profile === "wheelchair"
      ? seed % 4 === 0
        ? ["Rampa estreita"]
        : []
      : profile === "elderly"
        ? seed % 3 === 0
          ? ["Piso irregular leve"]
          : []
        : seed % 5 === 0
          ? ["Fluxo intenso de pedestres"]
          : [];

  return [
    {
      id: "shortest",
      label: "Rota mais curta",
      distanceMeters: polylineLengthMeters(shortestCoordinates),
      averageFi: shortestFi,
      criticalObstacles: shortestObstacles,
      coordinates: shortestCoordinates,
    },
    {
      id: "accessible",
      label: "Rota mais acessível",
      distanceMeters: polylineLengthMeters(accessibleCoordinates),
      averageFi: accessibleFi,
      criticalObstacles: accessibleObstacles,
      coordinates: accessibleCoordinates,
    },
  ];
}

function obstaclePenalty(obstacles: string[], profile: UserProfile): number {
  const perObstacle =
    profile === "wheelchair" ? 55 : profile === "elderly" ? 35 : 20;

  return obstacles.length * perObstacle;
}

export async function GET(request: NextRequest) {
  const origin = request.nextUrl.searchParams.get("origin") ?? "Terminal";
  const destination = request.nextUrl.searchParams.get("destination") ?? "Prefeitura";

  const rawProfile = request.nextUrl.searchParams.get("profile");
  const profile: UserProfile =
    rawProfile === "elderly" || rawProfile === "general" || rawProfile === "wheelchair"
      ? rawProfile
      : "wheelchair";

  const penaltyFactor = profilePenalty[profile];
  const baseRoutes = buildRoutes(origin, destination, profile);

  const routes = baseRoutes.map((route) => {
    const totalCost =
      route.distanceMeters +
      route.averageFi * penaltyFactor +
      obstaclePenalty(route.criticalObstacles, profile);

    return {
      ...route,
      penaltyFactor,
      totalCost,
      origin,
      destination,
    };
  });

  const selected = routes.reduce((lowest, current) =>
    current.totalCost < lowest.totalCost ? current : lowest
  );

  return NextResponse.json({
    origin,
    destination,
    profile,
    selectedRouteId: selected.id,
    routes,
    generatedAt: new Date().toISOString(),
  });
}
