import { combatAudio } from "./CombatAudio";

/**
 * Ported from 5DPLAY-Game-Studio/BleachVsNaruto (BVN 3.7)
 * + Upgraded with Alice-in-Cradle / Katana ZERO high-impact combat juice:
 *   - Directional camera punch + heavy zoom-punch + white impact flash frame
 *   - High-velocity elongated speed-streak hit sparks
 *   - Multi-layered crescent slash ribbons (outer glow + crisp white core)
 *   - Ground dust puffs on dash/land/bounce
 */

export interface GhostAfterImage {
  x: number;
  y: number;
  direct: 1 | -1;
  color: string;
  alpha: number;
  w: number;
  h: number;
}

export interface HitSpark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
  kind: "streak" | "ring" | "smoke" | "slash" | "log" | "dust";
  angle?: number;
  radius?: number;
}

export interface FloatingText {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  size: number;
  life: number;
  maxLife: number;
}

export interface BlackBackState {
  active: boolean;
  framesLeft: number;
  totalFrames: number;
  title: string;
  casterName: string;
  accentColor: string;
  casterX: number;
  casterY: number;
}

export class BvnEffectSystem {
  ghosts: GhostAfterImage[] = [];
  sparks: HitSpark[] = [];
  texts: FloatingText[] = [];

  shakeX = 0;
  shakeY = 0;
  punchX = 0;
  punchY = 0;
  zoomPunch = 0;
  screenFlashAlpha = 0;

  private shakeFrames = 0;
  private shakePower = 0;

  slowFrames = 0;
  slowScale = 1;
  hitstopFrames = 0;

  blackBack: BlackBackState = {
    active: false,
    framesLeft: 0,
    totalFrames: 34,
    title: "",
    casterName: "",
    accentColor: "#f43f5e",
    casterX: 0,
    casterY: 0,
  };

  triggerHitstop(frames: number): void {
    this.hitstopFrames = Math.max(this.hitstopFrames, frames);
  }

  triggerShake(power: number, frames = 10): void {
    this.shakePower = Math.max(this.shakePower, power);
    this.shakeFrames = Math.max(this.shakeFrames, frames);
  }

  /** Alice-in-Cradle directional camera recoil + micro zoom punch */
  triggerImpactPunch(dirX: number, heavy = false): void {
    this.punchX = Math.sign(dirX || 1) * (heavy ? 12 : 5.5);
    this.punchY = heavy ? -4.5 : -1.8;
    if (heavy) {
      this.zoomPunch = 0.055;
      this.screenFlashAlpha = 0.24;
    }
  }

  triggerSlow(frames: number, scale = 0.28): void {
    this.slowFrames = Math.max(this.slowFrames, frames);
    this.slowScale = scale;
  }

  triggerBlackBack(
    title: string,
    casterName: string,
    accentColor: string,
    casterX: number,
    casterY: number,
    frames = 34
  ): void {
    this.blackBack = {
      active: true,
      framesLeft: frames,
      totalFrames: frames,
      title,
      casterName,
      accentColor,
      casterX,
      casterY,
    };
    this.triggerShake(9, 14);
    this.zoomPunch = 0.08;
    combatAudio.playUltimate();
  }

  spawnGhost(x: number, y: number, direct: 1 | -1, color: string, w = 52, h = 112): void {
    this.ghosts.push({ x, y, direct, color, alpha: 0.52, w, h });
    if (this.ghosts.length > 24) this.ghosts.shift();
  }

  spawnDustPuff(x: number, y: number, count = 6): void {
    for (let i = 0; i < count; i++) {
      this.sparks.push({
        x: x + (Math.random() - 0.5) * 26,
        y: y - 4,
        vx: (Math.random() - 0.5) * 4.2,
        vy: -0.8 - Math.random() * 2.2,
        life: 16 + Math.floor(Math.random() * 8),
        maxLife: 24,
        color: "#cbd5e1",
        size: 7 + Math.random() * 7,
        kind: "dust",
      });
    }
  }

