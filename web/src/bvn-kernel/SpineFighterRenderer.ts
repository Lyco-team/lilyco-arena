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

/** Global Spine 3.8 UMD runtime loaded from /vendor/spine-canvas-3.8.js */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Spine38Global = any;

function getSpine38(): Spine38Global | null {
  if (typeof window === "undefined") return null;
  return (window as unknown as { spine?: Spine38Global }).spine ?? null;
}

export interface LoadedSpineAsset {
  key: string;
  runtime: "4.2" | "3.8";
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  skeletonData: SkeletonData | any;
  animations: string[];
  recommendedScale: number;
}

export interface SpineFighterInstance {
  assetKey: string;
  runtime: "4.2" | "3.8";
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  skeleton: Skeleton | any;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  state: AnimationState | any;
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

function buildSkeletonData42(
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
      throw new Error(`Missing PNG texture for Spine 4.2 atlas page "${page.name}"`);
    }
    page.setTexture(new CanvasTexture(matched));
  }

  const loader = new AtlasAttachmentLoader(atlas);
  const skeletonJson = new SkeletonJson(loader);
  const skeletonData = skeletonJson.readSkeletonData(jsonObj as string);
  const animations = skeletonData.animations.map((a) => a.name);

  const rawHeight = skeletonData.height > 10 ? skeletonData.height : 400;
  const recommendedScale = Math.max(0.08, Math.min(0.85, 132 / rawHeight));

  return { key, runtime: "4.2", skeletonData, animations, recommendedScale };
}

function buildSkeletonData38(
  key: string,
  skelDataOrJson: Uint8Array | unknown,
  isBinary: boolean,
  atlasText: string,
  texturesByName: Map<string, HTMLImageElement>
): LoadedSpineAsset {
  const s38 = getSpine38();
  if (!s38) {
    throw new Error("Spine 3.8 runtime (/vendor/spine-canvas-3.8.js) is not loaded");
  }

  const atlas = new s38.TextureAtlas(atlasText, (path: string) => {
    const matched =
      texturesByName.get(path) ??
      texturesByName.get(path.toLowerCase()) ??
      Array.from(texturesByName.values())[0];
    if (!matched) {
      throw new Error(`Missing PNG texture for Spine 3.8 atlas page "${path}"`);
    }
    return new s38.canvas.CanvasTexture(matched);
  });

  const loader = new s38.AtlasAttachmentLoader(atlas);
  const skeletonData = isBinary
    ? new s38.SkeletonBinary(loader).readSkeletonData(skelDataOrJson as Uint8Array)
    : new s38.SkeletonJson(loader).readSkeletonData(skelDataOrJson);

  const animations: string[] = skeletonData.animations.map((a: { name: string }) => a.name);
  // Arknights battle chibis share a uniform ~300px character scale even when a giant summon/sword inflates bounds
  const isArknightsBattle = animations.includes("Idle") && animations.includes("Attack");
  const rawHeight = skeletonData.height > 20 ? skeletonData.height : 320;
  const recommendedScale = isArknightsBattle
    ? 0.4
    : Math.max(0.22, Math.min(0.65, 146 / rawHeight));

  return { key, runtime: "3.8", skeletonData, animations, recommendedScale };
}

/** Infer logical BVN animation mapping for ANY Spine 4.2 or Arknights Spine 3.8 model */
export function inferAnimMap(animations: string[]): FighterArchetype["animMap"] {
  const pick = (patterns: RegExp[], fallback: string): string => {
    for (const p of patterns) {
      const found = animations.find((a) => p.test(a));
      if (found) return found;
    }
    return animations[0] ?? fallback;
  };
  const idle = pick([/^idle$/i, /idle/i, /relax/i, /^default$/i, /stand/i], "Idle");
  const walk = pick([/^move$/i, /^walk$/i, /run/i, /move/i], idle);
  const run = pick([/^run$/i, /^move$/i, /move/i, /walk/i], walk);
  const jump = pick([/^jump$/i, /^start$/i, /air/i, /fly/i], run);
  const fall = pick([/^fall$/i, /^jump$/i, /^start$/i], jump);
  const crouch = pick([/crouch/i, /def/i, /sit/i, /aim/i], idle);
  const attack = pick([/^attack$/i, /attack_?1/i, /attack/i, /shoot/i, /slash/i], run);
  const skill = pick([/^skill$/i, /skill_?2/i, /skill_?1/i, /skill/i, /attack/i], attack);
  const ultimate = pick([/skill_?3/i, /skill_?2/i, /skill/i, /ultimate/i, /roar/i, /pose/i], skill);
  const hurt = pick([/hurt/i, /hit/i, /damage/i, /die/i, /crouch/i], crouch);
  const death = pick([/^die$/i, /death/i, /die/i, /down/i], hurt);

  return { idle, walk, run, jump, fall, crouch, attack, skill, ultimate, hurt, death };
}

