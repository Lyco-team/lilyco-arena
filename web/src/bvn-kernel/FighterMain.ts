import { BvnEffectSystem } from "./EffectSystem";
import {
  FIGHTER_ROSTER,
  FighterActionState,
  FighterArchetype,
  MoveDef,
  MoveId,
  isAttackingState,
  isHurtingState,
} from "./FighterState";
import { GameCamera } from "./GameCamera";
import { GameConfig, STAGE_PLATFORMS } from "./GameConfig";
import { FighterHurtType, HitType, HitVO, Rect, rectIntersection, rectsOverlap } from "./HitVO";

export interface InputSnapshot {
  left: boolean;
  right: boolean;
  up: boolean;
  down: boolean;
  jumpPressed: boolean;
  attackPressed: boolean;
  skillPressed: boolean;
  dashPressed: boolean;
  bishaPressed: boolean;
  replacePressed: boolean;
  explodePressed: boolean;
  defenseHeld: boolean;
}

export interface BvnBullet {
  id: string;
  ownerId: string;
  team: number;
  x: number;
  y: number;
  vx: number;
  w: number;
  h: number;
  life: number;
  color: string;
  glow: string;
  pierce: boolean;
  hitVO: HitVO;
  hitTargets: Set<string>;
}

/**
 * Ported from 5DPLAY-Game-Studio/BleachVsNaruto (BVN 3.7)
 * Sources: FighterMain.as, FighterMcHurtCtrl.as, FighterActionLogic.as
 */
export class FighterMain {
  id: string;
  team: number;
  isPlayer: boolean;
  archetype: FighterArchetype;

  x: number;
  y: number;
  vx = 0;
  vy = 0;
  direct: 1 | -1 = 1;

  hp: number;
  hpMax: number;
  qi = 100; // Start with 1 bar of Qi so player can test Bisha quickly
  qiMax: number = GameConfig.FIGHTER_QI_MAX;
  energy: number = GameConfig.FIGHTER_ENERGY_MAX;
  energyMax: number = GameConfig.FIGHTER_ENERGY_MAX;
  energyOverLoad = false;
  fzqi: number = GameConfig.FIGHTER_FZQI_MAX;
  fzqiMax: number = GameConfig.FIGHTER_FZQI_MAX;

  actionState: FighterActionState = FighterActionState.NORMAL;
  isAlive = true;
  isInAir = false;
  isAllowBeHit = true;
  isSteelBody = false;
  isSuperSteelBody = false;

  jumpTimes = 2;
  airHitTimes = 1;

  // Move / state timers
  currentMove: MoveDef | null = null;
  moveFrame = 0;
  moveHitSet = new Set<string>();
  bufferedCombo = false;

  hurtFrames = 0;
  hurtDownFrames = 0;
  dashFrames = 0;
  invincibleFrames = 0;
  steelFrames = 0;
  energyAddGap = 0;
  hitFlashFrames = 0;
  dropThroughFrames = 0;

  comboCount = 0;
  comboResetFrames = 0;
  aiThinkCooldown = 0;

  constructor(
    id: string,
    team: number,
    isPlayer: boolean,
    archetype: FighterArchetype,
    x: number,
    y: number,
    direct: 1 | -1
  ) {
    this.id = id;
    this.team = team;
    this.isPlayer = isPlayer;
    this.archetype = archetype;
    this.x = x;
    this.y = y;
    this.direct = direct;
    this.hpMax = archetype.hpMax;
    this.hp = archetype.hpMax;
  }

  getBodyArea(): Rect {
    return {
      x: this.x - 26,
      y: this.y - 106,
      w: 52,
      h: 106,
    };
  }

  getActiveHitVO(): HitVO | null {
    if (!this.currentMove) return null;
    if (
      this.moveFrame < this.currentMove.activeStart ||
      this.moveFrame > this.currentMove.activeEnd
    ) {
      return null;
    }
    const m = this.currentMove;
    const area: Rect = {
      x: this.direct === 1 ? this.x + m.boxOffsetX - m.boxW * 0.25 : this.x - m.boxOffsetX - m.boxW * 0.75,
      y: this.y + m.boxOffsetY - m.boxH * 0.5,
      w: m.boxW,
      h: m.boxH,
    };
    return new HitVO({
      id: m.id,
      ownerId: this.id,
      power: m.power,
      hitType: m.hitType,
      hurtType: m.hurtType,
      hitx: m.hitx * this.direct,
      hity: m.hity,
      hurtTime: m.hurtTime,
      isBreakDef: m.isBreakDef,
      hitstopFrames: m.hitstopFrames,
      currentArea: area,
    });
  }

