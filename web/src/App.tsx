import React, { useCallback, useMemo, useRef, useState } from "react";
import { GameMode } from "./bvn-kernel/FighterMain";
import { FIGHTER_ROSTER } from "./bvn-kernel/FighterState";
import { SpineFighterRenderer } from "./bvn-kernel/SpineFighterRenderer";
import { ArenaCanvas } from "./components/ArenaCanvas";
import { ArknightsLibraryPanel } from "./components/ArknightsLibraryPanel";
import { SandboxCanvas } from "./components/SandboxCanvas";
import { UiThemeKey, WorkshopPanel } from "./components/WorkshopPanel";
import { SandboxWorld } from "./sandbox/WorldEngine";

const THEME_CLASSES: Record<UiThemeKey, string> = {
  midnight: "bg-slate-950 text-slate-100",
  moji: "bg-[#f6f1e7] text-[#1f1c18]",
  cyber: "bg-[#090418] text-fuchsia-100",
};

export function App() {
  const spineRenderer = useMemo(() => new SpineFighterRenderer(), []);
  const worldRef = useRef<SandboxWorld>(new SandboxWorld());

  // Default to Cozy Open World & Home Building!
  const [tab, setTab] = useState<"world" | "arena" | "workshop">("world");
  const [mode, setMode] = useState<GameMode>("musou");
  const [theme, setTheme] = useState<UiThemeKey>("midnight");
  const [p1Id, setP1Id] = useState("hero");
  const [p2Id, setP2Id] = useState("spineboy");
  const [matchSeed, setMatchSeed] = useState(0);
  const [refreshTick, setRefreshTick] = useState(0);
  const [residentsTick, setResidentsTick] = useState(0);

  const [activeModKey, setActiveModKey] = useState<string | null>(null);
  const [activePlayerName, setActivePlayerName] = useState("探索者 (Hero)");

  const handleMatchFinish = useCallback(
    async (payload: {
      mode: GameMode;
      characterId: string;
      score: number;
      maxCombo: number;
      waveCleared: number;
    }) => {
      try {
        await fetch("/api/leaderboard", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            player_name: activePlayerName,
            mode: payload.mode,
            character_id: payload.characterId,
            score: payload.score,
            max_combo: payload.maxCombo,
            wave_cleared: payload.waveCleared,
          }),
        });
        setRefreshTick((t) => t + 1);
      } catch {
        // offline fallback
      }
    },
    [activePlayerName]
  );

  const handleSelectOperator = (assetKey: string, displayName: string) => {
    setActiveModKey(assetKey);
    setActivePlayerName(displayName);
  };

  const handleInviteResident = (charId: string, displayName: string) => {
    worldRef.current.inviteResident(charId, displayName);
    setResidentsTick((t) => t + 1);
    setTab("world");
  };

  return (
    <div className={`min-h-screen transition-colors duration-300 ${THEME_CLASSES[theme]}`}>
      {/* Header */}
      <header className="border-b border-slate-700/50 bg-slate-950/90 text-slate-100 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-3">
            <span className="rounded-lg bg-gradient-to-br from-emerald-500 to-sky-500 px-2.5 py-1 text-xs font-black tracking-wider text-slate-950">
              LILYCO WORLD
            </span>
            <div>
              <h1 className="text-base font-black tracking-tight text-white">
                大世界探索 & 家园建造 × 任意明日方舟 Spine 干员导入游玩
              </h1>
              <p className="text-xs text-slate-400">
                2D 我的世界挖矿建家 · 动态昼夜与火把光源 · 干员入住家园 · 可热加载自定义剧情 JSON
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <button
              type="button"
              onClick={() => setTab("world")}
              className={`rounded-lg px-3 py-1.5 font-bold ${
                tab === "world"
                  ? "bg-emerald-400 text-slate-950"
                  : "bg-slate-800 text-slate-300 hover:bg-slate-700"
              }`}
            >
              🏡 大世界 & 家园
            </button>
            <button
              type="button"
              onClick={() => setTab("arena")}
              className={`rounded-lg px-3 py-1.5 font-bold ${
                tab === "arena"
                  ? "bg-sky-500 text-slate-950"
                  : "bg-slate-800 text-slate-300 hover:bg-slate-700"
              }`}
            >
              ⚔️ 冒险无双 / 格斗
            </button>
            <button
              type="button"
              onClick={() => setTab("workshop")}
              className={`rounded-lg px-3 py-1.5 font-bold ${
                tab === "workshop"
                  ? "bg-amber-400 text-slate-950"
                  : "bg-slate-800 text-slate-300 hover:bg-slate-700"
              }`}
            >
              🎨 UGC 工坊 & 联机
            </button>
            <a
              href="https://github.com/Lyco-team/lilyco-arena"
              target="_blank"
              rel="noreferrer"
              className="rounded-lg border border-slate-700 px-3 py-1.5 font-semibold text-slate-200 hover:border-sky-400"
            >
              GitHub ↗
            </a>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-5">
        {tab === "workshop" ? (
          <WorkshopPanel
            activeTheme={theme}
            onSelectTheme={(t) => setTheme(t)}
            refreshTick={refreshTick}
          />
        ) : (
          <div className="grid gap-5 lg:grid-cols-[1fr_320px]">
            {/* Left Primary Stage */}
            <section className="space-y-4">
              {tab === "world" ? (
                <SandboxCanvas
                  spineRenderer={spineRenderer}
                  playerAssetKey={activeModKey ?? p1Id}
                  playerLabel={activePlayerName}
                  worldRef={worldRef}
                  residentsTick={residentsTick}
                />
              ) : (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-700/60 bg-slate-900/80 px-3 py-2 text-xs text-slate-100">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setMode("musou");
                          setMatchSeed((s) => s + 1);
                        }}
                        className={`rounded-lg px-3 py-1 font-bold ${
                          mode === "musou"
                            ? "bg-emerald-400 text-slate-950"
                            : "bg-slate-800 text-slate-300"
                        }`}
                      >
                        🍁 冒险岛无双闯关
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setMode("duel");
                          setMatchSeed((s) => s + 1);
                        }}
                        className={`rounded-lg px-3 py-1 font-bold ${
                          mode === "duel"
                            ? "bg-sky-500 text-slate-950"
                            : "bg-slate-800 text-slate-300"
                        }`}
                      >
                        1v1 BVN 格斗
                      </button>
                    </div>
                    <div className="flex items-center gap-1.5">
                      {FIGHTER_ROSTER.map((f) => (
                        <button
                          key={f.id}
                          type="button"
                          onClick={() => {
                            setActiveModKey(null);
                            setP1Id(f.id);
                            setActivePlayerName(f.name);
                            setMatchSeed((s) => s + 1);
                          }}
                          className={`rounded px-2 py-0.5 text-[11px] font-bold ${
                            !activeModKey && p1Id === f.id
                              ? "bg-sky-400 text-slate-950"
                              : "bg-slate-800 text-slate-300"
                          }`}
                        >
                          {f.id.toUpperCase()}
                        </button>
                      ))}
                    </div>
                  </div>
                  <ArenaCanvas
                    mode={mode}
                    p1ArchetypeId={p1Id}
                    p2ArchetypeId={p2Id}
                    customModKey={activeModKey}
                    spineRenderer={spineRenderer}
                    matchSeed={matchSeed}
                    onMatchFinish={handleMatchFinish}
                  />
                </>
              )}
            </section>

            {/* Right Sidebar: Any Arknights Operator Downloader / Importer / Home Inviter */}
            <aside className="space-y-4">
              <ArknightsLibraryPanel
                spineRenderer={spineRenderer}
                activeAssetKey={activeModKey ?? p1Id}
                onSelectPlayerOperator={handleSelectOperator}
                onInviteResident={handleInviteResident}
              />
            </aside>
          </div>
        )}
      </main>
    </div>
  );
}

export default App;
