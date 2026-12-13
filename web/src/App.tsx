import React, { useMemo, useState } from "react";
import { FIGHTER_ROSTER } from "./bvn-kernel/FighterState";
import { SpineFighterRenderer } from "./bvn-kernel/SpineFighterRenderer";
import { ArenaCanvas } from "./components/ArenaCanvas";

export function App() {
  const spineRenderer = useMemo(() => new SpineFighterRenderer(), []);
  const [p1Id, setP1Id] = useState("hero");
  const [p2Id, setP2Id] = useState("spineboy");
  const [matchSeed, setMatchSeed] = useState(0);
  const [customModKey, setCustomModKey] = useState<string | null>(null);
  const [modStatus, setModStatus] = useState<string>(
    "支持直接拖入或选择本地 Spine 4.2 角色包（.json + .atlas + .png），实时替换 P1 骨骼参战！"
  );

  const handleModFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const list = Array.from(files);
    const jsonFile = list.find((f) => /\.json$/i.test(f.name));
    const atlasFile = list.find((f) => /\.atlas(\.txt)?$/i.test(f.name));
    const pngFiles = list.filter((f) => /\.png$/i.test(f.name));

    if (!jsonFile || !atlasFile || pngFiles.length === 0) {
      setModStatus("请同时选择 3 类文件：.json 骨骼 + .atlas 图集 + .png 贴图。");
      return;
    }

    try {
      setModStatus(`正在解析真实 Spine 骨骼：${jsonFile.name} ...`);
      const modKey = `custom-${Date.now()}`;
      const loaded = await spineRenderer.loadCustomMod(modKey, jsonFile, atlasFile, pngFiles);
      spineRenderer.bindCustomModToFighter("p1", modKey);
      setCustomModKey(modKey);
      setModStatus(
        `已加载本地 Spine Mod「${jsonFile.name}」(${loaded.animations.length} 个骨骼动画: ${loaded.animations
          .slice(0, 5)
          .join(", ")})，P1 已实时切换！`
      );
    } catch (err) {
      setModStatus(`Spine Mod 解析失败：${String(err)}`);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      {/* Compact Header */}
      <header className="border-b border-slate-800/80 bg-slate-950/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-3">
            <span className="rounded-lg bg-gradient-to-br from-sky-500 to-rose-500 px-2.5 py-1 text-xs font-black tracking-wider text-white">
              LILYCO ARENA
            </span>
            <div>
              <h1 className="text-base font-black tracking-tight text-white">
                BVN 3.7 战斗内核 × 真实 Spine 4.2 骨骼格斗场
              </h1>
              <p className="text-xs text-slate-400">
                移植自 5DPLAY BVN CORE_KernelLogic（HitVO/受击硬直/防反破防/替身术/黑屏必杀特写/冒险岛多平台）
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 text-xs">
            <span className="rounded-full border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-1 font-semibold text-emerald-300">
              零占位方块 · 真实 Spine 骨骼
            </span>
            <a
              href="https://github.com/Lyco-team/lilyco-arena"
              target="_blank"
              rel="noreferrer"
              className="rounded-lg border border-slate-700 px-3 py-1 font-semibold text-slate-200 hover:border-sky-400 hover:text-sky-300"
            >
              GitHub ↗
            </a>
          </div>
        </div>
      </header>

      <main className="mx-auto grid max-w-6xl gap-5 px-4 py-5 lg:grid-cols-[1fr_320px]">
        {/* Left: Live BVN + Spine Arena */}
        <section className="space-y-4">
          <ArenaCanvas
            p1ArchetypeId={p1Id}
            p2ArchetypeId={p2Id}
            customModKey={customModKey}
            spineRenderer={spineRenderer}
            matchSeed={matchSeed}
          />

          {/* BVN Keymap Reference */}
          <div className="grid gap-2 rounded-2xl border border-slate-800 bg-slate-900/60 p-4 text-xs sm:grid-cols-3">
            <div>
              <p className="font-bold text-sky-300">基础移动 & 冒险岛多平台</p>
              <p className="mt-1 text-slate-400">
                <kbd className="rounded bg-slate-800 px-1.5 py-0.5 text-slate-200">A/D</kbd> 移动 ·{" "}
                <kbd className="rounded bg-slate-800 px-1.5 py-0.5 text-slate-200">K</kbd> 二段跳 ·{" "}
                <kbd className="rounded bg-slate-800 px-1.5 py-0.5 text-slate-200">S+K</kbd> 下落穿透平台 ·{" "}
                <kbd className="rounded bg-slate-800 px-1.5 py-0.5 text-slate-200">S</kbd> 防御
              </p>
            </div>
            <div>
              <p className="font-bold text-amber-300">BVN 连段 & 技能派生</p>
              <p className="mt-1 text-slate-400">
                <kbd className="rounded bg-slate-800 px-1.5 py-0.5 text-slate-200">J·J·J</kbd> 三段斩 ·{" "}
                <kbd className="rounded bg-slate-800 px-1.5 py-0.5 text-slate-200">W+J</kbd> 挑飞 ·{" "}
                <kbd className="rounded bg-slate-800 px-1.5 py-0.5 text-slate-200">S+J</kbd> 破防斩 ·{" "}
                <kbd className="rounded bg-slate-800 px-1.5 py-0.5 text-slate-200">U/W+U/S+U</kbd> 技能
              </p>
            </div>
            <div>
              <p className="font-bold text-rose-300">瞬步 · 替身术 · 必杀特写</p>
              <p className="mt-1 text-slate-400">
                <kbd className="rounded bg-slate-800 px-1.5 py-0.5 text-slate-200">L</kbd> 瞬步残影 ·{" "}
                <kbd className="rounded bg-slate-800 px-1.5 py-0.5 text-slate-200">O</kbd> 替身术瞬移 ·{" "}
                <kbd className="rounded bg-slate-800 px-1.5 py-0.5 text-slate-200">I/W+I</kbd> 黑屏必杀 ·{" "}
                <kbd className="rounded bg-slate-800 px-1.5 py-0.5 text-slate-200">H</kbd> 灵压霸体
              </p>
            </div>
          </div>
        </section>

        {/* Right Sidebar: Roster + Real Spine Mod Loader */}
        <aside className="space-y-4">
          {/* Roster Selector */}
          <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
            <h2 className="text-sm font-black text-white">选人 · 真实 Spine 4.2 角色</h2>
            <div className="mt-3 space-y-3">
              <div>
                <label className="text-xs font-bold text-sky-300">P1 玩家操控</label>
                <div className="mt-1.5 space-y-1.5">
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
              </div>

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
                      className={`rounded-lg border px-2 py-1.5 text-center text-[11px] font-bold transition ${
                        p2Id === f.id
                          ? "border-rose-400 bg-rose-500/15 text-rose-200"
                          : "border-slate-800 bg-slate-950/60 text-slate-400 hover:border-slate-700"
                      }`}
                    >
                      {f.id.toUpperCase()}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Local Spine Mod Loader */}
          <div className="rounded-2xl border border-amber-500/35 bg-slate-900/70 p-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-black text-amber-300">本地 Spine Mod 热加载</h2>
              {customModKey && (
                <button
                  type="button"
                  onClick={() => setCustomModKey(null)}
                  className="text-[11px] text-slate-400 underline hover:text-white"
                >
                  恢复默认
                </button>
              )}
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-300">{modStatus}</p>

            <label className="mt-3 flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-amber-400/50 bg-slate-950/70 px-3 py-4 text-center hover:border-amber-300">
              <span className="text-xs font-bold text-amber-200">
                点击多选 .json + .atlas + .png
              </span>
              <span className="mt-1 text-[11px] text-slate-400">
                纯浏览器本地渲染 · 不上传服务器 · 兼容 Spine 4.2 UGC 皮肤
              </span>
              <input
                type="file"
                multiple
                accept=".json,.atlas,.txt,.png"
                onChange={(e) => handleModFiles(e.target.files)}
                className="hidden"
              />
            </label>
          </div>

          {/* UGC Creator Economy Note */}
          <div className="rounded-2xl border border-slate-800 bg-slate-900/50 p-4 text-xs">
            <h2 className="font-black text-white">UGC 创作者皮肤 & UI 工坊</h2>
            <p className="mt-1.5 leading-relaxed text-slate-400">
              开源核心免费引流；创作者上传原创 Spine 角色皮肤、击打特效包与客户端 UI 主题，审核上架后享{" "}
              <strong className="text-emerald-300">85% 收益分成</strong>（官方商店仅上架原创/授权素材，第三方同人包走本地 Mod 加载）。
            </p>
          </div>
        </aside>
      </main>
    </div>
  );
}

export default App;
