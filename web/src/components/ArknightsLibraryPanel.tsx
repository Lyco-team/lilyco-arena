import React, { useEffect, useState } from "react";
import { SpineFighterRenderer } from "../bvn-kernel/SpineFighterRenderer";

export interface ArknightsOperatorInfo {
  id: string;
  name_zh: string;
  name_en: string;
  rarity: number;
  role: string;
  downloaded: boolean;
}

interface ArknightsLibraryPanelProps {
  spineRenderer: SpineFighterRenderer;
  activeAssetKey: string;
  onSelectPlayerOperator: (assetKey: string, displayName: string) => void;
  onInviteResident: (charId: string, displayName: string) => void;
}

export const ArknightsLibraryPanel: React.FC<ArknightsLibraryPanelProps> = ({
  spineRenderer,
  activeAssetKey,
  onSelectPlayerOperator,
  onInviteResident,
}) => {
  const [query, setQuery] = useState("");
  const [customId, setCustomId] = useState("");
  const [operators, setOperators] = useState<ArknightsOperatorInfo[]>([]);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState(
    "搜索或输入任意明日方舟干员 ID，一键从公开镜像下载 Spine 3.8 骨骼到本地游玩或入住家园！"
  );

  const fetchCatalog = async (q = query) => {
    try {
      const res = await fetch(`/api/arknights/catalog?q=${encodeURIComponent(q)}`);
      if (res.ok) {
        const data = await res.json();
        setOperators(data.operators ?? []);
      }
    } catch {
      // ignore offline
    }
  };

  useEffect(() => {
    fetchCatalog("");
  }, []);

  const downloadAndLoad = async (charId: string, displayName: string) => {
    setBusyId(charId);
    setStatusMsg(`正在下载「${displayName}」(${charId}) 的 Spine 3.8 战斗骨骼...`);
    try {
      const res = await fetch("/api/arknights/download", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ char_id: charId }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        throw new Error(data.error || `HTTP ${res.status}`);
      }

      const modKey = `ark-${charId}`;
      const loaded = await spineRenderer.loadLocalArknightsUrl(
        modKey,
        data.base_url,
        charId
      );
      setStatusMsg(
        `已下载并加载「${displayName}」(${loaded.animations.length} 个骨骼动作)，可直接操控或邀请入住家园！`
      );
      await fetchCatalog(query);
      return modKey;
    } catch (err) {
      setStatusMsg(`下载失败：${String(err)}`);
      return null;
    } finally {
      setBusyId(null);
    }
  };

  const handlePlayOperator = async (op: ArknightsOperatorInfo) => {
    const modKey = await downloadAndLoad(op.id, op.name_zh);
    if (modKey) {
      onSelectPlayerOperator(modKey, op.name_zh);
    }
  };

  const handleInviteOperator = async (op: ArknightsOperatorInfo) => {
    const modKey = await downloadAndLoad(op.id, op.name_zh);
    if (modKey) {
      onInviteResident(op.id, op.name_zh);
    }
  };

  const handleCustomDownload = async (e: React.FormEvent) => {
    e.preventDefault();
    const cid = customId.trim();
    if (!cid) return;
    const modKey = await downloadAndLoad(cid, cid);
    if (modKey) {
      onSelectPlayerOperator(modKey, cid);
      setCustomId("");
    }
  };

  const handleLocalDropFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const list = Array.from(files);
    const skelOrJson = list.find((f) => /\.(skel(\.bytes)?|json)$/i.test(f.name));
    const atlasFile = list.find((f) => /\.atlas(\.txt)?$/i.test(f.name));
    const pngFiles = list.filter((f) => /\.png$/i.test(f.name));
    if (!skelOrJson || !atlasFile || pngFiles.length === 0) {
      setStatusMsg("请同时选择 .skel/.json + .atlas + .png 三类文件。");
      return;
    }
    try {
      const modKey = `local-${Date.now()}`;
      const loaded = await spineRenderer.loadCustomMod(modKey, skelOrJson, atlasFile, pngFiles);
      const label = skelOrJson.name.replace(/\.(skel|json)$/i, "");
      onSelectPlayerOperator(modKey, label);
      setStatusMsg(`已本地导入 Spine ${loaded.runtime}「${label}」(${loaded.animations.length} 动作)！`);
    } catch (err) {
      setStatusMsg(`本地导入失败：${String(err)}`);
    }
  };

  return (
    <div className="space-y-3 rounded-2xl border border-amber-500/35 bg-slate-900/85 p-3.5 text-slate-100">
      <div>
        <h2 className="text-sm font-black text-amber-300">
          📥 任意明日方舟干员 · 下载 / 导入 / 入住
        </h2>
        <p className="mt-1 text-[11px] leading-relaxed text-slate-300">{statusMsg}</p>
      </div>

      {/* Search curated catalog */}
      <div className="flex gap-1.5">
        <input
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            fetchCatalog(e.target.value);
          }}
          placeholder="搜索干员：能天使 / 银灰 / 42姐 / 阿米娅..."
          className="flex-1 rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-white"
        />
      </div>

      {/* Operator List */}
      <div className="max-h-64 space-y-1.5 overflow-y-auto pr-1">
        {operators.map((op) => {
          const isCurrent = activeAssetKey === `ark-${op.id}`;
          const isBusy = busyId === op.id;
          return (
            <div
              key={op.id}
              className={`rounded-xl border px-2.5 py-2 text-xs transition ${
                isCurrent
                  ? "border-sky-400 bg-sky-500/15"
                  : "border-slate-800 bg-slate-950/65"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div>
                  <span className="font-bold text-white">{op.name_zh}</span>
                  <span className="ml-1.5 font-mono text-[10px] text-slate-400">{op.id}</span>
                </div>
                <span
                  className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                    op.downloaded
                      ? "bg-emerald-500/20 text-emerald-300"
                      : "bg-slate-800 text-slate-400"
                  }`}
                >
                  {op.downloaded ? "已下载" : "云端"}
                </span>
              </div>
              <div className="mt-1.5 flex gap-1.5">
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => handlePlayOperator(op)}
                  className="flex-1 rounded-lg bg-sky-500/25 px-2 py-1 text-[11px] font-bold text-sky-200 hover:bg-sky-500/40 disabled:opacity-50"
                >
                  {isBusy ? "下载中..." : "🎮 操控TA"}
                </button>
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => handleInviteOperator(op)}
                  className="flex-1 rounded-lg bg-emerald-500/20 px-2 py-1 text-[11px] font-bold text-emerald-200 hover:bg-emerald-500/35 disabled:opacity-50"
                >
                  🏡 入住家园
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Arbitrary char_id direct downloader */}
      <form onSubmit={handleCustomDownload} className="space-y-1.5 border-t border-slate-800 pt-2.5">
        <label className="text-[11px] font-bold text-slate-300">
          任意干员 ID 直下（支持全图鉴 300+ 干员）
        </label>
        <div className="flex gap-1.5">
          <input
            value={customId}
            onChange={(e) => setCustomId(e.target.value)}
            placeholder="例如 char_103_angel / char_172_svrash"
            className="flex-1 rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1 text-xs text-white"
          />
          <button
            type="submit"
            disabled={busyId !== null}
            className="rounded-lg bg-amber-400 px-3 py-1 text-xs font-black text-slate-950 hover:bg-amber-300 disabled:opacity-50"
          >
            下载
          </button>
        </div>
      </form>

      {/* Local file import */}
      <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-amber-400/40 bg-slate-950/60 px-2.5 py-2.5 text-center hover:border-amber-300">
        <span className="text-[11px] font-bold text-amber-200">
          📁 或拖入本地 .skel/.json + .atlas + .png
        </span>
        <input
          type="file"
          multiple
          accept=".skel,.bytes,.json,.atlas,.txt,.png"
          onChange={(e) => handleLocalDropFiles(e.target.files)}
          className="hidden"
        />
      </label>
    </div>
  );
};
