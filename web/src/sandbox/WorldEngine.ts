/**
 * 2D Minecraft / Terraria-style Open World & Home Building Engine
 * - 160 x 56 procedural multi-biome tile world (Meadow Home, Caves & Ores, Sakura Ruins, Desert)
 * - Simple cozy controls: A/D walk, W/Space double-jump, Left-Click mine, Right-Click place
 * - Dynamic day/night cycle + warm torch / campfire / Originium lamp lighting
 * - Home resident Arknights operators who stroll around and greet the player
 * - Serializable delta save/load to Rust SQLite (/api/world/save/default)
 */

export enum BlockId {
  AIR = 0,
  GRASS = 1,
  DIRT = 2,
  STONE = 3,
  WOOD_LOG = 4,
  PLANKS = 5,
  LEAVES = 6,
  SAKURA_LEAVES = 7,
  STONE_BRICK = 8,
  GLASS = 9,
  TORCH = 10,
  CAMPFIRE = 11,
  ORIGINIUM_ORE = 12,
  ORIGINIUM_LAMP = 13,
  SAND = 14,
  GOLD_ORE = 15,
}

export interface BlockMeta {
  id: BlockId;
  name: string;
  solid: boolean;
  lightRadius: number;
  lightColor?: string;
  color: string;
  topColor?: string;
  accent?: string;
}

export const BLOCK_CATALOG: Record<BlockId, BlockMeta> = {
  [BlockId.AIR]: { id: BlockId.AIR, name: "空气", solid: false, lightRadius: 0, color: "transparent" },
  [BlockId.GRASS]: {
    id: BlockId.GRASS,
    name: "草方块",
    solid: true,
    lightRadius: 0,
    color: "#7c5333",
    topColor: "#4ade80",
  },
  [BlockId.DIRT]: { id: BlockId.DIRT, name: "泥土", solid: true, lightRadius: 0, color: "#7c5333" },
  [BlockId.STONE]: {
    id: BlockId.STONE,
    name: "岩石",
    solid: true,
    lightRadius: 0,
    color: "#64748b",
    accent: "#475569",
  },
  [BlockId.WOOD_LOG]: {
    id: BlockId.WOOD_LOG,
    name: "原木",
    solid: false,
    lightRadius: 0,
    color: "#78350f",
    accent: "#92400e",
  },
  [BlockId.PLANKS]: {
    id: BlockId.PLANKS,
    name: "木板",
    solid: true,
    lightRadius: 0,
    color: "#d97706",
    accent: "#b45309",
  },
  [BlockId.LEAVES]: {
    id: BlockId.LEAVES,
    name: "橡树叶",
    solid: false,
    lightRadius: 0,
    color: "#22c55e",
    accent: "#16a34a",
  },
  [BlockId.SAKURA_LEAVES]: {
    id: BlockId.SAKURA_LEAVES,
    name: "樱花叶",
    solid: false,
    lightRadius: 0,
    color: "#f9a8d4",
    accent: "#f472b6",
  },
  [BlockId.STONE_BRICK]: {
    id: BlockId.STONE_BRICK,
    name: "石砖",
    solid: true,
    lightRadius: 0,
    color: "#94a3b8",
    accent: "#475569",
  },
  [BlockId.GLASS]: {
    id: BlockId.GLASS,
    name: "玻璃窗",
    solid: true,
    lightRadius: 0,
    color: "rgba(186, 230, 253, 0.45)",
    accent: "#e0f2fe",
  },
  [BlockId.TORCH]: {
    id: BlockId.TORCH,
    name: "暖光火把",
    solid: false,
    lightRadius: 150,
    lightColor: "rgba(251, 191, 36, 0.36)",
    color: "#f59e0b",
    accent: "#fef08a",
  },
  [BlockId.CAMPFIRE]: {
    id: BlockId.CAMPFIRE,
    name: "家园篝火",
    solid: false,
    lightRadius: 210,
    lightColor: "rgba(251, 146, 60, 0.42)",
    color: "#ea580c",
    accent: "#fde047",
  },
  [BlockId.ORIGINIUM_ORE]: {
    id: BlockId.ORIGINIUM_ORE,
    name: "源石矿脉",
    solid: true,
    lightRadius: 95,
    lightColor: "rgba(251, 191, 36, 0.25)",
    color: "#475569",
    accent: "#f59e0b",
  },
  [BlockId.ORIGINIUM_LAMP]: {
    id: BlockId.ORIGINIUM_LAMP,
    name: "源石明灯",
    solid: false,
    lightRadius: 220,
    lightColor: "rgba(56, 189, 248, 0.38)",
    color: "#38bdf8",
    accent: "#e0f2fe",
  },
  [BlockId.SAND]: {
    id: BlockId.SAND,
    name: "沙块",
    solid: true,
    lightRadius: 0,
    color: "#fcd34d",
    accent: "#f59e0b",
  },
  [BlockId.GOLD_ORE]: {
    id: BlockId.GOLD_ORE,
    name: "金矿石",
    solid: true,
    lightRadius: 0,
    color: "#64748b",
    accent: "#fde047",
  },
};

