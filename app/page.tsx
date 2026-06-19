"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

const DEFAULT_PLAYERS = ["mati", "eze", "naza", "kalel", "lauti"];
const MAX_SQUAD = 4;
const STORAGE_KEY = "ruleta-pubg-state";

const SEGMENT_COLORS = [
  "#f5a623",
  "#4da6ff",
  "#3dd68c",
  "#ff5c5c",
  "#a78bfa",
  "#f472b6",
  "#38bdf8",
  "#fb923c",
  "#34d399",
  "#818cf8",
];

type StoredState = {
  players: string[];
  sitOutCounts: Record<string, number>;
  history: { bench: string[]; playing: string[]; date: string }[];
  fairMode: boolean;
  rotationOrder: string[];
  rotationIndex: number;
};

function loadState(): StoredState {
  if (typeof window === "undefined") {
    return {
      players: DEFAULT_PLAYERS,
      sitOutCounts: {},
      history: [],
      fairMode: true,
      rotationOrder: [],
      rotationIndex: 0,
    };
  }
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as StoredState;
      return {
        players: parsed.players?.length ? parsed.players : DEFAULT_PLAYERS,
        sitOutCounts: parsed.sitOutCounts ?? {},
        history: parsed.history ?? [],
        fairMode: parsed.fairMode ?? true,
        rotationOrder: parsed.rotationOrder ?? [],
        rotationIndex: parsed.rotationIndex ?? 0,
      };
    }
  } catch {
    /* ignore */
  }
  return {
    players: DEFAULT_PLAYERS,
    sitOutCounts: {},
    history: [],
    fairMode: true,
    rotationOrder: [],
    rotationIndex: 0,
  };
}

function pickWeightedOne(
  pool: string[],
  sitOutCounts: Record<string, number>,
  fairMode: boolean
): string {
  if (!fairMode || pool.length === 1) {
    const idx = Math.floor(Math.random() * pool.length);
    return pool[idx];
  }

  const maxSitOut = Math.max(...pool.map((p) => sitOutCounts[p] ?? 0));
  const weights = pool.map((p) => maxSitOut - (sitOutCounts[p] ?? 0) + 1);
  const total = weights.reduce((a, b) => a + b, 0);
  let roll = Math.random() * total;

  for (let j = 0; j < pool.length; j++) {
    roll -= weights[j];
    if (roll <= 0) return pool[j];
  }

  return pool[pool.length - 1];
}

function buildRotationOrder(
  players: string[],
  sitOutCounts: Record<string, number>,
  fairMode: boolean
): string[] {
  const pool = [...players];
  const order: string[] = [];

  while (pool.length > 0) {
    const picked = pickWeightedOne(pool, sitOutCounts, fairMode);
    order.push(picked);
    pool.splice(pool.indexOf(picked), 1);
  }

  return order;
}

function benchFromOrder(
  order: string[],
  index: number,
  benchCount: number
): string[] {
  return order.slice(index, index + benchCount);
}

function playingFromBench(players: string[], bench: string[]): string[] {
  return players.filter((p) => !bench.includes(p));
}

function buildWheelGradient(players: string[]): string {
  if (players.length === 0) return "conic-gradient(#333 0deg, #333 360deg)";
  const step = 360 / players.length;
  const stops = players.map((_, i) => {
    const color = SEGMENT_COLORS[i % SEGMENT_COLORS.length];
    const start = i * step;
    const end = (i + 1) * step;
    return `${color} ${start}deg ${end}deg`;
  });
  return `conic-gradient(from -90deg, ${stops.join(", ")})`;
}

