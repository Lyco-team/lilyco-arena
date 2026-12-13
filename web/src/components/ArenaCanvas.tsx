import React, { useEffect, useRef, useState } from "react";
import { BvnFightWorld, HudSnapshot, InputSnapshot } from "../bvn-kernel/FighterMain";
import { FIGHTER_ROSTER } from "../bvn-kernel/FighterState";
import { GameConfig, STAGE_PLATFORMS } from "../bvn-kernel/GameConfig";
import { SpineFighterRenderer } from "../bvn-kernel/SpineFighterRenderer";

interface ArenaCanvasProps {
  p1ArchetypeId: string;
  p2ArchetypeId: string;
  customModKey: string | null;
  spineRenderer: SpineFighterRenderer;
  matchSeed: number;
}

export const ArenaCanvas: React.FC<ArenaCanvasProps> = ({
  p1ArchetypeId,
  p2ArchetypeId,
  customModKey,
  spineRenderer,
  matchSeed,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const worldRef = useRef<BvnFightWorld>(new BvnFightWorld(p1ArchetypeId, p2ArchetypeId));
  const [hud, setHud] = useState<HudSnapshot>(() => worldRef.current.getHudSnapshot());
  const [assetsReady, setAssetsReady] = useState(false);
  const [assetError, setAssetError] = useState<string | null>(null);
  const [debugBoxes, setDebugBoxes] = useState(false);
  const debugRef = useRef(false);
  const customModRef = useRef<string | null>(customModKey);

  useEffect(() => {
    debugRef.current = debugBoxes;
  }, [debugBoxes]);

  useEffect(() => {
    customModRef.current = customModKey;
  }, [customModKey]);

  // Input buffers
  const heldKeysRef = useRef<Set<string>>(new Set());
  const pressedKeysRef = useRef<Set<string>>(new Set());

  const triggerVirtualKey = (code: string) => {
    pressedKeysRef.current.add(code);
  };

  // Load real Spine 4.2 skeletal assets
  useEffect(() => {
    let cancelled = false;
    setAssetsReady(false);
    setAssetError(null);

    const p1Arch = FIGHTER_ROSTER.find((a) => a.id === p1ArchetypeId) ?? FIGHTER_ROSTER[0];
    const p2Arch = FIGHTER_ROSTER.find((a) => a.id === p2ArchetypeId) ?? FIGHTER_ROSTER[1];

    Promise.all([
      spineRenderer.loadArchetypeAsset(p1Arch),
      spineRenderer.loadArchetypeAsset(p2Arch),
    ])
      .then(() => {
        if (!cancelled) {
          worldRef.current.resetMatch(p1ArchetypeId, p2ArchetypeId);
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
  }, [p1ArchetypeId, p2ArchetypeId, matchSeed, spineRenderer]);

  // Keyboard bindings (BVN classic: WASD + J/K/L/U/I/O/H + F1 HitVO debug)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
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

  // Main 60Hz BVN fixed-step game loop + Spine 2D Canvas renderer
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

      // 1. Twilight Konoha / Soul Society parallax sky backdrop
      const sky = ctx.createLinearGradient(0, 0, 0, H);
      sky.addColorStop(0, "#090d1f");
      sky.addColorStop(0.55, "#172042");
      sky.addColorStop(1, "#2a1b3d");
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, W, H);

      // Crimson moon & distant clouds (parallax)
      const camOffset = (world.camera.x - GameConfig.WORLD_WIDTH * 0.5) * 0.14;
      ctx.save();
      ctx.fillStyle = "rgba(251, 113, 133, 0.18)";
      ctx.beginPath();
      ctx.arc(W * 0.74 - camOffset * 0.4, 108, 72, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#ffe4e6";
      ctx.beginPath();
      ctx.arc(W * 0.74 - camOffset * 0.4, 108, 42, 0, Math.PI * 2);
      ctx.fill();

      // Distant pagoda & mountain silhouette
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

      // 2. World-space camera transform
      ctx.save();
      world.camera.applyTransform(ctx, world.fx.shakeX, world.fx.shakeY);

      // MapleStory multi-tier floating platforms + stone ground
      for (const plat of STAGE_PLATFORMS) {
        if (!plat.oneWay) {
          const gGrad = ctx.createLinearGradient(0, plat.y, 0, plat.y + 110);
          gGrad.addColorStop(0, "#1e293b");
          gGrad.addColorStop(1, "#020617");
          ctx.fillStyle = gGrad;
          ctx.fillRect(plat.x, plat.y, plat.w, 120);
          ctx.fillStyle = "#38bdf8";
          ctx.fillRect(plat.x, plat.y, plat.w, 4);
          // Grid tiles
          ctx.strokeStyle = "rgba(148, 163, 184, 0.16)";
          ctx.lineWidth = 1;
          for (let gx = 0; gx <= plat.w; gx += 60) {
            ctx.beginPath();
            ctx.moveTo(gx, plat.y);
            ctx.lineTo(gx, plat.y + 120);
            ctx.stroke();
          }
        } else {
          // Floating MapleStory wooden/stone platform
          ctx.fillStyle = "rgba(15, 23, 42, 0.88)";
          ctx.fillRect(plat.x, plat.y, plat.w, 14);
          ctx.fillStyle = "#f59e0b";
          ctx.fillRect(plat.x, plat.y, plat.w, 3);
          ctx.strokeStyle = "rgba(251, 191, 36, 0.45)";
          ctx.strokeRect(plat.x, plat.y, plat.w, 14);
        }
      }

      // World VFX (dash after-images, slash arcs, hit sparks)
      world.fx.renderWorldVfx(ctx);

      // Projectiles (BVN Bullets)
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

      // Real Spine 2D skeletal fighters!
      const animDt = world.fx.blackBack.active || world.fx.hitstopFrames > 0 ? 0 : dt * world.fx.slowScale;
      for (const fighter of world.fighters) {
        spineRenderer.renderFighter(
          ctx,
          fighter,
          animDt,
          debugRef.current,
          fighter.isPlayer ? customModRef.current : null
        );
      }

      ctx.restore();

      // 3. Screen-space BVN EffectBlackBackHandler ultimate cut-in overlay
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
      {/* Authentic BVN Top HUD */}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-10 flex items-start justify-between gap-4 bg-gradient-to-b from-slate-950/90 via-slate-950/45 to-transparent px-4 pt-3 pb-5">
        {/* P1 HUD */}
        <div className="w-[42%] space-y-1.5">
          <div className="flex items-center justify-between text-xs font-bold">
            <span className="text-sky-300">
              P1 · {hud.p1.name}
              {hud.p1.isSteelBody && (
                <span className="ml-2 rounded bg-amber-400/20 px-1.5 py-0.5 text-[10px] text-amber-300">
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
          {/* BVN 3-Bar Qi (Chakra/Reiatsu) + Energy */}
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
          </div>
          {hud.p1.combo > 1 && (
            <div className="inline-block rounded-lg bg-amber-500/20 px-2.5 py-0.5 text-sm font-black text-amber-300 ring-1 ring-amber-400/50">
              {hud.p1.combo} HIT COMBO!
            </div>
          )}
        </div>

        {/* Center BVN VS Badge */}
        <div className="flex flex-col items-center pt-1">
          <span className="rounded-full border border-amber-400/40 bg-slate-900/90 px-3 py-0.5 text-[11px] font-black tracking-widest text-amber-300">
            BVN 3.7 KERNEL
          </span>
          <span className="mt-1 text-[10px] font-mono text-slate-400">
            {assetsReady ? "SPINE 4.2 LIVE" : "LOADING SPINE..."}
          </span>
        </div>

        {/* P2 / CPU HUD */}
        <div className="w-[42%] space-y-1.5">
          <div className="flex items-center justify-between text-xs font-bold">
            <span className="font-mono text-slate-300">
              {hud.p2.hp}/{hud.p2.hpMax}
            </span>
            <span className="text-rose-300">CPU · {hud.p2.name}</span>
          </div>
          <div className="h-3.5 overflow-hidden rounded-full border border-slate-700 bg-slate-900/90">
            <div
              className="ml-auto h-full bg-gradient-to-l from-rose-500 via-orange-400 to-amber-300 transition-all duration-100"
              style={{ width: `${p2HpPct}%` }}
            />
          </div>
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
          <div className="flex items-center gap-2">
            <span className="font-mono text-[10px] text-slate-400">
              {hud.p2.energyOverLoad ? "过载" : `体 ${Math.floor(hud.p2.energy)}`}
            </span>
            <div className="h-1.5 flex-1 overflow-hidden rounded bg-slate-900/90">
              <div
                className={`ml-auto h-full ${hud.p2.energyOverLoad ? "bg-rose-500" : "bg-rose-400"}`}
                style={{ width: `${(hud.p2.energy / hud.p2.energyMax) * 100}%` }}
              />
            </div>
          </div>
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
            <p className="text-xs font-bold tracking-widest text-amber-400">K.O. FINISH</p>
            <h3 className="mt-1 text-3xl font-black text-white">{hud.winner}</h3>
            <button
              type="button"
              onClick={() => worldRef.current.resetMatch(p1ArchetypeId, p2ArchetypeId)}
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

      {/* Interactive Quick-Action Bar (also testable with mouse / touch / automation) */}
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
            U 剑气/忍术
          </button>
          <button
            type="button"
            onClick={() => triggerVirtualKey("KeyL")}
            className="rounded-lg bg-slate-800 px-2.5 py-1 font-bold text-indigo-300 hover:bg-slate-700"
          >
            L 瞬步残影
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
            onClick={() => triggerVirtualKey("KeyI")}
            className="rounded-lg bg-rose-600/90 px-2.5 py-1 font-bold text-white hover:bg-rose-500"
          >
            I 必杀特写 (100气)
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
            onClick={() => setDebugBoxes((v) => !v)}
            className={`rounded-lg px-2.5 py-1 font-mono font-bold ${
              debugBoxes
                ? "bg-emerald-500 text-slate-950"
                : "bg-slate-800 text-slate-300 hover:bg-slate-700"
            }`}
          >
            F1 判定框+骨骼 {debugBoxes ? "ON" : "OFF"}
          </button>
          <button
            type="button"
            onClick={() => worldRef.current.resetMatch(p1ArchetypeId, p2ArchetypeId)}
            className="rounded-lg bg-slate-800 px-2.5 py-1 font-bold text-slate-200 hover:bg-slate-700"
          >
            重置对局
          </button>
        </div>
      </div>
    </div>
  );
};
