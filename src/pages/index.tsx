import Head from "next/head";
import { useState, useEffect, useCallback } from "react";
import { Play, Info, Trophy, Clock } from "lucide-react";

interface Node {
  id: number;
  label: string;
  x: number;
  y: number;
}

interface Level {
  id: number;
  name: string;
  nodes: Node[];
  dist: number[][];
  start: number;
}

const LEVELS: Level[] = [
  {
    id: 1,
    name: "Level 1 – 4 Cities",
    nodes: [
      { id: 0, label: "A", x: 70, y: 70 },
      { id: 1, label: "B", x: 290, y: 60 },
      { id: 2, label: "C", x: 300, y: 220 },
      { id: 3, label: "D", x: 90, y: 260 },
    ],
    dist: [
      [0, 10, 15, 20],
      [10, 0, 35, 25],
      [15, 35, 0, 30],
      [20, 25, 30, 0],
    ],
    start: 0,
  },
  {
    id: 2,
    name: "Level 2 – 5 Cities",
    nodes: [
      { id: 0, label: "A", x: 180, y: 40 },
      { id: 1, label: "B", x: 320, y: 120 },
      { id: 2, label: "C", x: 260, y: 300 },
      { id: 3, label: "D", x: 90, y: 310 },
      { id: 4, label: "E", x: 40, y: 120 },
    ],
    dist: [
      [0, 14, 18, 20, 11],
      [14, 0, 26, 24, 12],
      [18, 26, 0, 16, 22],
      [20, 24, 16, 0, 19],
      [11, 12, 22, 19, 0],
    ],
    start: 0,
  },
  {
    id: 3,
    name: "Level 3 – 6 Cities",
    nodes: [
      { id: 0, label: "A", x: 50, y: 60 },
      { id: 1, label: "B", x: 250, y: 60 },
      { id: 2, label: "C", x: 330, y: 150 },
      { id: 3, label: "D", x: 290, y: 300 },
      { id: 4, label: "E", x: 140, y: 330 },
      { id: 5, label: "F", x: 30, y: 200 },
    ],
    dist: [
      [0, 9, 17, 24, 20, 13],
      [9, 0, 12, 22, 18, 10],
      [17, 12, 0, 14, 19, 21],
      [24, 22, 14, 0, 11, 16],
      [20, 18, 19, 11, 0, 15],
      [13, 10, 21, 16, 15, 0],
    ],
    start: 0,
  },
];

function permutations(arr: number[]): number[][] {
  const res: number[][] = [];
  const a = arr.slice();
  const c = new Array(a.length).fill(0);
  res.push(a.slice());
  let i = 0;
  while (i < a.length) {
    if (c[i] < i) {
      if (i % 2 === 0) {
        [a[0], a[i]] = [a[i], a[0]];
      } else {
        [a[c[i]], a[i]] = [a[i], a[c[i]]];
      }
      res.push(a.slice());
      c[i]++;
      i = 0;
    } else {
      c[i] = 0;
      i++;
    }
  }
  return res;
}

function routeDistance(
  order: number[],
  dist: number[][],
  start: number,
): number {
  let total = 0;
  let prev = start;
  for (const nxt of order) {
    total += dist[prev][nxt];
    prev = nxt;
  }
  total += dist[prev][start];
  return total;
}

function computeOptimal(dist: number[][], start: number) {
  const n = dist.length;
  const cities = [...Array(n).keys()].filter((i) => i !== start);
  const perms = permutations(cities);
  let best = Infinity;
  let bestRoutes: number[][] = [];
  for (const p of perms) {
    const d = routeDistance(p, dist, start);
    if (d < best) {
      best = d;
      bestRoutes = [p.slice()];
    } else if (d === best) {
      bestRoutes.push(p.slice());
    }
  }
  return { best, bestRoutes, count: perms.length };
}

function primMST(dist: number[][], start: number) {
  const n = dist.length;
  const visited = new Array(n).fill(false);
  const parent = new Array(n).fill(-1);
  const key = new Array(n).fill(Infinity);
  const steps: { from: number; to: number; weight: number }[] = [];

  key[start] = 0;

  for (let count = 0; count < n - 1; count++) {
    let u = -1;
    for (let v = 0; v < n; v++) {
      if (!visited[v] && (u === -1 || key[v] < key[u])) {
        u = v;
      }
    }

    visited[u] = true;

    if (parent[u] !== -1) {
      steps.push({ from: parent[u], to: u, weight: dist[parent[u]][u] });
    }

    for (let v = 0; v < n; v++) {
      if (!visited[v] && dist[u][v] < key[v]) {
        key[v] = dist[u][v];
        parent[v] = u;
      }
    }
  }

  return steps;
}

