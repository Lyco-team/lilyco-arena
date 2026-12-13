import React, { useEffect, useState } from "react";

export type UiThemeKey = "midnight" | "moji" | "cyber";

export interface WorkshopItem {
  id: number;
  title: string;
  category: string;
  theme_key: string | null;
  creator: string;
  price_cny: number;
  creator_share_pct: number;
  status: string;
  description: string;
  downloads: number;
}

export interface LeaderboardEntry {
  id: number;
  player_name: string;
  mode: string;
  character_id: string;
  score: number;
  max_combo: number;
  wave_cleared: number;
}

interface WorkshopPanelProps {
  activeTheme: UiThemeKey;
  onSelectTheme: (t: UiThemeKey) => void;
  refreshTick: number;
}

export const WorkshopPanel: React.FC<WorkshopPanelProps> = ({
  activeTheme,
  onSelectTheme,
  refreshTick,
}) => {
  const [items, setItems] = useState<WorkshopItem[]>([]);
  const [scores, setScores] = useState<LeaderboardEntry[]>([]);
  const [serverOnline, setServerOnline] = useState<boolean | null>(null);
  const [wsPeers, setWsPeers] = useState<number>(0);
  const [wsConnected, setWsConnected] = useState(false);

  const [title, setTitle] = useState("");
  const [creator, setCreator] = useState("独立画师_A");
  const [price, setPrice] = useState("18");
  const [category, setCategory] = useState("spine_skin");
  const [desc, setDesc] = useState("原创 Spine 4.2 骨骼皮肤，含待机/攻击/必杀动作");

  const loadData = async () => {
    try {
      const [hRes, wRes, lRes] = await Promise.all([
        fetch("/api/health"),
        fetch("/api/workshop/items"),
        fetch("/api/leaderboard"),
      ]);
      if (hRes.ok) setServerOnline(true);
      if (wRes.ok) {
        const w = await wRes.json();
        setItems(w.items ?? []);
      }
      if (lRes.ok) {
        const l = await lRes.json();
        setScores(l.entries ?? []);
      }
    } catch {
      setServerOnline(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [refreshTick]);

  useEffect(() => {
    const proto = window.location.protocol === "https:" ? "wss:" : "ws:";
    const ws = new WebSocket(`${proto}//${window.location.host}/api/ws/room/arena-lobby`);
    ws.onopen = () => setWsConnected(true);
    ws.onclose = () => setWsConnected(false);
    ws.onmessage = (ev) => {
      try {
        const msg = JSON.parse(ev.data);
        if (typeof msg.peers === "number") setWsPeers(msg.peers);
      } catch {
        // ignore
      }
    };
    return () => ws.close();
  }, []);

  const handleSubmitSkin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const res = await fetch("/api/workshop/items", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: title.trim(),
        category,
        theme_key: null,
        creator: creator.trim() || "匿名创作者",
        price_cny: Number(price) || 0,
        description: desc.trim(),
      }),
    });
    if (res.ok) {
      setTitle("");
      await loadData();
    }
  };

  const handleApprove = async (id: number) => {
    const res = await fetch(`/api/workshop/items/${id}/approve`, { method: "POST" });
    if (res.ok) await loadData();
  };

  return (
    <div className="grid gap-5 lg:grid-cols-[1.2fr_0.8fr]">
      {/* Left: UGC Workshop Catalog & Submission */}
      <div className="space-y-4">
        <div className="rounded-2xl border border-slate-700/70 bg-slate-900/75 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-black">UGC 创作者皮肤 & 客户端 UI 工坊</h2>
              <p className="text-xs opacity-75">
                实时连接 Rust SQLite 后端 · 创作者享 85% 分成 · 点击 UI 主题可实时切换客户端皮肤
              </p>
            </div>
            <div className="flex items-center gap-2 text-xs">
              <span
                className={`rounded-full px-2.5 py-0.5 font-mono font-bold ${
                  serverOnline
                    ? "bg-emerald-500/20 text-emerald-300"
                    : "bg-rose-500/20 text-rose-300"
                }`}
              >
                Rust API: {serverOnline ? "ONLINE" : "OFFLINE"}
              </span>
              <span
                className={`rounded-full px-2.5 py-0.5 font-mono font-bold ${
                  wsConnected ? "bg-sky-500/20 text-sky-300" : "bg-slate-700 text-slate-300"
                }`}
              >
                WS 联机房: {wsConnected ? `${wsPeers} 人在线` : "未连接"}
              </span>
            </div>
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {items.map((item) => {
              const isActiveTheme = item.theme_key && item.theme_key === activeTheme;
              return (
                <div
                  key={item.id}
                  className={`rounded-xl border p-3 transition ${
                    isActiveTheme
                      ? "border-amber-400 bg-amber-500/10"
                      : "border-slate-700/70 bg-slate-950/60"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-xs font-black">{item.title}</span>
                    <span
                      className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-bold ${
                        item.status === "approved"
                          ? "bg-emerald-500/20 text-emerald-300"
                          : "bg-amber-500/20 text-amber-300"
                      }`}
                    >
                      {item.status === "approved" ? "已上架" : "待审核"}
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] opacity-75">{item.description}</p>
                  <div className="mt-2.5 flex items-center justify-between text-[11px]">
                    <span className="opacity-70">
                      by {item.creator} · 分成 {item.creator_share_pct}%
                    </span>
                    <span className="font-mono font-bold text-amber-300">
                      {item.price_cny === 0 ? "FREE" : `¥${item.price_cny.toFixed(0)}`}
                    </span>
                  </div>
                  <div className="mt-2.5 flex gap-2">
                    {item.theme_key && item.status === "approved" && (
                      <button
                        type="button"
                        onClick={() => onSelectTheme(item.theme_key as UiThemeKey)}
                        className={`rounded-lg px-2.5 py-1 text-[11px] font-bold ${
                          isActiveTheme
                            ? "bg-amber-400 text-slate-950"
                            : "bg-sky-500/20 text-sky-300 hover:bg-sky-500/30"
                        }`}
                      >
                        {isActiveTheme ? "当前已装备" : "立即换肤体验"}
                      </button>
                    )}
                    {item.status === "pending" && (
                      <button
                        type="button"
                        onClick={() => handleApprove(item.id)}
                        className="rounded-lg bg-emerald-500/20 px-2.5 py-1 text-[11px] font-bold text-emerald-300 hover:bg-emerald-500/30"
                      >
                        管理员一键审核通过
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Creator Submission Form */}
        <form
          onSubmit={handleSubmitSkin}
          className="rounded-2xl border border-slate-700/70 bg-slate-900/75 p-4 space-y-3"
        >
          <h3 className="text-sm font-black">创作者投稿入口（写入 Rust SQLite）</h3>
          <div className="grid gap-2 sm:grid-cols-3">
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="作品名称，如：白焰剑豪 Spine"
              className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-white"
            />
            <input
              value={creator}
              onChange={(e) => setCreator(e.target.value)}
              placeholder="创作者昵称"
              className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-white"
            />
            <div className="flex gap-2">
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="flex-1 rounded-lg border border-slate-700 bg-slate-950 px-2 py-1.5 text-xs text-white"
              >
                <option value="spine_skin">Spine 皮肤</option>
                <option value="ui_theme">UI 主题</option>
                <option value="vfx_pack">特效包</option>
              </select>
              <input
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                type="number"
                min="0"
                className="w-16 rounded-lg border border-slate-700 bg-slate-950 px-2 py-1.5 text-xs text-white"
              />
            </div>
          </div>
          <div className="flex gap-2">
            <input
              value={desc}
              onChange={(e) => setDesc(e.target.value)}
              className="flex-1 rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-white"
            />
            <button
              type="submit"
              className="rounded-lg bg-amber-400 px-4 py-1.5 text-xs font-black text-slate-950 hover:bg-amber-300"
            >
              提交审核
            </button>
          </div>
        </form>
      </div>

      {/* Right: Live Leaderboard */}
      <div className="rounded-2xl border border-slate-700/70 bg-slate-900/75 p-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-black">全服战绩排行榜 (SQLite)</h2>
          <button
            type="button"
            onClick={loadData}
            className="rounded-lg bg-slate-800 px-2.5 py-1 text-[11px] font-bold hover:bg-slate-700"
          >
            刷新
          </button>
        </div>
        <div className="mt-3 space-y-2">
          {scores.map((s, idx) => (
            <div
              key={s.id}
              className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950/70 px-3 py-2 text-xs"
            >
              <div className="flex items-center gap-2.5">
                <span
                  className={`flex h-6 w-6 items-center justify-center rounded-full font-mono text-[11px] font-black ${
                    idx === 0
                      ? "bg-amber-400 text-slate-950"
                      : idx === 1
                        ? "bg-slate-300 text-slate-950"
                        : "bg-slate-800 text-slate-300"
                  }`}
                >
                  {idx + 1}
                </span>
                <div>
                  <div className="font-bold">{s.player_name}</div>
                  <div className="text-[10px] opacity-70">
                    {s.mode === "musou" ? `冒险岛 W${s.wave_cleared}` : "1v1 格斗"} ·{" "}
                    {s.character_id.toUpperCase()} · {s.max_combo} HIT
                  </div>
                </div>
              </div>
              <span className="font-mono text-sm font-black text-amber-300">{s.score}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