export default function Home() {
  const [players, setPlayers] = useState<string[]>(DEFAULT_PLAYERS);
  const [sitOutCounts, setSitOutCounts] = useState<Record<string, number>>({});
  const [history, setHistory] = useState<
    StoredState["history"]
  >([]);
  const [fairMode, setFairMode] = useState(true);
  const [rotationOrder, setRotationOrder] = useState<string[]>([]);
  const [rotationIndex, setRotationIndex] = useState(0);
  const [newName, setNewName] = useState("");
  const [spinning, setSpinning] = useState(false);
  const [rotation, setRotation] = useState(0);
  const [result, setResult] = useState<{
    bench: string[];
    playing: string[];
  } | null>(null);

  const pendingResult = useRef<{
    bench: string[];
    playing: string[];
    order: string[];
    index: number;
  } | null>(null);

  useEffect(() => {
    const saved = loadState();
    setPlayers(saved.players);
    setSitOutCounts(saved.sitOutCounts);
    setHistory(saved.history);
    setFairMode(saved.fairMode);
    setRotationOrder(saved.rotationOrder);
    setRotationIndex(saved.rotationIndex);
    if (saved.rotationOrder.length > 0 && saved.rotationIndex < saved.rotationOrder.length) {
      const bc = Math.max(0, saved.players.length - MAX_SQUAD);
      const bench = benchFromOrder(saved.rotationOrder, saved.rotationIndex, bc);
      if (bench.length > 0) {
        setResult({
          bench,
          playing: playingFromBench(saved.players, bench),
        });
      }
    }
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        players,
        sitOutCounts,
        history,
        fairMode,
        rotationOrder,
        rotationIndex,
      })
    );
  }, [players, sitOutCounts, history, fairMode, rotationOrder, rotationIndex]);

  const benchCount = Math.max(0, players.length - MAX_SQUAD);
  const roundsInCycle =
    benchCount > 0 ? Math.ceil(players.length / benchCount) : 0;
  const currentRoundNum =
    benchCount > 0 && rotationOrder.length > 0
      ? Math.floor(rotationIndex / benchCount) + 1
      : 0;
  const hasActiveOrder =
    rotationOrder.length > 0 &&
    rotationIndex + benchCount < rotationOrder.length;
  const orderComplete =
    rotationOrder.length > 0 &&
    rotationIndex + benchCount >= rotationOrder.length &&
    result !== null;

  const wheelGradient = useMemo(
    () => buildWheelGradient(players),
    [players]
  );

  const animateToPlayer = useCallback(
    (playerName: string) => {
      const idx = players.indexOf(playerName);
      if (idx === -1) return;
      const segmentAngle = 360 / players.length;
      const segmentCenter = idx * segmentAngle + segmentAngle / 2;
      const extraSpins = 4 + Math.floor(Math.random() * 2);
      setRotation(
        (prev) =>
          prev +
          extraSpins * 360 +
          (360 - segmentCenter) +
          (Math.random() * segmentAngle * 0.5 - segmentAngle * 0.25)
      );
    },
    [players]
  );

  const applyRound = useCallback(
    (bench: string[], playing: string[], order: string[], index: number) => {
      setSitOutCounts((prev) => {
        const next = { ...prev };
        bench.forEach((p) => {
          next[p] = (next[p] ?? 0) + 1;
        });
        return next;
      });

      setHistory((prev) => [
        {
          bench,
          playing,
          date: new Date().toLocaleString("es-AR", {
            day: "2-digit",
            month: "2-digit",
            hour: "2-digit",
            minute: "2-digit",
          }),
        },
        ...prev.slice(0, 19),
      ]);

      setRotationOrder(order);
      setRotationIndex(index);
      setResult({ bench, playing });
    },
    []
  );

  const addPlayer = () => {
    const name = newName.trim().toLowerCase();
    if (!name) return;
    if (players.some((p) => p.toLowerCase() === name)) return;
    setPlayers((prev) => [...prev, name]);
    setNewName("");
    setResult(null);
    setRotationOrder([]);
    setRotationIndex(0);
  };

  const removePlayer = (name: string) => {
    if (players.length <= MAX_SQUAD) return;
    setPlayers((prev) => prev.filter((p) => p !== name));
    setResult(null);
    setRotationOrder([]);
    setRotationIndex(0);
  };

  const spin = useCallback(() => {
    if (spinning || players.length === 0) return;

    if (players.length <= MAX_SQUAD) {
      setResult({ bench: [], playing: [...players] });
      setRotationOrder([]);
      setRotationIndex(0);
      return;
    }

    const order = buildRotationOrder(players, sitOutCounts, fairMode);
    const bench = benchFromOrder(order, 0, benchCount);
    const playing = playingFromBench(players, bench);

    pendingResult.current = { bench, playing, order, index: 0 };
    setSpinning(true);
    setResult(null);
    animateToPlayer(bench[0]);
  }, [spinning, players, benchCount, sitOutCounts, fairMode, animateToPlayer]);

  const nextRound = useCallback(() => {
    if (spinning || !hasActiveOrder) return;

    const newIndex = rotationIndex + benchCount;
    const bench = benchFromOrder(rotationOrder, newIndex, benchCount);
    const playing = playingFromBench(players, bench);

    pendingResult.current = {
      bench,
      playing,
      order: rotationOrder,
      index: newIndex,
    };
    setSpinning(true);
    setResult(null);
    animateToPlayer(bench[0]);
  }, [
    spinning,
    hasActiveOrder,
    rotationOrder,
    rotationIndex,
    benchCount,
    players,
    animateToPlayer,
  ]);

  const onSpinEnd = () => {
    if (!spinning || !pendingResult.current) return;
    const { bench, playing, order, index } = pendingResult.current;

    applyRound(bench, playing, order, index);
    setSpinning(false);
    pendingResult.current = null;
  };

  const resetStats = () => {
    setSitOutCounts({});
    setHistory([]);
    setResult(null);
    setRotationOrder([]);
    setRotationIndex(0);
  };

  return (
    <div className="app">
      <header>
        <h1>Ruleta PUBG</h1>
        <p>
          {players.length} jugadores · squad de {MAX_SQUAD} ·{" "}
          {benchCount > 0
            ? `${benchCount} queda${benchCount > 1 ? "n" : ""} afuera`
            : "todos juegan"}
        </p>
      </header>

      <div className="layout">
        <section className="wheel-section">
          {players.length <= MAX_SQUAD && players.length > 0 && (
            <div className="warning" style={{ width: "100%" }}>
              Con {players.length} o menos jugadores todos entran al squad. Agregá
              más para activar la rotación.
            </div>
          )}

          <div className="wheel-container">
            <div className="wheel-pointer" />
            <div
              className="wheel"
              style={{
                background: wheelGradient,
                transform: `rotate(${rotation}deg)`,
              }}
              onTransitionEnd={onSpinEnd}
            />
            <div className="wheel-center">🎯</div>
          </div>

          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              gap: "0.4rem",
              justifyContent: "center",
              maxWidth: 340,
            }}
          >
            {players.map((name, i) => (
              <span
                key={name}
                className="chip"
                style={{
                  background: `${SEGMENT_COLORS[i % SEGMENT_COLORS.length]}22`,
                  color: SEGMENT_COLORS[i % SEGMENT_COLORS.length],
                  border: `1px solid ${SEGMENT_COLORS[i % SEGMENT_COLORS.length]}55`,
                }}
              >
                {name}
              </span>
            ))}
          </div>

          <div className="action-row">
            <button
              className="spin-btn"
              onClick={spin}
              disabled={spinning || players.length === 0}
            >
              {spinning
                ? "Girando..."
                : rotationOrder.length > 0
                  ? "Nuevo orden"
                  : "Girar ruleta"}
            </button>

            {hasActiveOrder && (
              <button
                className="next-btn"
                onClick={nextRound}
                disabled={spinning}
              >
                Siguiente partida
              </button>
            )}
          </div>

          {result && (
            <div className="result-card">
              {rotationOrder.length > 0 && (
                <p className="round-label">
                  Partida {currentRoundNum} de {roundsInCycle}
                </p>
              )}
              {result.bench.length > 0 ? (
                <>
                  <h3>Queda afuera</h3>
                  <div className="result-row">
                    {result.bench.map((p) => (
                      <span key={p} className="chip bench">
                        {p}
                      </span>
                    ))}
                  </div>
                  <h3>Squad ({result.playing.length})</h3>
                  <div className="result-row">
                    {result.playing.map((p) => (
                      <span key={p} className="chip play">
                        {p}
                      </span>
                    ))}
                  </div>
                </>
              ) : (
                <>
                  <h3>Todos juegan</h3>
                  <div className="result-row">
                    {result.playing.map((p) => (
                      <span key={p} className="chip play">
                        {p}
                      </span>
                    ))}
                  </div>
                </>
              )}
            </div>
          )}

          {rotationOrder.length > 0 && benchCount > 0 && (
            <div className="result-card order-card">
              <h3>Orden de rotación</h3>
              <ol className="order-list">
                {Array.from({ length: roundsInCycle }, (_, round) => {
                  const start = round * benchCount;
                  const names = rotationOrder.slice(start, start + benchCount);
                  if (names.length === 0) return null;
                  const isDone = start < rotationIndex;
                  const isCurrent = start === rotationIndex;
                  return (
                    <li
                      key={round}
                      className={`order-item${isDone ? " done" : ""}${isCurrent ? " current" : ""}`}
                    >
                      <span className="order-num">{round + 1}</span>
                      <span className="order-names">
                        {names.join(", ")} {isCurrent && "← ahora"}
                        {isDone && !isCurrent && " ✓"}
                      </span>
                    </li>
                  );
                })}
              </ol>
              {orderComplete && (
                <p className="help-text" style={{ marginTop: "0.75rem" }}>
                  Ciclo completo. Girá de nuevo para un nuevo orden.
                </p>
              )}
            </div>
          )}
        </section>

        <aside className="sidebar">
          <div className="panel">
            <h2>Jugadores</h2>
            <ul className="player-list">
              {players.map((name) => (
                <li key={name} className="player-item">
                  <div>
                    <span>{name}</span>
                    <span className="player-stats">
                      {sitOutCounts[name]
                        ? `${sitOutCounts[name]}× afuera`
                        : "nunca afuera"}
                    </span>
                  </div>
                  {players.length > MAX_SQUAD && (
                    <button
                      className="remove-btn"
                      onClick={() => removePlayer(name)}
                      aria-label={`Quitar ${name}`}
                    >
                      ×
                    </button>
                  )}
                </li>
              ))}
            </ul>
            <form
              className="add-form"
              onSubmit={(e) => {
                e.preventDefault();
                addPlayer();
              }}
            >
              <input
                type="text"
                placeholder="Agregar jugador..."
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                maxLength={20}
              />
              <button type="submit">+</button>
            </form>
          </div>

          <div className="panel">
            <h2>Rotación justa</h2>
            <div className="toggle-row">
              <label htmlFor="fair-mode">
                Priorizar quien menos se sentó
              </label>
              <label className="toggle">
                <input
                  id="fair-mode"
                  type="checkbox"
                  checked={fairMode}
                  onChange={(e) => setFairMode(e.target.checked)}
                />
                <span className="toggle-slider" />
              </label>
            </div>
            <p className="help-text">
              Al girar se define el orden completo de quién queda afuera en
              cada partida. Usá &quot;Siguiente partida&quot; para avanzar sin
              volver a girar. El modo justo favorece a quienes llevan menos
              rotaciones afuera.
            </p>
            <button
              className="spin-btn"
              style={{
                marginTop: "1rem",
                padding: "0.5rem 1rem",
                fontSize: "0.8rem",
                width: "100%",
                background: "var(--surface-2)",
                color: "var(--muted)",
                boxShadow: "none",
              }}
              onClick={resetStats}
            >
              Resetear historial
            </button>
          </div>

          <div className="panel">
            <h2>Historial</h2>
            {history.length === 0 ? (
              <p className="empty-state">Todavía no giraron la ruleta.</p>
            ) : (
              <ul className="history-list">
                {history.map((entry, i) => (
                  <li key={i} className="history-item">
                    [{entry.date}] Afuera:{" "}
                    <strong>{entry.bench.join(", ") || "—"}</strong>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