export const TILE_SIZE = 32;
export const WORLD_COLS = 160;
export const WORLD_ROWS = 56;

export interface BlockParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  size: number;
  life: number;
}

export interface HomeResident {
  id: string;
  charId: string;
  name: string;
  x: number;
  y: number;
  vx: number;
  direct: 1 | -1;
  aiTimer: number;
  greeting: string;
  storyNodeId?: string;
}

export interface WorldSaveData {
  playerX: number;
  playerY: number;
  timeOfDay: number;
  inventory: Record<number, number>;
  modifiedTiles: Array<[number, number, number]>; // [col, row, blockId]
  residents: Array<{ charId: string; name: string; x: number; y: number; greeting: string }>;
}

export class SandboxWorld {
  tiles: Uint8Array;
  baseTiles: Uint8Array;
  particles: BlockParticle[] = [];

  player = {
    x: 42 * TILE_SIZE,
    y: 20 * TILE_SIZE,
    vx: 0,
    vy: 0,
    direct: 1 as 1 | -1,
    onGround: false,
    jumpsLeft: 2,
    swingFrames: 0,
  };

  camera = {
    x: 42 * TILE_SIZE,
    y: 20 * TILE_SIZE,
  };

  /** 0.0 -> 1.0 full day/night cycle (0.25 = bright noon, 0.78 = starry night) */
  timeOfDay = 0.22;
  timePaused = false;

  inventory: Record<number, number> = {
    [BlockId.PLANKS]: 64,
    [BlockId.STONE_BRICK]: 48,
    [BlockId.GLASS]: 24,
    [BlockId.TORCH]: 24,
    [BlockId.CAMPFIRE]: 4,
    [BlockId.ORIGINIUM_LAMP]: 12,
    [BlockId.SAKURA_LEAVES]: 32,
    [BlockId.GRASS]: 32,
  };

  selectedBlock: BlockId = BlockId.PLANKS;
  residents: HomeResident[] = [];

  constructor() {
    this.tiles = new Uint8Array(WORLD_COLS * WORLD_ROWS);
    this.generateWorld();
    this.baseTiles = new Uint8Array(this.tiles);

    // Default starter NPC / story signpost resident at Home Campfire
    this.residents = [
      {
        id: "res-guide",
        charId: "hero",
        name: "家园向导 · 艾伦",
        x: 46 * TILE_SIZE,
        y: this.surfaceYAtCol(46) * TILE_SIZE,
        vx: 0,
        direct: -1,
        aiTimer: 90,
        greeting: "欢迎回到你的泰拉家园！按 E 可以预览你的自定义剧情引擎。",
        storyNodeId: "intro_welcome",
      },
    ];
    this.player.y = (this.surfaceYAtCol(42) - 1) * TILE_SIZE;
    this.camera.x = this.player.x;
    this.camera.y = this.player.y;
  }

  private idx(col: number, row: number): number {
    return row * WORLD_COLS + col;
  }

  getTile(col: number, row: number): BlockId {
    if (col < 0 || col >= WORLD_COLS || row < 0 || row >= WORLD_ROWS) return BlockId.STONE;
    return this.tiles[this.idx(col, row)] as BlockId;
  }

  setTile(col: number, row: number, id: BlockId): void {
    if (col < 0 || col >= WORLD_COLS || row < 0 || row >= WORLD_ROWS) return;
    this.tiles[this.idx(col, row)] = id;
  }

