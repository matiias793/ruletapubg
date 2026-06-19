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
};

function loadState(): StoredState {
  if (typeof window === "undefined") {
    return {
      players: DEFAULT_PLAYERS,
      sitOutCounts: {},
      history: [],
      fairMode: true,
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
  };
}

function pickWeightedBench(
  players: string[],
  count: number,
  sitOutCounts: Record<string, number>,
  fairMode: boolean
): string[] {
  if (count >= players.length) return [...players];
  if (count <= 0) return [];

  const pool = [...players];
  const picked: string[] = [];

  for (let i = 0; i < count; i++) {
    if (pool.length === 0) break;

    if (!fairMode || pool.length === 1) {
      const idx = Math.floor(Math.random() * pool.length);
      picked.push(pool.splice(idx, 1)[0]);
      continue;
    }

    const maxSitOut = Math.max(...pool.map((p) => sitOutCounts[p] ?? 0));
    const weights = pool.map((p) => {
      const sits = sitOutCounts[p] ?? 0;
      return maxSitOut - sits + 1;
    });
    const total = weights.reduce((a, b) => a + b, 0);
    let roll = Math.random() * total;

    for (let j = 0; j < pool.length; j++) {
      roll -= weights[j];
      if (roll <= 0) {
        picked.push(pool.splice(j, 1)[0]);
        break;
      }
    }
  }

  return picked;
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
  const [newName, setNewName] = useState("");
  const [spinning, setSpinning] = useState(false);
  const [rotation, setRotation] = useState(0);
  const [result, setResult] = useState<{
    bench: string[];
    playing: string[];
  } | null>(null);

  const pendingResult = useRef<{ bench: string[]; playing: string[] } | null>(
    null
  );

  useEffect(() => {
    const saved = loadState();
    setPlayers(saved.players);
    setSitOutCounts(saved.sitOutCounts);
    setHistory(saved.history);
    setFairMode(saved.fairMode);
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ players, sitOutCounts, history, fairMode })
    );
  }, [players, sitOutCounts, history, fairMode]);

  const benchCount = Math.max(0, players.length - MAX_SQUAD);
  const wheelGradient = useMemo(
    () => buildWheelGradient(players),
    [players]
  );

  const addPlayer = () => {
    const name = newName.trim().toLowerCase();
    if (!name) return;
    if (players.some((p) => p.toLowerCase() === name)) return;
    setPlayers((prev) => [...prev, name]);
    setNewName("");
    setResult(null);
  };

  const removePlayer = (name: string) => {
    if (players.length <= MAX_SQUAD) return;
    setPlayers((prev) => prev.filter((p) => p !== name));
    setResult(null);
  };

  const spin = useCallback(() => {
    if (spinning || players.length === 0) return;

    if (players.length <= MAX_SQUAD) {
      setResult({
        bench: [],
        playing: [...players],
      });
      return;
    }

    const bench = pickWeightedBench(
      players,
      benchCount,
      sitOutCounts,
      fairMode
    );
    const playing = players.filter((p) => !bench.includes(p));

    const primaryBench = bench[0];
    const idx = players.indexOf(primaryBench);
    const segmentAngle = 360 / players.length;
    const segmentCenter = idx * segmentAngle + segmentAngle / 2;
    const extraSpins = 5 + Math.floor(Math.random() * 3);
    const targetRotation =
      rotation +
      extraSpins * 360 +
      (360 - segmentCenter) +
      (Math.random() * segmentAngle * 0.6 - segmentAngle * 0.3);

    pendingResult.current = { bench, playing };
    setSpinning(true);
    setResult(null);
    setRotation(targetRotation);
  }, [spinning, players, benchCount, sitOutCounts, fairMode, rotation]);

  const onSpinEnd = () => {
    if (!spinning || !pendingResult.current) return;
    const { bench, playing } = pendingResult.current;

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

    setResult({ bench, playing });
    setSpinning(false);
    pendingResult.current = null;
  };

  const resetStats = () => {
    setSitOutCounts({});
    setHistory([]);
    setResult(null);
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

          <button
            className="spin-btn"
            onClick={spin}
            disabled={spinning || players.length === 0}
          >
            {spinning ? "Girando..." : "Girar ruleta"}
          </button>

          {result && (
            <div className="result-card">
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
              Con {players.length} jugadores, {benchCount || 0} queda
              {benchCount === 1 ? "" : "n"} en el banco por partida. El modo
              justo favorece a quienes llevan menos rotaciones afuera.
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
