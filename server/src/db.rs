use rusqlite::{params, Connection, Result};
use serde::{Deserialize, Serialize};
use std::sync::{Arc, Mutex};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct WorkshopItem {
    pub id: i64,
    pub title: String,
    pub category: String, // "spine_skin" | "ui_theme" | "vfx_pack"
    pub theme_key: Option<String>,
    pub creator: String,
    pub price_cny: f64,
    pub creator_share_pct: i32,
    pub status: String, // "approved" | "pending"
    pub description: String,
    pub downloads: i64,
}

#[derive(Debug, Deserialize)]
pub struct CreateWorkshopItem {
    pub title: String,
    pub category: String,
    pub theme_key: Option<String>,
    pub creator: String,
    pub price_cny: f64,
    pub description: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct LeaderboardEntry {
    pub id: i64,
    pub player_name: String,
    pub mode: String,
    pub character_id: String,
    pub score: i64,
    pub max_combo: i64,
    pub wave_cleared: i64,
}

#[derive(Debug, Deserialize)]
pub struct SubmitScore {
    pub player_name: String,
    pub mode: String,
    pub character_id: String,
    pub score: i64,
    pub max_combo: i64,
    pub wave_cleared: i64,
}

#[derive(Clone)]
pub struct Db {
    conn: Arc<Mutex<Connection>>,
}

impl Db {
    pub fn open(path: &str) -> Result<Self> {
        let conn = if path == ":memory:" {
            Connection::open_in_memory()?
        } else {
            Connection::open(path)?
        };
        let db = Self {
            conn: Arc::new(Mutex::new(conn)),
        };
        db.init_schema()?;
        db.seed_if_empty()?;
        Ok(db)
    }

    fn init_schema(&self) -> Result<()> {
        let conn = self.conn.lock().unwrap();
        conn.execute_batch(
            "
            CREATE TABLE IF NOT EXISTS workshop_items (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                title TEXT NOT NULL,
                category TEXT NOT NULL,
                theme_key TEXT,
                creator TEXT NOT NULL,
                price_cny REAL NOT NULL,
                creator_share_pct INTEGER NOT NULL DEFAULT 85,
                status TEXT NOT NULL DEFAULT 'pending',
                description TEXT NOT NULL,
                downloads INTEGER NOT NULL DEFAULT 0
            );
            CREATE TABLE IF NOT EXISTS leaderboard (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                player_name TEXT NOT NULL,
                mode TEXT NOT NULL,
                character_id TEXT NOT NULL,
                score INTEGER NOT NULL,
                max_combo INTEGER NOT NULL,
                wave_cleared INTEGER NOT NULL
            );
            CREATE TABLE IF NOT EXISTS world_saves (
                slot TEXT PRIMARY KEY,
                data_json TEXT NOT NULL
            );
            ",
        )?;
        Ok(())
    }