  surfaceYAtCol(col: number): number {
    const c = Math.max(0, Math.min(WORLD_COLS - 1, col));
    for (let r = 0; r < WORLD_ROWS; r++) {
      const b = this.getTile(c, r);
      if (BLOCK_CATALOG[b]?.solid) return r;
    }
    return 28;
  }

  getBiomeAtCol(col: number): string {
    if (col < 30) return "🌸 樱花遗迹 (Sakura Ruins)";
    if (col < 85) return "🏡 绿野家园 (Home Meadow)";
    if (col < 120) return "⛰️ 矿脉丘陵 (Originium Hills)";
    return "🏜️ 黄金沙漠 (Golden Desert)";
  }

  private generateWorld(): void {
    this.tiles.fill(BlockId.AIR);

    for (let c = 0; c < WORLD_COLS; c++) {
      // Smooth multi-biome height profile (flat around Home Meadow c=36..56 for easy building!)
      let surface = 26;
      if (c >= 36 && c <= 58) {
        surface = 26;
      } else {
        const wave = Math.sin(c * 0.08) * 3.5 + Math.cos(c * 0.21) * 1.8;
        surface = Math.round(26 + wave);
      }
      surface = Math.max(16, Math.min(34, surface));

      const isDesert = c >= 120;
      const isSakura = c < 30;

      for (let r = surface; r < WORLD_ROWS; r++) {
        if (r === surface) {
          this.setTile(c, r, isDesert ? BlockId.SAND : BlockId.GRASS);
        } else if (r < surface + 4) {
          this.setTile(c, r, isDesert ? BlockId.SAND : BlockId.DIRT);
        } else {
          // Caves & Ores underground
          const caveNoise = Math.sin(c * 0.27 + r * 0.31) * Math.cos(c * 0.14 - r * 0.22);
          if (r > surface + 6 && r < WORLD_ROWS - 4 && caveNoise > 0.62) {
            this.setTile(c, r, BlockId.AIR);
          } else {
            const oreHash = Math.sin(c * 12.9898 + r * 78.233) * 43758.5453;
            const frac = oreHash - Math.floor(oreHash);
            if (r > surface + 8 && frac > 0.945) {
              this.setTile(c, r, BlockId.ORIGINIUM_ORE);
            } else if (r > surface + 10 && frac < 0.04) {
              this.setTile(c, r, BlockId.GOLD_ORE);
            } else {
              this.setTile(c, r, BlockId.STONE);
            }
          }
        }
      }

      // Trees (Oak in meadow, Sakura in Sakura Ruins)
      if (!isDesert && (c < 38 || c > 56) && c % 9 === 3) {
        const h = 4 + (c % 2);
        for (let k = 1; k <= h; k++) {
          this.setTile(c, surface - k, BlockId.WOOD_LOG);
        }
        const leaf = isSakura ? BlockId.SAKURA_LEAVES : BlockId.LEAVES;
        for (let dx = -2; dx <= 2; dx++) {
          for (let dy = -2; dy <= 0; dy++) {
            if (Math.abs(dx) === 2 && dy === -2) continue;
            this.setTile(c + dx, surface - h + dy, leaf);
          }
        }
      }
    }

    // Build a cozy starter wooden cottage + campfire at Home Meadow (col 40..50)
    const ground = 26;
    for (let c = 40; c <= 49; c++) {
      this.setTile(c, ground, BlockId.PLANKS);
    }
    // Cottage walls & roof (open walk-through cozy pavilion)
    for (let r = ground - 4; r < ground; r++) {
      this.setTile(40, r, BlockId.WOOD_LOG);
      this.setTile(49, r, BlockId.WOOD_LOG);
    }
    this.setTile(40, ground - 2, BlockId.GLASS);
    this.setTile(49, ground - 2, BlockId.GLASS);
    for (let c = 39; c <= 50; c++) {
      this.setTile(c, ground - 5, BlockId.PLANKS);
    }
    this.setTile(42, ground - 1, BlockId.TORCH);
    this.setTile(47, ground - 1, BlockId.ORIGINIUM_LAMP);
    this.setTile(52, ground - 1, BlockId.CAMPFIRE);
  }

