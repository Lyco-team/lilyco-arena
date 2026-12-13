import { FighterHurtType, HitType } from "./HitVO";

/**
 * Ported from 5DPLAY-Game-Studio/BleachVsNaruto (BVN 3.7)
 * Source: FighterActionState.as & FighterAction.as
 */
export enum FighterActionState {
  NORMAL = 0,
  MOVE = 1,
  JUMP = 2,
  FALL = 3,
  DASH = 4,
  DEFENSE_ING = 10,
  DEFENSE_HIT = 11,
  ATTACK_ING = 20,
  SKILL_ING = 21,
  BISHA_ING = 22,
  BISHA_SUPER_ING = 23,
  HURT_ING = 30,
  HURT_FLYING = 31,
  HURT_DOWN = 32,
  HURT_DOWN_TAN = 33,
  BREAK_DEF = 34,
  WAKEUP = 35,
  DEAD = 40,
}

export function isAttackingState(s: FighterActionState): boolean {
  return (
    s === FighterActionState.ATTACK_ING ||
    s === FighterActionState.SKILL_ING ||
    s === FighterActionState.BISHA_ING ||
    s === FighterActionState.BISHA_SUPER_ING
  );
}

export function isHurtingState(s: FighterActionState): boolean {
  return (
    s === FighterActionState.HURT_ING ||
    s === FighterActionState.HURT_FLYING ||
    s === FighterActionState.HURT_DOWN ||
    s === FighterActionState.HURT_DOWN_TAN ||
    s === FighterActionState.BREAK_DEF
  );
}

export type MoveId =
  | "kan1"
  | "kan2"
  | "kan3"
  | "wj"
  | "sj"
  | "kj"
  | "zh1"
  | "zh2"
  | "zh3"
  | "bs"
  | "sbs";

export interface MoveDef {
  id: MoveId;
  name: string;
  state: FighterActionState;
  totalFrames: number;
  activeStart: number;
  activeEnd: number;
  cancelFrom?: number;
  nextCombo?: MoveId;
  qiCost?: number;
  energyCost?: number;
  /** Offset relative to fighter center (flipped by facing) */
  boxOffsetX: number;
  boxOffsetY: number;
  boxW: number;
  boxH: number;
  power: number;
  hitType: HitType;
  hurtType: FighterHurtType;
  hitx: number;
  hity: number;
  hurtTime: number;
  isBreakDef?: boolean;
  hitstopFrames?: number;
  /** Forward impulse applied on startup */
  moveVx?: number;
  moveVy?: number;
  /** Spawns a BVN Bullet projectile at activeStart */
  projectile?: {
    speed: number;
    w: number;
    h: number;
    lifeFrames: number;
    color: string;
    glow: string;
    pierce?: boolean;
  };
  /** Triggers EffectBlackBackHandler ultimate cut-in */
  blackBackTitle?: string;
  /** Slash VFX color */
  slashColor: string;
  /** Preferred Spine animation key */
  spineAnimRole: "attack" | "skill" | "ultimate";
}

export interface FighterArchetype {
  id: string;
  name: string;
  title: string;
  spineBasePath: string;
  jsonFile: string;
  atlasFile: string;
  spineScale: number;
  spineOffsetY: number;
  accentColor: string;
  speed: number;
  jumpPower: number;
  hpMax: number;
  /** Map logical roles to actual animation names in the Spine JSON */
  animMap: {
    idle: string;
    walk: string;
    run: string;
    jump: string;
    fall: string;
    crouch: string;
    attack: string;
    skill: string;
    ultimate: string;
    hurt: string;
    death: string;
  };
  moves: Record<MoveId, MoveDef>;
}

