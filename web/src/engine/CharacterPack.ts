export type LicenseZone = "original-free" | "original-paid" | "fan-free-local-only";
export type ReviewStatus = "approved" | "pending";

export interface CharacterPack {
  id: string;
  name: string;
  title: string;
  author: string;
  licenseZone: LicenseZone;
  reviewStatus: ReviewStatus;
  priceCny: number;
  /** Optional local PNG/WebP sprite or Spine export image loaded by player */
  spriteDataUrl?: string;
  /** Optional Spine skeleton JSON filename (for lilyco-spine / spine-view bridge) */
  spineFileName?: string;
  palette: {
    body: string;
    cape: string;
    slash: string;
    aura: string;
  };
  stats: {
    speed: number;
    reach: number;
    ultName: string;
    assistName: string;
  };
}

export interface UiThemeSkin {
  id: "iris-night" | "crimson-dojo" | "maple-dawn" | "moji-calm";
  name: string;
  author: string;
  priceCny: number;
  previewDots: [string, string, string];
}

export const BUILTIN_CHARACTERS: CharacterPack[] = [
  {
    id: "starlight-blade",
    name: "星夜剑士",
    title: "原创默认角色 · 免费",
    author: "Lilyco Studio",
    licenseZone: "original-free",
    reviewStatus: "approved",
    priceCny: 0,
    palette: {
      body: "#faf7d9",
      cape: "#4aa9a4",
      slash: "#8fcdda",
      aura: "#4aa9a4",
    },
    stats: {
      speed: 5.5,
      reach: 74,
      ultName: "星穹月牙斩",
      assistName: "苍蓝影分身",
    },
  },
  {
    id: "crimson-shinobi",
    name: "绯红忍影",
    title: "创作者原创皮肤 · 85% 分成",
    author: "@kuro_pixel",
    licenseZone: "original-paid",
    reviewStatus: "approved",
    priceCny: 12,
    palette: {
      body: "#f8d4d8",
      cape: "#c45c66",
      slash: "#ff6b7a",
      aura: "#c45c66",
    },
    stats: {
      speed: 6.4,
      reach: 82,
      ultName: "红莲瞬狱杀",
      assistName: "苦无连舞",
    },
  },
  {
    id: "gilded-valkyrie",
    name: "辉金女武神",
    title: "赛季典藏皮肤 · 85% 分成",
    author: "@yui_motion",
    licenseZone: "original-paid",
    reviewStatus: "approved",
    priceCny: 28,
    palette: {
      body: "#fff2cc",
      cape: "#f2c047",
      slash: "#ffd866",
      aura: "#f2c047",
    },
    stats: {
      speed: 5.9,
      reach: 94,
      ultName: "黄金圣裁波",
      assistName: "光翼突袭",
    },
  },
];

export const UI_THEME_SKINS: UiThemeSkin[] = [
  {
    id: "iris-night",
    name: "Iris 星夜 (默认)",
    author: "Lilyco Official",
    priceCny: 0,
    previewDots: ["#121726", "#4aa9a4", "#f2c047"],
  },
  {
    id: "moji-calm",
    name: "Moji 墨页极简",
    author: "Lilyco Official",
    priceCny: 0,
    previewDots: ["#171717", "#212121", "#10b981"],
  },
  {
    id: "crimson-dojo",
    name: "绯红道场 (UGC 主题)",
    author: "@dojo_ui",
    priceCny: 6,
    previewDots: ["#191216", "#c45c66", "#f2c047"],
  },
  {
    id: "maple-dawn",
    name: "枫叶朝霞 (UGC 主题)",
    author: "@maple_art",
    priceCny: 6,
    previewDots: ["#1b1824", "#e58840", "#c3ce5f"],
  },
];
