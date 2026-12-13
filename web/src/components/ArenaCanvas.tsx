import React, { useEffect, useRef, useState } from "react";
import { combatAudio } from "../bvn-kernel/CombatAudio";
import { BvnFightWorld, GameMode, HudSnapshot, InputSnapshot } from "../bvn-kernel/FighterMain";
import { FIGHTER_ROSTER } from "../bvn-kernel/FighterState";
import { GameConfig, STAGE_PLATFORMS } from "../bvn-kernel/GameConfig";
import { SpineFighterRenderer } from "../bvn-kernel/SpineFighterRenderer";

interface ArenaCanvasProps {
  mode: GameMode;
  p1ArchetypeId: string;
  p2ArchetypeId: string;
  customModKey: string | null;
  spineRenderer: SpineFighterRenderer;
  matchSeed: number;
  onMatchFinish?: (payload: {
    mode: GameMode;
    characterId: string;
    score: number;
    maxCombo: number;
    waveCleared: number;
  }) => void;
}

export const ArenaCanvas: React.FC<ArenaCanvasProps> = ({
  mode,
  p1ArchetypeId,
  p2ArchetypeId,
  customModKey,
  spineRenderer,
  matchSeed,
  onMatchFinish,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const worldRef = useRef<BvnFightWorld>(new BvnFightWorld(p1ArchetypeId, p2ArchetypeId, mode));
  const [hud, setHud] = useState<HudSnapshot>(() => worldRef.current.getHudSnapshot());
  const [assetsReady, setAssetsReady] = useState(false);
  const [assetError, setAssetError] = useState<string | null>(null);
  const [debugBoxes, setDebugBoxes] = useState(false);
  const [sfxMuted, setSfxMuted] = useState(false);
  const debugRef = useRef(false);
  const customModRef = useRef<string | null>(customModKey);
  const reportedRef = useRef(false);

  useEffect(() => {
    debugRef.current = debugBoxes;
  }, [debugBoxes]);

  useEffect(() => {
    customModRef.current = customModKey;
  }, [customModKey]);

  const heldKeysRef = useRef<Set<string>>(new Set());
  const pressedKeysRef = useRef<Set<string>>(new Set());

  const triggerVirtualKey = (code: string) => {
    pressedKeysRef.current.add(code);
  };

  // Preload all 3 Spine 4.2 skeletal fighters so Musou waves & Boss spawn with zero hitch
  useEffect(() => {
    let cancelled = false;
    setAssetsReady(false);
    setAssetError(null);
    reportedRef.current = false;

    Promise.all(FIGHTER_ROSTER.map((arch) => spineRenderer.loadArchetypeAsset(arch)))
      .then(() => {
        if (!cancelled) {
          worldRef.current.resetMatch(p1ArchetypeId, p2ArchetypeId, mode);
          setHud(worldRef.current.getHudSnapshot());
          setAssetsReady(true);
        }
      })
      .catch((err) => {
        if (!cancelled) setAssetError(String(err));
      });

    return () => {
      cancelled = true;
    };
  }, [mode, p1ArchetypeId, p2ArchetypeId, matchSeed, spineRenderer]);

  // Report score once when a match finishes
  useEffect(() => {
    if (hud.winner && !reportedRef.current && onMatchFinish) {
      reportedRef.current = true;
      onMatchFinish({
        mode: hud.mode,
        characterId: p1ArchetypeId,
        score: Math.max(100, hud.score),
        maxCombo: hud.p1.maxCombo,
        waveCleared: hud.wave,
      });
    }
  }, [hud.winner, hud.mode, hud.score, hud.p1.maxCombo, hud.wave, p1ArchetypeId, onMatchFinish]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.code === "F1") {
        e.preventDefault();
        setDebugBoxes((v) => !v);
        return;
      }
      if (["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.code)) {
        e.preventDefault();
      }
      if (!heldKeysRef.current.has(e.code)) {
        pressedKeysRef.current.add(e.code);
      }
      heldKeysRef.current.add(e.code);
    };

    const onKeyUp = (e: KeyboardEvent) => {
      heldKeysRef.current.delete(e.code);
    };

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
    };
  }, []);

  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();
    let accum = 0;
    let frameCounter = 0;
    const STEP = 1 / 60;

    const renderScene = (dt: number) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      const world = worldRef.current;
      const W = GameConfig.VIEW_WIDTH;
      const H = GameConfig.VIEW_HEIGHT;

      // 1. Parallax twilight sky
      const sky = ctx.createLinearGradient(0, 0, 0, H);
      if (world.mode === "musou") {
        sky.addColorStop(0, "#0c1428");
        sky.addColorStop(0.55, "#1b2e4b");
        sky.addColorStop(1, "#1e3a3a");
      } else {
        sky.addColorStop(0, "#090d1f");
        sky.addColorStop(0.55, "#172042");
        sky.addColorStop(1, "#2a1b3d");
      }
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, W, H);

      const camOffset = (world.camera.x - GameConfig.WORLD_WIDTH * 0.5) * 0.14;
      ctx.save();
      ctx.fillStyle = world.mode === "musou" ? "rgba(56,189,248,0.16)" : "rgba(251,113,133,0.18)";
      ctx.beginPath();
      ctx.arc(W * 0.74 - camOffset * 0.4, 108, 72, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = world.mode === "musou" ? "#e0f2fe" : "#ffe4e6";
      ctx.beginPath();
      ctx.arc(W * 0.74 - camOffset * 0.4, 108, 42, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "rgba(15, 23, 42, 0.65)";
      ctx.beginPath();
      ctx.moveTo(0, H);
      ctx.lineTo(0, 320);
      ctx.lineTo(180 - camOffset, 250);
      ctx.lineTo(380 - camOffset, 310);
      ctx.lineTo(620 - camOffset, 220);
      ctx.lineTo(860 - camOffset, 295);
      ctx.lineTo(W, 255);
      ctx.lineTo(W, H);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // 2. World-space camera transform (with Alice-in-Cradle directional punch & zoom-punch)
      ctx.save();
      world.camera.applyTransform(
        ctx,
        world.fx.shakeX + world.fx.punchX,
        world.fx.shakeY + world.fx.punchY,
        world.fx.zoomPunch
      );

      // MapleStory multi-tier floating platforms + stone ground
      for (const plat of STAGE_PLATFORMS) {
        if (!plat.oneWay) {
          const gGrad = ctx.createLinearGradient(0, plat.y, 0, plat.y + 110);
          gGrad.addColorStop(0, "#1e293b");
          gGrad.addColorStop(1, "#020617");
          ctx.fillStyle = gGrad;
          ctx.fillRect(plat.x, plat.y, plat.w, 120);
          ctx.fillStyle = world.mode === "musou" ? "#34d399" : "#38bdf8";
          ctx.fillRect(plat.x, plat.y, plat.w, 4);
          ctx.strokeStyle = "rgba(148, 163, 184, 0.16)";
          ctx.lineWidth = 1;
          for (let gx = 0; gx <= plat.w; gx += 60) {
            ctx.beginPath();
            ctx.moveTo(gx, plat.y);
            ctx.lineTo(gx, plat.y + 120);
            ctx.stroke();
          }
        } else {
          ctx.fillStyle = "rgba(15, 23, 42, 0.88)";
          ctx.fillRect(plat.x, plat.y, plat.w, 14);
          ctx.fillStyle = world.mode === "musou" ? "#34d399" : "#f59e0b";
          ctx.fillRect(plat.x, plat.y, plat.w, 3);
          ctx.strokeStyle = "rgba(251, 191, 36, 0.45)";
          ctx.strokeRect(plat.x, plat.y, plat.w, 14);
        }
      }

      // MapleStory Loot Drops (Gold / XP / Heal)
      for (const item of world.loot) {
        ctx.save();
        ctx.translate(item.x, item.y);
        const col =
          item.kind === "gold" ? "#fbbf24" : item.kind === "xp" ? "#38bdf8" : "#4ade80";
        ctx.shadowColor = col;
        ctx.shadowBlur = 12;
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.arc(0, 0, item.kind === "gold" ? 8 : 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.arc(-2, -2, 2.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // World VFX
      world.fx.renderWorldVfx(ctx);

      // Projectiles
      for (const b of world.bullets) {
        ctx.save();
        ctx.translate(b.x, b.y);
        ctx.shadowColor = b.glow;
        ctx.shadowBlur = 22;
        ctx.fillStyle = b.color;
        ctx.beginPath();
        ctx.ellipse(0, 0, b.w * 0.5, b.h * 0.42, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.ellipse(0, 0, b.w * 0.26, b.h * 0.22, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Real Spine 4.2 skeletal fighters
      const animDt =
        world.fx.blackBack.active || world.fx.hitstopFrames > 0 ? 0 : dt * world.fx.slowScale;
      for (const fighter of world.fighters) {
        if (!fighter.isAlive && world.mode === "musou" && !fighter.isPlayer) continue;
        spineRenderer.renderFighter(
          ctx,
          fighter,
          animDt,
          debugRef.current,
          fighter.isPlayer ? customModRef.current : null
        );
      }

      ctx.restore();

      // 3. Screen-space BVN Ultimate Cut-In
      world.fx.renderScreenOverlay(ctx, W, H);
    };

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      accum += dt;

      while (accum >= STEP) {
        accum -= STEP;
        const held = heldKeysRef.current;
        const pressed = pressedKeysRef.current;

        const input: InputSnapshot = {
          left: held.has("KeyA") || held.has("ArrowLeft"),
          right: held.has("KeyD") || held.has("ArrowRight"),
          up: held.has("KeyW") || held.has("ArrowUp"),
          down: held.has("KeyS") || held.has("ArrowDown"),
          jumpPressed: pressed.has("KeyK") || pressed.has("Space"),
          attackPressed: pressed.has("KeyJ"),
          skillPressed: pressed.has("KeyU"),
          dashPressed: pressed.has("KeyL") || pressed.has("ShiftLeft"),
          bishaPressed: pressed.has("KeyI"),
          replacePressed: pressed.has("KeyO"),
          explodePressed: pressed.has("KeyH"),
          assistPressed: pressed.has("KeyP"),
          defenseHeld: held.has("KeyS") || held.has("ArrowDown"),
        };
        pressed.clear();
        worldRef.current.step(input);
      }

      renderScene(dt);
      frameCounter++;
      if (frameCounter % 3 === 0) {
        setHud(worldRef.current.getHudSnapshot());
      }
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [spineRenderer]);

  const p1HpPct = Math.max(0, (hud.p1.hp / hud.p1.hpMax) * 100);
  const p2HpPct = Math.max(0, (hud.p2.hp / hud.p2.hpMax) * 100);

  return (
    <div className="relative w-full overflow-hidden rounded-2xl border border-slate-700/80 bg-slate-950 shadow-2xl">
      {/* Top HUD */}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-10 flex items-start justify-between gap-4 bg-gradient-to-b from-slate-950/90 via-slate-950/45 to-transparent px-4 pt-3 pb-5">
        {/* P1 HUD */}
        <div className="w-[41%] space-y-1.5">
          <div className="flex items-center justify-between text-xs font-bold">
            <span className="text-sky-300">
              P1 · {hud.p1.name}
              {hud.mode === "musou" && (
                <span className="ml-1.5 rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] text-emerald-300">
                  Lv.{hud.level}
                </span>
              )}
              {hud.p1.isSteelBody && (
                <span className="ml-1.5 rounded bg-amber-400/20 px-1.5 py-0.5 text-[10px] text-amber-300">
                  霸体
                </span>
              )}
            </span>
            <span className="font-mono text-slate-300">
              {hud.p1.hp}/{hud.p1.hpMax}
            </span>
          </div>
          <div className="h-3.5 overflow-hidden rounded-full border border-slate-700 bg-slate-900/90">
            <div
              className="h-full bg-gradient-to-r from-emerald-400 via-sky-400 to-cyan-300 transition-all duration-100"
              style={{ width: `${p1HpPct}%` }}
            />
          </div>
          <div className="flex items-center gap-2">
            <div className="grid flex-1 grid-cols-3 gap-1">
              {[0, 1, 2].map((bar) => {
                const fill = Math.max(0, Math.min(100, hud.p1.qi - bar * 100));
                return (
                  <div
                    key={bar}
                    className="h-2 overflow-hidden rounded bg-slate-900/90 ring-1 ring-slate-700/80"
                  >
                    <div
                      className="h-full bg-gradient-to-r from-amber-500 to-yellow-300"
                      style={{ width: `${fill}%` }}
                    />
                  </div>
                );
              })}
            </div>
            <span className="font-mono text-[10px] font-bold text-amber-300">
              气 {Math.floor(hud.p1.qi)}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <div className="h-1.5 flex-1 overflow-hidden rounded bg-slate-900/90">
              <div
                className={`h-full ${hud.p1.energyOverLoad ? "bg-rose-500" : "bg-sky-400"}`}
                style={{ width: `${(hud.p1.energy / hud.p1.energyMax) * 100}%` }}
              />
            </div>
            <span className="font-mono text-[10px] text-slate-400">
              {hud.p1.energyOverLoad ? "过载" : `体 ${Math.floor(hud.p1.energy)}`}
            </span>
            <span className="font-mono text-[10px] text-emerald-300">
              援 {Math.floor(hud.p1.fzqi)}%
            </span>
          </div>
          {hud.p1.combo > 1 && (
            <div className="inline-block rounded-lg bg-amber-500/20 px-2.5 py-0.5 text-sm font-black text-amber-300 ring-1 ring-amber-400/50">
              {hud.p1.combo} HIT COMBO!
            </div>
          )}
        </div>

        {/* Center Badge */}
        <div className="flex flex-col items-center pt-1 text-center">
          <span className="rounded-full border border-amber-400/40 bg-slate-900/90 px-3 py-0.5 text-[11px] font-black tracking-widest text-amber-300">
            {hud.mode === "musou" ? `WAVE ${hud.wave}/${hud.maxWaves}` : "BVN 3.7 DUEL"}
          </span>
          <span className="mt-1 text-[10px] font-mono text-slate-300">
            {hud.mode === "musou"
              ? `🪙 ${hud.gold}G · SCORE ${hud.score}`
              : assetsReady
                ? "SPINE 4.2 LIVE"
                : "LOADING..."}
          </span>
        </div>

        {/* Right HUD (Opponent / Musou Boss) */}
        <div className="w-[41%] space-y-1.5">
          <div className="flex items-center justify-between text-xs font-bold">
            <span className="font-mono text-slate-300">
              {hud.p2.hp}/{hud.p2.hpMax}
            </span>
            <span className="text-rose-300">
              {hud.mode === "musou"
                ? `${hud.p2.isBoss ? "BOSS · " : `剩余 ${hud.enemiesAlive} 敌 · `}${hud.p2.name}`
                : `CPU · ${hud.p2.name}`}
            </span>
          </div>
          <div className="h-3.5 overflow-hidden rounded-full border border-slate-700 bg-slate-900/90">
            <div
              className="ml-auto h-full bg-gradient-to-l from-rose-500 via-orange-400 to-amber-300 transition-all duration-100"
              style={{ width: `${p2HpPct}%` }}
            />
          </div>
          {hud.mode === "musou" ? (
            <div className="flex items-center justify-end gap-2 text-[10px] font-mono text-sky-300">
              <span>
                EXP {hud.xp}/{hud.xpNext}
              </span>
              <div className="h-2 w-28 overflow-hidden rounded bg-slate-900/90 ring-1 ring-slate-700">
                <div
                  className="h-full bg-sky-400"
                  style={{ width: `${Math.min(100, (hud.xp / hud.xpNext) * 100)}%` }}
                />
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <span className="font-mono text-[10px] font-bold text-amber-300">
                气 {Math.floor(hud.p2.qi)}
              </span>
              <div className="grid flex-1 grid-cols-3 gap-1">
                {[0, 1, 2].map((bar) => {
                  const fill = Math.max(0, Math.min(100, hud.p2.qi - bar * 100));
                  return (
                    <div
                      key={bar}
                      className="h-2 overflow-hidden rounded bg-slate-900/90 ring-1 ring-slate-700/80"
                    >
                      <div
                        className="h-full bg-gradient-to-r from-rose-500 to-amber-400"
                        style={{ width: `${fill}%` }}
                      />
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Main Canvas */}
      <canvas
        ref={canvasRef}
        width={GameConfig.VIEW_WIDTH}
        height={GameConfig.VIEW_HEIGHT}
        className="block aspect-video w-full bg-slate-950"
      />

      {/* Winner Banner */}
      {hud.winner && (
        <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-slate-950/65 backdrop-blur-xs">
          <div className="rounded-2xl border border-amber-400/50 bg-slate-900/95 px-8 py-6 text-center shadow-2xl">
            <p className="text-xs font-bold tracking-widest text-amber-400">
              {hud.mode === "musou" ? "ADVENTURE RESULT" : "K.O. FINISH"}
            </p>
            <h3 className="mt-1 text-3xl font-black text-white">{hud.winner}</h3>
            <p className="mt-2 text-xs text-slate-300">
              最高连击 {hud.p1.maxCombo} HIT · 战绩已自动同步到 Rust 排行榜
            </p>
            <button
              type="button"
              onClick={() => {
                reportedRef.current = false;
                worldRef.current.resetMatch(p1ArchetypeId, p2ArchetypeId, mode);
              }}
              className="mt-4 rounded-xl bg-sky-500 px-5 py-2 text-sm font-bold text-slate-950 hover:bg-sky-400"
            >
              再来一局 (Rematch)
            </button>
          </div>
        </div>
      )}

      {assetError && (
        <div className="absolute inset-x-4 bottom-14 z-20 rounded-xl border border-rose-500/60 bg-rose-950/90 px-4 py-2 text-xs text-rose-200">
          Spine 资源加载失败：{assetError}
        </div>
      )}

      {/* Quick Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-800 bg-slate-900/95 px-3 py-2 text-xs">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => triggerVirtualKey("KeyJ")}
            className="rounded-lg bg-slate-800 px-2.5 py-1 font-bold text-sky-300 hover:bg-slate-700"
          >
            J 三连斩
          </button>
          <button
            type="button"
            onClick={() => triggerVirtualKey("KeyU")}
            className="rounded-lg bg-slate-800 px-2.5 py-1 font-bold text-cyan-300 hover:bg-slate-700"
          >
            U 远程剑气
          </button>
          <button
            type="button"
            onClick={() => triggerVirtualKey("KeyL")}
            className="rounded-lg bg-slate-800 px-2.5 py-1 font-bold text-indigo-300 hover:bg-slate-700"
          >
            L 瞬步
          </button>
          <button
            type="button"
            onClick={() => triggerVirtualKey("KeyO")}
            className="rounded-lg bg-slate-800 px-2.5 py-1 font-bold text-amber-300 hover:bg-slate-700"
          >
            O 替身术
          </button>
          <button
            type="button"
            onClick={() => triggerVirtualKey("KeyP")}
            className="rounded-lg bg-emerald-700/80 px-2.5 py-1 font-bold text-emerald-100 hover:bg-emerald-600"
          >
            P 援助出击
          </button>
          <button
            type="button"
            onClick={() => triggerVirtualKey("KeyI")}
            className="rounded-lg bg-rose-600/90 px-2.5 py-1 font-bold text-white hover:bg-rose-500"
          >
            I 必杀特写
          </button>
          <button
            type="button"
            onClick={() => triggerVirtualKey("KeyH")}
            className="rounded-lg bg-amber-600/90 px-2.5 py-1 font-bold text-white hover:bg-amber-500"
          >
            H 灵压爆发
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              const next = !sfxMuted;
              combatAudio.muted = next;
              setSfxMuted(next);
            }}
            className="rounded-lg bg-slate-800 px-2.5 py-1 font-bold text-slate-200 hover:bg-slate-700"
          >
            {sfxMuted ? "🔇 静音" : "🔊 打击音效"}
          </button>
          <button
            type="button"
            onClick={() => setDebugBoxes((v) => !v)}
            className={`rounded-lg px-2.5 py-1 font-mono font-bold ${
              debugBoxes
                ? "bg-emerald-500 text-slate-950"
                : "bg-slate-800 text-slate-300 hover:bg-slate-700"
            }`}
          >
            F1 判定框 {debugBoxes ? "ON" : "OFF"}
          </button>
          <button
            type="button"
            onClick={() => {
              reportedRef.current = false;
              worldRef.current.resetMatch(p1ArchetypeId, p2ArchetypeId, mode);
            }}
            className="rounded-lg bg-slate-800 px-2.5 py-1 font-bold text-slate-200 hover:bg-slate-700"
          >
            重置
          </button>
        </div>
      </div>
    </div>
  );
};