const SWORDSMAN_MOVES: Record<MoveId, MoveDef> = {
  kan1: {
    id: "kan1",
    name: "斩击·一式",
    state: FighterActionState.ATTACK_ING,
    totalFrames: 18,
    activeStart: 5,
    activeEnd: 11,
    cancelFrom: 10,
    nextCombo: "kan2",
    boxOffsetX: 38,
    boxOffsetY: -62,
    boxW: 78,
    boxH: 64,
    power: 46,
    hitType: HitType.KAN,
    hurtType: FighterHurtType.HURT,
    hitx: 4.5,
    hity: 0,
    hurtTime: 260,
    moveVx: 3.5,
    slashColor: "#38bdf8",
    spineAnimRole: "attack",
  },
  kan2: {
    id: "kan2",
    name: "斩击·二式",
    state: FighterActionState.ATTACK_ING,
    totalFrames: 20,
    activeStart: 5,
    activeEnd: 12,
    cancelFrom: 11,
    nextCombo: "kan3",
    boxOffsetX: 42,
    boxOffsetY: -68,
    boxW: 88,
    boxH: 70,
    power: 58,
    hitType: HitType.KAN,
    hurtType: FighterHurtType.HURT,
    hitx: 5.5,
    hity: -1.5,
    hurtTime: 320,
    moveVx: 5.0,
    slashColor: "#0ea5e9",
    spineAnimRole: "attack",
  },
  kan3: {
    id: "kan3",
    name: "月牙重斩·三式",
    state: FighterActionState.ATTACK_ING,
    totalFrames: 28,
    activeStart: 7,
    activeEnd: 15,
    boxOffsetX: 46,
    boxOffsetY: -78,
    boxW: 112,
    boxH: 86,
    power: 92,
    hitType: HitType.KAN_HEAVY,
    hurtType: FighterHurtType.HURT_FLY,
    hitx: 11.5,
    hity: -7.5,
    hurtTime: 460,
    hitstopFrames: 7,
    moveVx: 7.2,
    slashColor: "#f59e0b",
    spineAnimRole: "attack",
  },
  wj: {
    id: "wj",
    name: "升龙挑斩 (WJ)",
    state: FighterActionState.ATTACK_ING,
    totalFrames: 24,
    activeStart: 5,
    activeEnd: 14,
    boxOffsetX: 28,
    boxOffsetY: -108,
    boxW: 78,
    boxH: 108,
    power: 74,
    hitType: HitType.KAN_HEAVY,
    hurtType: FighterHurtType.HURT_FLY,
    hitx: 3.5,
    hity: -13.5,
    hurtTime: 400,
    moveVx: 2.5,
    moveVy: -9.5,
    slashColor: "#22d3ee",
    spineAnimRole: "attack",
  },
  sj: {
    id: "sj",
    name: "下段破防斩 (SJ)",
    state: FighterActionState.ATTACK_ING,
    totalFrames: 26,
    activeStart: 8,
    activeEnd: 15,
    boxOffsetX: 40,
    boxOffsetY: -44,
    boxW: 96,
    boxH: 48,
    power: 68,
    hitType: HitType.KAN_HEAVY,
    hurtType: FighterHurtType.HURT,
    hitx: 7.5,
    hity: -3.5,
    hurtTime: 380,
    isBreakDef: true,
    moveVx: 5.5,
    slashColor: "#fb7185",
    spineAnimRole: "attack",
  },
  kj: {
    id: "kj",
    name: "空中斩 (KJ)",
    state: FighterActionState.ATTACK_ING,
    totalFrames: 18,
    activeStart: 4,
    activeEnd: 12,
    boxOffsetX: 34,
    boxOffsetY: -64,
    boxW: 90,
    boxH: 72,
    power: 64,
    hitType: HitType.KAN,
    hurtType: FighterHurtType.HURT_FLY,
    hitx: 7.0,
    hity: 4.5,
    hurtTime: 320,
    slashColor: "#38bdf8",
    spineAnimRole: "attack",
  },
  zh1: {
    id: "zh1",
    name: "月牙天冲 (U)",
    state: FighterActionState.SKILL_ING,
    totalFrames: 26,
    activeStart: 9,
    activeEnd: 13,
    energyCost: 18,
    boxOffsetX: 36,
    boxOffsetY: -76,
    boxW: 72,
    boxH: 76,
    power: 84,
    hitType: HitType.MAGIC,
    hurtType: FighterHurtType.HURT,
    hitx: 8.5,
    hity: -2.5,
    hurtTime: 380,
    projectile: {
      speed: 14.5,
      w: 56,
      h: 78,
      lifeFrames: 55,
      color: "#38bdf8",
      glow: "#0284c7",
    },
    slashColor: "#38bdf8",
    spineAnimRole: "skill",
  },
  zh2: {
    id: "zh2",
    name: "苍炎突刺 (WU)",
    state: FighterActionState.SKILL_ING,
    totalFrames: 28,
    activeStart: 6,
    activeEnd: 16,
    energyCost: 22,
    boxOffsetX: 40,
    boxOffsetY: -96,
    boxW: 112,
    boxH: 96,
    power: 96,
    hitType: HitType.FIRE,
    hurtType: FighterHurtType.HURT_FLY,
    hitx: 9.5,
    hity: -11.5,
    hurtTime: 420,
    moveVx: 10.5,
    moveVy: -8.0,
    slashColor: "#f97316",
    spineAnimRole: "skill",
  },
  zh3: {
    id: "zh3",
    name: "崩山裂地 (SU)",
    state: FighterActionState.SKILL_ING,
    totalFrames: 30,
    activeStart: 10,
    activeEnd: 18,
    energyCost: 25,
    boxOffsetX: 48,
    boxOffsetY: -72,
    boxW: 128,
    boxH: 76,
    power: 110,
    hitType: HitType.MAGIC_HEAVY,
    hurtType: FighterHurtType.HURT_FLY,
    hitx: 13.0,
    hity: -9.0,
    hurtTime: 480,
    isBreakDef: true,
    hitstopFrames: 8,
    slashColor: "#e11d48",
    spineAnimRole: "skill",
  },
  bs: {
    id: "bs",
    name: "必杀 · 黑月牙天冲 (I)",
    state: FighterActionState.BISHA_ING,
    totalFrames: 42,
    activeStart: 12,
    activeEnd: 24,
    qiCost: 100,
    boxOffsetX: 54,
    boxOffsetY: -108,
    boxW: 148,
    boxH: 116,
    power: 185,
    hitType: HitType.MAGIC_HEAVY,
    hurtType: FighterHurtType.HURT_FLY,
    hitx: 15.5,
    hity: -10.0,
    hurtTime: 560,
    isBreakDef: true,
    hitstopFrames: 11,
    projectile: {
      speed: 17,
      w: 92,
      h: 118,
      lifeFrames: 68,
      color: "#f43f5e",
      glow: "#1e1b4b",
      pierce: true,
    },
    blackBackTitle: "必殺 · 黒月牙天衝",
    slashColor: "#f43f5e",
    spineAnimRole: "ultimate",
  },
  sbs: {
    id: "sbs",
    name: "超必杀 · 无月终斩 (WI)",
    state: FighterActionState.BISHA_SUPER_ING,
    totalFrames: 52,
    activeStart: 14,
    activeEnd: 32,
    qiCost: 200,
    boxOffsetX: 70,
    boxOffsetY: -140,
    boxW: 240,
    boxH: 150,
    power: 320,
    hitType: HitType.MAGIC_HEAVY,
    hurtType: FighterHurtType.HURT_FLY,
    hitx: 20.0,
    hity: -13.0,
    hurtTime: 700,
    isBreakDef: true,
    hitstopFrames: 15,
    blackBackTitle: "超必殺 · 無月終斬",
    slashColor: "#a855f7",
    spineAnimRole: "ultimate",
  },
};