  hasEnergy(cost: number, allowOverflow = false): boolean {
    if (this.energy >= cost) return true;
    return allowOverflow && !this.energyOverLoad;
  }

  useEnergy(cost: number): void {
    this.energy -= cost;
    this.energyAddGap = GameConfig.USE_ENERGY_CD_FRAMES;
    if (this.energy < 0) {
      this.energy = 0;
      this.energyOverLoad = true;
    }
  }

  addQi(v: number): void {
    this.qi = Math.min(this.qiMax, Math.max(0, this.qi + v));
  }

  useQi(v: number): boolean {
    if (this.qi < v) return false;
    this.qi -= v;
    return true;
  }

  /** BVN Substitution / 替身术 (FighterMain.replaceSkill) */
  tryReplaceSkill(target: FighterMain | null, fx: BvnEffectSystem): boolean {
    if (!this.isAlive) return false;
    if (!this.hasEnergy(GameConfig.REPLACE_SKILL_ENERGY, false)) return false;

    this.useEnergy(GameConfig.REPLACE_SKILL_ENERGY);
    fx.spawnSubstitutionVfx(this.x, this.y);

    if (target) {
      const behindX = target.x - target.direct * 96;
      this.x = Math.max(60, Math.min(GameConfig.WORLD_WIDTH - 60, behindX));
      this.y = target.y;
      this.direct = target.x >= this.x ? 1 : -1;
    } else {
      this.x = Math.max(
        60,
        Math.min(GameConfig.WORLD_WIDTH - 60, this.x + this.direct * GameConfig.REPLACE_SKILL_DIST)
      );
    }

    this.vx = 0;
    this.vy = 0;
    this.currentMove = null;
    this.hurtFrames = 0;
    this.hurtDownFrames = 0;
    this.actionState = FighterActionState.NORMAL;
    this.invincibleFrames = GameConfig.REPLACE_SKILL_INVINCIBLE_FRAMES;
    this.isAllowBeHit = false;
    return true;
  }

  /** BVN Energy Explode / 灵压爆发 (FighterMain.energyExplode) */
  tryEnergyExplode(enemies: FighterMain[], fx: BvnEffectSystem): boolean {
    if (!this.isAlive || !this.useQi(GameConfig.EXPLODE_QI_COST)) return false;

    this.currentMove = null;
    this.hurtFrames = 0;
    this.actionState = FighterActionState.NORMAL;
    this.isSteelBody = true;
    this.isSuperSteelBody = true;
    this.steelFrames = GameConfig.EXPLODE_STEEL_FRAMES;
    this.invincibleFrames = 18;
    fx.spawnEnergyExplodeVfx(this.x, this.y, this.archetype.accentColor);

    const aoe: Rect = { x: this.x - 140, y: this.y - 180, w: 280, h: 190 };
    for (const e of enemies) {
      if (!e.isAlive || e.team === this.team) continue;
      if (rectsOverlap(aoe, e.getBodyArea())) {
        const dir = e.x >= this.x ? 1 : -1;
        const hv = new HitVO({
          id: "explode",
          ownerId: this.id,
          power: 55,
          hitType: HitType.MAGIC_HEAVY,
          hurtType: FighterHurtType.HURT_FLY,
          hitx: 15 * dir,
          hity: -10,
          hurtTime: 420,
          isBreakDef: true,
          currentArea: aoe,
        });
        e.beHit(hv, this, fx);
      }
    }
    return true;
  }

  startMove(moveId: MoveId, fx: BvnEffectSystem): boolean {
    const move = this.archetype.moves[moveId];
    if (!move) return false;
    if (move.qiCost && !this.useQi(move.qiCost)) return false;
    if (move.energyCost) {
      if (!this.hasEnergy(move.energyCost, true)) return false;
      this.useEnergy(move.energyCost);
    }

    this.currentMove = move;
    this.moveFrame = 0;
    this.moveHitSet.clear();
    this.bufferedCombo = false;
    this.actionState = move.state;

    if (move.moveVx) this.vx = move.moveVx * this.direct;
    if (move.moveVy) {
      this.vy = move.moveVy;
      this.isInAir = true;
    }

    if (move.blackBackTitle) {
      fx.triggerBlackBack(
        move.blackBackTitle,
        this.archetype.name,
        move.slashColor,
        this.x,
        this.y - 60,
        34
      );
      this.invincibleFrames = Math.max(this.invincibleFrames, 24);
    }

    return true;
  }

