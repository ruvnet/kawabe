// Kawabe for Windows: the game's own files in a window drawn by WebView2 (the Edge engine, which carries WebGPU, WebAudio and the Gamepad API).
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

fn main() {
    tauri::Builder::default().run(tauri::generate_context!()).expect("Kawabe could not start");
}