export class SpineFighterRenderer {
  private assetCache = new Map<string, LoadedSpineAsset>();
  private loadingPromises = new Map<string, Promise<LoadedSpineAsset>>();
  private instances = new Map<string, SpineFighterInstance>();
  private renderer42: SkeletonRenderer | null = null;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private renderer38: any = null;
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

      const loaded = buildSkeletonData42(key, jsonObj, atlasText, textures);
      this.assetCache.set(key, loaded);
      this.loadingPromises.delete(key);
      return loaded;
    })();

    this.loadingPromises.set(key, promise);
    return promise;
  }

  /** Load a local Arknights Spine 3.8 binary .skel model from /local-mods/<stem>/ */
  async loadLocalArknightsUrl(
    modKey: string,
    basePath: string,
    stem: string
  ): Promise<LoadedSpineAsset> {
    const cached = this.assetCache.get(modKey);
    if (cached) return cached;

    const [skelRes, atlasRes] = await Promise.all([
      fetch(`${basePath}/${stem}.skel`),
      fetch(`${basePath}/${stem}.atlas`),
    ]);
    if (!skelRes.ok) throw new Error(`HTTP ${skelRes.status} loading ${stem}.skel`);
    if (!atlasRes.ok) throw new Error(`HTTP ${atlasRes.status} loading ${stem}.atlas`);

    const skelBuf = new Uint8Array(await skelRes.arrayBuffer());
    const atlasText = await atlasRes.text();

    const pngNames = atlasText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => /\.png$/i.test(l));
    const uniquePngs = Array.from(new Set(pngNames.length ? pngNames : [`${stem}.png`]));

    const textures = new Map<string, HTMLImageElement>();
    await Promise.all(
      uniquePngs.map(async (pngName) => {
        const img = await loadImage(`${basePath}/${pngName}`);
        textures.set(pngName, img);
        textures.set(pngName.toLowerCase(), img);
      })
    );

    const loaded = buildSkeletonData38(modKey, skelBuf, true, atlasText, textures);
    this.assetCache.set(modKey, loaded);
    return loaded;
  }

  /** Load ANY user-dropped local Spine 4.2 (.json) or Spine 3.8 (.skel / .json) Mod */
  async loadCustomMod(
    modKey: string,
    skelOrJsonFile: File,
    atlasFile: File,
    pngFiles: File[]
  ): Promise<LoadedSpineAsset> {
    const atlasText = await atlasFile.text();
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

    const isBinarySkel = /\.skel(\.bytes)?$/i.test(skelOrJsonFile.name);
    let loaded: LoadedSpineAsset;

    if (isBinarySkel) {
      const buf = new Uint8Array(await skelOrJsonFile.arrayBuffer());
      loaded = buildSkeletonData38(modKey, buf, true, atlasText, textures);
    } else {
      const jsonObj = JSON.parse(await skelOrJsonFile.text());
      const ver = String(jsonObj?.skeleton?.spine ?? "4.2");
      if (ver.startsWith("3.")) {
        loaded = buildSkeletonData38(modKey, jsonObj, false, atlasText, textures);
      } else {
        loaded = buildSkeletonData42(modKey, jsonObj, atlasText, textures);
      }
    }

    this.assetCache.set(modKey, loaded);
    this.instances.delete("p1");
    return loaded;
  }

  bindCustomModToFighter(fighterId: string, modKey: string): void {
    const asset = this.assetCache.get(modKey);
    if (!asset) return;
    this.instances.delete(fighterId);
    const animMap = inferAnimMap(asset.animations);

    if (asset.runtime === "3.8") {
      const s38 = getSpine38();
      const skeleton = new s38.Skeleton(asset.skeletonData);
      skeleton.setToSetupPose();
      const stateData = new s38.AnimationStateData(asset.skeletonData);
      stateData.defaultMix = 0.12;
      const state = new s38.AnimationState(stateData);
      if (asset.skeletonData.findAnimation(animMap.idle)) {
        state.setAnimation(0, animMap.idle, true);
      }
      this.instances.set(fighterId, {
        assetKey: modKey,
        runtime: "3.8",
        skeleton,
        state,
        currentAnim: animMap.idle,
        scale: asset.recommendedScale,
        offsetY: 0,
        animMap,
      });
    } else {
      const skeleton = new Skeleton(asset.skeletonData);
      skeleton.setToSetupPose();
      const stateData = new AnimationStateData(asset.skeletonData);
      stateData.defaultMix = 0.14;
      const state = new AnimationState(stateData);
      if (asset.skeletonData.findAnimation(animMap.idle)) {
        state.setAnimation(0, animMap.idle, true);
      }
      this.instances.set(fighterId, {
        assetKey: modKey,
        runtime: "4.2",
        skeleton,
        state,
        currentAnim: animMap.idle,
        scale: asset.recommendedScale,
        offsetY: 0,
        animMap,
      });
    }
  }

  private ensureInstance(fighter: FighterMain, customKey?: string | null): SpineFighterInstance | null {
    const existing = this.instances.get(fighter.id);
    const desiredKey = customKey ?? fighter.archetype.id;
    if (existing && existing.assetKey === desiredKey) {
      return existing;
    }

    const asset = this.assetCache.get(desiredKey);
    if (!asset) return null;

    if (asset.runtime === "3.8") {
      this.bindCustomModToFighter(fighter.id, desiredKey);
      return this.instances.get(fighter.id) ?? null;
    }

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
      runtime: "4.2",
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
        return { anim: m.attack, loop: false, timeScale: 1.9 };
      case FighterActionState.DASH:
        return { anim: m.run, loop: true, timeScale: 2.3 };
      case FighterActionState.JUMP:
        return { anim: m.jump, loop: false, timeScale: 1.1 };
      case FighterActionState.FALL:
        return { anim: m.fall, loop: true, timeScale: 1.0 };
      case FighterActionState.MOVE:
        return { anim: m.run, loop: true, timeScale: 1.25 };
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
    if (!this.renderer42 || this.boundCtx !== ctx) {
      this.renderer42 = new SkeletonRenderer(ctx);
      this.renderer42.triangleRendering = true;
      const s38 = getSpine38();
      if (s38) {
        this.renderer38 = new s38.canvas.SkeletonRenderer(ctx);
        this.renderer38.triangleRendering = true;
      }
      this.boundCtx = ctx;
    }
    this.renderer42.debugRendering = debugBoxes;
    if (this.renderer38) this.renderer38.debugRendering = debugBoxes;

    const inst = this.ensureInstance(fighter, customKey);

    // Ground shadow
    ctx.save();
    ctx.fillStyle = "rgba(2, 6, 23, 0.48)";
    ctx.beginPath();
    ctx.ellipse(fighter.x, fighter.y + 2, 34, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Super steel body / guard shield aura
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
      ctx.arc(
        fighter.x + fighter.direct * 16,
        fighter.y - 54,
        52,
        -Math.PI * 0.45,
        Math.PI * 0.45,
        fighter.direct < 0
      );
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
      if (inst.runtime === "3.8") {
        inst.skeleton.updateWorldTransform();
      } else {
        inst.skeleton.updateWorldTransform(Physics.update);
      }

      // Alice-in-Cradle dynamic squash-and-stretch + hitstop victim vibration + attack startup/lunge
      let squashX = 1.0;
      let squashY = 1.0;
      let leanRad = 0;
      let vibrateX = 0;

      if (fighter.hitFlashFrames > 0) {
        squashX = 0.82;
        squashY = 1.18;
        leanRad = -fighter.direct * 0.2;
        // High-frequency horizontal hitstop vibration!
        vibrateX = (Math.random() - 0.5) * 11;
      } else if (fighter.actionState === FighterActionState.ATTACK_ING && fighter.currentMove) {
        if (fighter.moveFrame < fighter.currentMove.activeStart) {
          // Anticipation coil pullback
          squashX = 0.92;
          squashY = 1.06;
          leanRad = -fighter.direct * 0.12;
        } else {
          // Explosive strike lunge follow-through
          squashX = 1.15;
          squashY = 0.91;
          leanRad = fighter.direct * 0.16;
        }
      } else if (fighter.actionState === FighterActionState.DASH) {
        squashX = 1.18;
        squashY = 0.86;
        leanRad = fighter.direct * 0.2;
      } else if (fighter.actionState === FighterActionState.JUMP && fighter.vy < -6) {
        squashX = 0.89;
        squashY = 1.14;
      }

      ctx.save();
      if (fighter.invincibleFrames > 0 && Math.floor(fighter.invincibleFrames / 3) % 2 === 0) {
        ctx.globalAlpha = 0.58;
      }
      ctx.translate(fighter.x + vibrateX, fighter.y + inst.offsetY);
      if (fighter.actionState === FighterActionState.HURT_DOWN || !fighter.isAlive) {
        ctx.rotate(-fighter.direct * 1.15);
        ctx.translate(0, 20);
      } else if (fighter.actionState === FighterActionState.HURT_FLYING) {
        ctx.rotate(-fighter.direct * 0.45);
      } else if (leanRad !== 0) {
        ctx.rotate(leanRad);
      }

      ctx.scale(fighter.direct * inst.scale * squashX, -inst.scale * squashY);
      if (fighter.hitFlashFrames > 0) {
        ctx.filter = "brightness(2.6) saturate(0.25)";
      }

      if (inst.runtime === "3.8" && this.renderer38) {
        this.renderer38.draw(inst.skeleton);
      } else {
        this.renderer42.draw(inst.skeleton);
      }
      ctx.restore();
    }

    // Tag above head
    ctx.save();
    ctx.font = "800 11px system-ui, sans-serif";
    ctx.textAlign = "center";
    const tag = fighter.isPlayer ? "P1" : fighter.isBoss ? "BOSS" : "CPU";
    const tagColor = fighter.isPlayer ? "#38bdf8" : fighter.isBoss ? "#f59e0b" : "#fb7185";
    ctx.fillStyle = "rgba(15, 23, 42, 0.85)";
    ctx.fillRect(fighter.x - 20, fighter.y - 134, 40, 16);
    ctx.strokeStyle = tagColor;
    ctx.lineWidth = 1.2;
    ctx.strokeRect(fighter.x - 20, fighter.y - 134, 40, 16);
    ctx.fillStyle = tagColor;
    ctx.fillText(tag, fighter.x, fighter.y - 122);
    ctx.restore();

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

  /** Lightweight Spine 3.8/4.2 character renderer for the 2D Minecraft Open World & Home */
  renderSandboxActor(
    ctx: CanvasRenderingContext2D,
    actorId: string,
    assetKey: string,
    x: number,
    y: number,
    direct: 1 | -1,
    role: "idle" | "walk" | "jump" | "attack",
    dt: number,
    label?: string
  ): void {
    if (!this.renderer42 || this.boundCtx !== ctx) {
      this.renderer42 = new SkeletonRenderer(ctx);
      this.renderer42.triangleRendering = true;
      const s38 = getSpine38();
      if (s38) {
        this.renderer38 = new s38.canvas.SkeletonRenderer(ctx);
        this.renderer38.triangleRendering = true;
      }
      this.boundCtx = ctx;
    }

    let inst = this.instances.get(actorId);
    if (!inst || inst.assetKey !== assetKey) {
      if (this.assetCache.has(assetKey)) {
        this.bindCustomModToFighter(actorId, assetKey);
        inst = this.instances.get(actorId);
      }
    }

    // Soft ground shadow
    ctx.save();
    ctx.fillStyle = "rgba(2, 6, 23, 0.38)";
    ctx.beginPath();
    ctx.ellipse(x, y + 2, 22, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    if (inst) {
      const m = inst.animMap;
      const desired =
        role === "attack"
          ? m.attack
          : role === "jump"
            ? m.jump
            : role === "walk"
              ? m.walk
              : m.idle;
      const loop = role !== "attack";
      if (inst.currentAnim !== desired && inst.skeleton.data.findAnimation(desired)) {
        inst.state.setAnimation(0, desired, loop);
        inst.currentAnim = desired;
      }
      inst.state.timeScale = role === "attack" ? 1.8 : 1.05;
      inst.state.update(dt);
      inst.state.apply(inst.skeleton);
      if (inst.runtime === "3.8") {
        inst.skeleton.updateWorldTransform();
      } else {
        inst.skeleton.updateWorldTransform(Physics.update);
      }

      const scale = inst.scale * 0.72;
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(direct * scale, -scale);
      if (inst.runtime === "3.8" && this.renderer38) {
        this.renderer38.draw(inst.skeleton);
      } else {
        this.renderer42.draw(inst.skeleton);
      }
      ctx.restore();
    }

    if (label) {
      ctx.save();
      ctx.font = "700 11px system-ui, sans-serif";
      ctx.textAlign = "center";
      const tw = ctx.measureText(label).width + 12;
      ctx.fillStyle = "rgba(15, 23, 42, 0.82)";
      ctx.fillRect(x - tw * 0.5, y - 94, tw, 17);
      ctx.fillStyle = "#e2e8f0";
      ctx.fillText(label, x, y - 82);
      ctx.restore();
    }
  }
}