  /** BVN FighterMcHurtCtrl.beHit faithful pipeline */
  beHit(hitVO: HitVO, attacker: FighterMain | null, fx: BvnEffectSystem): void {
    if (!this.isAlive || !this.isAllowBeHit || this.invincibleFrames > 0) return;

    const hitRect = rectIntersection(hitVO.currentArea, this.getBodyArea()) ?? this.getBodyArea();
    const hitX = hitRect.x + hitRect.w * 0.5;
    const hitY = hitRect.y + hitRect.h * 0.5;

    // Qi gain on hurt (GameConfig.QI_ADD_HURT_RATE)
    const hurtQi = Math.min(GameConfig.QI_ADD_HURT_MAX, hitVO.power * GameConfig.QI_ADD_HURT_RATE);
    this.addQi(hurtQi);

    // 1. Steel Body (刚身 / 超级刚身)
    if (this.isSteelBody && !( !this.isSuperSteelBody && (this.energyOverLoad || hitVO.isBisha()) )) {
      const ratio = this.isSuperSteelBody
        ? GameConfig.STEEL_SUPER_HURT_HP_PERCENT
        : GameConfig.STEEL_HURT_HP_PERCENT;
      const dmg = Math.max(1, Math.floor(hitVO.getDamage() * ratio));
      this.hp = Math.max(0, this.hp - dmg);
      this.hitFlashFrames = 6;
      fx.spawnHitSparks(hitX, hitY, "#fde047", false);
      fx.spawnText(hitX, hitY - 24, `-${dmg} 霸体`, "#fde047", 16);
      if (this.hp <= 0) this.die(fx);
      return;
    }

    // 2. Defense / Guard Check (防御 + 破防)
    const facingAttacker = attacker ? (attacker.x >= this.x ? this.direct === 1 : this.direct === -1) : true;
    const isDefending =
      (this.actionState === FighterActionState.DEFENSE_ING ||
        this.actionState === FighterActionState.DEFENSE_HIT) &&
      (!hitVO.checkDirect || facingAttacker) &&
      !hitVO.isCatch();

    if (isDefending) {
      const guardCost = hitVO.isBreakDef ? this.energy + 10 : Math.max(12, hitVO.power * 0.34);
      const willBreak = hitVO.isBreakDef || !this.hasEnergy(guardCost, false);

      if (willBreak) {
        this.energy = Math.max(0, this.energy * (1 - GameConfig.ENERGY_LOSE_DEFENSE_BREAK_RATE));
        this.energyOverLoad = true;
        this.energyAddGap = GameConfig.USE_ENERGY_CD_FRAMES;
        this.actionState = FighterActionState.BREAK_DEF;
        this.hurtFrames = GameConfig.BREAK_DEF_HOLD_FRAME;
        this.currentMove = null;
        this.vx = hitVO.hitx * 0.7;
        fx.spawnGuardSparks(hitX, hitY, true);
        fx.triggerHitstop(7);
        fx.triggerShake(7, 10);
      } else {
        this.useEnergy(guardCost);
        const chip = Math.max(1, Math.floor(hitVO.getDamage() * GameConfig.DEFENSE_LOSE_HP_RATE));
        this.hp = Math.max(1, this.hp - chip);
        this.actionState = FighterActionState.DEFENSE_HIT;
        this.hurtFrames = GameConfig.DEFENSE_HOLD_FRAME_MIN;
        this.vx = hitVO.hitx * 0.45;
        fx.spawnGuardSparks(hitX, hitY, false);
        fx.triggerHitstop(3);
      }
      return;
    }

    // 3. Direct Hurt / Launch (受击 / 击飞)
    const dmg = Math.max(1, hitVO.getDamage());
    this.hp = Math.max(0, this.hp - dmg);
    this.currentMove = null;
    this.hitFlashFrames = 8;

    const heavy = hitVO.isHeavy();
    fx.spawnHitSparks(hitX, hitY, heavy ? "#fb7185" : "#38bdf8", heavy);
    fx.spawnText(hitX, hitY - 26, `-${dmg}`, heavy ? "#fb7185" : "#ffffff", heavy ? 22 : 17);
    fx.triggerHitstop(hitVO.hitstopFrames);
    fx.triggerShake(heavy ? 8 : 3.5, heavy ? 10 : 6);

    if (attacker) {
      attacker.comboCount++;
      attacker.comboResetFrames = 95;
      const hitQi = hitVO.isBisha()
        ? 0
        : Math.min(GameConfig.QI_ADD_HIT_MAX, hitVO.power * GameConfig.QI_ADD_HIT_RATE);
      attacker.addQi(hitQi);
    }

    if (this.hp <= 0) {
      this.vx = hitVO.hitx * 1.15;
      this.vy = Math.min(-9, hitVO.hity - 3);
      this.isInAir = true;
      this.die(fx);
      return;
    }

    if (hitVO.hurtType === FighterHurtType.HURT_FLY || this.isInAir) {
      this.actionState = FighterActionState.HURT_FLYING;
      this.vx = hitVO.hitx;
      this.vy = hitVO.hity !== 0 ? hitVO.hity : -(this.isInAir ? GameConfig.HURT_Y_ADD_INAIR : GameConfig.HURT_Y_ADD);
      this.isInAir = true;
      this.hurtFrames = Math.max(18, Math.floor((hitVO.hurtTime / 1000) * 60));
    } else {
      this.actionState = FighterActionState.HURT_ING;
      this.vx = hitVO.hitx;
      this.hurtFrames = Math.max(10, Math.floor((hitVO.hurtTime / 1000) * 60));
    }
  }

