#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use libloading::Library;
use serde::{Deserialize, Serialize};
use std::env;
use std::ffi::CString;
use std::os::raw::c_void;
use std::path::PathBuf;
use std::sync::Mutex;
use std::thread::ThreadId;

/*-----------------------------------------------------------------------------
  C API function pointer types (mirror engine-cpp/include/framern_c_api.h).
-----------------------------------------------------------------------------*/
type FnCreateEngine = unsafe extern "C" fn(*mut *mut c_void, *mut c_void) -> i32;
type FnDestroyEngine = unsafe extern "C" fn(*mut c_void) -> i32;
type FnSetViewport = unsafe extern "C" fn(*mut c_void, i32, i32, i32, i32, i32) -> i32;
type FnSetPerfMode = unsafe extern "C" fn(*mut c_void, i32) -> i32;
type FnSetPlayhead = unsafe extern "C" fn(*mut c_void, f32) -> i32;
type FnLoadScene = unsafe extern "C" fn(*mut c_void, *const i8) -> i32;
type FnRender = unsafe extern "C" fn(*mut c_void) -> i32;
type FnVersion = unsafe extern "C" fn() -> *const i8;

const FRAMERN_OK: i32 = 0;

/*-----------------------------------------------------------------------------
  Native engine state.
  Semua akses ke pointer D3D11 (yang bukan `Send`) diserialisasi melalui
  Mutex, sehingga aman untuk diimplementasikan `Send + Sync` secara manual.
-----------------------------------------------------------------------------*/
pub struct NativeEngine {
    lib: Mutex<Option<Library>>,
    handle: Mutex<Option<*mut c_void>>,
    creation_thread: Mutex<Option<ThreadId>>,
}

// Sound: seluruh operasi pada pointer mentah dilindungi Mutex, tidak ada
// akses bersamaan dari thread berbeda. Pada Windows, operasi HWND (child
// window, ShowWindow, SetWindowPos) tidak boleh dipanggil secara konkuren
// dari thread yang berbeda; Mutex dijamin men serialisasi semua akses ke
// engine, sehingga aman di UI thread Windows.
unsafe impl Send for NativeEngine {}
unsafe impl Sync for NativeEngine {}

impl NativeEngine {
    pub fn new() -> Self {
        Self {
            lib: Mutex::new(None),
            handle: Mutex::new(None),
            creation_thread: Mutex::new(None),
        }
    }

