/**
 * Ported from 5DPLAY-Game-Studio/BleachVsNaruto (BVN 3.7)
 * Source: CORE_KernelLogic/src/net/play5d/game/bvn/GameConfig.as
 */
export const GameConfig = {
  // Physics (from BVN GameConfig.as, scaled cleanly to 60Hz fixed timestep)
  G: 12,
  G_ADD: 1.2,
  G_ON_FLOOR: 4,
  JUMP_DAMPING: 0.5,
  FPS_GAME: 60,
  FPS_ANIMATE: 30,

  // Logical stage dimensions (BVN 800x600 viewport, expanded world for Musou/MapleStory)
  VIEW_WIDTH: 960,
  VIEW_HEIGHT: 540,
  WORLD_WIDTH: 1680,
  GROUND_Y: 472,

  // Fighter base stats
  FIGHTER_HP_MAX: 1000,
  FIGHTER_QI_MAX: 300,
  FIGHTER_ENERGY_MAX: 100,
  FIGHTER_FZQI_MAX: 100,
  DEFAULT_SPEED: 6.2,
  DEFAULT_JUMP_POWER: 15.2,

  // Hurt / Defense / Break Defense frames (at 60Hz)
  HURT_JUMP_FRAME: 15,
  HURT_GAP_FRAME: 6,
  BREAK_DEF_HOLD_FRAME: 42, // 0.7 * 60
  DEFENSE_LOSE_HP_RATE: 0.05,
  DEFENSE_HOLD_FRAME_MIN: 8,
  DEFENSE_HOLD_FRAME_MAX: 16,
  DEFENSE_DAMPING_X: 0.82,
  HURT_DAMPING_X: 0.9,
  HURT_DAMPING_Y: 0.95,
  HURT_Y_ADD: 6,
  HURT_Y_ADD_INAIR: 3,

  // Steel body damage ratios
  STEEL_HURT_HP_PERCENT: 0.65,
  STEEL_SUPER_HURT_HP_PERCENT: 0.3,

  // Ground bounce & knockdown
  HIT_FLOOR_DAMPING_X: 0.78,
  HIT_FLOOR_DAMPING_X_HEAVY: 0.65,
  HIT_FLOOR_TAN_Y_MIN: 4.5,
  HIT_FLOOR_TAN_Y_MAX: 9.5,
  HIT_DOWN_FRAME: 24,
  HIT_DOWN_FRAME_HEAVY: 44,
  HURT_DOWN_JUMP_FRAME: 20,

  // Energy recovery (scaled to 60Hz from 30Hz animate frames)
  USE_ENERGY_CD_FRAMES: 48, // 0.8s * 60
  ENERGY_ADD_NORMAL: 0.65,
  ENERGY_ADD_DEFENSE: 0.25,
  ENERGY_ADD_ATTACKING: 0.35,
  ENERGY_ADD_OVER_LOAD_PERFRAME: 0.28,
  ENERGY_ADD_OVER_LOAD_RESUME: 30,
  ENERGY_LOSE_DEFENSE_BREAK_RATE: 0.9,

  // Qi / Chakra gain
  QI_ADD_HIT_BISHA_RATE: 0,
  QI_ADD_HIT_RATE: 0.17,
  QI_ADD_HIT_BULLET_RATE: 0.1,
  QI_ADD_HIT_MAX: 18,
  QI_ADD_HURT_RATE: 0.08,
  QI_ADD_HURT_MAX: 20,
  FUZHU_QI_ADD_PERFRAME: 0.12,

  // Camera
  CAMERA_TWEEN_SPD: 2.5,

  // Substitution (替身术) & Explode (灵压爆发)
  REPLACE_SKILL_ENERGY: 45,
  REPLACE_SKILL_INVINCIBLE_FRAMES: 32,
  REPLACE_SKILL_DIST: 220,
  EXPLODE_QI_COST: 100,
  EXPLODE_STEEL_FRAMES: 120,
} as const;

export interface Platform {
  id: string;
  x: number;
  y: number;
  w: number;
  oneWay: boolean;
  label?: string;
}

/** MapleStory-inspired multi-tier floating platforms over the BVN stage */
export const STAGE_PLATFORMS: Platform[] = [
  { id: "ground", x: 0, y: GameConfig.GROUND_Y, w: GameConfig.WORLD_WIDTH, oneWay: false },
  { id: "mid-left", x: 180, y: 365, w: 280, oneWay: true, label: "左崖台" },
  { id: "mid-center", x: 640, y: 315, w: 380, oneWay: true, label: "中央祭坛" },
  { id: "mid-right", x: 1180, y: 365, w: 280, oneWay: true, label: "右崖台" },
  { id: "high-left", x: 380, y: 215, w: 230, oneWay: true, label: "高空木台" },
  { id: "high-right", x: 1040, y: 215, w: 230, oneWay: true, label: "高空木台" },
];