const GUNNER_MOVES: Record<MoveId, MoveDef> = {
  ...SWORDSMAN_MOVES,
  kan1: {
    ...SWORDSMAN_MOVES.kan1,
    name: "疾风连射·一",
    power: 42,
    boxW: 96,
    slashColor: "#f59e0b",
  },
  kan2: {
    ...SWORDSMAN_MOVES.kan2,
    name: "疾风连射·二",
    power: 54,
    boxW: 106,
    slashColor: "#fbbf24",
  },
  kan3: {
    ...SWORDSMAN_MOVES.kan3,
    name: "螺旋弹爆·三",
    power: 88,
    projectile: {
      speed: 15.5,
      w: 38,
      h: 28,
      lifeFrames: 42,
      color: "#f59e0b",
      glow: "#ea580c",
    },
    slashColor: "#f97316",
  },
  zh1: {
    ...SWORDSMAN_MOVES.zh1,
    name: "螺旋手里剑 (U)",
    projectile: {
      speed: 16.5,
      w: 52,
      h: 52,
      lifeFrames: 60,
      color: "#22d3ee",
      glow: "#0284c7",
    },
    slashColor: "#22d3ee",
  },
  bs: {
    ...SWORDSMAN_MOVES.bs,
    name: "必杀 · 螺旋连弹 (I)",
    blackBackTitle: "必殺 · 風遁螺旋連弾",
    projectile: {
      speed: 18.5,
      w: 88,
      h: 88,
      lifeFrames: 70,
      color: "#38bdf8",
      glow: "#0369a1",
      pierce: true,
    },
    slashColor: "#38bdf8",
  },
  sbs: {
    ...SWORDSMAN_MOVES.sbs,
    name: "超必杀 · 尾兽炮 (WI)",
    blackBackTitle: "超必殺 · 尾獣玉",
    slashColor: "#f97316",
  },
};

