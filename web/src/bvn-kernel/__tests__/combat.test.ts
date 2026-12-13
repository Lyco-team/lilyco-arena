import { describe, expect, test } from "bun:test";
import { BvnFightWorld, emptyInput } from "../FighterMain";
import { FighterActionState } from "../FighterState";
import { GameConfig, STAGE_PLATFORMS } from "../GameConfig";

describe("BVN 3.7 Combat Kernel & MapleStory Musou Regression Suite", () => {
  test("1. Facing direction matches movement (Right => +1, Left => -1, never reversed)", () => {
    const world = new BvnFightWorld("hero", "spineboy", "duel");
    const p1 = world.getPlayer();

    const moveRight = { ...emptyInput(), right: true };
    const startX = p1.x;
    for (let i = 0; i < 8; i++) world.step(moveRight, [emptyInput()]);
    expect(p1.direct).toBe(1);
    expect(p1.x).toBeGreaterThan(startX);

    const moveLeft = { ...emptyInput(), left: true };
    const midX = p1.x;
    for (let i = 0; i < 8; i++) world.step(moveLeft, [emptyInput()]);
    expect(p1.direct).toBe(-1);
    expect(p1.x).toBeLessThan(midX);
  });

  test("2. Melee 3-hit combo (kan1 -> kan2 -> kan3) hits, deals damage, increments combo & Qi", () => {
    const world = new BvnFightWorld("hero", "spineboy", "duel");
    const p1 = world.getPlayer();
    const p2 = world.getEnemies()[0];
    p1.x = 600;
    p2.x = 655;
    p1.direct = 1;
    p2.direct = -1;
    const initialHp = p2.hp;
    const initialQi = p1.qi;

    // Trigger kan1
    world.step({ ...emptyInput(), attackPressed: true }, [emptyInput()]);
    for (let i = 0; i < 12; i++) {
      world.step({ ...emptyInput(), attackPressed: i === 7 }, [emptyInput()]);
    }
    expect(p2.hp).toBeLessThan(initialHp);
    expect(p1.comboCount).toBeGreaterThanOrEqual(1);
    expect(p1.qi).toBeGreaterThan(initialQi);
  });

  test("3. Ranged projectile (U / zh1) spawns, flies toward enemy, collides and deals full damage", () => {
    const world = new BvnFightWorld("hero", "spineboy", "duel");
    const p1 = world.getPlayer();
    const p2 = world.getEnemies()[0];
    p1.x = 400;
    p2.x = 760; // Far outside melee reach
    p1.direct = 1;
    p2.direct = -1;
    const initialHp = p2.hp;

    world.step({ ...emptyInput(), skillPressed: true }, [emptyInput()]);
    let sawBullet = false;
    for (let i = 0; i < 65; i++) {
      world.step(emptyInput(), [emptyInput()]);
      if (world.bullets.length > 0) sawBullet = true;
    }

    expect(sawBullet).toBe(true);
    expect(p2.hp).toBeLessThan(initialHp);
    expect(initialHp - p2.hp).toBeGreaterThanOrEqual(80);
  });

  test("4. Guard (S) reduces damage to 5%, and Break-Def (S+J) breaks guard into BREAK_DEF stun", () => {
    const world = new BvnFightWorld("hero", "spineboy", "duel");
    const p1 = world.getPlayer();
    const p2 = world.getEnemies()[0];
    p1.x = 600;
    p2.x = 655;
    p1.direct = 1;
    p2.direct = -1;

    // P2 holds defense
    const guardInput = { ...emptyInput(), defenseHeld: true };
    world.step(emptyInput(), [guardInput]);
    expect(p2.actionState).toBe(FighterActionState.DEFENSE_ING);

    // P1 normal hit -> chip damage only (~5%)
    const hpBeforeChip = p2.hp;
    world.step({ ...emptyInput(), attackPressed: true }, [guardInput]);
    for (let i = 0; i < 16; i++) world.step(emptyInput(), [guardInput]);
    const chipDmg = hpBeforeChip - p2.hp;
    expect(chipDmg).toBeGreaterThanOrEqual(1);
    expect(chipDmg).toBeLessThanOrEqual(5);

    // Wait recovery, then P1 does S+J (break-def)
    for (let i = 0; i < 20; i++) world.step(emptyInput(), [guardInput]);
    world.step({ ...emptyInput(), down: true, attackPressed: true }, [guardInput]);
    let brokeGuard = false;
    for (let i = 0; i < 22; i++) {
      world.step(emptyInput(), [guardInput]);
      if (p2.actionState === FighterActionState.BREAK_DEF) brokeGuard = true;
    }
    expect(brokeGuard).toBe(true);
  });

  test("5. Substitution (O) teleports behind enemy, consumes energy, grants invulnerability", () => {
    const world = new BvnFightWorld("hero", "spineboy", "duel");
    const p1 = world.getPlayer();
    const p2 = world.getEnemies()[0];
    p1.x = 500;
    p2.x = 700;
    p2.direct = -1; // facing left toward p1

    world.step({ ...emptyInput(), replacePressed: true }, [emptyInput()]);
    expect(p1.x).toBeGreaterThan(p2.x); // Teleported behind p2 (to the right)
    expect(p1.energy).toBeLessThan(100);
    expect(p1.invincibleFrames).toBeGreaterThan(20);
  });

  test("6. MapleStory one-way floating platform landing and S+K drop-through", () => {
    const world = new BvnFightWorld("hero", "spineboy", "duel");
    const p1 = world.getPlayer();
    const midLeft = STAGE_PLATFORMS.find((p) => p.id === "mid-left")!;

    // Place player just above mid-left platform and let gravity land them
    p1.x = midLeft.x + 80;
    p1.y = midLeft.y - 12;
    p1.vy = 2;
    p1.isInAir = true;

    for (let i = 0; i < 15; i++) world.step(emptyInput(), [emptyInput()]);
    expect(p1.y).toBe(midLeft.y);
    expect(p1.isInAir).toBe(false);

    // Drop-through with S+K
    world.step({ ...emptyInput(), down: true, jumpPressed: true }, [emptyInput()]);
    for (let i = 0; i < 35; i++) world.step(emptyInput(), [emptyInput()]);
    expect(p1.y).toBe(GameConfig.GROUND_Y);
  });

  test("7. Musou Adventure mode spawns Wave 1, drops loot on KO, and advances to Wave 2", () => {
    const world = new BvnFightWorld("hero", "spineboy", "musou");
    expect(world.wave).toBe(1);
    expect(world.getEnemies().length).toBe(2);

    // Defeat all wave 1 enemies
    for (const enemy of world.getEnemies()) {
      enemy.die(world.fx);
    }

    // Step through loot spawn and wave transition
    for (let i = 0; i < 90; i++) {
      world.step(emptyInput(), [emptyInput(), emptyInput()]);
    }

    expect(world.wave).toBe(2);
    expect(world.getEnemies().length).toBe(3);
    expect(world.score).toBeGreaterThanOrEqual(500);
  });
});
