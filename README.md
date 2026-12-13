# Lilyco Arena (`冒险王 × BVN` 开源 2D 横版格斗与 UGC 创作平台)

> **开源游戏本体免费引流 + UGC 创作者皮肤/动作小人/UI 主题市场抽成**  
> 基于 **React 19 + TypeScript + `@lyco-team/lilyco-ui@0.2.0`** 与 **Lilyco `rapid-server`** 架构。

## 核心特性（MVP 已跑通）
1. **BVN 格斗手感 × 冒险岛横版地图**：
   - `A / D` 移动、`W / Space` 二段跳、`Shift / L` 瞬步冲刺
   - `J / 鼠标左键` 三段轻斩连击、`U / Q` 查克拉必杀技（全屏闪光冲击波）、`I / E` 援助角色召唤（BVN 风格支援突袭）
   - 多层悬浮平台 + 史莱姆/蘑菇/暗影骑士刷怪 + 爆金币/经验升级
2. **通用角色包 & 本地 Spine / 精灵图 Mod 加载器**：
   - 内置 3 套 100% 原创角色皮肤（`星夜剑士`、`绯红忍影`、`青岚术师`），零版权风险。
   - 支持玩家本地拖入/选择自己的 `Spine` 贴图 / 精灵图或 `character-pack.json`（兼容 `lilyco-spine` / `spine-view` 工作流），**纯本地客户端加载**，平台不托管任何侵权二创付费内容。
3. **UGC 创作者市场与审核流（原创付费区 vs 同人免费区）**：
   - 严格区分 **付费原创皮肤 / 客户端 UI 主题区**（创作者 85% 分成，支持实时热切换角色与客户端 UI 皮肤）与 **免费同人 Mod 加载区**。
   - 内置创作者投稿与 `pending → approved` 站长审核演示工作流。

## 快速启动
```bash
cd web
bun install
bun run dev
```

## 资产包规范
详见 [`character-pack.schema.json`](./character-pack.schema.json)。