  die(fx: BvnEffectSystem): void {
    this.hp = 0;
    this.isAlive = false;
    this.actionState = FighterActionState.DEAD;
    this.currentMove = null;
    fx.triggerSlow(36, 0.28);
    fx.triggerShake(11, 16);
    fx.spawnText(this.x, this.y - 110, "K.O.!", "#f43f5e", 34);
  }

  update(
    input: InputSnapshot,
    enemies: FighterMain[],
    bullets: BvnBullet[],
    fx: BvnEffectSystem
  ): void {
    // Timers
    if (this.invincibleFrames > 0) {
      this.invincibleFrames--;
      if (this.invincibleFrames <= 0) this.isAllowBeHit = true;
    }
    if (this.steelFrames > 0) {
      this.steelFrames--;
      if (this.steelFrames <= 0) {
        this.isSteelBody = false;
        this.isSuperSteelBody = false;
      }
    }
    if (this.hitFlashFrames > 0) this.hitFlashFrames--;
    if (this.dropThroughFrames > 0) this.dropThroughFrames--;
    if (this.comboResetFrames > 0) {
      this.comboResetFrames--;
      if (this.comboResetFrames <= 0) this.comboCount = 0;
    }

    // Energy & FzQi regeneration (BVN FighterMain.renderEnergy)
    if (this.energyAddGap > 0) {
      this.energyAddGap--;
    } else if (this.energy < this.energyMax) {
      if (this.energyOverLoad) {
        this.energy += GameConfig.ENERGY_ADD_OVER_LOAD_PERFRAME;
        if (this.energy >= GameConfig.ENERGY_ADD_OVER_LOAD_RESUME) {
          this.energyOverLoad = false;
        }
      } else if (this.actionState === FighterActionState.DEFENSE_ING) {
        this.energy += GameConfig.ENERGY_ADD_DEFENSE;
      } else if (isAttackingState(this.actionState)) {
        this.energy += GameConfig.ENERGY_ADD_ATTACKING;
      } else {
        this.energy += GameConfig.ENERGY_ADD_NORMAL;
      }
      if (this.energy > this.energyMax) this.energy = this.energyMax;
    }

    if (this.fzqi < this.fzqiMax) {
      this.fzqi = Math.min(this.fzqiMax, this.fzqi + GameConfig.FUZHU_QI_ADD_PERFRAME);
    }

    const nearestEnemy = this.findNearestEnemy(enemies);

    // Substitution (替身术) can even break out of hurtstun!
    if (input.replacePressed && this.isAlive) {
      if (this.tryReplaceSkill(nearestEnemy, fx)) return;
    }

    // Energy Explode (灵压爆发)
    if (input.explodePressed && this.isAlive && !isAttackingState(this.actionState)) {
      if (this.tryEnergyExplode(enemies, fx)) return;
    }

    // Dead state
    if (!this.isAlive) {
      this.applyPhysics(fx);
      return;
    }

    // State machine
    if (isHurtingState(this.actionState)) {
      if (this.actionState === FighterActionState.HURT_DOWN) {
        this.vx *= GameConfig.HIT_FLOOR_DAMPING_X;
        this.hurtDownFrames--;
        if (this.hurtDownFrames <= 0) {
          this.actionState = FighterActionState.WAKEUP;
          this.invincibleFrames = GameConfig.HURT_DOWN_JUMP_FRAME;
          this.isAllowBeHit = false;
          this.hurtFrames = 10;
        }
      } else if (this.actionState === FighterActionState.HURT_FLYING) {
        this.vx *= 0.985;
      } else {
        this.vx *= GameConfig.HURT_DAMPING_X;
        this.hurtFrames--;
        if (this.hurtFrames <= 0) {
          this.actionState = FighterActionState.NORMAL;
        }
      }
      this.applyPhysics(fx);
      return;
    }

    if (this.actionState === FighterActionState.WAKEUP) {
      this.vx *= 0.85;
      this.hurtFrames--;
      if (this.hurtFrames <= 0) this.actionState = FighterActionState.NORMAL;
      this.applyPhysics(fx);
      return;
    }

    if (this.actionState === FighterActionState.DEFENSE_HIT) {
      this.vx *= GameConfig.DEFENSE_DAMPING_X;
      this.hurtFrames--;
      if (this.hurtFrames <= 0) {
        this.actionState = input.defenseHeld
          ? FighterActionState.DEFENSE_ING
          : FighterActionState.NORMAL;
      }
      this.applyPhysics(fx);
      return;
    }

    if (this.actionState === FighterActionState.DASH) {
      this.dashFrames--;
      if (this.dashFrames % 2 === 0) {
        fx.spawnGhost(this.x, this.y, this.direct, this.archetype.accentColor);
      }
      if (this.dashFrames <= 0) {
        this.actionState = FighterActionState.NORMAL;
        this.vx *= 0.45;
      }
      this.applyPhysics(fx);
      return;
    }

    // Attack / Skill / Bisha execution & combo cancel window
    if (this.currentMove) {
      this.moveFrame++;
      this.vx *= 0.84;

      if (this.moveFrame === this.currentMove.activeStart) {
        fx.spawnSlashArc(
          this.x + this.direct * (this.currentMove.boxOffsetX * 0.75),
          this.y + this.currentMove.boxOffsetY,
          this.direct,
          this.currentMove.slashColor,
          this.currentMove.boxW * 0.6
        );
        // Spawn projectile if defined
        if (this.currentMove.projectile) {
          const p = this.currentMove.projectile;
          const bx = this.x + this.direct * 48;
          const by = this.y - 68;
          bullets.push({
            id: `${this.id}-${this.currentMove.id}-${Date.now()}-${Math.random()}`,
            ownerId: this.id,
            team: this.team,
            x: bx,
            y: by,
            vx: p.speed * this.direct,
            w: p.w,
            h: p.h,
            life: p.lifeFrames,
            color: p.color,
            glow: p.glow,
            pierce: Boolean(p.pierce),
            hitVO: new HitVO({
              id: this.currentMove.id,
              ownerId: this.id,
              power: this.currentMove.power,
              hitType: this.currentMove.hitType,
              hurtType: this.currentMove.hurtType,
              hitx: this.currentMove.hitx * this.direct,
              hity: this.currentMove.hity,
              hurtTime: this.currentMove.hurtTime,
              isBreakDef: this.currentMove.isBreakDef,
              hitstopFrames: this.currentMove.hitstopFrames,
              currentArea: { x: bx - p.w / 2, y: by - p.h / 2, w: p.w, h: p.h },
            }),
            hitTargets: new Set<string>(),
          });
        }
      }

      if (input.attackPressed && this.currentMove.nextCombo) {
        this.bufferedCombo = true;
      }

      if (
        this.bufferedCombo &&
        this.currentMove.nextCombo &&
        this.currentMove.cancelFrom &&
        this.moveFrame >= this.currentMove.cancelFrom
      ) {
        this.startMove(this.currentMove.nextCombo, fx);
        this.applyPhysics(fx);
        return;
      }

      if (this.moveFrame >= this.currentMove.totalFrames) {
        this.currentMove = null;
        this.actionState = this.isInAir ? FighterActionState.FALL : FighterActionState.NORMAL;
      }

      this.applyPhysics(fx);
      return;
    }

    // Free / Move / Jump / Defense controls
    if (input.left && !input.right) this.direct = -1;
    else if (input.right && !input.left) this.direct = 1;

    // Bisha (I / WI)
    if (input.bishaPressed) {
      if (input.up && this.qi >= 200 && this.startMove("sbs", fx)) {
        this.applyPhysics(fx);
        return;
      }
      if (this.qi >= 100 && this.startMove("bs", fx)) {
        this.applyPhysics(fx);
        return;
      }
    }

    // Skill (U / WU / SU)
    if (input.skillPressed) {
      const m: MoveId = input.up ? "zh2" : input.down ? "zh3" : "zh1";
      if (this.startMove(m, fx)) {
        this.applyPhysics(fx);
        return;
      }
    }

    // Attack (J / WJ / SJ / Air KJ)
    if (input.attackPressed) {
      if (this.isInAir) {
        if (this.airHitTimes > 0) {
          this.airHitTimes--;
          this.startMove("kj", fx);
          this.applyPhysics(fx);
          return;
        }
      } else {
        const m: MoveId = input.up ? "wj" : input.down ? "sj" : "kan1";
        this.startMove(m, fx);
        this.applyPhysics(fx);
        return;
      }
    }

    // Dash / 瞬步 (L)
    if (input.dashPressed && this.hasEnergy(24, true)) {
      this.useEnergy(24);
      this.actionState = FighterActionState.DASH;
      this.dashFrames = 11;
      this.invincibleFrames = 9;
      this.isAllowBeHit = false;
      this.vx = this.direct * 16.5;
      this.vy = 0;
      fx.spawnGhost(this.x, this.y, this.direct, this.archetype.accentColor);
      this.applyPhysics(fx);
      return;
    }

    // Defense (hold S on ground)
    if (input.defenseHeld && !this.isInAir && !input.jumpPressed) {
      this.actionState = FighterActionState.DEFENSE_ING;
      this.vx *= 0.7;
      this.applyPhysics(fx);
      return;
    }

    // Jump / Double jump / Drop-through MapleStory one-way platform (S + K)
    if (input.jumpPressed) {
      if (input.down && !this.isInAir && this.y < GameConfig.GROUND_Y - 4) {
        this.dropThroughFrames = 14;
        this.isInAir = true;
        this.y += 6;
        this.vy = 3.5;
      } else if (this.jumpTimes > 0) {
        this.jumpTimes--;
        this.isInAir = true;
        this.vy = -this.archetype.jumpPower;
        this.actionState = FighterActionState.JUMP;
      }
    }

    // Horizontal movement
    if (input.left && !input.right) {
      this.vx = -this.archetype.speed;
      if (!this.isInAir) this.actionState = FighterActionState.MOVE;
    } else if (input.right && !input.left) {
      this.vx = this.archetype.speed;
      if (!this.isInAir) this.actionState = FighterActionState.MOVE;
    } else {
      this.vx *= this.isInAir ? 0.92 : 0.72;
      if (Math.abs(this.vx) < 0.25) this.vx = 0;
      if (!this.isInAir) this.actionState = FighterActionState.NORMAL;
    }

    if (this.isInAir) {
      this.actionState = this.vy < 0 ? FighterActionState.JUMP : FighterActionState.FALL;
    }

    this.applyPhysics(fx);
  }

