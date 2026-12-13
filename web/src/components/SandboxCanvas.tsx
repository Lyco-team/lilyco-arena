import React, { useEffect, useRef, useState } from "react";
import { combatAudio } from "../bvn-kernel/CombatAudio";
import { FIGHTER_ROSTER } from "../bvn-kernel/FighterState";
import { SpineFighterRenderer } from "../bvn-kernel/SpineFighterRenderer";
import { DEFAULT_STORY_SCRIPT, StoryNode } from "../sandbox/StorySystem";
import {
  BLOCK_CATALOG,
  BlockId,
  HomeResident,
  SandboxWorld,
  TILE_SIZE,
  WORLD_COLS,
  WORLD_ROWS,
} from "../sandbox/WorldEngine";

const HOTBAR_BLOCKS: BlockId[] = [
  BlockId.PLANKS,
  BlockId.STONE_BRICK,
  BlockId.GLASS,
  BlockId.TORCH,
  BlockId.ORIGINIUM_LAMP,
  BlockId.CAMPFIRE,
  BlockId.SAKURA_LEAVES,
  BlockId.GRASS,
];

interface SandboxCanvasProps {
  spineRenderer: SpineFighterRenderer;
  playerAssetKey: string;
  playerLabel: string;
  worldRef: React.MutableRefObject<SandboxWorld>;
  residentsTick: number;
}

