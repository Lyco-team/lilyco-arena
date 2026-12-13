/**
 * Ported from 5DPLAY-Game-Studio/BleachVsNaruto (BVN 3.7)
 * Source: CORE_KernelLogic/src/net/play5d/game/bvn/fighter/models/HitVO.as
 */
export enum HitType {
  KAN = 1,
  KAN_HEAVY = 2,
  DA = 3,
  DA_HEAVY = 4,
  MAGIC = 5,
  MAGIC_HEAVY = 6,
  FIRE = 7,
  ICE = 8,
  ELECTRIC = 9,
  CATCH = 10,
}

export enum FighterHurtType {
  HURT = 0,
  HURT_FLY = 1,
}

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export function rectsOverlap(a: Rect, b: Rect): boolean {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

export function rectIntersection(a: Rect, b: Rect): Rect | null {
  const x = Math.max(a.x, b.x);
  const y = Math.max(a.y, b.y);
  const right = Math.min(a.x + a.w, b.x + b.w);
  const bottom = Math.min(a.y + a.h, b.y + b.h);
  if (right <= x || bottom <= y) return null;
  return { x, y, w: right - x, h: bottom - y };
}

export interface HitVOInit {
  id: string;
  ownerId: string;
  power: number;
  powerAdd?: number;
  powerRate?: number;
  hitType?: HitType;
  isBreakDef?: boolean;
  hitx?: number;
  hity?: number;
  hurtTime?: number;
  hurtType?: FighterHurtType;
  slowDown?: number;
  hitstopFrames?: number;
  checkDirect?: boolean;
  currentArea: Rect;
}

export class HitVO {
  id: string;
  ownerId: string;
  power: number;
  powerAdd: number;
  powerRate: number;
  hitType: HitType;
  isBreakDef: boolean;
  hitx: number;
  hity: number;
  hurtTime: number;
  hurtType: FighterHurtType;
  slowDown: number;
  hitstopFrames: number;
  checkDirect: boolean;
  currentArea: Rect;

  constructor(init: HitVOInit) {
    this.id = init.id;
    this.ownerId = init.ownerId;
    this.power = init.power;
    this.powerAdd = init.powerAdd ?? 0;
    this.powerRate = init.powerRate ?? 1;
    this.hitType = init.hitType ?? HitType.KAN;
    this.isBreakDef = init.isBreakDef ?? false;
    this.hitx = init.hitx ?? 0;
    this.hity = init.hity ?? 0;
    this.hurtTime = init.hurtTime ?? 300;
    if (this.hitType === HitType.KAN && this.hurtTime < 100) {
      this.hurtTime = 100;
    }
    this.hurtType = init.hurtType ?? FighterHurtType.HURT;
    this.slowDown = init.slowDown ?? 0;
    this.hitstopFrames = init.hitstopFrames ?? (this.isHeavy() ? 6 : 3);
    this.checkDirect = init.checkDirect ?? true;
    this.currentArea = init.currentArea;
  }

  isBisha(): boolean {
    return (
      this.id.includes("bs") ||
      this.id.includes("sbs") ||
      this.id.includes("cbs") ||
      this.id.includes("kbs")
    );
  }

  isSkill(): boolean {
    return (
      this.id.includes("tz") ||
      this.id.includes("kj") ||
      this.id.includes("zh") ||
      this.id.includes("sh")
    );
  }

  isCatch(): boolean {
    return this.hitType === HitType.CATCH && this.isBreakDef;
  }

  isHeavy(): boolean {
    return (
      this.hitType === HitType.KAN_HEAVY ||
      this.hitType === HitType.DA_HEAVY ||
      this.hitType === HitType.MAGIC_HEAVY ||
      this.hurtType === FighterHurtType.HURT_FLY
    );
  }

  getDamage(): number {
    const powAdd = this.power * (this.powerAdd / 100);
    return Math.floor((this.power + powAdd) * this.powerRate);
  }
}
