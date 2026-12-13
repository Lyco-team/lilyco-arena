import React, { useCallback, useMemo, useState } from "react";
import { GameMode } from "./bvn-kernel/FighterMain";
import { FIGHTER_ROSTER } from "./bvn-kernel/FighterState";
import { SpineFighterRenderer } from "./bvn-kernel/SpineFighterRenderer";
import { ArenaCanvas } from "./components/ArenaCanvas";
import { UiThemeKey, WorkshopPanel } from "./components/WorkshopPanel";

const THEME_CLASSES: Record<UiThemeKey, string> = {
  midnight: "bg-slate-950 text-slate-100",
  moji: "bg-[#f6f1e7] text-[#1f1c18]",
  cyber: "bg-[#090418] text-fuchsia-100",
};

export function App() {
  const spineRenderer = useMemo(() => new SpineFighterRenderer(), []);
  const [tab, setTab] = useState<"arena" | "workshop">("arena");
  const [mode, setMode] = useState<GameMode>("duel");
  const [theme, setTheme] = useState<UiThemeKey>("midnight");
  const [p1Id, setP1Id] = useState("hero");
  const [p2Id, setP2Id] = useState("spineboy");
  const [matchSeed, setMatchSeed] = useState(0);
  const [refreshTick, setRefreshTick] = useState(0);
  const [customModKey, setCustomModKey] = useState<string | null>(null);
  const [modStatus, setModStatus] = useState<string>(
    "兼容 Spine 4.2 (.json) 与 明日方舟 Spine 3.8 (.skel)！纯浏览器本地加载，不上传服务器。"
  );

  const loadLocalArknights = async (stem: string, label: string) => {
    try {
      setModStatus(`正在加载本地明日方舟 Spine 3.8 骨骼：${label} (${stem}.skel) ...`);
      const modKey = `ark-${stem}`;
      const loaded = await spineRenderer.loadLocalArknightsUrl(
        modKey,
        `/local-mods/${stem}`,
        stem
      );
      spineRenderer.bindCustomModToFighter("p1", modKey);
      setCustomModKey(modKey);
      setModStatus(
        `已加载明日方舟 Spine 3.8「${label}」(${loaded.animations.length} 个战斗骨骼动作: ${loaded.animations
          .slice(0, 5)
          .join(", ")})，P1 已实时换装！`
      );
    } catch (err) {
      setModStatus(`本地明日方舟 Mod 加载失败：${String(err)}`);
    }
  };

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
            player_name: "Player_P1",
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
    []
  );

  const handleModFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const list = Array.from(files);
    const skelOrJson = list.find((f) => /\.(skel(\.bytes)?|json)$/i.test(f.name));
    const atlasFile = list.find((f) => /\.atlas(\.txt)?$/i.test(f.name));
    const pngFiles = list.filter((f) => /\.png$/i.test(f.name));

    if (!skelOrJson || !atlasFile || pngFiles.length === 0) {
      setModStatus("请同时选择 3 类文件：.skel/.json 骨骼 + .atlas 图集 + .png 贴图。");
      return;
    }

    try {
      setModStatus(`正在解析 Spine 骨骼：${skelOrJson.name} ...`);
      const modKey = `custom-${Date.now()}`;
      const loaded = await spineRenderer.loadCustomMod(modKey, skelOrJson, atlasFile, pngFiles);
      spineRenderer.bindCustomModToFighter("p1", modKey);
      setCustomModKey(modKey);
      setModStatus(
        `已加载 Spine ${loaded.runtime} Mod「${skelOrJson.name}」(${loaded.animations.length} 个动作)，P1 已实时切换！`
      );
    } catch (err) {
      setModStatus(`Spine Mod 解析失败：${String(err)}`);
    }
  };

  return (
    <div className={`min-h-screen transition-colors duration-300 ${THEME_CLASSES[theme]}`}>
      {/* Header */}
      <header className="border-b border-slate-700/50 bg-slate-950/90 text-slate-100 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-3">
            <span className="rounded-lg bg-gradient-to-br from-sky-500 to-rose-500 px-2.5 py-1 text-xs font-black tracking-wider text-white">
              LILYCO ARENA
            </span>
            <div>
              <h1 className="text-base font-black tracking-tight text-white">
                BVN 3.7 战斗内核 × 冒险岛无双 × Spine 4.2 UGC 平台
              </h1>
              <p className="text-xs text-slate-400">
                确定性 60Hz 战斗测试全绿 · Rust SQLite + WebSocket 联机房 · 85% 创作者分成工坊
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <button
              type="button"
              onClick={() => setTab("arena")}
              className={`rounded-lg px-3 py-1.5 font-bold ${
                tab === "arena"
                  ? "bg-sky-500 text-slate-950"
                  : "bg-slate-800 text-slate-300 hover:bg-slate-700"
              }`}
            >
              ⚔️ 战斗场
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
              🎨 UGC 工坊 & 排行榜 & 联机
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
          <div className="grid gap-5 lg:grid-cols-[1fr_310px]">
            {/* Left: Arena */}
            <section className="space-y-4">
              {/* Mode Switcher */}
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-700/60 bg-slate-900/80 px-3 py-2 text-xs text-slate-100">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setMode("duel");
                      setMatchSeed((s) => s + 1);
                    }}
                    className={`rounded-lg px-3 py-1 font-bold ${
                      mode === "duel"
                        ? "bg-sky-500 text-slate-950"
                        : "bg-slate-800 text-slate-300 hover:bg-slate-700"
                    }`}
                  >
                    1v1 BVN 格斗对战
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMode("musou");
                      setMatchSeed((s) => s + 1);
                    }}
                    className={`rounded-lg px-3 py-1 font-bold ${
                      mode === "musou"
                        ? "bg-emerald-400 text-slate-950"
                        : "bg-slate-800 text-slate-300 hover:bg-slate-700"
                    }`}
                  >
                    🍁 冒险岛无双闯关 (3波 + 巨兽Boss)
                  </button>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="text-[11px] text-slate-400">客户端主题:</span>
                  {(["midnight", "moji", "cyber"] as UiThemeKey[]).map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setTheme(t)}
                      className={`rounded px-2 py-0.5 text-[11px] font-bold ${
                        theme === t
                          ? "bg-amber-400 text-slate-950"
                          : "bg-slate-800 text-slate-300"
                      }`}
                    >
                      {t === "midnight" ? "暗夜" : t === "moji" ? "墨页" : "赛博"}
                    </button>
                  ))}
                </div>
              </div>

              <ArenaCanvas
                mode={mode}
                p1ArchetypeId={p1Id}
                p2ArchetypeId={p2Id}
                customModKey={customModKey}
                spineRenderer={spineRenderer}
                matchSeed={matchSeed}
                onMatchFinish={handleMatchFinish}
              />

              {/* Keymap */}
              <div className="grid gap-2 rounded-2xl border border-slate-700/60 bg-slate-900/80 p-4 text-xs text-slate-200 sm:grid-cols-3">
                <div>
                  <p className="font-bold text-sky-300">移动 & 冒险岛多平台</p>
                  <p className="mt-1 text-slate-400">
                    A/D 移动 · K 二段跳 · S+K 穿透平台下落 · S 防御
                  </p>
                </div>
                <div>
                  <p className="font-bold text-amber-300">BVN 连段 & 远程技能</p>
                  <p className="mt-1 text-slate-400">
                    J·J·J 三段斩 · W+J 挑飞 · S+J 破防 · U/W+U/S+U 技能
                  </p>
                </div>
                <div>
                  <p className="font-bold text-rose-300">瞬步 · 替身 · 援助 · 必杀</p>
                  <p className="mt-1 text-slate-400">
                    L 瞬步 · O 替身术 · P 援助出击 · I/W+I 黑屏必杀 · H 灵压霸体
                  </p>
                </div>
              </div>
            </section>

            {/* Right Sidebar */}
            <aside className="space-y-4 text-slate-100">
              <div className="rounded-2xl border border-slate-700/70 bg-slate-900/85 p-4">
                <h2 className="text-sm font-black text-white">选人 · 真实 Spine 4.2 骨骼</h2>
                <div className="mt-3 space-y-3">
                  <div className="space-y-1.5">
                    {FIGHTER_ROSTER.map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => {
                          setCustomModKey(null);
                          setP1Id(f.id);
                          setMatchSeed((s) => s + 1);
                        }}
                        className={`w-full rounded-xl border px-3 py-2 text-left transition ${
                          p1Id === f.id && !customModKey
                            ? "border-sky-400 bg-sky-500/15 text-white"
                            : "border-slate-800 bg-slate-950/60 text-slate-300 hover:border-slate-700"
                        }`}
                      >
                        <div className="text-xs font-bold">{f.name}</div>
                        <div className="text-[11px] text-slate-400">{f.title}</div>
                      </button>
                    ))}
                  </div>

                  {mode === "duel" && (
                    <div>
                      <label className="text-xs font-bold text-rose-300">P2 对手 (BVN AI)</label>
                      <div className="mt-1.5 grid grid-cols-3 gap-1.5">
                        {FIGHTER_ROSTER.map((f) => (
                          <button
                            key={f.id}
                            type="button"
                            onClick={() => {
                              setP2Id(f.id);
                              setMatchSeed((s) => s + 1);
                            }}
                            className={`rounded-lg border px-2 py-1.5 text-center text-[11px] font-bold ${
                              p2Id === f.id
                                ? "border-rose-400 bg-rose-500/15 text-rose-200"
                                : "border-slate-800 bg-slate-950/60 text-slate-400"
                            }`}
                          >
                            {f.id.toUpperCase()}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              <div className="rounded-2xl border border-amber-500/40 bg-slate-900/85 p-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-black text-amber-300">本地 Spine Mod 热加载</h2>
                  {customModKey && (
                    <button
                      type="button"
                      onClick={() => setCustomModKey(null)}
                      className="text-[11px] text-slate-400 underline"
                    >
                      恢复默认
                    </button>
                  )}
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-300">{modStatus}</p>

                <div className="mt-2.5 grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => loadLocalArknights("char_002_amiya", "阿米娅 (3.8)")}
                    className="rounded-lg border border-sky-400/40 bg-sky-500/15 px-2 py-1.5 text-[11px] font-bold text-sky-200 hover:bg-sky-500/25"
                  >
                    🧪 本地测: 阿米娅
                  </button>
                  <button
                    type="button"
                    onClick={() => loadLocalArknights("char_350_surtr", "史尔特尔 42姐 (3.8)")}
                    className="rounded-lg border border-rose-400/40 bg-rose-500/15 px-2 py-1.5 text-[11px] font-bold text-rose-200 hover:bg-rose-500/25"
                  >
                    🧪 本地测: 42姐
                  </button>
                </div>

                <label className="mt-2.5 flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-amber-400/50 bg-slate-950/70 px-3 py-3 text-center hover:border-amber-300">
                  <span className="text-xs font-bold text-amber-200">
                    拖入/多选 .skel/.json + .atlas + .png
                  </span>
                  <span className="mt-1 text-[11px] text-slate-400">
                    双引擎支持 Spine 4.2 & 3.8 · 纯本地渲染
                  </span>
                  <input
                    type="file"
                    multiple
                    accept=".skel,.bytes,.json,.atlas,.txt,.png"
                    onChange={(e) => handleModFiles(e.target.files)}
                    className="hidden"
                  />
                </label>
              </div>
            </aside>
          </div>
        )}
      </main>
    </div>
  );
}

export default App;