  private applyPhysics(fx: BvnEffectSystem): void {
    const prevY = this.y;
    this.x += this.vx;
    this.y += this.vy;

    // Gravity
    if (this.isInAir || this.y < GameConfig.GROUND_Y) {
      this.vy = Math.min(18, this.vy + 0.72);
    }

    // Stage walls
    if (this.x < 48) {
      this.x = 48;
      if (this.actionState === FighterActionState.HURT_FLYING) this.vx = -this.vx * 0.4;
    } else if (this.x > GameConfig.WORLD_WIDTH - 48) {
      this.x = GameConfig.WORLD_WIDTH - 48;
      if (this.actionState === FighterActionState.HURT_FLYING) this.vx = -this.vx * 0.4;
    }

    // Platform & ground collision (MapleStory one-way platforms + solid ground)
    let landed = false;
    if (this.vy >= 0) {
      for (const plat of STAGE_PLATFORMS) {
        if (plat.oneWay && this.dropThroughFrames > 0) continue;
        if (this.x < plat.x - 14 || this.x > plat.x + plat.w + 14) continue;
        if (prevY <= plat.y + 8 && this.y >= plat.y) {
          this.y = plat.y;
          landed = true;

          // BVN ground bounce on HURT_FLYING!
          if (this.actionState === FighterActionState.HURT_FLYING && this.isAlive) {
            if (Math.abs(this.vy) > GameConfig.HIT_FLOOR_TAN_Y_MIN) {
              this.vy = -Math.min(GameConfig.HIT_FLOOR_TAN_Y_MAX, Math.abs(this.vy) * 0.46);
              this.vx *= GameConfig.HIT_FLOOR_DAMPING_X;
              fx.spawnHitSparks(this.x, this.y, "#cbd5e1", false);
              fx.triggerShake(4, 5);
              landed = false;
              this.actionState = FighterActionState.HURT_DOWN;
              this.hurtDownFrames = GameConfig.HIT_DOWN_FRAME;
            } else {
              this.vy = 0;
              this.actionState = FighterActionState.HURT_DOWN;
              this.hurtDownFrames = GameConfig.HIT_DOWN_FRAME;
            }
          } else {
            this.vy = 0;
          }
          break;
        }
      }
    }

    if (landed) {
      this.isInAir = false;
      this.jumpTimes = 2;
      this.airHitTimes = 1;
    } else {
      // Check if walked off a floating platform
      let supported = false;
      for (const plat of STAGE_PLATFORMS) {
        if (
          Math.abs(this.y - plat.y) < 3 &&
          this.x >= plat.x - 14 &&
          this.x <= plat.x + plat.w + 14
        ) {
          supported = true;
          break;
        }
      }
      if (!supported) this.isInAir = true;
    }
  }