  mineBlock(col: number, row: number): BlockId | null {
    if (row >= WORLD_ROWS - 2) return null; // Bedrock protection
    const b = this.getTile(col, row);
    if (b === BlockId.AIR) return null;
    this.setTile(col, row, BlockId.AIR);
    this.inventory[b] = (this.inventory[b] ?? 0) + 1;
    this.player.swingFrames = 10;

    const meta = BLOCK_CATALOG[b];
    const cx = col * TILE_SIZE + TILE_SIZE * 0.5;
    const cy = row * TILE_SIZE + TILE_SIZE * 0.5;
    for (let i = 0; i < 8; i++) {
      this.particles.push({
        x: cx,
        y: cy,
        vx: (Math.random() - 0.5) * 6,
        vy: -2 - Math.random() * 4,
        color: meta.topColor ?? meta.color,
        size: 4 + Math.random() * 4,
        life: 24,
      });
    }
    return b;
  }

  placeBlock(col: number, row: number, blockId: BlockId = this.selectedBlock): boolean {
    if (col < 0 || col >= WORLD_COLS || row < 0 || row >= WORLD_ROWS) return false;
    if (this.getTile(col, row) !== BlockId.AIR) return false;
    const count = this.inventory[blockId] ?? 0;
    if (count <= 0) return false;

    // Prevent suffocating the player with a solid block directly on their body
    if (BLOCK_CATALOG[blockId].solid) {
      const pCol = Math.floor(this.player.x / TILE_SIZE);
      const pRowFoot = Math.floor((this.player.y - 4) / TILE_SIZE);
      const pRowHead = Math.floor((this.player.y - 48) / TILE_SIZE);
      if (col === pCol && (row === pRowFoot || row === pRowHead)) {
        return false;
      }
    }

    this.setTile(col, row, blockId);
    this.inventory[blockId] = count - 1;
    this.player.swingFrames = 8;
    return true;
  }

  inviteResident(charId: string, name: string): HomeResident {
    const existing = this.residents.find((r) => r.charId === charId);
    if (existing) {
      existing.x = this.player.x + 64;
      existing.y = this.player.y;
      return existing;
    }
    const res: HomeResident = {
      id: `res-${charId}-${Date.now()}`,
      charId,
      name,
      x: this.player.x + (Math.random() > 0.5 ? 72 : -72),
      y: this.player.y,
      vx: 0,
      direct: 1,
      aiTimer: 60,
      greeting: `博士，${name} 已入住你的家园！需要一起去探索矿洞或樱花遗迹吗？`,
      storyNodeId: "resident_chat",
    };
    this.residents.push(res);
    return res;
  }

  private isSolidAtPixel(px: number, py: number): boolean {
    const c = Math.floor(px / TILE_SIZE);
    const r = Math.floor(py / TILE_SIZE);
    return BLOCK_CATALOG[this.getTile(c, r)]?.solid ?? false;
  }