    fn seed_if_empty(&self) -> Result<()> {
        let conn = self.conn.lock().unwrap();
        let count: i64 = conn.query_row("SELECT COUNT(*) FROM workshop_items", [], |r| r.get(0))?;
        if count == 0 {
            let seeds = [
                (
                    "暗夜月牙 · 经典格斗 UI 主题",
                    "ui_theme",
                    Some("midnight"),
                    "Lyco Official",
                    0.0,
                    "approved",
                    "默认免费高对比暗夜格斗客户端界面，内置 BVN 三格气槽与冒险岛 HUD。",
                    1240,
                ),
                (
                    "墨页宣纸 · Moji 东方水墨 UI 主题",
                    "ui_theme",
                    Some("moji"),
                    "墨白工坊",
                    18.0,
                    "approved",
                    "源自 lilyco-ui Moji 宣纸美学，暖纸白底 + 朱砂印章必杀提示，创作者享 85% 分成。",
                    486,
                ),
                (
                    "赛博灵压 · Neon Cyber UI 主题",
                    "ui_theme",
                    Some("cyber"),
                    "KuroLab",
                    24.0,
                    "approved",
                    "高饱和霓虹紫青扫描线客户端外壳，搭配电子竞技战绩面板。",
                    312,
                ),
                (
                    "苍炎斩士 · 原创 Spine 4.2 骨骼皮肤",
                    "spine_skin",
                    None,
                    "星尘动画师",
                    28.0,
                    "approved",
                    "纯原创 Spine 4.2 骨骼皮肤包（含 12 组战斗动作与火焰刀光贴图），零版权风险。",
                    628,
                ),
                (
                    "疾风游侠 · 机能忍装 Spine 皮肤",
                    "spine_skin",
                    None,
                    "风铃社",
                    22.0,
                    "approved",
                    "原创赛博机能风 Spine 4.2 角色外观，兼容标准动作状态机映射。",
                    419,
                ),
                (
                    "紫电樱吹雪 · 必杀特效粒子包",
                    "vfx_pack",
                    None,
                    "SakuraVFX",
                    12.0,
                    "pending",
                    "替换普攻斩击、替身烟雾与黑屏必杀特写色盘（待管理员审核上架）。",
                    0,
                ),
            ];
            for (title, cat, tkey, creator, price, status, desc, dl) in seeds {
                conn.execute(
                    "INSERT INTO workshop_items (title, category, theme_key, creator, price_cny, creator_share_pct, status, description, downloads)
                     VALUES (?1, ?2, ?3, ?4, ?5, 85, ?6, ?7, ?8)",
                    params![title, cat, tkey, creator, price, status, desc, dl],
                )?;
            }
        }

        let lb_count: i64 = conn.query_row("SELECT COUNT(*) FROM leaderboard", [], |r| r.get(0))?;
        if lb_count == 0 {
            let scores = [
                ("Lyco_Tester", "musou", "hero", 4820, 14, 3),
                ("WindWalker", "musou", "spineboy", 3950, 11, 3),
                ("BladeMaster", "duel", "hero", 2450, 9, 1),
            ];
            for (name, mode, ch, score, combo, wave) in scores {
                conn.execute(
                    "INSERT INTO leaderboard (player_name, mode, character_id, score, max_combo, wave_cleared)
                     VALUES (?1, ?2, ?3, ?4, ?5, ?6)",
                    params![name, mode, ch, score, combo, wave],
                )?;
            }
        }
        Ok(())
    }

    pub fn list_workshop_items(&self) -> Result<Vec<WorkshopItem>> {
        let conn = self.conn.lock().unwrap();
        let mut stmt = conn.prepare(
            "SELECT id, title, category, theme_key, creator, price_cny, creator_share_pct, status, description, downloads
             FROM workshop_items ORDER BY id DESC",
        )?;
        let rows = stmt.query_map([], |r| {
            Ok(WorkshopItem {
                id: r.get(0)?,
                title: r.get(1)?,
                category: r.get(2)?,
                theme_key: r.get(3)?,
                creator: r.get(4)?,
                price_cny: r.get(5)?,
                creator_share_pct: r.get(6)?,
                status: r.get(7)?,
                description: r.get(8)?,
                downloads: r.get(9)?,
            })
        })?;
        rows.collect()
    }

    pub fn create_workshop_item(&self, req: CreateWorkshopItem) -> Result<WorkshopItem> {
        let conn = self.conn.lock().unwrap();
        conn.execute(
            "INSERT INTO workshop_items (title, category, theme_key, creator, price_cny, creator_share_pct, status, description, downloads)
             VALUES (?1, ?2, ?3, ?4, ?5, 85, 'pending', ?6, 0)",
            params![req.title, req.category, req.theme_key, req.creator, req.price_cny, req.description],
        )?;
        let id = conn.last_insert_rowid();
        Ok(WorkshopItem {
            id,
            title: req.title,
            category: req.category,
            theme_key: req.theme_key,
            creator: req.creator,
            price_cny: req.price_cny,
            creator_share_pct: 85,
            status: "pending".to_string(),
            description: req.description,
            downloads: 0,
        })
    }