const BEAST_MOVES: Record<MoveId, MoveDef> = {
  ...SWORDSMAN_MOVES,
  kan1: {
    ...SWORDSMAN_MOVES.kan1,
    name: "猛兽扑咬",
    power: 55,
    boxW: 108,
    slashColor: "#ef4444",
  },
  kan2: {
    ...SWORDSMAN_MOVES.kan2,
    name: "暴怒尾扫",
    power: 68,
    boxW: 118,
    slashColor: "#dc2626",
  },
  kan3: {
    ...SWORDSMAN_MOVES.kan3,
    name: "裂地咆哮",
    power: 105,
    boxW: 136,
    slashColor: "#b91c1c",
  },
  bs: {
    ...SWORDSMAN_MOVES.bs,
    name: "必杀 · 狂兽咆哮炮",
    blackBackTitle: "必殺 · 狂獣咆哮",
    slashColor: "#ef4444",
  },
};

export const FIGHTER_ROSTER: FighterArchetype[] = [
  {
    id: "hero",
    name: "黑崎·剑士 (Hero Spine)",
    title: "死神斩击流 · 真实 Spine 4.2 骨骼",
    spineBasePath: "/spine/hero",
    jsonFile: "hero-pro.json",
    atlasFile: "hero.atlas",
    spineScale: 0.42,
    spineOffsetY: 0,
    accentColor: "#38bdf8",
    speed: 6.4,
    jumpPower: 15.6,
    hpMax: 1000,
    animMap: {
      idle: "idle",
      walk: "walk",
      run: "run",
      jump: "jump",
      fall: "fall",
      crouch: "crouch",
      attack: "attack",
      skill: "attack",
      ultimate: "morningstar pose",
      hurt: "crouch",
      death: "crouch",
    },
    moves: SWORDSMAN_MOVES,
  },
  {
    id: "spineboy",
    name: "疾风·忍枪手 (Spineboy)",
    title: "火影忍术流 · 真实 Spine 4.2 骨骼",
    spineBasePath: "/spine/spineboy",
    jsonFile: "spineboy-pro.json",
    atlasFile: "spineboy.atlas",
    spineScale: 0.24,
    spineOffsetY: 0,
    accentColor: "#f59e0b",
    speed: 6.8,
    jumpPower: 16.0,
    hpMax: 1000,
    animMap: {
      idle: "idle",
      walk: "walk",
      run: "run",
      jump: "jump",
      fall: "jump",
      crouch: "aim",
      attack: "shoot",
      skill: "shoot",
      ultimate: "hoverboard",
      hurt: "idle-turn",
      death: "death",
    },
    moves: GUNNER_MOVES,
  },
  {
    id: "raptor",
    name: "九尾·巨兽 (Raptor Boss)",
    title: "无双巨兽 Boss · 真实 Spine 4.2 骨骼",
    spineBasePath: "/spine/raptor",
    jsonFile: "raptor-pro.json",
    atlasFile: "raptor.atlas",
    spineScale: 0.16,
    spineOffsetY: 0,
    accentColor: "#ef4444",
    speed: 5.5,
    jumpPower: 14.5,
    hpMax: 1350,
    animMap: {
      idle: "walk",
      walk: "walk",
      run: "walk",
      jump: "jump",
      fall: "jump",
      crouch: "roar",
      attack: "roar",
      skill: "roar",
      ultimate: "roar",
      hurt: "gun-holster",
      death: "gun-holster",
    },
    moves: BEAST_MOVES,
  },
];
