#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use std::fs;

use tauri::{
    ipc::{InvokeBody, Request},
    WebviewWindow,
};
use tauri_plugin_dialog::DialogExt;

#[tauri::command]
async fn save_pdf(window: WebviewWindow, request: Request<'_>) -> Result<bool, String> {
    let InvokeBody::Raw(bytes) = request.body() else {
        return Err("未收到 PDF 文件。".into());
    };
    if !bytes.starts_with(b"%PDF-") {
        return Err("文件内容不是有效的 PDF。".into());
    }
    let bytes = bytes.clone();
    tauri::async_runtime::spawn_blocking(move || {
        let path = window
            .dialog()
            .file()
            .set_parent(&window)
            .set_title("保存 PDF")
            .set_file_name("数学运算练习.pdf")
            .add_filter("PDF", &["pdf"])
            .blocking_save_file();
        let Some(path) = path else { return Ok(false) };
        let path = path.into_path().map_err(|error| error.to_string())?;
        fs::write(path, bytes).map_err(|error| format!("无法写入所选文件。{error}"))?;
        Ok(true)
    })
    .await
    .map_err(|error| error.to_string())?
}

#[cfg(windows)]
fn startup_message(message: &str) {
    use windows_sys::Win32::UI::WindowsAndMessaging::{MessageBoxW, MB_ICONERROR, MB_OK};

    let title: Vec<u16> = "MathPractice Desktop".encode_utf16().chain([0]).collect();
    let message: Vec<u16> = message.encode_utf16().chain([0]).collect();
    // The strings are null-terminated UTF-16 buffers that live through the call.
    unsafe {
        MessageBoxW(std::ptr::null_mut(), message.as_ptr(), title.as_ptr(), MB_OK | MB_ICONERROR);
    }
}

fn main() {
    #[cfg(windows)]
    if tauri::webview_version().is_err() {
        startup_message(
            "无法找到 Microsoft Edge WebView2 Runtime。\n\n请安装微软官方的 WebView2 Evergreen Runtime（x64），再重新打开 MathPractice.exe。\n\n离线电脑可使用微软提供的 Evergreen 独立安装程序。",
        );
        return;
    }

    let result = tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .invoke_handler(tauri::generate_handler![save_pdf])
        .run(tauri::generate_context!());
    if let Err(error) = result {
        #[cfg(windows)]
        startup_message(&format!("无法启动 MathPractice Desktop。\n\n{error}"));
        #[cfg(not(windows))]
        eprintln!("{error}");
    }
}
