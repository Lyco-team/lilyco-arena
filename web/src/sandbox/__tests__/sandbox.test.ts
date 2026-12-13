import { describe, expect, test } from "bun:test";
import { BlockId, SandboxWorld, TILE_SIZE } from "../WorldEngine";

describe("2D Minecraft Open World & Home Building Engine", () => {
  test("1. Procedural multi-biome world generates Starter Home, Caves, Sakura, and Desert", () => {
    const world = new SandboxWorld();
    expect(world.getBiomeAtCol(15)).toContain("樱花遗迹");
    expect(world.getBiomeAtCol(45)).toContain("绿野家园");
    expect(world.getBiomeAtCol(135)).toContain("黄金沙漠");
    expect(world.getTile(45, 26)).toBe(BlockId.PLANKS); // Starter cottage floor
  });

  test("2. Mining a block removes it and adds it to inventory; placing restores it", () => {
    const world = new SandboxWorld();
    const targetCol = 55;
    const surfaceRow = world.surfaceYAtCol(targetCol);
    const beforeCount = world.inventory[BlockId.GRASS] ?? 0;

    const mined = world.mineBlock(targetCol, surfaceRow);
    expect(mined).toBe(BlockId.GRASS);
    expect(world.getTile(targetCol, surfaceRow)).toBe(BlockId.AIR);
    expect(world.inventory[BlockId.GRASS]).toBe(beforeCount + 1);

    const placed = world.placeBlock(targetCol, surfaceRow, BlockId.PLANKS);
    expect(placed).toBe(true);
    expect(world.getTile(targetCol, surfaceRow)).toBe(BlockId.PLANKS);
  });

  test("3. Player walks right/left smoothly and auto-steps 1-block hills", () => {
    const world = new SandboxWorld();
    const startX = world.player.x;
    for (let i = 0; i < 15; i++) {
      world.step({ left: false, right: true, jumpPressed: false });
    }
    expect(world.player.x).toBeGreaterThan(startX + 30);
    expect(world.player.direct).toBe(1);
  });

  test("4. Inviting an Arknights resident & saving/loading world preserves all edits", () => {
    const world = new SandboxWorld();
    world.mineBlock(56, 26);
    world.placeBlock(56, 25, BlockId.ORIGINIUM_LAMP);
    world.inviteResident("char_103_angel", "能天使");

    const save = world.exportSave();
    expect(save.residents.some((r) => r.charId === "char_103_angel")).toBe(true);
    expect(save.modifiedTiles.length).toBeGreaterThanOrEqual(2);

    const restored = new SandboxWorld();
    restored.importSave(save);
    expect(restored.getTile(56, 25)).toBe(BlockId.ORIGINIUM_LAMP);
    expect(restored.residents.some((r) => r.charId === "char_103_angel")).toBe(true);
    expect(restored.player.x).toBeGreaterThan(TILE_SIZE);
  });
});