  private findNearestEnemy(enemies: FighterMain[]): FighterMain | null {
    let best: FighterMain | null = null;
    let bestDist = Infinity;
    for (const e of enemies) {
      if (!e.isAlive || e.team === this.team) continue;
      const d = Math.hypot(e.x - this.x, e.y - this.y);
      if (d < bestDist) {
        bestDist = d;
        best = e;
      }
    }
    return best;
  }

  /** BVN EnemyFighterAI: approaches across platforms, combos, guards, dashes & casts ultimates */
  computeAiInput(target: FighterMain | null): InputSnapshot {
    const empty: InputSnapshot = {
      left: false,
      right: false,
      up: false,
      down: false,
      jumpPressed: false,
      attackPressed: false,
      skillPressed: false,
      dashPressed: false,
      bishaPressed: false,
      replacePressed: false,
      explodePressed: false,
      defenseHeld: false,
    };
    if (!target || !target.isAlive) return empty;

    const dx = target.x - this.x;
    const dy = target.y - this.y;
    const absDx = Math.abs(dx);

    // Defensive substitution if being combo'd hard
    if (isHurtingState(this.actionState) && this.energy >= 65 && Math.random() < 0.03) {
      empty.replacePressed = true;
      return empty;
    }

    // Guard incoming close attacks occasionally
    if (isAttackingState(target.actionState) && absDx < 130 && Math.random() < 0.35) {
      empty.defenseHeld = true;
      return empty;
    }

    if (this.aiThinkCooldown > 0) {
      this.aiThinkCooldown--;
      if (absDx > 86) {
        empty.left = dx < 0;
        empty.right = dx > 0;
      }
      return empty;
    }

    // Move toward target
    if (absDx > 90) {
      empty.left = dx < 0;
      empty.right = dx > 0;
      if (absDx > 290 && this.energy > 55 && Math.random() < 0.14) {
        empty.dashPressed = true;
        this.aiThinkCooldown = 28;
        return empty;
      }
    }

    // Vertical platform navigation
    if (dy < -80 && Math.random() < 0.08) {
      empty.jumpPressed = true;
    } else if (dy > 80 && !this.isInAir && Math.random() < 0.06) {
      empty.down = true;
      empty.jumpPressed = true;
    }

    // Combat decisions
    if (absDx < 110 && Math.abs(dy) < 85) {
      if (this.qi >= 100 && Math.random() < 0.16) {
        empty.bishaPressed = true;
        this.aiThinkCooldown = 36;
      } else if (Math.random() < 0.25) {
        empty.skillPressed = true;
        empty.up = Math.random() < 0.3;
        this.aiThinkCooldown = 24;
      } else {
        empty.attackPressed = true;
        this.aiThinkCooldown = 11;
      }
    } else if (absDx < 360 && Math.abs(dy) < 70 && Math.random() < 0.06) {
      empty.skillPressed = true;
      this.aiThinkCooldown = 34;
    }

    return empty;
  }
}

