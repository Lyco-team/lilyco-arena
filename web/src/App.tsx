import { useState } from "react";
import { Flame, Swords, Users } from "lucide-react";
import { ArenaCanvas, type HudSnapshot } from "./engine/ArenaCanvas";
import {
  BUILTIN_CHARACTERS,
  type CharacterPack,
  type UiThemeSkin,
} from "./engine/CharacterPack";
import { UgcMarketDrawer } from "./components/UgcMarketDrawer";

export function App() {
  const [characters, setCharacters] = useState<CharacterPack[]>(BUILTIN_CHARACTERS);
  const [activeChar, setActiveChar] = useState<CharacterPack>(BUILTIN_CHARACTERS[0]);
  const [themeId, setThemeId] = useState<UiThemeSkin["id"]>("iris-night");
  const [hud, setHud] = useState<HudSnapshot>({
    level: 1,
    exp: 0,
    gold: 0,
    kills: 0,
    chakra: 50,
    combo: 0,
  });

  function dispatchAction(action: "slash" | "ult" | "assist" | "jump") {
    window.dispatchEvent(new CustomEvent("arena-action", { detail: action }));
  }

  return (
    <div data-arena-skin={themeId} className="min-h-screen bg-[var(--arena-bg)] text-[var(--arena-ink)]">
      <div className="mx-auto flex max-w-6xl flex-col gap-4 p-4">
        {/* Top Bar */}
        <header className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--arena-stroke)] bg-[var(--arena-panel)] px-4 py-3">
          <div>
            <h1 className="flex items-center gap-2 text-lg font-black tracking-tight">
              <Swords className="h-5 w-5 text-[var(--arena-gold)]" />
              Lilyco Arena · 冒险王×BVN 开源格斗 & UGC 创作平台
            </h1>
            <p className="text-xs text-[var(--arena-muted)]">
              A/D 移动 · Space 二段跳 · Shift 瞬步 · J/左键 三连斩 · U/Q 查克拉奥义 · I/E 援助突袭
            </p>
          </div>
          <div className="flex items-center gap-2 text-xs">
            <span className="rounded-full bg-white/10 px-3 py-1 font-mono font-bold text-[var(--arena-gold)]">
              当前角色：{activeChar.name}
            </span>
          </div>
        </header>

        {/* Main Workspace */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          {/* Left: Playable 60fps BVN x MapleStory Arena */}
          <section className="flex flex-col gap-3 lg:col-span-8">
            <div className="overflow-hidden rounded-2xl border border-[var(--arena-stroke)] bg-[#0d1220] shadow-2xl">
              <ArenaCanvas character={activeChar} onHudUpdate={setHud} />

              {/* HUD & Quick Skill Trigger Bar */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--arena-stroke)] bg-black/45 px-4 py-2.5 text-xs">
                <div className="flex flex-wrap items-center gap-2 font-mono">
                  <span className="rounded-full bg-teal-500/20 px-2.5 py-0.5 font-bold text-teal-300">
                    LV.{hud.level} ({hud.exp}/{hud.level * 100})
                  </span>
                  <span className="rounded-full bg-amber-500/20 px-2.5 py-0.5 font-bold text-amber-300">
                    GOLD {hud.gold}
                  </span>
                  <span className="rounded-full bg-rose-500/20 px-2.5 py-0.5 font-bold text-rose-300">
                    查克拉 {hud.chakra}/100
                  </span>
                  <span className="rounded-full bg-white/10 px-2.5 py-0.5 font-bold">
                    KILLS {hud.kills}
                  </span>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => dispatchAction("slash")}
                    className="cursor-pointer rounded-full bg-white/15 px-3 py-1 font-bold hover:bg-white/25"
                  >
                    斩击 (J)
                  </button>
                  <button
                    type="button"
                    onClick={() => dispatchAction("ult")}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-full bg-amber-500 px-3 py-1 font-bold text-black hover:bg-amber-400"
                  >
                    <Flame className="h-3.5 w-3.5" />
                    奥义 (U)
                  </button>
                  <button
                    type="button"
                    onClick={() => dispatchAction("assist")}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-full bg-teal-500 px-3 py-1 font-bold text-black hover:bg-teal-400"
                  >
                    <Users className="h-3.5 w-3.5" />
                    援助 (I)
                  </button>
                </div>
              </div>
            </div>
          </section>

          {/* Right: UGC Skin Market, UI Theme Switcher, Spine Mod Loader & Review Queue */}
          <aside className="lg:col-span-4">
            <UgcMarketDrawer
              characters={characters}
              activeCharId={activeChar.id}
              activeThemeId={themeId}
              onSelectCharacter={setActiveChar}
              onSelectTheme={setThemeId}
              onAddCharacter={(pack) => setCharacters((prev) => [...prev, pack])}
              onApproveCharacter={(id) =>
                setCharacters((prev) =>
                  prev.map((c) =>
                    c.id === id ? { ...c, reviewStatus: "approved", title: "已审核上架 · 85% 分成" } : c,
                  ),
                )
              }
            />
          </aside>
        </div>
      </div>
    </div>
  );
}