  spawnSlashArc(x: number, y: number, direct: 1 | -1, color: string, radius = 68): void {
    combatAudio.playSlash(radius >= 58);
    this.sparks.push({
      x,
      y,
      vx: direct * 3.2,
      vy: 0,
      life: 12,
      maxLife: 12,
      color,
      size: 7,
      kind: "slash",
      angle: direct === 1 ? -0.3 : Math.PI + 0.3,
      radius,
    });
  }

  spawnHitSparks(x: number, y: number, color: string, heavy = false, dirX = 1): void {
    combatAudio.playHit(heavy);
    this.triggerImpactPunch(dirX, heavy);
    const count = heavy ? 18 : 11;
    const baseAngle = dirX >= 0 ? 0 : Math.PI;
    for (let i = 0; i < count; i++) {
      // Cone bias in the direction of the strike for weighty knockback readability
      const spread = (Math.random() - 0.5) * (heavy ? 2.1 : 1.7);
      const a = i < count * 0.7 ? baseAngle + spread : Math.random() * Math.PI * 2;
      const spd = (heavy ? 8 : 5.5) + Math.random() * (heavy ? 12 : 7);
      this.sparks.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 1.0,
        life: 12 + Math.floor(Math.random() * 8),
        maxLife: 20,
        color: i % 3 === 0 ? "#ffffff" : color,
        size: heavy ? 4.2 : 2.8,
        kind: "streak",
      });
    }
    this.sparks.push({
      x,
      y,
      vx: 0,
      vy: 0,
      life: 12,
      maxLife: 12,
      color,
      size: heavy ? 4.5 : 3,
      kind: "ring",
      radius: heavy ? 68 : 38,
    });
  }

  spawnGuardSparks(x: number, y: number, broken = false): void {
    combatAudio.playGuard(broken);
    const color = broken ? "#fb7185" : "#38bdf8";
    this.triggerImpactPunch(1, broken);
    for (let i = 0; i < (broken ? 16 : 8); i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 4 + Math.random() * (broken ? 11 : 6);
      this.sparks.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        life: 14,
        maxLife: 14,
        color,
        size: broken ? 4 : 2.6,
        kind: "streak",
      });
    }
    this.sparks.push({
      x,
      y,
      vx: 0,
      vy: 0,
      life: 11,
      maxLife: 11,
      color,
      size: 3.5,
      kind: "ring",
      radius: broken ? 72 : 42,
    });
    this.spawnText(
      x,
      y - 34,
      broken ? "GUARD BREAK!" : "GUARD",
      broken ? "#fb7185" : "#7dd3fc",
      broken ? 24 : 16
    );
  }

  spawnSubstitutionVfx(x: number, y: number): void {
    combatAudio.playSubstitution();
    this.sparks.push({
      x,
      y: y - 34,
      vx: (Math.random() - 0.5) * 2.5,
      vy: -5.5,
      life: 34,
      maxLife: 34,
      color: "#a16207",
      size: 26,
      kind: "log",
      angle: -0.25,
    });
    for (let i = 0; i < 14; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 1.2 + Math.random() * 4.2;
      this.sparks.push({
        x: x + (Math.random() - 0.5) * 28,
        y: y - 48 + (Math.random() - 0.5) * 44,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 0.6,
        life: 24 + Math.floor(Math.random() * 10),
        maxLife: 34,
        color: "#e2e8f0",
        size: 16 + Math.random() * 16,
        kind: "smoke",
      });
    }
    this.spawnText(x, y - 92, "替身术!", "#fde047", 20);
  }

  spawnEnergyExplodeVfx(x: number, y: number, color: string): void {
    combatAudio.playUltimate();
    this.sparks.push({
      x,
      y: y - 55,
      vx: 0,
      vy: 0,
      life: 20,
      maxLife: 20,
      color,
      size: 6,
      kind: "ring",
      radius: 180,
    });
    this.spawnHitSparks(x, y - 55, color, true, 1);
    this.spawnText(x, y - 115, "灵压爆发 · 霸体!", color, 22);
    this.triggerShake(10, 14);
  }

  spawnText(x: number, y: number, text: string, color: string, size = 18): void {
    this.texts.push({
      x,
      y,
      vy: -1.8,
      text,
      color,
      size,
      life: 38,
      maxLife: 38,
    });
  }

  update(): void {
    this.punchX *= 0.72;
    this.punchY *= 0.72;
    this.zoomPunch *= 0.82;
    this.screenFlashAlpha *= 0.72;

    if (this.blackBack.active) {
      this.blackBack.framesLeft--;
      if (this.blackBack.framesLeft <= 0) {
        this.blackBack.active = false;
      }
    }

    if (this.hitstopFrames > 0) {
      this.hitstopFrames--;
    }

    if (this.slowFrames > 0) {
      this.slowFrames--;
      if (this.slowFrames <= 0) this.slowScale = 1;
    }

    if (this.shakeFrames > 0) {
      this.shakeFrames--;
      const mag = this.shakePower * (this.shakeFrames / 12);
      this.shakeX = (Math.random() - 0.5) * 2 * mag;
      this.shakeY = (Math.random() - 0.5) * 2 * mag;
      if (this.shakeFrames <= 0) {
        this.shakeX = 0;
        this.shakeY = 0;
        this.shakePower = 0;
      }
    }

    for (let i = this.ghosts.length - 1; i >= 0; i--) {
      this.ghosts[i].alpha -= 0.048;
      if (this.ghosts[i].alpha <= 0) this.ghosts.splice(i, 1);
    }

    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const s = this.sparks[i];
      s.x += s.vx;
      s.y += s.vy;
      if (s.kind === "streak") {
        s.vx *= 0.89;
        s.vy = s.vy * 0.89 + 0.18;
      } else if (s.kind === "log") {
        s.vy += 0.38;
        s.angle = (s.angle ?? 0) + 0.14;
      } else if (s.kind === "smoke" || s.kind === "dust") {
        s.vx *= 0.91;
        s.vy *= 0.91;
      }
      s.life--;
      if (s.life <= 0) this.sparks.splice(i, 1);
    }

    for (let i = this.texts.length - 1; i >= 0; i--) {
      const t = this.texts[i];
      t.y += t.vy;
      t.vy *= 0.93;
      t.life--;
      if (t.life <= 0) this.texts.splice(i, 1);
    }
  }

  renderWorldVfx(ctx: CanvasRenderingContext2D): void {
    for (const g of this.ghosts) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, g.alpha);
      ctx.translate(g.x, g.y);
      ctx.fillStyle = g.color;
      ctx.beginPath();
      ctx.ellipse(0, -g.h * 0.52, g.w * 0.42, g.h * 0.48, g.direct * 0.14, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    for (const s of this.sparks) {
      const ratio = s.life / s.maxLife;
      ctx.save();
      ctx.globalAlpha = Math.min(1, ratio * 1.35);

      if (s.kind === "streak") {
        // High-velocity elongated anime impact streak
        ctx.strokeStyle = s.color;
        ctx.shadowColor = s.color;
        ctx.shadowBlur = 10;
        ctx.lineCap = "round";
        ctx.lineWidth = Math.max(1.2, s.size * ratio);
        ctx.beginPath();
        ctx.moveTo(s.x, s.y);
        ctx.lineTo(s.x - s.vx * 2.4, s.y - s.vy * 2.4);
        ctx.stroke();
      } else if (s.kind === "ring") {
        const r = (s.radius ?? 40) * (1.25 - ratio * 0.72);
        ctx.strokeStyle = s.color;
        ctx.shadowColor = s.color;
        ctx.shadowBlur = 14;
        ctx.lineWidth = Math.max(1.5, s.size * ratio * 2.2);
        ctx.beginPath();
        ctx.arc(s.x, s.y, r, 0, Math.PI * 2);
        ctx.stroke();
      } else if (s.kind === "slash") {
        // Multi-layered crescent slash ribbon (outer colored glow + crisp white inner edge)
        const r = (s.radius ?? 68) * (1.2 - ratio * 0.25);
        const a = s.angle ?? 0;
        ctx.lineCap = "round";
        ctx.strokeStyle = s.color;
        ctx.shadowColor = s.color;
        ctx.shadowBlur = 20;
        ctx.lineWidth = Math.max(3, 15 * ratio);
        ctx.beginPath();
        ctx.arc(s.x, s.y, r, a - 0.95, a + 0.95);
        ctx.stroke();

        ctx.strokeStyle = "#ffffff";
        ctx.shadowBlur = 6;
        ctx.lineWidth = Math.max(1.5, 5.5 * ratio);
        ctx.beginPath();
        ctx.arc(s.x, s.y, r + 2, a - 0.75, a + 0.75);
        ctx.stroke();
      } else if (s.kind === "smoke" || s.kind === "dust") {
        ctx.fillStyle = s.color;
        ctx.globalAlpha = ratio * (s.kind === "dust" ? 0.55 : 0.85);
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.size * (1.35 - ratio * 0.45), 0, Math.PI * 2);
        ctx.fill();
      } else if (s.kind === "log") {
        ctx.translate(s.x, s.y);
        ctx.rotate(s.angle ?? 0);
        ctx.fillStyle = "#854d0e";
        ctx.strokeStyle = "#fde68a";
        ctx.lineWidth = 2;
        ctx.fillRect(-10, -20, 20, 40);
        ctx.strokeRect(-10, -20, 20, 40);
        ctx.fillStyle = "#ca8a04";
        ctx.beginPath();
        ctx.ellipse(0, -20, 10, 4, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    }

    for (const t of this.texts) {
      const ratio = t.life / t.maxLife;
      const popScale = ratio > 0.82 ? 1.25 : 1.0;
      ctx.save();
      ctx.globalAlpha = Math.min(1, ratio * 1.5);
      ctx.translate(t.x, t.y);
      ctx.scale(popScale, popScale);
      ctx.font = `900 ${t.size}px system-ui, -apple-system, sans-serif`;
      ctx.textAlign = "center";
      ctx.lineWidth = 4;
      ctx.strokeStyle = "rgba(15,23,42,0.92)";
      ctx.strokeText(t.text, 0, 0);
      ctx.fillStyle = t.color;
      ctx.fillText(t.text, 0, 0);
      ctx.restore();
    }
  }

  renderScreenOverlay(ctx: CanvasRenderingContext2D, viewW: number, viewH: number): void {
    // Brief white impact flash on heavy hits / guard break
    if (this.screenFlashAlpha > 0.015) {
      ctx.save();
      ctx.fillStyle = `rgba(255, 255, 255, ${this.screenFlashAlpha})`;
      ctx.fillRect(0, 0, viewW, viewH);
      ctx.restore();
    }

    if (!this.blackBack.active) return;

    const progress = 1 - this.blackBack.framesLeft / this.blackBack.totalFrames;
    ctx.save();
    ctx.fillStyle = `rgba(2, 6, 23, ${0.78 * (1 - progress * 0.25)})`;
    ctx.fillRect(0, 0, viewW, viewH);

    ctx.save();
    ctx.translate(viewW * 0.5, viewH * 0.46);
    ctx.rotate(-0.06);
    const bandH = 104;
    const grad = ctx.createLinearGradient(-viewW * 0.6, 0, viewW * 0.6, 0);
    grad.addColorStop(0, "rgba(15,23,42,0.1)");
    grad.addColorStop(0.2, this.blackBack.accentColor);
    grad.addColorStop(0.8, "#0f172a");
    grad.addColorStop(1, "rgba(15,23,42,0.1)");
    ctx.fillStyle = grad;
    ctx.fillRect(-viewW * 0.65, -bandH / 2, viewW * 1.3, bandH);

    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-viewW * 0.65, -bandH / 2);
    ctx.lineTo(viewW * 0.65, -bandH / 2);
    ctx.moveTo(-viewW * 0.65, bandH / 2);
    ctx.lineTo(viewW * 0.65, bandH / 2);
    ctx.stroke();

    const slideX = (1 - Math.min(1, progress * 3.5)) * 120;
    ctx.textAlign = "center";
    ctx.font = "900 14px system-ui, sans-serif";
    ctx.fillStyle = "rgba(255,255,255,0.85)";
    ctx.fillText(`BVN ULTIMATE CUT-IN · ${this.blackBack.casterName}`, slideX, -22);

    ctx.font = "900 42px system-ui, sans-serif";
    ctx.fillStyle = "#ffffff";
    ctx.shadowColor = this.blackBack.accentColor;
    ctx.shadowBlur = 24;
    ctx.fillText(this.blackBack.title, -slideX * 0.5, 24);
    ctx.restore();

    ctx.restore();
  }
}
