#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use std::fs;
use tauri::Manager;

fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_updater::Builder::new().build())
        .setup(|app| {
            // Clear stale WebView2 Service Worker / CacheStorage once per version bump
            // so upgrading users never hit a cached index.html white screen.
            let current_ver = env!("CARGO_PKG_VERSION");
            if let Ok(data_dir) = app.path().app_data_dir() {
                let _ = fs::create_dir_all(&data_dir);
                let marker = data_dir.join(".webview_cache_version");
                let saved = fs::read_to_string(&marker).unwrap_or_default();
                if saved.trim() != current_ver {
                    if let Some(win) = app.get_webview_window("main") {
                        let _ = win.clear_all_browsing_data();
                    }
                    let _ = fs::write(&marker, current_ver);
                }
            }
            Ok(())
        })
        .on_window_event(|window, event| {
            // Ensure WebView2 child handles cannot linger and lock the executable during upgrades/uninstalls.
            if window.label() == "main" && matches!(event, tauri::WindowEvent::Destroyed) {
                std::process::exit(0);
            }
        })
        .run(tauri::generate_context!())
        .expect("Fehler beim Starten der Tauri-Anwendung");
}
