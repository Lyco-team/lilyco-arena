import { GameConfig } from "./GameConfig";

/**
 * Ported from 5DPLAY-Game-Studio/BleachVsNaruto (BVN 3.7)
 * Source: CORE_KernelLogic/src/net/play5d/game/bvn/ctrler/game_ctrls/GameCameraCtrler.as
 */
export class GameCamera {
  x = GameConfig.WORLD_WIDTH * 0.5;
  y = GameConfig.GROUND_Y - 120;
  zoom = 1.0;

  private targetX = this.x;
  private targetY = this.y;
  private targetZoom = 1.0;

  update(points: Array<{ x: number; y: number }>): void {
    if (points.length === 0) return;

    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;

    for (const p of points) {
      if (p.x < minX) minX = p.x;
      if (p.x > maxX) maxX = p.x;
      if (p.y < minY) minY = p.y;
      if (p.y > maxY) maxY = p.y;
    }

    const spanX = Math.max(320, maxX - minX + 320);
    const spanY = Math.max(240, maxY - minY + 240);

    const zoomX = GameConfig.VIEW_WIDTH / spanX;
    const zoomY = GameConfig.VIEW_HEIGHT / spanY;
    this.targetZoom = Math.max(0.76, Math.min(1.16, Math.min(zoomX, zoomY)));

    const halfViewW = GameConfig.VIEW_WIDTH / (2 * this.targetZoom);
    const halfViewH = GameConfig.VIEW_HEIGHT / (2 * this.targetZoom);

    const rawX = (minX + maxX) * 0.5;
    const rawY = (minY + maxY) * 0.5 - 64;

    this.targetX = Math.max(halfViewW, Math.min(GameConfig.WORLD_WIDTH - halfViewW, rawX));
    this.targetY = Math.max(
      halfViewH - 30,
      Math.min(GameConfig.GROUND_Y + 68 - halfViewH, rawY)
    );

    // Smooth tween using BVN CAMERA_TWEEN_SPD
    const lerp = 1 / (GameConfig.CAMERA_TWEEN_SPD * 3.2);
    this.x += (this.targetX - this.x) * lerp;
    this.y += (this.targetY - this.y) * lerp;
    this.zoom += (this.targetZoom - this.zoom) * lerp;
  }

  applyTransform(
    ctx: CanvasRenderingContext2D,
    shakeX: number,
    shakeY: number,
    zoomPunch = 0
  ): void {
    const z = this.zoom + zoomPunch;
    ctx.translate(GameConfig.VIEW_WIDTH * 0.5 + shakeX, GameConfig.VIEW_HEIGHT * 0.5 + shakeY);
    ctx.scale(z, z);
    ctx.translate(-this.x, -this.y);
  }
}
