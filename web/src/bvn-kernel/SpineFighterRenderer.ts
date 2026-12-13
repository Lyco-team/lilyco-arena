import {
  AnimationState,
  AnimationStateData,
  AtlasAttachmentLoader,
  CanvasTexture,
  Physics,
  Skeleton,
  SkeletonData,
  SkeletonJson,
  SkeletonRenderer,
  TextureAtlas,
} from "@esotericsoftware/spine-canvas";
import { FighterMain } from "./FighterMain";
import { FighterActionState, FighterArchetype } from "./FighterState";

export interface LoadedSpineAsset {
  key: string;
  skeletonData: SkeletonData;
  animations: string[];
  recommendedScale: number;
}

export interface SpineFighterInstance {
  assetKey: string;
  skeleton: Skeleton;
  state: AnimationState;
  currentAnim: string;
  scale: number;
  offsetY: number;
  animMap: FighterArchetype["animMap"];
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = (e) => reject(new Error(`Failed to load Spine texture: ${src} (${String(e)})`));
    img.src = src;
  });
}

function buildSkeletonData(
  key: string,
  jsonObj: unknown,
  atlasText: string,
  texturesByName: Map<string, HTMLImageElement>
): LoadedSpineAsset {
  const atlas = new TextureAtlas(atlasText);
  for (const page of atlas.pages) {
    const matched =
      texturesByName.get(page.name) ??
      texturesByName.get(page.name.toLowerCase()) ??
      Array.from(texturesByName.values())[0];
    if (!matched) {
      throw new Error(`Missing PNG texture for Spine atlas page "${page.name}"`);
    }
    page.setTexture(new CanvasTexture(matched));
  }

  const loader = new AtlasAttachmentLoader(atlas);
  const skeletonJson = new SkeletonJson(loader);
  const skeletonData = skeletonJson.readSkeletonData(jsonObj as string);
  const animations = skeletonData.animations.map((a) => a.name);

  // Auto-normalize height to ~132px if custom Mod doesn't specify scale
  const rawHeight = skeletonData.height > 10 ? skeletonData.height : 400;
  const recommendedScale = Math.max(0.08, Math.min(0.85, 132 / rawHeight));

  return { key, skeletonData, animations, recommendedScale };
}

/** Infer logical BVN animation mapping for any user-dropped Spine model */
export function inferAnimMap(animations: string[]): FighterArchetype["animMap"] {
  const pick = (patterns: RegExp[], fallback: string): string => {
    for (const p of patterns) {
      const found = animations.find((a) => p.test(a));
      if (found) return found;
    }
    return animations[0] ?? fallback;
  };
  const idle = pick([/^idle$/i, /idle/i, /relax/i, /stand/i], "idle");
  const walk = pick([/^walk$/i, /move/i, /run/i], idle);
  const run = pick([/^run$/i, /move/i, /walk/i], walk);
  const jump = pick([/^jump$/i, /air/i, /fly/i], run);
  const fall = pick([/^fall$/i, /jump/i], jump);
  const crouch = pick([/crouch/i, /def/i, /aim/i, /sit/i], idle);
  const attack = pick([/^attack$/i, /attack/i, /shoot/i, /slash/i, /skill/i], run);
  const skill = pick([/skill/i, /shoot/i, /attack/i, /roar/i], attack);
  const ultimate = pick([/ultimate/i, /super/i, /skill_?3/i, /hover/i, /pose/i, /roar/i], skill);
  const hurt = pick([/hurt/i, /hit/i, /damage/i, /turn/i, /crouch/i], crouch);
  const death = pick([/death/i, /die/i, /down/i], hurt);

  return { idle, walk, run, jump, fall, crouch, attack, skill, ultimate, hurt, death };
}

export class SpineFighterRenderer {
  private assetCache = new Map<string, LoadedSpineAsset>();
  private loadingPromises = new Map<string, Promise<LoadedSpineAsset>>();
  private instances = new Map<string, SpineFighterInstance>();
  private renderer: SkeletonRenderer | null = null;
  private boundCtx: CanvasRenderingContext2D | null = null;

  async loadArchetypeAsset(archetype: FighterArchetype): Promise<LoadedSpineAsset> {
    const key = archetype.id;
    const cached = this.assetCache.get(key);
    if (cached) return cached;

    const existing = this.loadingPromises.get(key);
    if (existing) return existing;

    const promise = (async () => {
      const [jsonRes, atlasRes] = await Promise.all([
        fetch(`${archetype.spineBasePath}/${archetype.jsonFile}`),
        fetch(`${archetype.spineBasePath}/${archetype.atlasFile}`),
      ]);
      if (!jsonRes.ok) throw new Error(`HTTP ${jsonRes.status} loading ${archetype.jsonFile}`);
      if (!atlasRes.ok) throw new Error(`HTTP ${atlasRes.status} loading ${archetype.atlasFile}`);

      const jsonObj = await jsonRes.json();
      const atlasText = await atlasRes.text();

      // Extract image filenames referenced in atlas
      const pngNames = atlasText
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter((l) => /\.png$/i.test(l));
      const uniquePngs = Array.from(new Set(pngNames.length ? pngNames : [`${archetype.id}.png`]));

      const textures = new Map<string, HTMLImageElement>();
      await Promise.all(
        uniquePngs.map(async (pngName) => {
          const img = await loadImage(`${archetype.spineBasePath}/${pngName}`);
          textures.set(pngName, img);
          textures.set(pngName.toLowerCase(), img);
        })
      );

      const loaded = buildSkeletonData(key, jsonObj, atlasText, textures);
      this.assetCache.set(key, loaded);
      this.loadingPromises.delete(key);
      return loaded;
    })();

    this.loadingPromises.set(key, promise);
    return promise;
  }