export interface HudSnapshot {
  p1: {
    name: string;
    hp: number;
    hpMax: number;
    qi: number;
    qiMax: number;
    energy: number;
    energyMax: number;
    energyOverLoad: boolean;
    combo: number;
    stateLabel: string;
    isSteelBody: boolean;
  };
  p2: {
    name: string;
    hp: number;
    hpMax: number;
    qi: number;
    qiMax: number;
    energy: number;
    energyMax: number;
    energyOverLoad: boolean;
    combo: number;
    stateLabel: string;
    isSteelBody: boolean;
  };
  wave: number;
  winner: string | null;
}

export class BvnFightWorld {
  fighters: FighterMain[] = [];
  bullets: BvnBullet[] = [];
  fx = new BvnEffectSystem();
  camera = new GameCamera();
  wave = 1;
  winner: string | null = null;
  private slowAccum = 0;

  constructor(playerArchetypeId = "hero", enemyArchetypeId = "spineboy") {
    this.resetMatch(playerArchetypeId, enemyArchetypeId);
  }

  resetMatch(playerArchetypeId: string, enemyArchetypeId: string): void {
    const p1Arch = FIGHTER_ROSTER.find((a) => a.id === playerArchetypeId) ?? FIGHTER_ROSTER[0];
    const p2Arch = FIGHTER_ROSTER.find((a) => a.id === enemyArchetypeId) ?? FIGHTER_ROSTER[1];

    this.fighters = [
      new FighterMain("p1", 1, true, p1Arch, 560, GameConfig.GROUND_Y, 1),
      new FighterMain("p2", 2, false, p2Arch, 1080, GameConfig.GROUND_Y, -1),
    ];
    this.bullets = [];
    this.fx = new BvnEffectSystem();
    this.winner = null;
  }

