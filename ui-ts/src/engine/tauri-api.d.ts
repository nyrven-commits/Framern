/* Deklarasi tipe untuk @tauri-apps/api/core.
 * Hanya diperlukan untuk typecheck saat VITE_ENGINE_MODE=native.
 * Saat mode mock (default) modul ini tidak pernah dimuat. */
declare module '@tauri-apps/api/core' {
  export function invoke(cmd: string, args?: any): Promise<any>;
}
