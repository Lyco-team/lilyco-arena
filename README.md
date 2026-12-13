# Lilyco Arena

> **BVN 爽快格斗手感 × 冒险岛多层立体关卡 × Spine 2D 骨骼 UGC 创作者工坊**

本项目是 `Lyco-team` 旗下的开源跨端 2D 动作格斗与横版冒险平台。本体开源免费引流，商业化聚焦于**合规的原创 Spine 角色皮肤、特效包与客户端 UI 主题 UGC 创作者工坊（85% 创作者分成）**。

## 核心文档

- 📋 **[项目立案书（Project Charter）](docs/PROJECT_CHARTER.md)** — 产品定位、商业模式、竞品 `/lyco` 调研结论、技术选型与 M0–M4 里程碑。
- 🧩 **[角色包规范（character-pack.schema.json）](character-pack.schema.json)** — 数据驱动的 Spine 角色与招式配置 Schema。

## 当前原型运行（Web BVN 内核 + Spine 4.2）

```bash
cd web
bun install
bun run dev
```

打开浏览器即可体验当前 Web 原型（移植自 BVN 3.7 `CORE_KernelLogic` 常量与状态机 + `@esotericsoftware/spine-canvas@4.2` 真实骨骼渲染 + 本地 Spine Mod 热加载）。

## 版权与合规说明

- 本仓库内置与官方工坊上架资产仅使用原创、CC0 或官方合法授权的 Spine 2D 示例资源。
- 任何第三方同人素材仅允许由玩家在本地客户端通过 Mod 加载器自行体验，不纳入官方存储、分发或付费体系。
