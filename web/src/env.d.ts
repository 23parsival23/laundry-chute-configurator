/// <reference types="vite/client" />

declare module '@tauri-apps/plugin-updater' {
  export interface Update {
    readonly version: string;
    downloadAndInstall(): Promise<void>;
  }
  export function check(): Promise<Update | null>;
}

declare module '*wasm/laundry_chute_wasm.js' {
  export default function init(): Promise<void>;
  export class WasmChuteConfig {
    constructor();
    set_pipe_mm(od: number, id: number): void;
    set_sleeve(h: number, w: number, rotDeg: number): void;
    set_counterweight(od: number, len: number, kg: number, dropDeg: number): void;
    set_bumper(enabled: boolean, angleDeg: number): void;
    build_part_buffers(idx: number): import('../types').PartBuffers;
    export_all_3mf(): Uint8Array;
    export_part_stl(idx: number): Uint8Array;
    mechanics_summary(): Float32Array;
  }
}
