import { useEffect, useRef } from "react";
import type { CharacterPack } from "./CharacterPack";

export interface HudSnapshot {
  level: number;
  exp: number;
  gold: number;
  kills: number;
  chakra: number;
  combo: number;
}

export interface ArenaCanvasProps {
  character: CharacterPack;
  onHudUpdate: (hud: HudSnapshot) => void;
}

export function ArenaCanvas({ character, onHudUpdate }: ArenaCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const charRef = useRef<CharacterPack>(character);
  const spriteImgRef = useRef<HTMLImageElement | null>(null);
  const onHudRef = useRef(onHudUpdate);

  useEffect(() => {
    onHudRef.current = onHudUpdate;
  }, [onHudUpdate]);

  useEffect(() => {
    charRef.current = character;
    if (character.spriteDataUrl) {
      const img = new Image();
      img.src = character.spriteDataUrl;
      spriteImgRef.current = img;
    } else {
      spriteImgRef.current = null;
    }
  }, [character]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const W = canvas.width;
    const H = canvas.height;
    const GROUND_Y = 468;

    const keys = { left: false, right: false };
    const player = {
      x: 150,
      y: GROUND_Y - 52,
      vx: 0,
      vy: 0,
      facing: 1,
      jumps: 0,
      slashTimer: 0,
      comboStep: 0,
      comboReset: 0,
      dashTimer: 0,
      ultFlash: 0,
      level: 1,
      exp: 0,
      gold: 0,
      kills: 0,
      chakra: 50,
    };

    let assist: { x: number; y: number; vx: number; life: number } | null = null;

    const platforms = [
      { x: 140, y: 360, w: 185, h: 16 },
      { x: 420, y: 280, w: 220, h: 16 },
      { x: 700, y: 360, w: 185, h: 16 },
    ];

    type Mob = {
      x: number;
      y: number;
      w: number;
      h: number;
      hp: number;
      maxHp: number;
      speed: number;
      kind: "slime" | "mushroom" | "knight";
      hitFlash: number;
      vx: number;
    };
    type Coin = { x: number; y: number; vy: number; gold: number; taken?: boolean };
    type FloatText = { x: number; y: number; vy: number; life: number; text: string; color: string };
    type WaveRing = { x: number; y: number; r: number; maxR: number; color: string; life: number };

    let mobs: Mob[] = [];
    let coins: Coin[] = [];
    let floats: FloatText[] = [];
    let rings: WaveRing[] = [];

    function pushHud() {
      onHudRef.current({
        level: player.level,
        exp: player.exp,
        gold: player.gold,
        kills: player.kills,
        chakra: Math.round(player.chakra),
        combo: player.comboStep,
      });
    }

    function spawnMob() {
      const r = Math.random();
      const kind: Mob["kind"] = r > 0.72 ? "knight" : r > 0.35 ? "mushroom" : "slime";
      const h = kind === "knight" ? 46 : kind === "mushroom" ? 36 : 30;
      const w = kind === "knight" ? 36 : 34;
      const maxHp =
        (kind === "knight" ? 95 : kind === "mushroom" ? 55 : 38) + player.level * 10;
      mobs.push({
        x: Math.random() > 0.35 ? W + 20 : -24,
        y: GROUND_Y - h,
        w,
        h,
        hp: maxHp,
        maxHp,
        speed: kind === "knight" ? 1.65 : kind === "mushroom" ? 1.35 : 1.05,
        kind,
        hitFlash: 0,
        vx: 0,
      });
    }
    for (let i = 0; i < 5; i++) spawnMob();

    function damageMob(m: Mob, dmg: number, knock: number, crit = false) {
      m.hp -= dmg;
      m.hitFlash = 8;
      m.vx = knock;
      player.chakra = Math.min(100, player.chakra + 7);
      floats.push({
        x: m.x + m.w / 2,
        y: m.y,
        vy: -1.8,
        life: 36,
        text: crit ? `CRIT -${dmg}!` : `-${dmg}`,
        color: crit ? "#f2c047" : "#ffffff",
      });
      if (m.hp <= 0) {
        player.kills++;
        const gold = m.kind === "knight" ? 28 : m.kind === "mushroom" ? 16 : 10;
        const exp = m.kind === "knight" ? 38 : m.kind === "mushroom" ? 22 : 14;
        coins.push({ x: m.x + 12, y: m.y + 8, vy: -6, gold });
        player.exp += exp;
        const need = player.level * 100;
        if (player.exp >= need) {
          player.exp -= need;
          player.level++;
          rings.push({
            x: player.x + 18,
            y: player.y + 26,
            r: 12,
            maxR: 130,
            color: charRef.current.palette.aura,
            life: 26,
          });
          floats.push({
            x: player.x + 18,
            y: player.y - 24,
            vy: -1.1,
            life: 58,
            text: `LEVEL UP! LV.${player.level}`,
            color: "#4aa9a4",
          });
        }
      }
    }

    function doJump() {
      if (player.jumps < 2) {
        player.vy = -13.2;
        player.jumps++;
        rings.push({
          x: player.x + 18,
          y: player.y + 48,
          r: 6,
          maxR: 34,
          color: "#faf7d9",
          life: 14,
        });
      }
    }

    function doSlash() {
      if (player.slashTimer > 4) return;
      const ch = charRef.current;
      player.slashTimer = 14;
      player.comboStep = (player.comboStep % 3) + 1;
      player.comboReset = 48;
      const reach = ch.stats.reach + (player.comboStep === 3 ? 24 : 0);
      const hx = player.facing > 0 ? player.x + 24 : player.x - reach + 10;
      const hy = player.y - 8;

      for (const m of mobs) {
        if (m.x + m.w > hx && m.x < hx + reach && m.y + m.h > hy && m.y < hy + 62) {
          const crit = player.comboStep === 3 || Math.random() < 0.25;
          const dmg = Math.round(
            (22 + player.level * 5 + player.comboStep * 6) * (crit ? 1.55 : 1),
          );
          damageMob(m, dmg, player.facing * (player.comboStep === 3 ? 11 : 6), crit);
        }
      }
      mobs = mobs.filter((m) => m.hp > 0);
      while (mobs.length < 5) spawnMob();
      pushHud();
    }

    function doUltimate() {
      if (player.chakra < 50) {
        floats.push({
          x: player.x + 18,
          y: player.y - 16,
          vy: -1.1,
          life: 32,
          text: "查克拉不足 (需 50)",
          color: "#df7d81",
        });
        return;
      }
      const ch = charRef.current;
      player.chakra -= 50;
      player.ultFlash = 22;
      rings.push({
        x: player.x + 18,
        y: player.y + 24,
        r: 20,
        maxR: 340,
        color: ch.palette.slash,
        life: 30,
      });
      floats.push({
        x: W / 2,
        y: 130,
        vy: -0.5,
        life: 55,
        text: `奥义 · ${ch.stats.ultName}!`,
        color: ch.palette.slash,
      });
      for (const m of mobs) {
        const dmg = 85 + player.level * 18;
        damageMob(m, dmg, (m.x > player.x ? 1 : -1) * 14, true);
      }
      mobs = mobs.filter((m) => m.hp > 0);
      while (mobs.length < 5) spawnMob();
      pushHud();
    }

    function doAssist() {
      if (assist) return;
      const ch = charRef.current;
      assist = {
        x: player.facing > 0 ? Math.max(20, player.x - 120) : Math.min(W - 40, player.x + 120),
        y: player.y,
        vx: player.facing * 12,
        life: 34,
      };
      floats.push({
        x: player.x + 18,
        y: player.y - 20,
        vy: -1.1,
        life: 40,
        text: `援助 · ${ch.stats.assistName}`,
        color: "#c3ce5f",
      });
    }

    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement
      ) {
        return;
      }
      if (e.code === "KeyA" || e.code === "ArrowLeft") keys.left = true;
      if (e.code === "KeyD" || e.code === "ArrowRight") keys.right = true;
      if (e.code === "KeyW" || e.code === "ArrowUp" || e.code === "Space") {
        e.preventDefault();
        doJump();
      }
      if (e.code === "KeyJ" || e.code === "KeyZ") doSlash();
      if (e.code === "KeyU" || e.code === "KeyQ") doUltimate();
      if (e.code === "KeyI" || e.code === "KeyE") doAssist();
      if (e.code === "ShiftLeft" || e.code === "KeyL") {
        player.dashTimer = 10;
        player.vx = player.facing * 12.5;
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === "KeyA" || e.code === "ArrowLeft") keys.left = false;
      if (e.code === "KeyD" || e.code === "ArrowRight") keys.right = false;
    };
    const onMouseDown = () => doSlash();

    // Expose quick buttons via custom events on window
    const onAction = (ev: Event) => {
      const detail = (ev as CustomEvent<string>).detail;
      if (detail === "slash") doSlash();
      if (detail === "ult") doUltimate();
      if (detail === "assist") doAssist();
      if (detail === "jump") doJump();
    };

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("arena-action", onAction);
    canvas.addEventListener("mousedown", onMouseDown);

    let rafId = 0;
    function tick() {
      const ch = charRef.current;
      if (player.dashTimer > 0) {
        player.dashTimer--;
      } else if (keys.left) {
        player.vx = -ch.stats.speed;
        player.facing = -1;
      } else if (keys.right) {
        player.vx = ch.stats.speed;
        player.facing = 1;
      } else {
        player.vx *= 0.72;
      }

      player.vy += 0.66;
      player.x = Math.max(18, Math.min(W - 54, player.x + player.vx));
      const prevBottom = player.y + 52;
      player.y += player.vy;

      if (player.vy >= 0) {
        for (const p of platforms) {
          if (
            player.x + 30 > p.x &&
            player.x + 6 < p.x + p.w &&
            prevBottom <= p.y + 6 &&
            player.y + 52 >= p.y
          ) {
            player.y = p.y - 52;
            player.vy = 0;
            player.jumps = 0;
          }
        }
      }
      if (player.y + 52 >= GROUND_Y) {
        player.y = GROUND_Y - 52;
        player.vy = 0;
        player.jumps = 0;
      }
      if (player.slashTimer > 0) player.slashTimer--;
      if (player.ultFlash > 0) player.ultFlash--;
      if (player.comboReset > 0) {
        player.comboReset--;
        if (player.comboReset === 0) player.comboStep = 0;
      }

      // Assist striker tick
      if (assist) {
        assist.x += assist.vx;
        assist.life--;
        for (const m of mobs) {
          if (Math.abs(m.x - assist.x) < 38 && Math.abs(m.y - assist.y) < 55 && m.hitFlash === 0) {
            damageMob(m, 34 + player.level * 6, Math.sign(assist.vx) * 8, false);
          }
        }
        mobs = mobs.filter((m) => m.hp > 0);
        while (mobs.length < 5) spawnMob();
        if (assist.life <= 0) assist = null;
      }

      for (const m of mobs) {
        const dir = player.x > m.x ? 1 : -1;
        m.x += dir * m.speed + m.vx;
        m.vx *= 0.8;
        if (m.hitFlash > 0) m.hitFlash--;
      }

      for (const c of coins) {
        c.vy += 0.45;
        c.y = Math.min(GROUND_Y - 10, c.y + c.vy);
        if (Math.hypot(player.x + 18 - c.x, player.y + 26 - c.y) < 42) {
          player.gold += c.gold;
          c.taken = true;
          floats.push({
            x: c.x,
            y: c.y - 10,
            vy: -1.2,
            life: 30,
            text: `+${c.gold}G`,
            color: "#f2c047",
          });
          pushHud();
        }
      }
      coins = coins.filter((c) => !c.taken);
      floats.forEach((f) => {
        f.y += f.vy;
        f.life--;
      });
      floats = floats.filter((f) => f.life > 0);
      rings.forEach((rg) => {
        rg.r += (rg.maxR - rg.r) * 0.22;
        rg.life--;
      });
      rings = rings.filter((rg) => rg.life > 0);

      // Draw frame
      const grad = ctx!.createLinearGradient(0, 0, 0, H);
      grad.addColorStop(0, "#141c38");
      grad.addColorStop(0.65, "#322b52");
      grad.addColorStop(1, "#182036");
      ctx!.fillStyle = grad;
      ctx!.fillRect(0, 0, W, H);

      // Moon & MapleStory parallax hills + glowing portal
      ctx!.fillStyle = "rgba(255, 224, 152, 0.85)";
      ctx!.beginPath();
      ctx!.arc(800, 105, 42, 0, Math.PI * 2);
      ctx!.fill();

      ctx!.fillStyle = "#202744";
      ctx!.beginPath();
      ctx!.moveTo(0, GROUND_Y);
      ctx!.lineTo(210, 275);
      ctx!.lineTo(430, GROUND_Y);
      ctx!.fill();
      ctx!.beginPath();
      ctx!.moveTo(350, GROUND_Y);
      ctx!.lineTo(620, 235);
      ctx!.lineTo(910, GROUND_Y);
      ctx!.fill();

      // MapleStory glowing portal on right
      ctx!.save();
      ctx!.strokeStyle = "rgba(74, 169, 164, 0.85)";
      ctx!.lineWidth = 3;
      ctx!.beginPath();
      ctx!.ellipse(895, GROUND_Y - 38, 22, 38, 0, 0, Math.PI * 2);
      ctx!.stroke();
      ctx!.fillStyle = "rgba(143, 205, 218, 0.22)";
      ctx!.fill();
      ctx!.restore();

      // Ground & floating platforms
      ctx!.fillStyle = "#26344d";
      ctx!.fillRect(0, GROUND_Y, W, H - GROUND_Y);
      ctx!.fillStyle = "#4aa9a4";
      ctx!.fillRect(0, GROUND_Y, W, 6);
      for (const p of platforms) {
        ctx!.fillStyle = "#2a3858";
        ctx!.fillRect(p.x, p.y, p.w, p.h);
        ctx!.fillStyle = "#c3ce5f";
        ctx!.fillRect(p.x, p.y, p.w, 4);
      }

      // Coins
      for (const c of coins) {
        ctx!.fillStyle = "#f2c047";
        ctx!.beginPath();
        ctx!.arc(c.x, c.y, 7, 0, Math.PI * 2);
        ctx!.fill();
      }

      // Mobs
      for (const m of mobs) {
        ctx!.fillStyle =
          m.hitFlash > 0
            ? "#ffffff"
            : m.kind === "knight"
              ? "#c45c66"
              : m.kind === "mushroom"
                ? "#e58840"
                : "#4aa9a4";
        ctx!.beginPath();
        ctx!.roundRect(m.x, m.y, m.w, m.h, 10);
        ctx!.fill();
        ctx!.fillStyle = "#141824";
        ctx!.fillRect(m.x + 8, m.y + 10, 5, 5);
        ctx!.fillRect(m.x + m.w - 13, m.y + 10, 5, 5);
        ctx!.fillStyle = "rgba(0,0,0,0.5)";
        ctx!.fillRect(m.x, m.y - 8, m.w, 4);
        ctx!.fillStyle = "#c3ce5f";
        ctx!.fillRect(m.x, m.y - 8, m.w * Math.max(0, m.hp / m.maxHp), 4);
      }

      // Assist chibi striker
      if (assist) {
        ctx!.fillStyle = "#c3ce5f";
        ctx!.beginPath();
        ctx!.roundRect(assist.x, assist.y + 8, 28, 38, 8);
        ctx!.fill();
      }

      // Player character (custom uploaded Spine/PNG sprite OR vector chibi)
      const img = spriteImgRef.current;
      if (img && img.complete && img.naturalWidth > 0) {
        ctx!.save();
        ctx!.translate(player.x + 18, player.y + 26);
        ctx!.scale(player.facing, 1);
        ctx!.drawImage(img, -28, -32, 56, 58);
        ctx!.restore();
      } else {
        // Flowing cape
        ctx!.fillStyle = ch.palette.cape;
        ctx!.beginPath();
        ctx!.moveTo(player.x + (player.facing > 0 ? 6 : 30), player.y + 14);
        ctx!.lineTo(player.x + (player.facing > 0 ? -12 : 48), player.y + 42);
        ctx!.lineTo(player.x + (player.facing > 0 ? 12 : 24), player.y + 44);
        ctx!.fill();
        // Chibi body
        ctx!.fillStyle = ch.palette.body;
        ctx!.beginPath();
        ctx!.roundRect(player.x, player.y, 36, 52, 10);
        ctx!.fill();
        ctx!.fillStyle = "#1b2238";
        ctx!.fillRect(player.x + (player.facing > 0 ? 20 : 8), player.y + 12, 8, 6);
      }

      // Slash arc
      if (player.slashTimer > 0) {
        ctx!.strokeStyle = ch.palette.slash;
        ctx!.lineWidth = player.comboStep === 3 ? 10 : 6;
        ctx!.beginPath();
        const cx = player.x + 18 + player.facing * 28;
        const cy = player.y + 26;
        const radius = player.comboStep === 3 ? 46 : 34;
        if (player.facing > 0) ctx!.arc(cx, cy, radius, -1.15, 1.15);
        else ctx!.arc(cx, cy, radius, Math.PI - 1.15, Math.PI + 1.15);
        ctx!.stroke();
      }

      // Shockwave rings
      for (const rg of rings) {
        ctx!.strokeStyle = rg.color;
        ctx!.globalAlpha = Math.max(0, rg.life / 30);
        ctx!.lineWidth = 3;
        ctx!.beginPath();
        ctx!.arc(rg.x, rg.y, rg.r, 0, Math.PI * 2);
        ctx!.stroke();
        ctx!.globalAlpha = 1;
      }

      // Ultimate screen flash
      if (player.ultFlash > 0) {
        ctx!.fillStyle = `rgba(250, 247, 217, ${(player.ultFlash / 22) * 0.28})`;
        ctx!.fillRect(0, 0, W, H);
      }

      // Floating numbers
      ctx!.font = "bold 15px ui-monospace, monospace";
      ctx!.textAlign = "center";
      for (const f of floats) {
        ctx!.fillStyle = f.color;
        ctx!.fillText(f.text, f.x, f.y);
      }

      rafId = requestAnimationFrame(tick);
    }

    pushHud();
    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("arena-action", onAction);
      canvas.removeEventListener("mousedown", onMouseDown);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      width={960}
      height={540}
      className="block aspect-video w-full cursor-crosshair select-none"
    />
  );
}