export default function TravelingSalesmanGame() {
  const [gameMode, setGameMode] = useState<
    "menu" | "explorer" | "challenger" | "hunt"
  >("menu");
  const [levelIdx, setLevelIdx] = useState(0);
  const [selection, setSelection] = useState<number[]>([]);
  const [score, setScore] = useState(0);
  const [history, setHistory] = useState<
    { order: number[]; distance: number }[]
  >([]);
  const [revealed, setRevealed] = useState(false);
  const [timeLeft, setTimeLeft] = useState(60);
  const [showHint, setShowHint] = useState(false);
  const [primSteps, setPrimSteps] = useState<
    { from: number; to: number; weight: number }[]
  >([]);
  const [currentPrimStep, setCurrentPrimStep] = useState(0);
  const [msg, setMsg] = useState("");

  useEffect(() => {
    let timer: NodeJS.Timeout;
    if (gameMode === "challenger" && timeLeft > 0) {
      timer = setTimeout(() => setTimeLeft((prev) => prev - 1), 1000);
    }
    return () => {
      if (timer) clearTimeout(timer);
    };
  }, [gameMode, timeLeft]);

  const resetGame = useCallback(() => {
    setSelection([]);
    setHistory([]);
    setRevealed(false);
    setMsg("");
    setTimeLeft(60);
    setShowHint(false);
    setPrimSteps([]);
    setCurrentPrimStep(0);
  }, []);

  const startGame = useCallback(
    (mode: "explorer" | "challenger" | "hunt") => {
      setGameMode(mode);
      resetGame();
    },
    [resetGame],
  );

  const initLevel = useCallback(() => {
    resetGame();
  }, [resetGame]);

  const handleCityClick = useCallback(
    (cityId: number) => {
      if (gameMode === "menu") return;

      const L = LEVELS[levelIdx];
      if (cityId === L.start) return; // Can't select starting city

      setSelection((prev) => {
        if (prev.includes(cityId)) {
          return prev.filter((id) => id !== cityId);
        } else {
          return [...prev, cityId];
        }
      });
    },
    [gameMode, levelIdx],
  );

  const checkRoute = useCallback(() => {
    const L = LEVELS[levelIdx];
    const { best } = computeOptimal(L.dist, L.start);

    if (selection.length !== L.nodes.length - 1) {
      setMsg("Select all cities (excluding A) to form a complete route.");
      return;
    }

    const total = routeDistance(selection, L.dist, L.start);
    setHistory((prev) => [
      { order: selection.slice(), distance: total },
      ...prev.slice(0, 9),
    ]);

    if (total === best) {
      setMsg("🎉 Correct! You found a shortest route.");
      setScore((prev) => prev + 10);
      if (levelIdx < LEVELS.length - 1) {
        setTimeout(() => {
          setLevelIdx((prev) => prev + 1);
          setSelection([]);
          setMsg("");
        }, 900);
      }
    } else {
      setMsg(`Route total = ${total}. Not optimal. Keep trying!`);
      setScore((prev) => Math.max(0, prev - 1));
    }
  }, [levelIdx, selection]);

  const toggleHint = useCallback(() => {
    if (!showHint) {
      const L = LEVELS[levelIdx];
      const steps = primMST(L.dist, L.start);
      setPrimSteps(steps);
      setCurrentPrimStep(0);
    }
    setShowHint((prev) => !prev);
  }, [showHint, levelIdx]);

  const nextPrimStep = useCallback(() => {
    if (currentPrimStep < primSteps.length - 1) {
      setCurrentPrimStep((prev) => prev + 1);
    }
  }, [currentPrimStep, primSteps.length]);

  const prevPrimStep = useCallback(() => {
    if (currentPrimStep > 0) {
      setCurrentPrimStep((prev) => prev - 1);
    }
  }, [currentPrimStep]);

  if (gameMode === "menu") {
    return (
      <div
        className="min-h-screen"
        style={{
          background: `radial-gradient(1200px 600px at 80% -10%, rgba(250, 204, 21,.25), transparent), radial-gradient(900px 500px at 0% 100%, rgba(236,72,153,.25), transparent), #020617`,
          color: "#f8fafc",
          fontFamily: "ui-sans-serif, system-ui, sans-serif",
        }}
      >
        <Head>
          <title>Travel Salesman Hunt – Level-Based TSP</title>
          <meta
            name="description"
            content="Interactive Traveling Salesman Problem game"
          />
        </Head>

        <div className="flex items-center justify-center min-h-screen p-4">
          <div
            style={{
              background:
                "linear-gradient(180deg, rgba(255,255,255,.05), rgba(255,255,255,.00))",
              border: "2px solid #334155",
              borderRadius: "20px",
              padding: "32px",
              boxShadow: "0 8px 20px rgba(0,0,0,.45)",
              maxWidth: "500px",
              width: "100%",
              textAlign: "center",
            }}
          >
            <h1
              style={{
                fontSize: "clamp(22px, 3vw, 34px)",
                margin: "0 0 16px 0",
                letterSpacing: ".5px",
                background: "linear-gradient(90deg, #38bdf8, #f472b6)",
                WebkitBackgroundClip: "text",
                WebkitTextFillColor: "transparent",
                fontWeight: "700",
              }}
            >
              Travel Salesman Hunt
            </h1>
            <p
              style={{
                color: "#94a3b8",
                fontSize: "15px",
                marginBottom: "32px",
              }}
            >
              Start at city A, choose an order for remaining cities, and try to
              match the <strong>true shortest tour</strong> (A → … → A). Levels
              scale cities to reveal factorial blow-up.
            </p>

            <div className="space-y-4">
              <button
                onClick={() => startGame("explorer")}
                style={{
                  width: "100%",
                  appearance: "none",
                  border: "none",
                  background: "linear-gradient(135deg, #38bdf8, #f472b6)",
                  color: "white",
                  fontWeight: "600",
                  padding: "12px 20px",
                  borderRadius: "12px",
                  cursor: "pointer",
                  transition: ".2s transform, .2s box-shadow",
                  marginBottom: "12px",
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.transform = "translateY(-2px)";
                  e.currentTarget.style.boxShadow =
                    "0 10px 24px rgba(0,0,0,.35)";
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.transform = "translateY(0)";
                  e.currentTarget.style.boxShadow = "none";
                }}
              >
                <Play
                  size={20}
                  style={{ display: "inline", marginRight: "8px" }}
                />
                Explorer Mode
              </button>

              <button
                onClick={() => startGame("challenger")}
                style={{
                  width: "100%",
                  appearance: "none",
                  border: "none",
                  background: "linear-gradient(135deg, #ef4444, #dc2626)",
                  color: "white",
                  fontWeight: "600",
                  padding: "12px 20px",
                  borderRadius: "12px",
                  cursor: "pointer",
                  transition: ".2s transform, .2s box-shadow",
                  marginBottom: "12px",
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.transform = "translateY(-2px)";
                  e.currentTarget.style.boxShadow =
                    "0 10px 24px rgba(0,0,0,.35)";
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.transform = "translateY(0)";
                  e.currentTarget.style.boxShadow = "none";
                }}
              >
                <Trophy
                  size={20}
                  style={{ display: "inline", marginRight: "8px" }}
                />
                Challenger Mode
              </button>

              <button
                onClick={() => startGame("hunt")}
                style={{
                  width: "100%",
                  appearance: "none",
                  border: "none",
                  background: "linear-gradient(135deg, #22c55e, #16a34a)",
                  color: "white",
                  fontWeight: "600",
                  padding: "12px 20px",
                  borderRadius: "12px",
                  cursor: "pointer",
                  transition: ".2s transform, .2s box-shadow",
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.transform = "translateY(-2px)";
                  e.currentTarget.style.boxShadow =
                    "0 10px 24px rgba(0,0,0,.35)";
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.transform = "translateY(0)";
                  e.currentTarget.style.boxShadow = "none";
                }}
              >
                <Info
                  size={20}
                  style={{ display: "inline", marginRight: "8px" }}
                />
                Hunt Mode (Level-Based)
              </button>

              <div
                style={{
                  fontSize: "13px",
                  color: "#94a3b8",
                  marginTop: "16px",
                }}
              >
                <p>
                  <strong>Explorer:</strong> Take your time to find the best
                  route
                </p>
                <p>
                  <strong>Challenger:</strong> 60-second time limit!
                </p>
                <p>
                  <strong>Hunt:</strong> Level-based progression with hints
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const L = LEVELS[levelIdx];
  const { best, bestRoutes, count } = computeOptimal(L.dist, L.start);
  const currentDistance = selection.length
    ? routeDistance(selection, L.dist, L.start)
    : 0;

  return (
    <div
      className="min-h-screen"
      style={{
        background: `radial-gradient(1200px 600px at 80% -10%, rgba(250, 204, 21,.25), transparent), radial-gradient(900px 500px at 0% 100%, rgba(236,72,153,.25), transparent), #020617`,
        color: "#f8fafc",
        fontFamily: "ui-sans-serif, system-ui, sans-serif",
        padding: "24px",
      }}
    >
      <Head>
        <title>Travel Salesman Hunt – Level-Based TSP</title>
      </Head>

      <div style={{ maxWidth: "1100px", margin: "0 auto" }}>
        {/* Header */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "12px",
            marginBottom: "16px",
          }}
        >
          <div>
            <h1
              style={{
                fontSize: "clamp(22px, 3vw, 34px)",
                margin: "0",
                letterSpacing: ".5px",
                background: "linear-gradient(90deg, #38bdf8, #f472b6)",
                WebkitBackgroundClip: "text",
                WebkitTextFillColor: "transparent",
                fontWeight: "700",
              }}
            >
              Travel Salesman Hunt –{" "}
              {gameMode === "explorer"
                ? "Explorer"
                : gameMode === "challenger"
                  ? "Challenger"
                  : "Hunt"}{" "}
              Mode
            </h1>
            <div style={{ color: "#94a3b8", fontSize: "15px" }}>
              Start at city A, choose an order for remaining cities, and try to
              match the <strong>true shortest tour</strong> (A → … → A).
            </div>
          </div>
          <div style={{ display: "flex", gap: "8px" }}>
            {levelIdx > 0 && (
              <button
                onClick={() => {
                  setLevelIdx((prev) => prev - 1);
                  initLevel();
                }}
                style={{
                  appearance: "none",
                  border: "none",
                  background: "linear-gradient(135deg, #38bdf8, #f472b6)",
                  color: "white",
                  fontWeight: "600",
                  padding: "10px 16px",
                  borderRadius: "12px",
                  cursor: "pointer",
                }}
              >
                ⟵ Previous
              </button>
            )}
            {levelIdx < LEVELS.length - 1 && (
              <button
                onClick={() => {
                  setLevelIdx((prev) => prev + 1);
                  initLevel();
                }}
                style={{
                  appearance: "none",
                  border: "none",
                  background: "linear-gradient(135deg, #38bdf8, #f472b6)",
                  color: "white",
                  fontWeight: "600",
                  padding: "10px 16px",
                  borderRadius: "12px",
                  cursor: "pointer",
                }}
              >
                Next ⟶
              </button>
            )}
          </div>
        </div>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: window.innerWidth > 900 ? "1.2fr .8fr" : "1fr",
            gap: "20px",
          }}
        >
          {/* LEFT: Board */}
          <div
            style={{
              background:
                "linear-gradient(180deg, rgba(255,255,255,.05), rgba(255,255,255,.00))",
              border: "2px solid #334155",
              borderRadius: "20px",
              padding: "18px",
              boxShadow: "0 8px 20px rgba(0,0,0,.45)",
            }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                marginBottom: "10px",
                flexWrap: "wrap",
                gap: "12px",
              }}
            >
              <div style={{ display: "flex", gap: "12px", flexWrap: "wrap" }}>
                <div
                  style={{
                    background:
                      "linear-gradient(180deg, rgba(255,255,255,.07), rgba(255,255,255,.02))",
                    border: "1px solid #334155",
                    borderRadius: "14px",
                    padding: "12px 14px",
                    minWidth: "120px",
                    textAlign: "center",
                  }}
                >
                  <div style={{ color: "#94a3b8", fontSize: "13px" }}>
                    Level
                  </div>
                  <div
                    style={{
                      fontWeight: "700",
                      fontSize: "20px",
                      background: "linear-gradient(90deg, #38bdf8, #f472b6)",
                      WebkitBackgroundClip: "text",
                      WebkitTextFillColor: "transparent",
                    }}
                  >
                    {L.name}
                  </div>
                </div>
                <div
                  style={{
                    background:
                      "linear-gradient(180deg, rgba(255,255,255,.07), rgba(255,255,255,.02))",
                    border: "1px solid #334155",
                    borderRadius: "14px",
                    padding: "12px 14px",
                    minWidth: "120px",
                    textAlign: "center",
                  }}
                >
                  <div style={{ color: "#94a3b8", fontSize: "13px" }}>
                    Cities
                  </div>
                  <div
                    style={{
                      fontWeight: "700",
                      fontSize: "20px",
                      background: "linear-gradient(90deg, #38bdf8, #f472b6)",
                      WebkitBackgroundClip: "text",
                      WebkitTextFillColor: "transparent",
                    }}
                  >
                    {L.nodes.length}
                  </div>
                </div>
                <div
                  style={{
                    background:
                      "linear-gradient(180deg, rgba(255,255,255,.07), rgba(255,255,255,.02))",
                    border: "1px solid #334155",
                    borderRadius: "14px",
                    padding: "12px 14px",
                    minWidth: "120px",
                    textAlign: "center",
                  }}
                >
                  <div style={{ color: "#94a3b8", fontSize: "13px" }}>
                    Permutations
                  </div>
                  <div
                    style={{
                      fontWeight: "700",
                      fontSize: "20px",
                      background: "linear-gradient(90deg, #38bdf8, #f472b6)",
                      WebkitBackgroundClip: "text",
                      WebkitTextFillColor: "transparent",
                    }}
                  >
                    {count}
                  </div>
                </div>
                <div
                  style={{
                    background:
                      "linear-gradient(180deg, rgba(255,255,255,.07), rgba(255,255,255,.02))",
                    border: "1px solid #334155",
                    borderRadius: "14px",
                    padding: "12px 14px",
                    minWidth: "120px",
                    textAlign: "center",
                  }}
                >
                  <div style={{ color: "#94a3b8", fontSize: "13px" }}>
                    Best Distance
                  </div>
                  <div
                    style={{
                      fontWeight: "700",
                      fontSize: "20px",
                      background: "linear-gradient(90deg, #38bdf8, #f472b6)",
                      WebkitBackgroundClip: "text",
                      WebkitTextFillColor: "transparent",
                    }}
                  >
                    {revealed ? best : "—"}
                  </div>
                </div>
                {gameMode === "challenger" && (
                  <div
                    style={{
                      background:
                        "linear-gradient(180deg, rgba(255,255,255,.07), rgba(255,255,255,.02))",
                      border: "1px solid #334155",
                      borderRadius: "14px",
                      padding: "12px 14px",
                      minWidth: "120px",
                      textAlign: "center",
                    }}
                  >
                    <div style={{ color: "#94a3b8", fontSize: "13px" }}>
                      Time Left
                    </div>
                    <div
                      style={{
                        fontWeight: "700",
                        fontSize: "20px",
                        color: timeLeft < 10 ? "#ef4444" : "#22c55e",
                      }}
                    >
                      {timeLeft}s
                    </div>
                  </div>
                )}
              </div>
            </div>

            <div
              style={{
                background: "#020c1b",
                border: "2px solid #334155",
                borderRadius: "16px",
                padding: "8px",
                boxShadow: "inset 0 0 20px rgba(255,255,255,.05)",
              }}
            >
              <svg
                width="100%"
                height="420"
                viewBox="0 0 360 420"
                style={{
                  display: "block",
                  borderRadius: "12px",
                  background: `radial-gradient(600px 420px at 90% -30%, rgba(236,72,153,.12), transparent), radial-gradient(800px 500px at -20% 120%, rgba(56,189,248,.12), transparent), #030712`,
                }}
              >
                <defs>
                  <linearGradient id="gradSel" x1="0" x2="1">
                    <stop offset="0%" stopColor="#22d3ee" />
                    <stop offset="100%" stopColor="#60a5fa" />
                  </linearGradient>
                </defs>

                {/* Draw all edges */}
                {L.nodes.map((nodeA, i) =>
                  L.nodes.slice(i + 1).map((nodeB, j) => {
                    const actualJ = i + j + 1;
                    const route = [L.start, ...selection, L.start];
                    const isSelected = route.some((_, idx) => {
                      if (idx === route.length - 1) return false;
                      const a = Math.min(route[idx], route[idx + 1]);
                      const b = Math.max(route[idx], route[idx + 1]);
                      return (
                        a === Math.min(i, actualJ) && b === Math.max(i, actualJ)
                      );
                    });

                    return (
                      <g key={`${i}-${actualJ}`}>
                        <line
                          x1={nodeA.x}
                          y1={nodeA.y}
                          x2={nodeB.x}
                          y2={nodeB.y}
                          stroke={isSelected ? "url(#gradSel)" : "#334155"}
                          strokeWidth={isSelected ? "4" : "2"}
                          strokeLinecap="round"
                        />
                        <text
                          x={(nodeA.x + nodeB.x) / 2}
                          y={(nodeA.y + nodeB.y) / 2 - 6}
                          fill="#9ca3af"
                          fontSize="12"
                          textAnchor="middle"
                        >
                          {L.dist[i][actualJ]}
                        </text>
                      </g>
                    );
                  }),
                )}

                {/* Draw Prim's MST steps if hint is shown */}
                {showHint &&
                  primSteps.slice(0, currentPrimStep + 1).map((step, idx) => {
                    const fromNode = L.nodes[step.from];
                    const toNode = L.nodes[step.to];
                    return (
                      <line
                        key={`prim-${idx}`}
                        x1={fromNode.x}
                        y1={fromNode.y}
                        x2={toNode.x}
                        y2={toNode.y}
                        stroke="#22c55e"
                        strokeWidth="4"
                        strokeDasharray="6 6"
                        opacity="0.9"
                        strokeLinecap="round"
                      />
                    );
                  })}

                {/* Draw optimal route if revealed */}
                {revealed &&
                  bestRoutes.length > 0 &&
                  (() => {
                    const example = bestRoutes[0];
                    const route = [L.start, ...example, L.start];
                    return route.slice(0, -1).map((nodeId, idx) => {
                      const nextNodeId = route[idx + 1];
                      const fromNode = L.nodes[nodeId];
                      const toNode = L.nodes[nextNodeId];
                      return (
                        <line
                          key={`optimal-${idx}`}
                          x1={fromNode.x}
                          y1={fromNode.y}
                          x2={toNode.x}
                          y2={toNode.y}
                          stroke="#22c55e"
                          strokeWidth="4"
                          strokeDasharray="6 6"
                          opacity="0.9"
                          strokeLinecap="round"
                        />
                      );
                    });
                  })()}

                {/* Draw nodes */}
                {L.nodes.map((node) => (
                  <g key={node.id}>
                    <circle
                      cx={node.x}
                      cy={node.y}
                      r="16"
                      fill={node.id === L.start ? "#0b1224" : "#06122a"}
                      stroke={node.id === L.start ? "#22d3ee" : "#60a5fa"}
                      strokeWidth={node.id === L.start ? "3" : "2"}
                      style={{
                        cursor: node.id === L.start ? "default" : "pointer",
                      }}
                      onClick={() => handleCityClick(node.id)}
                    />
                    <text
                      x={node.x}
                      y={node.y + 4}
                      fill="#e5e7eb"
                      fontSize="13"
                      textAnchor="middle"
                      style={{ pointerEvents: "none" }}
                    >
                      {node.label}
                    </text>
                  </g>
                ))}
              </svg>
            </div>
          </div>

          {/* RIGHT: Controls */}
          <div
            style={{
              background:
                "linear-gradient(180deg, rgba(255,255,255,.05), rgba(255,255,255,.00))",
              border: "2px solid #334155",
              borderRadius: "20px",
              padding: "18px",
              boxShadow: "0 8px 20px rgba(0,0,0,.45)",
            }}
          >
            {/* Build Route Card */}
            <div
              style={{
                background:
                  "linear-gradient(180deg, rgba(255,255,255,.06), rgba(255,255,255,.01))",
                border: "1px solid #334155",
                borderRadius: "16px",
                padding: "14px",
                boxShadow: "0 4px 12px rgba(0,0,0,.4)",
                marginBottom: "10px",
              }}
            >
              <h3
                style={{
                  margin: "0 0 8px 0",
                  fontSize: "17px",
                  background: "linear-gradient(90deg, #38bdf8, #f472b6)",
                  WebkitBackgroundClip: "text",
                  WebkitTextFillColor: "transparent",
                  fontWeight: "600",
                }}
              >
                Build Route
              </h3>
              <div style={{ color: "#94a3b8" }}>
                Starting city is <strong>A</strong>. Click cities below to
                append to your visiting order. Press <em>Check Route</em> to
                score.
              </div>

              <div
                style={{
                  marginTop: "8px",
                  display: "flex",
                  flexWrap: "wrap",
                  gap: "8px",
                }}
              >
                {L.nodes
                  .filter(
                    (node) =>
                      node.id !== L.start && !selection.includes(node.id),
                  )
                  .map((node) => (
                    <button
                      key={node.id}
                      onClick={() => handleCityClick(node.id)}
                      style={{
                        background: "#1e40af",
                        border: "none",
                        color: "#f1f5f9",
                        fontWeight: "600",
                        padding: "9px 14px",
                        borderRadius: "999px",
                        cursor: "pointer",
                        userSelect: "none",
                        transition: ".2s background",
                      }}
                      onMouseEnter={(e) => {
                        e.currentTarget.style.background = "#2563eb";
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.background = "#1e40af";
                      }}
                    >
                      {node.label}
                    </button>
                  ))}
              </div>

              <div
                style={{
                  marginTop: "10px",
                  display: "flex",
                  gap: "8px",
                  flexWrap: "wrap",
                }}
              >
                <button
                  onClick={() => setSelection([])}
                  style={{
                    appearance: "none",
                    border: "none",
                    background: "linear-gradient(135deg, #38bdf8, #f472b6)",
                    color: "white",
                    fontWeight: "600",
                    padding: "10px 16px",
                    borderRadius: "12px",
                    cursor: "pointer",
                  }}
                >
                  Clear Selection
                </button>
                <button
                  onClick={checkRoute}
                  style={{
                    appearance: "none",
                    border: "none",
                    background: "linear-gradient(135deg, #4ade80, #22c55e)",
                    color: "white",
                    fontWeight: "600",
                    padding: "10px 16px",
                    borderRadius: "12px",
                    cursor: "pointer",
                  }}
                >
                  Check Route
                </button>
                <button
                  onClick={() => setRevealed(!revealed)}
                  style={{
                    appearance: "none",
                    border: "2px solid #38bdf8",
                    background: "transparent",
                    color: "#38bdf8",
                    fontWeight: "600",
                    padding: "8px 14px",
                    borderRadius: "12px",
                    cursor: "pointer",
                  }}
                >
                  {revealed ? "Hide" : "Reveal"} Optimal Route
                </button>
                <button
                  onClick={toggleHint}
                  style={{
                    appearance: "none",
                    border: "2px solid #facc15",
                    background: showHint ? "#facc15" : "transparent",
                    color: showHint ? "#000" : "#facc15",
                    fontWeight: "600",
                    padding: "8px 14px",
                    borderRadius: "12px",
                    cursor: "pointer",
                  }}
                >
                  <Info
                    size={16}
                    style={{ display: "inline", marginRight: "4px" }}
                  />
                  {showHint ? "Hide" : "Show"} Prim's Hint
                </button>
              </div>

              {msg && (
                <div
                  style={{
                    marginTop: "8px",
                    fontSize: "14px",
                    fontWeight: "600",
                    color: msg.includes("🎉") ? "#22c55e" : "#facc15",
                  }}
                >
                  {msg}
                </div>
              )}
            </div>

            {/* Prim's Algorithm Hint */}
            {showHint && (
              <div
                style={{
                  background:
                    "linear-gradient(180deg, rgba(255,255,255,.06), rgba(255,255,255,.01))",
                  border: "1px solid #334155",
                  borderRadius: "16px",
                  padding: "14px",
                  boxShadow: "0 4px 12px rgba(0,0,0,.4)",
                  marginBottom: "10px",
                }}
              >
                <h3
                  style={{
                    margin: "0 0 8px 0",
                    fontSize: "17px",
                    background: "linear-gradient(90deg, #38bdf8, #f472b6)",
                    WebkitBackgroundClip: "text",
                    WebkitTextFillColor: "transparent",
                    fontWeight: "600",
                  }}
                >
                  Prim's Algorithm Hint
                </h3>
                <div style={{ color: "#94a3b8", marginBottom: "8px" }}>
                  Step {currentPrimStep + 1} of {primSteps.length}: Building
                  Minimum Spanning Tree
                </div>
                {primSteps[currentPrimStep] && (
                  <div
                    style={{
                      color: "#22c55e",
                      fontSize: "14px",
                      marginBottom: "8px",
                    }}
                  >
                    Connect {L.nodes[primSteps[currentPrimStep].from].label} →{" "}
                    {L.nodes[primSteps[currentPrimStep].to].label} (weight:{" "}
                    {primSteps[currentPrimStep].weight})
                  </div>
                )}
                <div style={{ display: "flex", gap: "8px" }}>
                  <button
                    onClick={prevPrimStep}
                    disabled={currentPrimStep === 0}
                    style={{
                      appearance: "none",
                      border: "none",
                      background:
                        currentPrimStep === 0
                          ? "#374151"
                          : "linear-gradient(135deg, #38bdf8, #f472b6)",
                      color: "white",
                      fontWeight: "600",
                      padding: "8px 12px",
                      borderRadius: "8px",
                      cursor: currentPrimStep === 0 ? "not-allowed" : "pointer",
                    }}
                  >
                    Previous
                  </button>
                  <button
                    onClick={nextPrimStep}
                    disabled={currentPrimStep === primSteps.length - 1}
                    style={{
                      appearance: "none",
                      border: "none",
                      background:
                        currentPrimStep === primSteps.length - 1
                          ? "#374151"
                          : "linear-gradient(135deg, #38bdf8, #f472b6)",
                      color: "white",
                      fontWeight: "600",
                      padding: "8px 12px",
                      borderRadius: "8px",
                      cursor:
                        currentPrimStep === primSteps.length - 1
                          ? "not-allowed"
                          : "pointer",
                    }}
                  >
                    Next
                  </button>
                </div>
              </div>
            )}

            {/* Your Route Card */}
            <div
              style={{
                background:
                  "linear-gradient(180deg, rgba(255,255,255,.06), rgba(255,255,255,.01))",
                border: "1px solid #334155",
                borderRadius: "16px",
                padding: "14px",
                boxShadow: "0 4px 12px rgba(0,0,0,.4)",
                marginBottom: "10px",
              }}
            >
              <h3
                style={{
                  margin: "0 0 8px 0",
                  fontSize: "17px",
                  background: "linear-gradient(90deg, #38bdf8, #f472b6)",
                  WebkitBackgroundClip: "text",
                  WebkitTextFillColor: "transparent",
                  fontWeight: "600",
                }}
              >
                Your Route
              </h3>
              <div style={{ color: "#94a3b8" }}>
                A →{" "}
                {selection.map((id) => L.nodes[id].label).join(" → ") || "—"} →
                A
              </div>
              <div style={{ marginTop: "8px", display: "flex", gap: "12px" }}>
                <div
                  style={{
                    background:
                      "linear-gradient(180deg, rgba(255,255,255,.07), rgba(255,255,255,.02))",
                    border: "1px solid #334155",
                    borderRadius: "14px",
                    padding: "12px 14px",
                    minWidth: "120px",
                    textAlign: "center",
                  }}
                >
                  <div style={{ color: "#94a3b8", fontSize: "13px" }}>
                    Current Distance
                  </div>
                  <div
                    style={{
                      fontWeight: "700",
                      fontSize: "20px",
                      background: "linear-gradient(90deg, #38bdf8, #f472b6)",
                      WebkitBackgroundClip: "text",
                      WebkitTextFillColor: "transparent",
                    }}
                  >
                    {currentDistance}
                  </div>
                </div>
                <div
                  style={{
                    background:
                      "linear-gradient(180deg, rgba(255,255,255,.07), rgba(255,255,255,.02))",
                    border: "1px solid #334155",
                    borderRadius: "14px",
                    padding: "12px 14px",
                    minWidth: "120px",
                    textAlign: "center",
                  }}
                >
                  <div style={{ color: "#94a3b8", fontSize: "13px" }}>
                    Score
                  </div>
                  <div
                    style={{
                      fontWeight: "700",
                      fontSize: "20px",
                      background: "linear-gradient(90deg, #38bdf8, #f472b6)",
                      WebkitBackgroundClip: "text",
                      WebkitTextFillColor: "transparent",
                    }}
                  >
                    {score}
                  </div>
                </div>
              </div>
            </div>

            {/* History Card */}
            <div
              style={{
                background:
                  "linear-gradient(180deg, rgba(255,255,255,.06), rgba(255,255,255,.01))",
                border: "1px solid #334155",
                borderRadius: "16px",
                padding: "14px",
                boxShadow: "0 4px 12px rgba(0,0,0,.4)",
              }}
            >
              <h3
                style={{
                  margin: "0 0 8px 0",
                  fontSize: "17px",
                  background: "linear-gradient(90deg, #38bdf8, #f472b6)",
                  WebkitBackgroundClip: "text",
                  WebkitTextFillColor: "transparent",
                  fontWeight: "600",
                }}
              >
                History (last 10)
              </h3>
              <div style={{ maxHeight: "180px", overflow: "auto" }}>
                <table
                  style={{
                    width: "100%",
                    borderCollapse: "collapse",
                    fontSize: "14px",
                  }}
                >
                  <thead>
                    <tr>
                      <th
                        style={{
                          borderBottom: "1px solid #334155",
                          padding: "8px 6px",
                          textAlign: "left",
                          color: "#94a3b8",
                          fontWeight: "600",
                        }}
                      >
                        #
                      </th>
                      <th
                        style={{
                          borderBottom: "1px solid #334155",
                          padding: "8px 6px",
                          textAlign: "left",
                          color: "#94a3b8",
                          fontWeight: "600",
                        }}
                      >
                        Route
                      </th>
                      <th
                        style={{
                          borderBottom: "1px solid #334155",
                          padding: "8px 6px",
                          textAlign: "left",
                          color: "#94a3b8",
                          fontWeight: "600",
                        }}
                      >
                        Distance
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {history.map((h, idx) => {
                      const routeLabels = h.order
                        .map((id) => L.nodes[id].label)
                        .join(" → ");
                      return (
                        <tr
                          key={idx}
                          style={{ borderBottom: "1px solid #334155" }}
                        >
                          <td style={{ padding: "8px 6px" }}>{idx + 1}</td>
                          <td style={{ padding: "8px 6px" }}>
                            A → {routeLabels} → A
                          </td>
                          <td style={{ padding: "8px 6px" }}>{h.distance}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Back to Menu */}
            <button
              onClick={() => setGameMode("menu")}
              style={{
                width: "100%",
                marginTop: "10px",
                appearance: "none",
                border: "2px solid #38bdf8",
                background: "transparent",
                color: "#38bdf8",
                fontWeight: "600",
                padding: "10px 16px",
                borderRadius: "12px",
                cursor: "pointer",
              }}
            >
              Back to Menu
            </button>
          </div>
        </div>

        <div
          style={{
            marginTop: "20px",
            color: "#94a3b8",
            fontSize: "13px",
            textAlign: "center",
          }}
        >
          Tip: Level 1 has 3! = 6 routes. Level 2 has 4! = 24. Level 3 has 5! =
          120. Feel the factorial blow-up!
        </div>
      </div>
    </div>
  );
}