export const SandboxCanvas: React.FC<SandboxCanvasProps> = ({
  spineRenderer,
  playerAssetKey,
  playerLabel,
  worldRef,
  residentsTick,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [selectedBlock, setSelectedBlock] = useState<BlockId>(BlockId.PLANKS);
  const [toolMode, setToolMode] = useState<"mine" | "build">("mine");
  const [biomeLabel, setBiomeLabel] = useState("🏡 绿野家园 (Home Meadow)");
  const [invSnap, setInvSnap] = useState<Record<number, number>>(() => ({
    ...worldRef.current.inventory,
  }));
  const [saveToast, setSaveToast] = useState<string | null>(null);
  const [nearResident, setNearResident] = useState<HomeResident | null>(null);

  // Story Dialog & Custom JSON Story Editor
  const [storyMap, setStoryMap] = useState<Record<string, StoryNode>>(DEFAULT_STORY_SCRIPT);
  const [activeStoryNode, setActiveStoryNode] = useState<StoryNode | null>(null);
  const [showStoryEditor, setShowStoryEditor] = useState(false);
  const [storyDraft, setStoryDraft] = useState(() =>
    JSON.stringify(DEFAULT_STORY_SCRIPT, null, 2)
  );
  const [storyEditorErr, setStoryEditorErr] = useState<string | null>(null);

  const hoverTileRef = useRef<{ col: number; row: number } | null>(null);
  const keysRef = useRef<Set<string>>(new Set());
  const jumpPressedRef = useRef(false);
  const playerAssetRef = useRef(playerAssetKey);
  const playerLabelRef = useRef(playerLabel);
  const toolModeRef = useRef(toolMode);

  useEffect(() => {
    playerAssetRef.current = playerAssetKey;
  }, [playerAssetKey]);

  useEffect(() => {
    playerLabelRef.current = playerLabel;
  }, [playerLabel]);

  useEffect(() => {
    toolModeRef.current = toolMode;
  }, [toolMode]);

  // Preload default Spine hero asset & load saved world from Rust SQLite if available
  useEffect(() => {
    const heroArch = FIGHTER_ROSTER[0];
    spineRenderer.loadArchetypeAsset(heroArch).catch(() => {});

    fetch("/api/world/save/default")
      .then((r) => (r.ok ? r.json() : null))
      .then((res) => {
        if (res?.found && res.data) {
          worldRef.current.importSave(res.data);
          setInvSnap({ ...worldRef.current.inventory });
          // Preload any saved Arknights residents
          for (const r of worldRef.current.residents) {
            if (r.charId.startsWith("char_")) {
              spineRenderer
                .loadLocalArknightsUrl(`ark-${r.charId}`, `/api/arknights/files/${r.charId}`, r.charId)
                .catch(() => {});
            }
          }
        }
      })
      .catch(() => {});
  }, [spineRenderer, worldRef]);

  // Ensure newly invited residents have their Spine assets loaded
  useEffect(() => {
    for (const r of worldRef.current.residents) {
      if (r.charId.startsWith("char_")) {
        spineRenderer
          .loadLocalArknightsUrl(`ark-${r.charId}`, `/api/arknights/files/${r.charId}`, r.charId)
          .catch(() => {});
      }
    }
  }, [residentsTick, spineRenderer, worldRef]);

  const handleSaveWorld = async () => {
    try {
      const payload = worldRef.current.exportSave();
      const res = await fetch("/api/world/save/default", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        setSaveToast("已保存到 Rust SQLite 存档！");
        setTimeout(() => setSaveToast(null), 2400);
      }
    } catch {
      setSaveToast("保存失败（请确认 Rust 后端已运行）");
      setTimeout(() => setSaveToast(null), 2400);
    }
  };

  const openDialogWithResident = (res: HomeResident) => {
    const nodeId = res.storyNodeId ?? "resident_chat";
    const baseNode = storyMap[nodeId] ?? storyMap.resident_chat ?? DEFAULT_STORY_SCRIPT.resident_chat;
    setActiveStoryNode({
      ...baseNode,
      speaker: res.name,
      text: res.storyNodeId === "intro_welcome" ? baseNode.text : res.greeting || baseNode.text,
    });
  };

  // Keyboard controls
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.code)) {
        e.preventDefault();
      }
      if ((e.code === "Space" || e.code === "KeyW" || e.code === "ArrowUp") && !keysRef.current.has(e.code)) {
        jumpPressedRef.current = true;
      }
      if (e.code === "KeyE") {
        const w = worldRef.current;
        const near = w.residents.find((r) => Math.hypot(r.x - w.player.x, r.y - w.player.y) < 110);
        if (near) openDialogWithResident(near);
      }
      // Hotbar 1-8
      if (e.code.startsWith("Digit")) {
        const idx = Number(e.code.replace("Digit", "")) - 1;
        if (idx >= 0 && idx < HOTBAR_BLOCKS.length) {
          const b = HOTBAR_BLOCKS[idx];
          worldRef.current.selectedBlock = b;
          setSelectedBlock(b);
        }
      }
      keysRef.current.add(e.code);
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keysRef.current.delete(e.code);
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
    };
  }, [storyMap, worldRef]);

  // Main render & physics loop
  useEffect(() => {
    let rafId = 0;
    let last = performance.now();
    let frame = 0;
    const VIEW_W = 960;
    const VIEW_H = 540;

    const drawBlock = (
      ctx: CanvasRenderingContext2D,
      id: BlockId,
      px: number,
      py: number,
      t: number
    ) => {
      const m = BLOCK_CATALOG[id];
      if (!m || id === BlockId.AIR) return;

      if (id === BlockId.TORCH) {
        ctx.fillStyle = "#78350f";
        ctx.fillRect(px + 13, py + 12, 6, 20);
        ctx.fillStyle = "#fde047";
        const flicker = Math.sin(t * 0.015 + px) * 2;
        ctx.beginPath();
        ctx.arc(px + 16, py + 10 + flicker * 0.4, 6, 0, Math.PI * 2);
        ctx.fill();
        return;
      }

      if (id === BlockId.CAMPFIRE) {
        ctx.fillStyle = "#78350f";
        ctx.fillRect(px + 4, py + 24, 24, 8);
        ctx.fillStyle = "#f97316";
        const fl = Math.sin(t * 0.018 + px) * 3;
        ctx.beginPath();
        ctx.moveTo(px + 8, py + 24);
        ctx.lineTo(px + 16, py + 8 + fl);
        ctx.lineTo(px + 24, py + 24);
        ctx.fill();
        ctx.fillStyle = "#fef08a";
        ctx.beginPath();
        ctx.moveTo(px + 11, py + 24);
        ctx.lineTo(px + 16, py + 14 + fl * 0.6);
        ctx.lineTo(px + 21, py + 24);
        ctx.fill();
        return;
      }

      if (id === BlockId.ORIGINIUM_LAMP) {
        ctx.fillStyle = "#0ea5e9";
        ctx.fillRect(px + 8, py + 6, 16, 20);
        ctx.fillStyle = "#e0f2fe";
        ctx.fillRect(px + 11, py + 9, 10, 14);
        ctx.strokeStyle = "#38bdf8";
        ctx.strokeRect(px + 8, py + 6, 16, 20);
        return;
      }

      ctx.fillStyle = m.color;
      ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);

      if (m.topColor) {
        ctx.fillStyle = m.topColor;
        ctx.fillRect(px, py, TILE_SIZE, 8);
      }
      if (m.accent) {
        ctx.fillStyle = m.accent;
        if (id === BlockId.ORIGINIUM_ORE || id === BlockId.GOLD_ORE) {
          ctx.fillRect(px + 6, py + 8, 7, 7);
          ctx.fillRect(px + 18, py + 16, 8, 8);
        } else if (id === BlockId.STONE_BRICK || id === BlockId.PLANKS) {
          ctx.fillRect(px, py + 15, TILE_SIZE, 2);
          ctx.fillRect(px + 15, py, 2, 16);
        } else if (id === BlockId.GLASS) {
          ctx.strokeStyle = m.accent;
          ctx.strokeRect(px + 1, py + 1, TILE_SIZE - 2, TILE_SIZE - 2);
        }
      }
      ctx.strokeStyle = "rgba(15, 23, 42, 0.16)";
      ctx.strokeRect(px, py, TILE_SIZE, TILE_SIZE);
    };

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;

      const w = worldRef.current;
      const keys = keysRef.current;
      w.step({
        left: keys.has("KeyA") || keys.has("ArrowLeft"),
        right: keys.has("KeyD") || keys.has("ArrowRight"),
        jumpPressed: jumpPressedRef.current,
      });
      jumpPressedRef.current = false;

      const canvas = canvasRef.current;
      const ctx = canvas?.getContext("2d");
      if (ctx) {
        // 1. Dynamic Day / Sunset / Night sky
        const sunWave = Math.sin(w.timeOfDay * Math.PI * 2); // +1 noon, -1 midnight
        const nightFactor = Math.max(0, Math.min(1, (-sunWave + 0.25) * 0.9));

        const sky = ctx.createLinearGradient(0, 0, 0, VIEW_H);
        if (nightFactor < 0.35) {
          sky.addColorStop(0, "#38bdf8");
          sky.addColorStop(1, "#bae6fd");
        } else if (nightFactor < 0.65) {
          sky.addColorStop(0, "#312e81");
          sky.addColorStop(0.6, "#c2410c");
          sky.addColorStop(1, "#fde68a");
        } else {
          sky.addColorStop(0, "#020617");
          sky.addColorStop(1, "#1e1b4b");
        }
        ctx.fillStyle = sky;
        ctx.fillRect(0, 0, VIEW_W, VIEW_H);

        // Stars at night
        if (nightFactor > 0.4) {
          ctx.fillStyle = `rgba(255,255,255,${nightFactor * 0.85})`;
          for (let i = 0; i < 40; i++) {
            const sx = ((i * 137) % VIEW_W);
            const sy = ((i * 71) % 240);
            ctx.fillRect(sx, sy, 2, 2);
          }
        }

        // Sun / Moon orb
        const orbX = VIEW_W * 0.15 + w.timeOfDay * VIEW_W * 0.7;
        const orbY = 140 - sunWave * 75;
        ctx.fillStyle = nightFactor > 0.5 ? "#f8fafc" : "#fef08a";
        ctx.beginPath();
        ctx.arc(orbX, orbY, nightFactor > 0.5 ? 24 : 30, 0, Math.PI * 2);
        ctx.fill();

        // 2. Camera transform
        const camX = w.camera.x - VIEW_W * 0.5;
        const camY = w.camera.y - VIEW_H * 0.5;

        ctx.save();
        ctx.translate(-Math.round(camX), -Math.round(camY));

        const startCol = Math.max(0, Math.floor(camX / TILE_SIZE) - 1);
        const endCol = Math.min(WORLD_COLS - 1, Math.ceil((camX + VIEW_W) / TILE_SIZE) + 1);
        const startRow = Math.max(0, Math.floor(camY / TILE_SIZE) - 1);
        const endRow = Math.min(WORLD_ROWS - 1, Math.ceil((camY + VIEW_H) / TILE_SIZE) + 1);

        const lightSources: Array<{ x: number; y: number; r: number; color: string }> = [];

        for (let r = startRow; r <= endRow; r++) {
          for (let c = startCol; c <= endCol; c++) {
            const id = w.getTile(c, r);
            if (id === BlockId.AIR) continue;
            const px = c * TILE_SIZE;
            const py = r * TILE_SIZE;
            drawBlock(ctx, id, px, py, now);
            const meta = BLOCK_CATALOG[id];
            if (meta.lightRadius > 0 && meta.lightColor) {
              lightSources.push({
                x: px + TILE_SIZE * 0.5,
                y: py + TILE_SIZE * 0.5,
                r: meta.lightRadius,
                color: meta.lightColor,
              });
            }
          }
        }

        // Hover block selection cursor
        if (hoverTileRef.current) {
          const { col, row } = hoverTileRef.current;
          ctx.strokeStyle = toolModeRef.current === "build" ? "#34d399" : "#fde047";
          ctx.lineWidth = 2;
          ctx.strokeRect(col * TILE_SIZE + 1, row * TILE_SIZE + 1, TILE_SIZE - 2, TILE_SIZE - 2);
        }

        // Render Home Residents (real Spine 3.8/4.2!)
        for (const res of w.residents) {
          const key = res.charId.startsWith("char_") ? `ark-${res.charId}` : res.charId;
          spineRenderer.renderSandboxActor(
            ctx,
            res.id,
            key,
            res.x,
            res.y,
            res.direct,
            Math.abs(res.vx) > 0.2 ? "walk" : "idle",
            dt,
            res.name
          );
        }

        // Render Player (real Spine 3.8/4.2!)
        const pRole =
          w.player.swingFrames > 0
            ? "attack"
            : !w.player.onGround
              ? "jump"
              : Math.abs(w.player.vx) > 0.4
                ? "walk"
                : "idle";
        spineRenderer.renderSandboxActor(
          ctx,
          "sandbox-player",
          playerAssetRef.current,
          w.player.x,
          w.player.y,
          w.player.direct,
          pRole,
          dt,
          playerLabelRef.current
        );

        // Mining particles
        for (const pt of w.particles) {
          ctx.fillStyle = pt.color;
          ctx.fillRect(pt.x, pt.y, pt.size, pt.size);
        }

        // Warm glow halos for torches / campfires / Originium lamps
        for (const ls of lightSources) {
          const grad = ctx.createRadialGradient(ls.x, ls.y, 4, ls.x, ls.y, ls.r);
          grad.addColorStop(0, ls.color);
          grad.addColorStop(1, "rgba(0,0,0,0)");
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(ls.x, ls.y, ls.r, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.restore();

        // Night ambient overlay
        if (nightFactor > 0.15) {
          ctx.fillStyle = `rgba(2, 6, 23, ${nightFactor * 0.42})`;
          ctx.fillRect(0, 0, VIEW_W, VIEW_H);
        }
      }

      frame++;
      if (frame % 12 === 0) {
        const col = Math.floor(w.player.x / TILE_SIZE);
        setBiomeLabel(w.getBiomeAtCol(col));
        const near =
          w.residents.find((r) => Math.hypot(r.x - w.player.x, r.y - w.player.y) < 110) ?? null;
        setNearResident(near);
      }
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [spineRenderer, worldRef]);

  const getTileFromMouse = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const sx = ((e.clientX - rect.left) / rect.width) * 960;
    const sy = ((e.clientY - rect.top) / rect.height) * 540;
    const w = worldRef.current;
    const wx = sx + (w.camera.x - 480);
    const wy = sy + (w.camera.y - 270);
    return {
      col: Math.floor(wx / TILE_SIZE),
      row: Math.floor(wy / TILE_SIZE),
    };
  };

  const handleCanvasMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const t = getTileFromMouse(e);
    if (!t) return;
    const w = worldRef.current;
    const isRightClick = e.button === 2;
    if (isRightClick || toolMode === "build") {
      if (w.placeBlock(t.col, t.row, selectedBlock)) {
        combatAudio.playLoot();
        setInvSnap({ ...w.inventory });
      }
    } else {
      const mined = w.mineBlock(t.col, t.row);
      if (mined !== null) {
        combatAudio.playHit(false);
        setInvSnap({ ...w.inventory });
      }
    }
  };

  const applyCustomStoryJson = () => {
    try {
      const parsed = JSON.parse(storyDraft);
      setStoryMap(parsed);
      setStoryEditorErr(null);
      setShowStoryEditor(false);
      setSaveToast("自定义剧情脚本已热加载！");
      setTimeout(() => setSaveToast(null), 2400);
    } catch (err) {
      setStoryEditorErr(`JSON 语法有误：${String(err)}`);
    }
  };

  return (
    <div className="relative w-full overflow-hidden rounded-2xl border border-slate-700/80 bg-slate-950 shadow-2xl">
      {/* Top Cozy HUD */}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-10 flex items-center justify-between px-4 py-2.5">
        <div className="rounded-xl bg-slate-950/75 px-3 py-1 text-xs font-bold text-emerald-300 backdrop-blur">
          {biomeLabel} · 入住干员 {worldRef.current.residents.length} 位
        </div>
        {saveToast && (
          <div className="rounded-xl bg-amber-400 px-3 py-1 text-xs font-black text-slate-950 shadow-lg">
            {saveToast}
          </div>
        )}
        <div className="rounded-xl bg-slate-950/75 px-3 py-1 text-[11px] text-slate-200 backdrop-blur">
          左键{toolMode === "mine" ? "挖掘" : "放置"} · 右键放置 · A/D 散步 · 空格二段跳
        </div>
      </div>

      {/* Interact Prompt */}
      {nearResident && !activeStoryNode && (
        <div className="absolute bottom-24 left-1/2 z-10 -translate-x-1/2">
          <button
            type="button"
            onClick={() => openDialogWithResident(nearResident)}
            className="rounded-full border border-amber-300/70 bg-slate-950/90 px-4 py-1.5 text-xs font-bold text-amber-200 shadow-lg hover:bg-slate-900"
          >
            💬 按 E 或点击与「{nearResident.name}」对话 / 触发剧情
          </button>
        </div>
      )}

      {/* Main Sandbox Canvas */}
      <canvas
        ref={canvasRef}
        width={960}
        height={540}
        onContextMenu={(e) => e.preventDefault()}
        onMouseMove={(e) => {
          hoverTileRef.current = getTileFromMouse(e);
        }}
        onMouseLeave={() => {
          hoverTileRef.current = null;
        }}
        onMouseDown={handleCanvasMouseDown}
        className="block aspect-video w-full cursor-crosshair bg-slate-950"
      />

      {/* Galgame-style Story Dialog Overlay */}
      {activeStoryNode && (
        <div className="absolute inset-x-4 bottom-20 z-20 rounded-2xl border border-amber-400/60 bg-slate-950/95 p-4 text-slate-100 shadow-2xl backdrop-blur">
          <div className="flex items-center justify-between">
            <span className="rounded-lg bg-amber-400/20 px-2.5 py-0.5 text-xs font-black text-amber-300">
              {activeStoryNode.speaker}
            </span>
            {activeStoryNode.title && (
              <span className="text-[11px] text-slate-400">{activeStoryNode.title}</span>
            )}
          </div>
          <p className="mt-2 text-sm leading-relaxed text-slate-100">{activeStoryNode.text}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {activeStoryNode.choices.map((ch, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => {
                  if (ch.rewardBlock) {
                    const w = worldRef.current;
                    w.inventory[ch.rewardBlock.blockId] =
                      (w.inventory[ch.rewardBlock.blockId] ?? 0) + ch.rewardBlock.count;
                    setInvSnap({ ...w.inventory });
                    combatAudio.playLoot();
                  }
                  if (ch.nextId && storyMap[ch.nextId]) {
                    setActiveStoryNode(storyMap[ch.nextId]);
                  } else {
                    setActiveStoryNode(null);
                  }
                }}
                className="rounded-xl border border-sky-400/50 bg-sky-500/15 px-3 py-1.5 text-xs font-bold text-sky-200 hover:bg-sky-500/30"
              >
                ▸ {ch.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Custom Story JSON Editor Modal */}
      {showStoryEditor && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-xs">
          <div className="w-full max-w-2xl rounded-2xl border border-amber-400/50 bg-slate-900 p-4 text-slate-100 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black text-amber-300">
                📖 自定义大世界剧情脚本编辑器 (JSON 热加载)
              </h3>
              <button
                type="button"
                onClick={() => setShowStoryEditor(false)}
                className="text-xs text-slate-400 hover:text-white"
              >
                关闭 ✕
              </button>
            </div>
            <p className="mt-1 text-xs text-slate-400">
              编好故事后直接在这里修改/粘贴剧情节点（含 speaker、text、choices、道具奖励），点击应用即可在大世界对话生效。
            </p>
            <textarea
              value={storyDraft}
              onChange={(e) => setStoryDraft(e.target.value)}
              rows={11}
              className="mt-2 w-full rounded-xl border border-slate-700 bg-slate-950 p-2.5 font-mono text-xs text-emerald-200"
            />
            {storyEditorErr && <p className="mt-1 text-xs text-rose-400">{storyEditorErr}</p>}
            <div className="mt-3 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowStoryEditor(false)}
                className="rounded-lg bg-slate-800 px-3 py-1.5 text-xs font-bold text-slate-300"
              >
                取消
              </button>
              <button
                type="button"
                onClick={applyCustomStoryJson}
                className="rounded-lg bg-amber-400 px-4 py-1.5 text-xs font-black text-slate-950 hover:bg-amber-300"
              >
                应用剧情脚本
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Bottom Hotbar & World Controls */}
      <div className="space-y-2 border-t border-slate-800 bg-slate-900/95 px-3 py-2.5 text-xs text-slate-100">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {HOTBAR_BLOCKS.map((b, idx) => {
              const meta = BLOCK_CATALOG[b];
              const count = invSnap[b] ?? 0;
              const active = selectedBlock === b;
              return (
                <button
                  key={b}
                  type="button"
                  onClick={() => {
                    worldRef.current.selectedBlock = b;
                    setSelectedBlock(b);
                    setToolMode("build");
                  }}
                  className={`flex items-center gap-1.5 rounded-lg border px-2 py-1 text-[11px] font-bold transition ${
                    active
                      ? "border-amber-400 bg-amber-500/20 text-amber-200"
                      : "border-slate-700 bg-slate-950/70 text-slate-300 hover:border-slate-600"
                  }`}
                >
                  <span
                    className="inline-block h-3 w-3 rounded-xs border border-white/30"
                    style={{ backgroundColor: meta.topColor ?? meta.color }}
                  />
                  <span>
                    {idx + 1}.{meta.name}
                  </span>
                  <span className="font-mono text-[10px] text-slate-400">×{count}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setToolMode(toolMode === "mine" ? "build" : "mine")}
              className={`rounded-lg px-2.5 py-1 font-bold ${
                toolMode === "mine"
                  ? "bg-amber-400 text-slate-950"
                  : "bg-emerald-400 text-slate-950"
              }`}
            >
              {toolMode === "mine" ? "⛏️ 当前左键: 挖掘采集" : "🧱 当前左键: 放置建造"}
            </button>
            <button
              type="button"
              onClick={() => {
                worldRef.current.timeOfDay =
                  worldRef.current.timeOfDay < 0.5 ? 0.78 : 0.22;
              }}
              className="rounded-lg bg-slate-800 px-2.5 py-1 font-bold text-sky-300 hover:bg-slate-700"
            >
              🌗 切换昼夜
            </button>
            <button
              type="button"
              onClick={() => {
                worldRef.current.player.x = 42 * TILE_SIZE;
                worldRef.current.player.y = 24 * TILE_SIZE;
              }}
              className="rounded-lg bg-slate-800 px-2.5 py-1 font-bold text-slate-200 hover:bg-slate-700"
            >
              🏠 回到木屋
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setShowStoryEditor(true)}
              className="rounded-lg bg-indigo-500/25 px-2.5 py-1 font-bold text-indigo-200 hover:bg-indigo-500/40"
            >
              📖 编辑剧情脚本
            </button>
            <button
              type="button"
              onClick={handleSaveWorld}
              className="rounded-lg bg-emerald-600 px-3 py-1 font-bold text-white hover:bg-emerald-500"
            >
              💾 保存家园
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