    fn lib_ref(&self) -> Result<std::sync::MutexGuard<'_, Option<Library>>, String> {
        self.lib.lock().map_err(|e| e.to_string())
    }

    fn handle_opt(&self) -> Result<*mut c_void, String> {
        let guard = self.handle.lock().map_err(|e| e.to_string())?;
        guard.ok_or("engine not initialized".to_string())
    }

    /*-----------------------------------------------------------------------------
      Resolve lokasi framern_engine.dll relatif terhadap executable Tauri.
      Urutan pencarian:
        1. <exe_dir>/framern_engine.dll               (sejajar dengan .exe)
        2. <exe_dir>/native/framern_engine.dll        (folder native/)
      Jeda kode Cargo di dev mode juga dipertimbangkan agar `cargo tauri dev`
      tetap dapat menemukan DLL yang disalin CMake ke src-tauri/native/.
    -----------------------------------------------------------------------------*/
    fn dll_candidates() -> Vec<PathBuf> {
        let mut candidates: Vec<PathBuf> = Vec::new();
        if let Ok(exe) = env::current_exe() {
            if let Some(parent) = exe.parent() {
                candidates.push(parent.join("framern_engine.dll"));
                candidates.push(parent.join("native").join("framern_engine.dll"));
            }
        }
        // Fallback untuk development: src-tauri/native/ relatif workspace root.
        if let Ok(cwd) = env::current_dir() {
            candidates.push(cwd.join("src-tauri").join("native").join("framern_engine.dll"));
            candidates.push(cwd.join("native").join("framern_engine.dll"));
        }
        candidates
    }

    pub fn ensure_loaded(&self) -> Result<(), String> {
        {
            let lib_guard = self.lib_ref()?;
            if lib_guard.is_some() {
                return Ok(());
            }
        }
        let mut last_err = String::new();
        for cand in Self::dll_candidates() {
            let path_str = cand.to_string_lossy().to_string();
            match unsafe { Library::new(&cand) } {
                Ok(lib) => {
                    let mut g = self.lib_ref()?;
                    *g = Some(lib);
                    eprintln!("[framern] framern_engine.dll loaded from: {}", path_str);
                    return Ok(());
                }
                Err(e) => last_err = format!("{} ({})", e, path_str),
            }
        }
        Err(format!("framern_engine.dll not found: {}", last_err))
    }

    pub fn create_engine(&self, hwnd: usize) -> Result<*mut c_void, String> {
        self.ensure_loaded()?;
        let handle = {
            let lib_guard = self.lib_ref()?;
            let lib = lib_guard.as_ref().ok_or("library not loaded")?;
            unsafe {
                let create: libloading::Symbol<FnCreateEngine> = lib
                    .get(b"framern_engine_create\0")
                    .map_err(|e| format!("framern_engine_create not found: {}", e))?;
                let mut handle: *mut c_void = std::ptr::null_mut();
                let res = create(&mut handle, hwnd as *mut c_void);
                if res != FRAMERN_OK || handle.is_null() {
                    return Err(format!("framern_engine_create returned {}", res));
                }
                handle
            }
        }; // lib_guard dropped here
        *self.handle.lock().map_err(|e| e.to_string())? = Some(handle);
        /* Catat thread yang membuat engine (Windows UI thread affinity). */
        *self.creation_thread.lock().map_err(|e| e.to_string())? = Some(std::thread::current().id());
        Ok(handle)
    }

    /* Verifikasi bahwa pemanggilan terjadi pada thread yang sama dengan
     * create_engine. Pada Windows, operasi HWND harus serial; Mutex dijamin
     * menjamin ini, tetapi pengecekan ThreadId memberi deteksi dinamis
     * jika command Tauri dieksekusi di thread pool yang berbeda. */
    fn check_ui_thread(&self) -> Result<(), String> {
        let creator = self
            .creation_thread
            .lock()
            .map_err(|e| e.to_string())?;
        match *creator {
            Some(tid) if tid != std::thread::current().id() => {
                Err("engine operation on non-creation thread (Windows UI thread affinity)".to_string())
            }
            _ => Ok(()),
        }
    }

    pub fn destroy_engine(&self) -> Result<(), String> {
        let mut handle_guard = self.handle.lock().map_err(|e| e.to_string())?;
        if let Some(handle) = handle_guard.take() {
            if !handle.is_null() {
                let lib_guard = self.lib_ref()?;
                if let Some(lib) = lib_guard.as_ref() {
                    unsafe {
                        let destroy: libloading::Symbol<FnDestroyEngine> = lib
                            .get(b"framern_engine_destroy\0")
                            .map_err(|e| format!("framern_engine_destroy not found: {}", e))?;
                        let _ = destroy(handle);
                    }
                }
            }
        }
        Ok(())
    }

    pub fn version(&self) -> Result<String, String> {
        self.ensure_loaded()?;
        let lib_guard = self.lib_ref()?;
        let lib = lib_guard.as_ref().ok_or("library not loaded")?;
        let version: libloading::Symbol<FnVersion> = unsafe {
            lib.get(b"framern_engine_version\0")
                .map_err(|e| format!("framern_engine_version not found: {}", e))?
        };
        let ptr = unsafe { version() };
        if ptr.is_null() {
            return Ok("unknown".to_string());
        }
        let c_str = unsafe { std::ffi::CStr::from_ptr(ptr) };
        Ok(c_str.to_string_lossy().into_owned())
    }
}

impl Default for NativeEngine {
    fn default() -> Self {
        Self::new()
    }
}

impl Drop for NativeEngine {
    fn drop(&mut self) {
        let _ = self.destroy_engine();
        let _ = self.lib_ref().map(|mut g| g.take());
    }
}

/*-----------------------------------------------------------------------------
  Command request/response types.
-----------------------------------------------------------------------------*/
#[derive(Debug, Serialize, Deserialize)]
pub struct ViewportRequest {
    pub x: i32,
    pub y: i32,
    pub w: i32,
    pub h: i32,
    pub visible: bool,
}

