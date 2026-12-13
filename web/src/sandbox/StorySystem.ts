/**
 * Data-driven Story & NPC Dialog Engine.
 * Designed so the user can author & hot-load their own story JSON right into the open world!
 */

export interface StoryChoice {
  label: string;
  nextId: string | null;
  rewardBlock?: { blockId: number; count: number };
}

export interface StoryNode {
  id: string;
  speaker: string;
  title?: string;
  text: string;
  choices: StoryChoice[];
}

export const DEFAULT_STORY_SCRIPT: Record<string, StoryNode> = {
  intro_welcome: {
    id: "intro_welcome",
    speaker: "家园向导 · 艾伦",
    title: "泰拉大世界 · 序章占位剧情",
    text: "欢迎来到你的开放大世界！这里没有紧张的硬核 PVP，你可以自由挖矿、盖小屋、点亮夜晚的篝火，并在右侧一键下载任意明日方舟干员入住家园。",
    choices: [
      {
        label: "我要怎么把自己的故事放进来？",
        nextId: "how_to_edit_story",
      },
      {
        label: "先给我点建家材料！（领取 20 源石明灯）",
        nextId: "gift_lamps",
        rewardBlock: { blockId: 13, count: 20 },
      },
      {
        label: "好的，我先四处逛逛",
        nextId: null,
      },
    ],
  },
  how_to_edit_story: {
    id: "how_to_edit_story",
    speaker: "剧情引擎",
    title: "自定义剧情 JSON 接口已就绪",
    text: "点击画布下方的「📖 编辑剧情脚本」，你可以直接修改或粘贴 JSON 剧情节点（包含角色名、台词、选项分支与道具奖励），保存后立刻生效！",
    choices: [
      { label: "太棒了，等我编好故事就填进来！", nextId: null },
    ],
  },
  gift_lamps: {
    id: "gift_lamps",
    speaker: "家园向导 · 艾伦",
    text: "已把 20 盏「源石明灯」放进你的背包啦！夜晚来临的时候，把它们摆在木屋周围会非常温馨。",
    choices: [{ label: "谢谢！", nextId: null }],
  },
  resident_chat: {
    id: "resident_chat",
    speaker: "入住干员",
    text: "这里的微风和樱花遗迹都很舒服呢。博士，你接下来打算把这座家园扩建成什么样子？",
    choices: [
      { label: "建一座空中樱花城堡！", nextId: null },
      { label: "去地下矿洞挖源石结晶！", nextId: null },
    ],
  },
};
