mod arknights;
mod db;

use axum::{
    body::Body,
    extract::{
        ws::{Message, WebSocket, WebSocketUpgrade},
        Path, Query, State,
    },
    http::{header, StatusCode},
    response::{
        sse::{Event, KeepAlive, Sse},
        IntoResponse, Response,
    },
    routing::{get, post},
    Json, Router,
};
use arknights::DownloadOperatorReq;
use db::{CreateWorkshopItem, Db, SubmitScore};
use futures_util::{stream, SinkExt, StreamExt};
use serde_json::json;
use std::{
    collections::HashMap,
    convert::Infallible,
    net::SocketAddr,
    sync::{Arc, Mutex},
    time::Duration,
};
use tokio::sync::broadcast;
use tower_http::cors::CorsLayer;

#[derive(Clone)]
struct AppState {
    db: Db,
    rooms: Arc<Mutex<HashMap<String, broadcast::Sender<String>>>>,
}

impl AppState {
    fn get_or_create_room(&self, room_id: &str) -> broadcast::Sender<String> {
        let mut map = self.rooms.lock().unwrap();
        map.entry(room_id.to_string())
            .or_insert_with(|| broadcast::channel(128).0)
            .clone()
    }
}

async fn health(State(state): State<AppState>) -> impl IntoResponse {
    let rooms_count = state.rooms.lock().unwrap().len();
    Json(json!({
        "ok": true,
        "service": "lilyco-arena-server",
        "version": "0.1.0",
        "active_rooms": rooms_count,
        "creator_share_pct": 85
    }))
}

async fn list_workshop(State(state): State<AppState>) -> impl IntoResponse {
    match state.db.list_workshop_items() {
        Ok(items) => Json(json!({ "ok": true, "items": items })).into_response(),
        Err(e) => (
            StatusCode::INTERNAL_SERVER_ERROR,
            Json(json!({ "ok": false, "error": e.to_string() })),
        )
            .into_response(),
    }
}

async fn create_workshop(
    State(state): State<AppState>,
    Json(req): Json<CreateWorkshopItem>,
) -> impl IntoResponse {
    match state.db.create_workshop_item(req) {
        Ok(item) => (StatusCode::CREATED, Json(json!({ "ok": true, "item": item }))).into_response(),
        Err(e) => (
            StatusCode::BAD_REQUEST,
            Json(json!({ "ok": false, "error": e.to_string() })),
        )
            .into_response(),
    }
}

async fn approve_workshop(
    State(state): State<AppState>,
    Path(id): Path<i64>,
) -> impl IntoResponse {
    match state.db.approve_workshop_item(id) {
        Ok(true) => Json(json!({ "ok": true, "id": id, "status": "approved" })).into_response(),
        Ok(false) => (StatusCode::NOT_FOUND, Json(json!({ "ok": false, "error": "not found" }))).into_response(),
        Err(e) => (
            StatusCode::INTERNAL_SERVER_ERROR,
            Json(json!({ "ok": false, "error": e.to_string() })),
        )
            .into_response(),
    }
}

async fn list_leaderboard(State(state): State<AppState>) -> impl IntoResponse {
    match state.db.list_leaderboard() {
        Ok(entries) => Json(json!({ "ok": true, "entries": entries })).into_response(),
        Err(e) => (
            StatusCode::INTERNAL_SERVER_ERROR,
            Json(json!({ "ok": false, "error": e.to_string() })),
        )
            .into_response(),
    }
}

async fn submit_score(
    State(state): State<AppState>,
    Json(req): Json<SubmitScore>,
) -> impl IntoResponse {
    match state.db.submit_score(req) {
        Ok(entry) => (StatusCode::CREATED, Json(json!({ "ok": true, "entry": entry }))).into_response(),
        Err(e) => (
            StatusCode::BAD_REQUEST,
            Json(json!({ "ok": false, "error": e.to_string() })),
        )
            .into_response(),
    }
}

/// Real WebSocket 1v1 PvP room relay (broadcasts player inputs/state within room_id)
async fn ws_room(
    ws: WebSocketUpgrade,
    Path(room_id): Path<String>,
    State(state): State<AppState>,
) -> impl IntoResponse {
    let tx = state.get_or_create_room(&room_id);
    ws.on_upgrade(move |socket| handle_room_socket(socket, room_id, tx))
}

async fn handle_room_socket(
    socket: WebSocket,
    room_id: String,
    tx: broadcast::Sender<String>,
) {
    let mut rx = tx.subscribe();
    let (mut sender, mut receiver) = socket.split();

    let peers = tx.receiver_count();
    let _ = tx.send(
        json!({ "type": "peer_joined", "room": room_id, "peers": peers }).to_string(),
    );

    let mut send_task = tokio::spawn(async move {
        while let Ok(msg) = rx.recv().await {
            if sender.send(Message::Text(msg.into())).await.is_err() {
                break;
            }
        }
    });

    let tx_in = tx.clone();
    let mut recv_task = tokio::spawn(async move {
        while let Some(Ok(Message::Text(text))) = receiver.next().await {
            let _ = tx_in.send(text.to_string());
        }
    });

    tokio::select! {
        _ = (&mut send_task) => recv_task.abort(),
        _ = (&mut recv_task) => send_task.abort(),
    }
}

