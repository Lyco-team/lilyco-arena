import { useState } from "react";
import { CheckCircle2, Palette, ShieldCheck, Sparkles, Upload } from "lucide-react";
import { MetallicPassCard, RadialFillButton } from "@lyco-team/lilyco-ui";
import {
  UI_THEME_SKINS,
  type CharacterPack,
  type UiThemeSkin,
} from "../engine/CharacterPack";

export interface UgcMarketDrawerProps {
  characters: CharacterPack[];
  activeCharId: string;
  activeThemeId: UiThemeSkin["id"];
  onSelectCharacter: (pack: CharacterPack) => void;
  onSelectTheme: (id: UiThemeSkin["id"]) => void;
  onAddCharacter: (pack: CharacterPack) => void;
  onApproveCharacter: (id: string) => void;
}

type TabId = "skins" | "themes" | "spine-mod" | "review";

export function UgcMarketDrawer({
  characters,
  activeCharId,
  activeThemeId,
  onSelectCharacter,
  onSelectTheme,
  onAddCharacter,
  onApproveCharacter,
}: UgcMarketDrawerProps) {
  const [tab, setTab] = useState<TabId>("skins");
  const [subName, setSubName] = useState("");
  const [subAuthor, setSubAuthor] = useState("@player_creator");
  const [subPrice, setSubPrice] = useState("15");
  const [subColor, setSubColor] = useState("#4aa9a4");
  const [modName, setModName] = useState("本地自定义小人");
  const [modStatus, setModStatus] = useState("");

  function handleLocalSpriteUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.name.endsWith(".json")) {
      const pack: CharacterPack = {
        id: `local-spine-${Date.now()}`,
        name: modName || file.name.replace(/\.json$/i, ""),
        title: `本地 Spine 骨架 (${file.name}) · 仅本地加载`,
        author: "Local Mod",
        licenseZone: "fan-free-local-only",
        reviewStatus: "approved",
        priceCny: 0,
        spineFileName: file.name,
        palette: { body: "#e8eefc", cape: "#4aa9a4", slash: "#8fcdda", aura: "#4aa9a4" },
        stats: { speed: 6.0, reach: 84, ultName: "Spine 定制奥义", assistName: "本地援助" },
      };
      onAddCharacter(pack);
      onSelectCharacter(pack);
      setModStatus(`已载入本地 Spine 骨架：${file.name}（可对接 lilyco-spine 渲染）`);
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || "");
      const pack: CharacterPack = {
        id: `local-mod-${Date.now()}`,
        name: modName || file.name.replace(/\.[^.]+$/, ""),
        title: "本地自定义小人贴图 · 纯客户端非商用加载",
        author: "Local Mod",
        licenseZone: "fan-free-local-only",
        reviewStatus: "approved",
        priceCny: 0,
        spriteDataUrl: dataUrl,
        palette: { body: "#faf7d9", cape: "#c45c66", slash: "#f2c047", aura: "#4aa9a4" },
        stats: { speed: 6.1, reach: 86, ultName: "自定义小人奥义", assistName: "伙伴突袭" },
      };
      onAddCharacter(pack);
      onSelectCharacter(pack);
      setModStatus(`已直接替换游戏内主角小人：${file.name}`);
    };
    reader.readAsDataURL(file);
  }

  function handleCreatorSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!subName.trim()) return;
    const pack: CharacterPack = {
      id: `ugc-${Date.now()}`,
      name: subName.trim(),
      title: "创作者原创投稿 · 待审核",
      author: subAuthor.trim() || "@creator",
      licenseZone: "original-paid",
      reviewStatus: "pending",
      priceCny: Math.max(0, Number(subPrice) || 0),
      palette: {
        body: "#faf7d9",
        cape: subColor,
        slash: subColor,
        aura: subColor,
      },
      stats: {
        speed: 6.0,
        reach: 82,
        ultName: `${subName.trim()}·终结斩`,
        assistName: "原创支援",
      },
    };
    onAddCharacter(pack);
    setSubName("");
  }

  const approvedChars = characters.filter((c) => c.reviewStatus === "approved");
  const pendingChars = characters.filter((c) => c.reviewStatus === "pending");

  return (
    <div className="flex flex-col gap-3">
      {/* Mode switcher */}
      <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-[var(--arena-stroke)] bg-[var(--arena-panel)] p-1.5 text-xs">
        {(
          [
            { id: "skins", label: "角色皮肤市场" },
            { id: "themes", label: "UI 主题皮肤" },
            { id: "spine-mod", label: "本地 Spine/小人" },
            { id: "review", label: `投稿与审核 (${pendingChars.length})` },
          ] as const
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={`min-h-8 cursor-pointer rounded-lg px-2 font-semibold transition ${
              tab === item.id
                ? "bg-[var(--arena-accent)] text-[#0f172a]"
                : "text-[var(--arena-muted)] hover:bg-white/5 hover:text-[var(--arena-ink)]"
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* Tab 1: Paid Original & Free Character Skins */}
      {tab === "skins" && (
        <div className="space-y-2.5">
          {approvedChars.map((c) => {
            const active = c.id === activeCharId;
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => onSelectCharacter(c)}
                className={`flex w-full cursor-pointer items-center justify-between rounded-xl border p-3 text-left transition ${
                  active
                    ? "border-[var(--arena-gold)] bg-white/10"
                    : "border-[var(--arena-stroke)] bg-[var(--arena-panel)] hover:border-white/30"
                }`}
              >
                <div className="flex items-center gap-3">
                  <span
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-white/20"
                    style={{ backgroundColor: c.palette.cape }}
                  >
                    {c.spriteDataUrl ? (
                      <img src={c.spriteDataUrl} alt={c.name} className="h-8 w-8 object-contain" />
                    ) : (
                      <Sparkles className="h-4 w-4 text-white" />
                    )}
                  </span>
                  <div>
                    <div className="text-sm font-bold">{c.name}</div>
                    <div className="text-[11px] text-[var(--arena-muted)]">
                      {c.author} · 奥义：{c.stats.ultName}
                    </div>
                  </div>
                </div>
                <span className="rounded-full bg-black/30 px-2.5 py-0.5 font-mono text-xs font-bold text-[var(--arena-gold)]">
                  {c.priceCny > 0 ? `¥${c.priceCny}` : "免费"}
                </span>
              </button>
            );
          })}

          <div className="pt-1">
            <MetallicPassCard
              tier="gold"
              compact
              brandMonogram="LA"
              title="创作者全皮肤通行证"
              holder="85% 收益归原创作者"
              cardNo="ARENA-2026-UGC"
              expiresText="¥28 / 季"
              quotaText="全皮肤通用"
              actionLabel="体验战令"
              onClick={() => onSelectCharacter(approvedChars[approvedChars.length - 1])}
            />
          </div>
        </div>
      )}

      {/* Tab 2: Hot-swappable Client UI Theme Skins */}
      {tab === "themes" && (
        <div className="space-y-2 rounded-xl border border-[var(--arena-stroke)] bg-[var(--arena-panel)] p-3">
          <div className="flex items-center gap-1.5 text-xs font-bold">
            <Palette className="h-4 w-4 text-[var(--arena-accent)]" />
            客户端界面皮肤热切换（CSS Token 驱动）
          </div>
          {UI_THEME_SKINS.map((skin) => (
            <button
              key={skin.id}
              type="button"
              onClick={() => onSelectTheme(skin.id)}
              className={`flex w-full cursor-pointer items-center justify-between rounded-lg border px-3 py-2.5 text-left text-xs transition ${
                activeThemeId === skin.id
                  ? "border-[var(--arena-gold)] bg-white/10"
                  : "border-[var(--arena-stroke)] hover:bg-white/5"
              }`}
            >
              <div>
                <div className="font-bold">{skin.name}</div>
                <div className="text-[11px] text-[var(--arena-muted)]">{skin.author}</div>
              </div>
              <div className="flex items-center gap-1.5">
                {skin.previewDots.map((hex) => (
                  <span key={hex} className="h-3 w-3 rounded-full" style={{ background: hex }} />
                ))}
                <span className="ml-1 font-mono font-bold text-[var(--arena-gold)]">
                  {skin.priceCny > 0 ? `¥${skin.priceCny}` : "免费"}
                </span>
              </div>
            </button>
          ))}
        </div>
      )}

      {/* Tab 3: Local Spine / Sprite Sheet Mod Loader (Copyright-safe fan zone) */}
      {tab === "spine-mod" && (
        <div className="space-y-3 rounded-xl border border-[var(--arena-stroke)] bg-[var(--arena-panel)] p-3 text-xs">
          <div className="flex items-center gap-1.5 font-bold text-[var(--arena-gold)]">
            <Upload className="h-4 w-4" />
            本地同人小人 / Spine Mod 加载器（免费合规区）
          </div>
          <p className="leading-relaxed text-[var(--arena-muted)]">
            支持玩家本地载入自己的 PNG/WebP 动作小人图或 Spine 骨架 <code>.json</code>（兼容{" "}
            <code>lilyco-spine</code> / <code>spine-view</code>）。文件仅在本地浏览器生效，不上传商用收费，确保平台零版权风险。
          </p>
          <input
            value={modName}
            onChange={(e) => setModName(e.target.value)}
            placeholder="自定义角色名称"
            className="w-full rounded-lg border border-[var(--arena-stroke)] bg-black/30 px-3 py-2 text-xs"
          />
          <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-[var(--arena-accent)] bg-black/20 px-4 py-4 font-semibold text-[var(--arena-accent)] hover:bg-black/35">
            <Upload className="h-4 w-4" />
            选择本地 PNG / WebP 小人图或 Spine .json
            <input
              type="file"
              accept="image/png,image/webp,image/gif,.json"
              onChange={handleLocalSpriteUpload}
              className="hidden"
            />
          </label>
          {modStatus && (
            <div className="rounded-lg bg-emerald-500/15 px-3 py-2 text-[11px] text-emerald-300">
              {modStatus}
            </div>
          )}
        </div>
      )}

      {/* Tab 4: Creator Submission & Admin Review Queue */}
      {tab === "review" && (
        <div className="space-y-3 rounded-xl border border-[var(--arena-stroke)] bg-[var(--arena-panel)] p-3 text-xs">
          <div className="flex items-center gap-1.5 font-bold">
            <ShieldCheck className="h-4 w-4 text-[var(--arena-accent)]" />
            创作者原创皮肤投稿 → 审核上架闭环
          </div>
          <form onSubmit={handleCreatorSubmit} className="space-y-2">
            <input
              value={subName}
              onChange={(e) => setSubName(e.target.value)}
              placeholder="原创皮肤名（如：青龙武者）"
              required
              className="w-full rounded-lg border border-[var(--arena-stroke)] bg-black/30 px-3 py-2"
            />
            <div className="grid grid-cols-3 gap-2">
              <input
                value={subAuthor}
                onChange={(e) => setSubAuthor(e.target.value)}
                placeholder="作者 ID"
                className="rounded-lg border border-[var(--arena-stroke)] bg-black/30 px-2 py-1.5"
              />
              <input
                value={subPrice}
                onChange={(e) => setSubPrice(e.target.value)}
                type="number"
                min={0}
                placeholder="定价 ¥"
                className="rounded-lg border border-[var(--arena-stroke)] bg-black/30 px-2 py-1.5"
              />
              <input
                value={subColor}
                onChange={(e) => setSubColor(e.target.value)}
                type="color"
                aria-label="主色调"
                className="h-8 w-full cursor-pointer rounded-lg border border-[var(--arena-stroke)] bg-black/30"
              />
            </div>
            <RadialFillButton
              type="submit"
              variant="pill"
              fillColor="#4aa9a4"
              className="w-full text-xs"
            >
              提交原创皮肤进入审核队列
            </RadialFillButton>
          </form>

          {pendingChars.length > 0 && (
            <div className="space-y-1.5 border-t border-[var(--arena-stroke)] pt-2">
              <div className="text-[11px] font-bold text-[var(--arena-gold)]">
                待站长审核（点击一键通过并上架游戏）
              </div>
              {pendingChars.map((p) => (
                <div
                  key={p.id}
                  className="flex items-center justify-between rounded-lg bg-black/25 px-2.5 py-2"
                >
                  <div>
                    <div className="font-bold">{p.name}</div>
                    <div className="text-[10px] text-[var(--arena-muted)]">
                      {p.author} · ¥{p.priceCny}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onApproveCharacter(p.id);
                      onSelectCharacter({ ...p, reviewStatus: "approved" });
                    }}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-full bg-emerald-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-emerald-500"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    通过并穿戴
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