  getPlayer(): FighterMain {
    return this.fighters[0];
  }

  getEnemy(): FighterMain {
    return this.fighters[1];
  }

  step(playerInput: InputSnapshot): void {
    this.fx.update();

    // Freeze gameplay during BVN BlackBack ultimate cut-in or hitstop
    if (this.fx.blackBack.active || this.fx.hitstopFrames > 0) {
      this.camera.update(this.fighters.map((f) => ({ x: f.x, y: f.y })));
      return;
    }

    // Slow-mo accumulator
    if (this.fx.slowFrames > 0) {
      this.slowAccum += this.fx.slowScale;
      if (this.slowAccum < 1) {
        this.camera.update(this.fighters.map((f) => ({ x: f.x, y: f.y })));
        return;
      }
      this.slowAccum -= 1;
    }

    const p1 = this.fighters[0];
    const p2 = this.fighters[1];

    p1.update(playerInput, this.fighters, this.bullets, this.fx);
    const aiInput = p2.computeAiInput(p1);
    p2.update(aiInput, this.fighters, this.bullets, this.fx);

    // Melee HitVO vs Hurtbox collision check
    for (const attacker of this.fighters) {
      const hitVO = attacker.getActiveHitVO();
      if (!hitVO) continue;
      for (const defender of this.fighters) {
        if (defender.team === attacker.team || !defender.isAlive) continue;
        if (attacker.moveHitSet.has(defender.id)) continue;
        if (rectsOverlap(hitVO.currentArea, defender.getBodyArea())) {
          attacker.moveHitSet.add(defender.id);
          defender.beHit(hitVO, attacker, this.fx);
        }
      }
    }

    // BVN Bullet update & collision
    for (let i = this.bullets.length - 1; i >= 0; i--) {
      const b = this.bullets[i];
      b.x += b.vx;
      b.life--;
      b.hitVO.currentArea = {
        x: b.x - b.w * 0.5,
        y: b.y - b.h * 0.5,
        w: b.w,
        h: b.h,
      };

      let consumed = false;
      const owner = this.fighters.find((f) => f.id === b.ownerId) ?? null;
      for (const defender of this.fighters) {
        if (defender.team === b.team || !defender.isAlive) continue;
        if (b.hitTargets.has(defender.id)) continue;
        if (rectsOverlap(b.hitVO.currentArea, defender.getBodyArea())) {
          b.hitTargets.add(defender.id);
          defender.beHit(b.hitVO, owner, this.fx);
          if (!b.pierce) {
            consumed = true;
            break;
          }
        }
      }

      if (consumed || b.life <= 0 || b.x < -100 || b.x > GameConfig.WORLD_WIDTH + 100) {
        this.bullets.splice(i, 1);
      }
    }

    // Check winner
    if (!this.winner) {
      if (!p2.isAlive) this.winner = `${p1.archetype.name} WIN!`;
      else if (!p1.isAlive) this.winner = `${p2.archetype.name} WIN!`;
    }

    this.camera.update(this.fighters.map((f) => ({ x: f.x, y: f.y })));
  }

  getHudSnapshot(): HudSnapshot {
    const p1 = this.fighters[0];
    const p2 = this.fighters[1];
    return {
      p1: {
        name: p1.archetype.name,
        hp: p1.hp,
        hpMax: p1.hpMax,
        qi: p1.qi,
        qiMax: p1.qiMax,
        energy: p1.energy,
        energyMax: p1.energyMax,
        energyOverLoad: p1.energyOverLoad,
        combo: p1.comboCount,
        stateLabel: FighterActionState[p1.actionState],
        isSteelBody: p1.isSteelBody,
      },
      p2: {
        name: p2.archetype.name,
        hp: p2.hp,
        hpMax: p2.hpMax,
        qi: p2.qi,
        qiMax: p2.qiMax,
        energy: p2.energy,
        energyMax: p2.energyMax,
        energyOverLoad: p2.energyOverLoad,
        combo: p2.comboCount,
        stateLabel: FighterActionState[p2.actionState],
        isSteelBody: p2.isSteelBody,
      },
      wave: this.wave,
      winner: this.winner,
    };
  }
}