/// OpenUI SSE stream for Lilyco Arena Workshop & Leaderboard ops dashboard
async fn openui_dashboard(State(state): State<AppState>) -> impl IntoResponse {
    let items = state.db.list_workshop_items().unwrap_or_default();
    let scores = state.db.list_leaderboard().unwrap_or_default();
    let approved = items.iter().filter(|i| i.status == "approved").count();
    let pending = items.iter().filter(|i| i.status == "pending").count();

    let payload = json!({
        "type": "openui.snapshot",
        "title": "Lilyco Arena 运营与工坊看板",
        "metrics": [
            { "label": "已上架 UGC 资产", "value": approved },
            { "label": "待审核投稿", "value": pending },
            { "label": "排行榜记录数", "value": scores.len() },
            { "label": "创作者分成", "value": "85%" }
        ]
    })
    .to_string();

    let stream = stream::iter(vec![Ok::<Event, Infallible>(
        Event::default().event("message").data(payload),
    )]);
    Sse::new(stream).keep_alive(KeepAlive::new().interval(Duration::from_secs(15)))
}

#[derive(serde::Deserialize)]
struct CatalogQuery {
    q: Option<String>,
}

async fn arknights_catalog(Query(query): Query<CatalogQuery>) -> impl IntoResponse {
    let mut list = arknights::curated_catalog();
    if let Some(q) = query.q {
        let needle = q.trim().to_lowercase();
        if !needle.is_empty() {
            list.retain(|op| {
                op.id.to_lowercase().contains(&needle)
                    || op.name_zh.to_lowercase().contains(&needle)
                    || op.name_en.to_lowercase().contains(&needle)
                    || op.role.to_lowercase().contains(&needle)
            });
        }
    }
    Json(json!({ "ok": true, "operators": list }))
}

async fn arknights_download(Json(req): Json<DownloadOperatorReq>) -> impl IntoResponse {
    let cid = req.char_id.trim().to_string();
    match arknights::download_operator(&cid).await {
        Ok(_) => Json(json!({
            "ok": true,
            "char_id": cid,
            "base_url": format!("/api/arknights/files/{cid}")
        }))
        .into_response(),
        Err(msg) => (
            StatusCode::BAD_REQUEST,
            Json(json!({ "ok": false, "error": msg })),
        )
            .into_response(),
    }
}

async fn arknights_file(Path((char_id, filename)): Path<(String, String)>) -> impl IntoResponse {
    let Some(path) = arknights::safe_asset_path(&char_id, &filename) else {
        return (StatusCode::NOT_FOUND, "not found").into_response();
    };
    let Ok(bytes) = std::fs::read(&path) else {
        return (StatusCode::INTERNAL_SERVER_ERROR, "read failed").into_response();
    };
    let mime = if filename.ends_with(".png") {
        "image/png"
    } else if filename.ends_with(".atlas") || filename.ends_with(".txt") {
        "text/plain; charset=utf-8"
    } else {
        "application/octet-stream"
    };
    Response::builder()
        .status(StatusCode::OK)
        .header(header::CONTENT_TYPE, mime)
        .body(Body::from(bytes))
        .unwrap()
}

async fn load_world_save(
    State(state): State<AppState>,
    Path(slot): Path<String>,
) -> impl IntoResponse {
    match state.db.load_world(&slot) {
        Ok(Some(raw)) => {
            let parsed: serde_json::Value =
                serde_json::from_str(&raw).unwrap_or_else(|_| json!({}));
            Json(json!({ "ok": true, "found": true, "data": parsed })).into_response()
        }
        Ok(None) => Json(json!({ "ok": true, "found": false })).into_response(),
        Err(e) => (
            StatusCode::INTERNAL_SERVER_ERROR,
            Json(json!({ "ok": false, "error": e.to_string() })),
        )
            .into_response(),
    }
}

async fn save_world_save(
    State(state): State<AppState>,
    Path(slot): Path<String>,
    Json(payload): Json<serde_json::Value>,
) -> impl IntoResponse {
    let raw = payload.to_string();
    match state.db.save_world(&slot, &raw) {
        Ok(_) => Json(json!({ "ok": true, "slot": slot })).into_response(),
        Err(e) => (
            StatusCode::INTERNAL_SERVER_ERROR,
            Json(json!({ "ok": false, "error": e.to_string() })),
        )
            .into_response(),
    }
}

#[tokio::main]
async fn main() {
    let db_path = std::env::var("ARENA_DB").unwrap_or_else(|_| "lilyco_arena.db".to_string());
    let db = Db::open(&db_path).expect("failed to initialize sqlite database");
    let state = AppState {
        db,
        rooms: Arc::new(Mutex::new(HashMap::new())),
    };

    let app = Router::new()
        .route("/api/health", get(health))
        .route("/api/workshop/items", get(list_workshop).post(create_workshop))
        .route("/api/workshop/items/{id}/approve", post(approve_workshop))
        .route("/api/leaderboard", get(list_leaderboard).post(submit_score))
        .route("/api/ws/room/{room_id}", get(ws_room))
        .route("/api/openui/dashboard", get(openui_dashboard))
        .route("/api/arknights/catalog", get(arknights_catalog))
        .route("/api/arknights/download", post(arknights_download))
        .route("/api/arknights/files/{char_id}/{filename}", get(arknights_file))
        .route("/api/world/save/{slot}", get(load_world_save).post(save_world_save))
        .layer(CorsLayer::permissive())
        .with_state(state);

    let addr = SocketAddr::from(([127, 0, 0, 1], 4891));
    println!("Lilyco Arena Rust server listening on http://{addr}");
    let listener = tokio::net::TcpListener::bind(addr).await.unwrap();
    axum::serve(listener, app).await.unwrap();
}