  /** Load a user-dropped local Spine 4.2 Mod (.json + .atlas + .png) directly in browser */
  async loadCustomMod(
    modKey: string,
    jsonFile: File,
    atlasFile: File,
    pngFiles: File[]
  ): Promise<LoadedSpineAsset> {
    const [jsonText, atlasText] = await Promise.all([jsonFile.text(), atlasFile.text()]);
    const jsonObj = JSON.parse(jsonText);
    const textures = new Map<string, HTMLImageElement>();

    await Promise.all(
      pngFiles.map(async (f) => {
        const url = URL.createObjectURL(f);
        try {
          const img = await loadImage(url);
          textures.set(f.name, img);
          textures.set(f.name.toLowerCase(), img);
        } finally {
          URL.revokeObjectURL(url);
        }
      })
    );

    const loaded = buildSkeletonData(modKey, jsonObj, atlasText, textures);
    this.assetCache.set(modKey, loaded);
    // Clear existing P1 instance so it rebinds to the new custom Spine asset immediately
    this.instances.delete("p1");
    return loaded;
  }

  bindCustomModToFighter(fighterId: string, modKey: string): void {
    const asset = this.assetCache.get(modKey);
    if (!asset) return;
    const skeleton = new Skeleton(asset.skeletonData);
    skeleton.setToSetupPose();
    const stateData = new AnimationStateData(asset.skeletonData);
    stateData.defaultMix = 0.14;
    const state = new AnimationState(stateData);
    const animMap = inferAnimMap(asset.animations);
    state.setAnimation(0, animMap.idle, true);

    this.instances.set(fighterId, {
      assetKey: modKey,
      skeleton,
      state,
      currentAnim: animMap.idle,
      scale: asset.recommendedScale,
      offsetY: 0,
      animMap,
    });
  }

  private ensureInstance(fighter: FighterMain, customKey?: string | null): SpineFighterInstance | null {
    const existing = this.instances.get(fighter.id);
    const desiredKey = customKey ?? fighter.archetype.id;
    if (existing && existing.assetKey === desiredKey) {
      return existing;
    }

    const asset = this.assetCache.get(desiredKey);
    if (!asset) return null;

    const skeleton = new Skeleton(asset.skeletonData);
    skeleton.setToSetupPose();
    const stateData = new AnimationStateData(asset.skeletonData);
    stateData.defaultMix = 0.14;
    const state = new AnimationState(stateData);
    const animMap =
      desiredKey === fighter.archetype.id
        ? fighter.archetype.animMap
        : inferAnimMap(asset.animations);
    const scale =
      desiredKey === fighter.archetype.id ? fighter.archetype.spineScale : asset.recommendedScale;

    if (asset.skeletonData.findAnimation(animMap.idle)) {
      state.setAnimation(0, animMap.idle, true);
    }

    const inst: SpineFighterInstance = {
      assetKey: desiredKey,
      skeleton,
      state,
      currentAnim: animMap.idle,
      scale,
      offsetY: fighter.archetype.spineOffsetY,
      animMap,
    };
    this.instances.set(fighter.id, inst);
    return inst;
  }

  private resolveDesiredAnim(
    fighter: FighterMain,
    inst: SpineFighterInstance
  ): { anim: string; loop: boolean; timeScale: number } {
    const m = inst.animMap;
    switch (fighter.actionState) {
      case FighterActionState.DEAD:
        return { anim: m.death, loop: false, timeScale: 1.0 };
      case FighterActionState.HURT_ING:
      case FighterActionState.HURT_FLYING:
      case FighterActionState.HURT_DOWN:
      case FighterActionState.BREAK_DEF:
        return { anim: m.hurt, loop: true, timeScale: 1.1 };
      case FighterActionState.DEFENSE_ING:
      case FighterActionState.DEFENSE_HIT:
        return { anim: m.crouch, loop: true, timeScale: 1.0 };
      case FighterActionState.BISHA_ING:
      case FighterActionState.BISHA_SUPER_ING:
        return { anim: m.ultimate, loop: false, timeScale: 1.4 };
      case FighterActionState.SKILL_ING:
        return { anim: m.skill, loop: false, timeScale: 1.5 };
      case FighterActionState.ATTACK_ING:
        return { anim: m.attack, loop: false, timeScale: 1.8 };
      case FighterActionState.DASH:
        return { anim: m.run, loop: true, timeScale: 2.2 };
      case FighterActionState.JUMP:
        return { anim: m.jump, loop: false, timeScale: 1.1 };
      case FighterActionState.FALL:
        return { anim: m.fall, loop: true, timeScale: 1.0 };
      case FighterActionState.MOVE:
        return { anim: m.run, loop: true, timeScale: 1.2 };
      default:
        return { anim: m.idle, loop: true, timeScale: 1.0 };
    }
  }

