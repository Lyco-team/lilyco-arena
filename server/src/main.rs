mod db;

use axum::{
    extract::{
        ws::{Message, WebSocket, WebSocketUpgrade},
        Path, State,
    },
    http::StatusCode,
    response::{
        sse::{Event, KeepAlive, Sse},
        IntoResponse,
    },
    routing::{get, post},
    Json, Router,
};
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
        .layer(CorsLayer::permissive())
        .with_state(state);

    let addr = SocketAddr::from(([127, 0, 0, 1], 4891));
    println!("Lilyco Arena Rust server listening on http://{addr}");
    let listener = tokio::net::TcpListener::bind(addr).await.unwrap();
    axum::serve(listener, app).await.unwrap();
}