#[derive(Debug, Serialize)]
pub struct EngineResult {
    pub ok: bool,
    pub error: Option<String>,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct PlayheadRequest {
    pub playhead: f32,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct LoadSceneRequest {
    pub scene_json: String,
}

/*-----------------------------------------------------------------------------
  IPC commands exposed to ui-ts via `invoke`.
-----------------------------------------------------------------------------*/
/* engine_init mengambil HWND langsung dari WebviewWindow Tauri (bukan dari
 * JS), sehingga frontend tidak perlu mengetahui atau mengirim handle window.
 * Dipanggil sekali saat preview slot siap (mode native). */
#[tauri::command]
fn engine_init(window: tauri::WebviewWindow, state: tauri::State<'_, NativeEngine>) -> EngineResult {
    let result = (|| -> Result<(), String> {
        #[cfg(target_os = "windows")]
        {
            let hwnd = match window.hwnd() {
                Ok(hwnd) => hwnd.0 as usize,
                Err(e) => return Err(format!("gagal mengambil HWND webview: {}", e)),
            };
            state.create_engine(hwnd)?;
        }
        #[cfg(not(target_os = "windows"))]
        {
            return Err("native engine hanya didukung pada Windows".to_string());
        }
        Ok(())
    })();
    EngineResult {
        ok: result.is_ok(),
        error: result.err(),
    }
}

#[tauri::command]
fn engine_set_viewport(state: tauri::State<'_, NativeEngine>, req: ViewportRequest) -> EngineResult {
    let result = (|| -> Result<(), String> {
        state.check_ui_thread()?;
        let handle = state.handle_opt()?;
        let lib_guard = state.lib_ref()?;
        let lib = lib_guard.as_ref().ok_or("library not loaded")?;
        unsafe {
            let set_viewport: libloading::Symbol<FnSetViewport> = lib
                .get(b"framern_engine_set_viewport\0")
                .map_err(|e| format!("framern_engine_set_viewport not found: {}", e))?;
            let res = set_viewport(handle, req.x, req.y, req.w, req.h, if req.visible { 1 } else { 0 });
            if res != FRAMERN_OK {
                return Err(format!("set_viewport returned {}", res));
            }
        }
        Ok(())
    })();
    EngineResult {
        ok: result.is_ok(),
        error: result.err(),
    }
}

#[tauri::command]
fn engine_set_perf_mode(
    state: tauri::State<'_, NativeEngine>,
    enabled: bool,
) -> EngineResult {
    let result = (|| -> Result<(), String> {
        let handle = state.handle_opt()?;
        let lib_guard = state.lib_ref()?;
        let lib = lib_guard.as_ref().ok_or("library not loaded")?;
        unsafe {
            let set_perf: libloading::Symbol<FnSetPerfMode> = lib
                .get(b"framern_engine_set_perf_mode\0")
                .map_err(|e| format!("framern_engine_set_perf_mode not found: {}", e))?;
            let res = set_perf(handle, if enabled { 1 } else { 0 });
            if res != FRAMERN_OK {
                return Err(format!("set_perf_mode returned {}", res));
            }
        }
        Ok(())
    })();
    EngineResult {
        ok: result.is_ok(),
        error: result.err(),
    }
}

#[tauri::command]
fn engine_set_playhead(
    state: tauri::State<'_, NativeEngine>,
    req: PlayheadRequest,
) -> EngineResult {
    let result = (|| -> Result<(), String> {
        let handle = state.handle_opt()?;
        let lib_guard = state.lib_ref()?;
        let lib = lib_guard.as_ref().ok_or("library not loaded")?;
        unsafe {
            let set_playhead: libloading::Symbol<FnSetPlayhead> = lib
                .get(b"framern_engine_set_playhead\0")
                .map_err(|e| format!("framern_engine_set_playhead not found: {}", e))?;
            let res = set_playhead(handle, req.playhead);
            if res != FRAMERN_OK {
                return Err(format!("set_playhead returned {}", res));
            }
        }
        Ok(())
    })();
    EngineResult {
        ok: result.is_ok(),
        error: result.err(),
    }
}

#[tauri::command]
fn engine_load_scene(
    state: tauri::State<'_, NativeEngine>,
    req: LoadSceneRequest,
) -> EngineResult {
    let result = (|| -> Result<(), String> {
        let handle = state.handle_opt()?;
        let lib_guard = state.lib_ref()?;
        let lib = lib_guard.as_ref().ok_or("library not loaded")?;
        let c_scene = CString::new(req.scene_json.clone()).map_err(|e| e.to_string())?;
        unsafe {
            let load_scene: libloading::Symbol<FnLoadScene> = lib
                .get(b"framern_engine_load_scene\0")
                .map_err(|e| format!("framern_engine_load_scene not found: {}", e))?;
            let res = load_scene(handle, c_scene.as_ptr());
            if res != FRAMERN_OK {
                return Err(format!("load_scene returned {}", res));
            }
        }
        Ok(())
    })();
    EngineResult {
        ok: result.is_ok(),
        error: result.err(),
    }
}

#[tauri::command]
fn engine_render(state: tauri::State<'_, NativeEngine>) -> EngineResult {
    let result = (|| -> Result<(), String> {
        let handle = state.handle_opt()?;
        let lib_guard = state.lib_ref()?;
        let lib = lib_guard.as_ref().ok_or("library not loaded")?;
        unsafe {
            let render: libloading::Symbol<FnRender> = lib
                .get(b"framern_engine_render\0")
                .map_err(|e| format!("framern_engine_render not found: {}", e))?;
            let res = render(handle);
            if res != FRAMERN_OK {
                return Err(format!("render returned {}", res));
            }
        }
        Ok(())
    })();
    EngineResult {
        ok: result.is_ok(),
        error: result.err(),
    }
}

#[tauri::command]
fn engine_shutdown(state: tauri::State<'_, NativeEngine>) -> EngineResult {
    let result = state.destroy_engine();
    EngineResult {
        ok: result.is_ok(),
        error: result.err(),
    }
}

/*-----------------------------------------------------------------------------
  Tauri app entry point.
-----------------------------------------------------------------------------*/
fn main() {
    let _ = tauri::Builder::default()
        .manage(NativeEngine::default())
        .invoke_handler(tauri::generate_handler![
            engine_init,
            engine_set_viewport,
            engine_set_perf_mode,
            engine_set_playhead,
            engine_load_scene,
            engine_render,
            engine_shutdown,
        ])
        .run(tauri::generate_context!());
}