  renderFighter(
    ctx: CanvasRenderingContext2D,
    fighter: FighterMain,
    dt: number,
    debugBoxes: boolean,
    customKey?: string | null
  ): void {
    if (!this.renderer || this.boundCtx !== ctx) {
      this.renderer = new SkeletonRenderer(ctx);
      this.renderer.triangleRendering = true;
      this.boundCtx = ctx;
    }
    this.renderer.debugRendering = debugBoxes;

    const inst = this.ensureInstance(fighter, customKey);

    // Ground shadow
    ctx.save();
    ctx.fillStyle = "rgba(2, 6, 23, 0.48)";
    ctx.beginPath();
    ctx.ellipse(fighter.x, fighter.y + 2, 34, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Super steel body / guard aura ring
    if (fighter.isSteelBody) {
      ctx.save();
      ctx.strokeStyle = "#fde047";
      ctx.shadowColor = "#f59e0b";
      ctx.shadowBlur = 18;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(fighter.x, fighter.y - 54, 42, 64, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    } else if (
      fighter.actionState === FighterActionState.DEFENSE_ING ||
      fighter.actionState === FighterActionState.DEFENSE_HIT
    ) {
      ctx.save();
      ctx.strokeStyle = "#38bdf8";
      ctx.fillStyle = "rgba(56, 189, 248, 0.14)";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(fighter.x + fighter.direct * 16, fighter.y - 54, 52, -Math.PI * 0.45, Math.PI * 0.45, fighter.direct < 0);
      ctx.stroke();
      ctx.fill();
      ctx.restore();
    }

    if (inst) {
      const { anim, loop, timeScale } = this.resolveDesiredAnim(fighter, inst);
      if (inst.currentAnim !== anim && inst.skeleton.data.findAnimation(anim)) {
        inst.state.setAnimation(0, anim, loop);
        inst.currentAnim = anim;
      }
      inst.state.timeScale = timeScale;
      inst.state.update(dt);
      inst.state.apply(inst.skeleton);
      inst.skeleton.updateWorldTransform(Physics.update);

      ctx.save();
      if (fighter.invincibleFrames > 0 && Math.floor(fighter.invincibleFrames / 3) % 2 === 0) {
        ctx.globalAlpha = 0.58;
      }
      ctx.translate(fighter.x, fighter.y + inst.offsetY);
      // Knockback tilt on HURT_FLYING / HURT_DOWN
      if (fighter.actionState === FighterActionState.HURT_DOWN || !fighter.isAlive) {
        ctx.rotate(-fighter.direct * 1.15);
        ctx.translate(0, 20);
      } else if (fighter.actionState === FighterActionState.HURT_FLYING) {
        ctx.rotate(-fighter.direct * 0.45);
      }
      // Spine Y-up -> Canvas Y-down
      ctx.scale(fighter.direct * inst.scale, -inst.scale);
      if (fighter.hitFlashFrames > 0) {
        ctx.filter = "brightness(2.2) saturate(0.4)";
      }
      this.renderer.draw(inst.skeleton);
      ctx.restore();
    }

    // Player / Enemy indicator tag above head
    ctx.save();
    ctx.font = "800 11px system-ui, sans-serif";
    ctx.textAlign = "center";
    const tag = fighter.isPlayer ? "P1" : "CPU";
    const tagColor = fighter.isPlayer ? "#38bdf8" : "#fb7185";
    ctx.fillStyle = "rgba(15, 23, 42, 0.85)";
    ctx.fillRect(fighter.x - 18, fighter.y - 134, 36, 16);
    ctx.strokeStyle = tagColor;
    ctx.lineWidth = 1.2;
    ctx.strokeRect(fighter.x - 18, fighter.y - 134, 36, 16);
    ctx.fillStyle = tagColor;
    ctx.fillText(tag, fighter.x, fighter.y - 122);
    ctx.restore();

    // F1 Debug Overlay: BVN Hurtbox (green) & HitVO (red)
    if (debugBoxes) {
      const body = fighter.getBodyArea();
      ctx.save();
      ctx.strokeStyle = "#22c55e";
      ctx.fillStyle = "rgba(34, 197, 94, 0.15)";
      ctx.lineWidth = 1.5;
      ctx.fillRect(body.x, body.y, body.w, body.h);
      ctx.strokeRect(body.x, body.y, body.w, body.h);

      const hitVO = fighter.getActiveHitVO();
      if (hitVO) {
        const h = hitVO.currentArea;
        ctx.strokeStyle = "#ef4444";
        ctx.fillStyle = "rgba(239, 68, 68, 0.28)";
        ctx.fillRect(h.x, h.y, h.w, h.h);
        ctx.strokeRect(h.x, h.y, h.w, h.h);
      }
      ctx.restore();
    }
  }
}