    pub fn approve_workshop_item(&self, id: i64) -> Result<bool> {
        let conn = self.conn.lock().unwrap();
        let updated = conn.execute(
            "UPDATE workshop_items SET status = 'approved' WHERE id = ?1",
            params![id],
        )?;
        Ok(updated > 0)
    }

    pub fn list_leaderboard(&self) -> Result<Vec<LeaderboardEntry>> {
        let conn = self.conn.lock().unwrap();
        let mut stmt = conn.prepare(
            "SELECT id, player_name, mode, character_id, score, max_combo, wave_cleared
             FROM leaderboard ORDER BY score DESC LIMIT 20",
        )?;
        let rows = stmt.query_map([], |r| {
            Ok(LeaderboardEntry {
                id: r.get(0)?,
                player_name: r.get(1)?,
                mode: r.get(2)?,
                character_id: r.get(3)?,
                score: r.get(4)?,
                max_combo: r.get(5)?,
                wave_cleared: r.get(6)?,
            })
        })?;
        rows.collect()
    }

    pub fn submit_score(&self, req: SubmitScore) -> Result<LeaderboardEntry> {
        let conn = self.conn.lock().unwrap();
        conn.execute(
            "INSERT INTO leaderboard (player_name, mode, character_id, score, max_combo, wave_cleared)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6)",
            params![
                req.player_name,
                req.mode,
                req.character_id,
                req.score,
                req.max_combo,
                req.wave_cleared
            ],
        )?;
        let id = conn.last_insert_rowid();
        Ok(LeaderboardEntry {
            id,
            player_name: req.player_name,
            mode: req.mode,
            character_id: req.character_id,
            score: req.score,
            max_combo: req.max_combo,
            wave_cleared: req.wave_cleared,
        })
    }
    pub fn save_world(&self, slot: &str, data_json: &str) -> Result<()> {
        let conn = self.conn.lock().unwrap();
        conn.execute(
            "INSERT INTO world_saves (slot, data_json) VALUES (?1, ?2)
             ON CONFLICT(slot) DO UPDATE SET data_json = excluded.data_json",
            params![slot, data_json],
        )?;
        Ok(())
    }

    pub fn load_world(&self, slot: &str) -> Result<Option<String>> {
        let conn = self.conn.lock().unwrap();
        let mut stmt = conn.prepare("SELECT data_json FROM world_saves WHERE slot = ?1")?;
        let mut rows = stmt.query(params![slot])?;
        if let Some(row) = rows.next()? {
            Ok(Some(row.get(0)?))
        } else {
            Ok(None)
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_workshop_and_leaderboard_lifecycle() {
        let db = Db::open(":memory:").expect("open memory db");
        let items = db.list_workshop_items().unwrap();
        assert!(items.len() >= 6);

        let created = db
            .create_workshop_item(CreateWorkshopItem {
                title: "测试原创皮肤".into(),
                category: "spine_skin".into(),
                theme_key: None,
                creator: "CreatorA".into(),
                price_cny: 19.9,
                description: "测试 Spine 4.2 皮肤".into(),
            })
            .unwrap();
        assert_eq!(created.status, "pending");
        assert_eq!(created.creator_share_pct, 85);

        assert!(db.approve_workshop_item(created.id).unwrap());
        let after = db.list_workshop_items().unwrap();
        let found = after.iter().find(|i| i.id == created.id).unwrap();
        assert_eq!(found.status, "approved");

        let saved = db
            .submit_score(SubmitScore {
                player_name: "Hero99".into(),
                mode: "musou".into(),
                character_id: "hero".into(),
                score: 9999,
                max_combo: 22,
                wave_cleared: 3,
            })
            .unwrap();
        assert_eq!(saved.score, 9999);
        let board = db.list_leaderboard().unwrap();
        assert_eq!(board[0].player_name, "Hero99");
    }
}