  step(input: { left: boolean; right: boolean; jumpPressed: boolean }): void {
    if (!this.timePaused) {
      this.timeOfDay = (this.timeOfDay + 0.00012) % 1;
    }

    const p = this.player;
    if (p.swingFrames > 0) p.swingFrames--;

    if (input.left && !input.right) {
      p.vx = -4.6;
      p.direct = -1;
    } else if (input.right && !input.left) {
      p.vx = 4.6;
      p.direct = 1;
    } else {
      p.vx *= 0.72;
      if (Math.abs(p.vx) < 0.15) p.vx = 0;
    }

    if (input.jumpPressed && p.jumpsLeft > 0) {
      p.vy = -10.8;
      p.onGround = false;
      p.jumpsLeft--;
    }

    p.vy = Math.min(13, p.vy + 0.55);

    // Horizontal collision with auto-step 1-block climb for cozy zero-frustration exploration!
    const nextX = Math.max(TILE_SIZE, Math.min((WORLD_COLS - 2) * TILE_SIZE, p.x + p.vx));
    const probeX = nextX + (p.vx >= 0 ? 14 : -14);
    if (
      this.isSolidAtPixel(probeX, p.y - 6) ||
      this.isSolidAtPixel(probeX, p.y - 36)
    ) {
      // Auto-step up 1 tile if headspace is clear!
      if (
        p.onGround &&
        !this.isSolidAtPixel(probeX, p.y - TILE_SIZE - 8) &&
        !this.isSolidAtPixel(probeX, p.y - TILE_SIZE - 40)
      ) {
        p.x = nextX;
        p.y -= TILE_SIZE;
      } else {
        p.vx = 0;
      }
    } else {
      p.x = nextX;
    }

    // Vertical collision
    const nextY = p.y + p.vy;
    if (p.vy >= 0) {
      if (
        this.isSolidAtPixel(p.x - 10, nextY) ||
        this.isSolidAtPixel(p.x + 10, nextY)
      ) {
        p.y = Math.floor(nextY / TILE_SIZE) * TILE_SIZE;
        p.vy = 0;
        p.onGround = true;
        p.jumpsLeft = 2;
      } else {
        p.y = nextY;
        p.onGround = false;
      }
    } else {
      if (
        this.isSolidAtPixel(p.x - 10, nextY - 52) ||
        this.isSolidAtPixel(p.x + 10, nextY - 52)
      ) {
        p.vy = 0;
      } else {
        p.y = nextY;
      }
    }

    // Update Home Residents (gentle stroll around home / near player)
    for (const r of this.residents) {
      r.aiTimer--;
      if (r.aiTimer <= 0) {
        r.aiTimer = 80 + Math.floor(Math.random() * 120);
        const roll = Math.random();
        if (roll < 0.45) {
          r.vx = 0;
        } else {
          r.vx = roll < 0.72 ? 1.4 : -1.4;
          r.direct = r.vx > 0 ? 1 : -1;
        }
      }
      const rx = Math.max(34 * TILE_SIZE, Math.min(62 * TILE_SIZE, r.x + r.vx));
      const col = Math.floor(rx / TILE_SIZE);
      r.x = rx;
      r.y = this.surfaceYAtCol(col) * TILE_SIZE;
    }

    // Update particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.x += pt.vx;
      pt.y += pt.vy;
      pt.vy += 0.3;
      pt.life--;
      if (pt.life <= 0) this.particles.splice(i, 1);
    }

    // Smooth camera follow
    this.camera.x += (p.x - this.camera.x) * 0.12;
    this.camera.y += (p.y - 44 - this.camera.y) * 0.12;
  }

  exportSave(): WorldSaveData {
    const modifiedTiles: Array<[number, number, number]> = [];
    for (let r = 0; r < WORLD_ROWS; r++) {
      for (let c = 0; c < WORLD_COLS; c++) {
        const i = this.idx(c, r);
        if (this.tiles[i] !== this.baseTiles[i]) {
          modifiedTiles.push([c, r, this.tiles[i]]);
        }
      }
    }
    return {
      playerX: this.player.x,
      playerY: this.player.y,
      timeOfDay: this.timeOfDay,
      inventory: { ...this.inventory },
      modifiedTiles,
      residents: this.residents.map((r) => ({
        charId: r.charId,
        name: r.name,
        x: r.x,
        y: r.y,
        greeting: r.greeting,
      })),
    };
  }

  importSave(data: WorldSaveData): void {
    if (!data) return;
    this.tiles = new Uint8Array(this.baseTiles);
    if (Array.isArray(data.modifiedTiles)) {
      for (const [c, r, id] of data.modifiedTiles) {
        this.setTile(c, r, id as BlockId);
      }
    }
    if (typeof data.playerX === "number") this.player.x = data.playerX;
    if (typeof data.playerY === "number") this.player.y = data.playerY;
    if (typeof data.timeOfDay === "number") this.timeOfDay = data.timeOfDay;
    if (data.inventory) this.inventory = { ...this.inventory, ...data.inventory };
    if (Array.isArray(data.residents) && data.residents.length > 0) {
      this.residents = data.residents.map((r, idx) => ({
        id: `res-load-${idx}-${r.charId}`,
        charId: r.charId,
        name: r.name,
        x: r.x,
        y: r.y,
        vx: 0,
        direct: 1,
        aiTimer: 80,
        greeting: r.greeting,
        storyNodeId: idx === 0 ? "intro_welcome" : "resident_chat",
      }));
    }
  }
}
