/** Dedicated Web Worker running WASM meshing & exports off the UI thread with Transferables. */

import type { ChuteParams, MechanicsSummary, PartBuffers } from '../types';

export type WorkerRequest =
  | { readonly type: 'rebuild'; readonly params: ChuteParams }
  | { readonly type: 'export_3mf'; readonly params: ChuteParams }
  | { readonly type: 'export_stl'; readonly params: ChuteParams; readonly partIndex: number };

export type WorkerResponse =
  | { readonly type: 'mesh_ready'; readonly parts: PartBuffers[]; readonly mechanics: MechanicsSummary }
  | { readonly type: 'export_ready'; readonly filename: string; readonly bytes: Uint8Array; readonly mime: string }
  | { readonly type: 'error'; readonly message: string };

// Placeholder interface matching core-wasm wasm-bindgen output.
interface WasmModule {
  default: () => Promise<void>;
  WasmChuteConfig: new () => {
    set_pipe_mm(od: number, id: number): void;
    set_sleeve(h: number, w: number, rotDeg: number): void;
    set_counterweight(od: number, len: number, kg: number, dropDeg: number): void;
    set_bumper(enabled: boolean, angleDeg: number): void;
    build_part_buffers(idx: number): PartBuffers;
    export_all_3mf(): Uint8Array;
    export_part_stl(idx: number): Uint8Array;
    mechanics_summary(): Float32Array;
  };
}

let wasmMod: WasmModule | null = null;

async function ensureWasm(): Promise<WasmModule> {
  if (wasmMod) return wasmMod;
  const mod = (await import('../wasm/laundry_chute_wasm.js')) as unknown as WasmModule;
  await mod.default();
  wasmMod = mod;
  return mod;
}

self.onmessage = async (event: MessageEvent<WorkerRequest>) => {
  try {
    const mod = await ensureWasm();
    const cfg = new mod.WasmChuteConfig();
    const p = event.data.params;
    cfg.set_pipe_mm(p.pipeOdMm, p.pipeIdMm);
    cfg.set_sleeve(p.sleeveHeightMm, p.sleeveWallMm, p.clampRotationDeg);
    cfg.set_counterweight(p.bulletOdMm, p.bulletLengthMm, p.bulletFillMassKg, p.leverDropAngleDeg);
    cfg.set_bumper(p.bumperEnabled, p.bumperContactAngleDeg);

    if (event.data.type === 'rebuild') {
      const parts: PartBuffers[] = [];
      const transfers: ArrayBuffer[] = [];
      for (let i = 0; i < 6; i++) {
        const part = cfg.build_part_buffers(i);
        parts.push(part);
        transfers.push(
          part.positions.buffer as ArrayBuffer,
          part.normals.buffer as ArrayBuffer,
          part.indices.buffer as ArrayBuffer,
          part.color.buffer as ArrayBuffer,
        );
      }
      const m = cfg.mechanics_summary();
      const mechanics: MechanicsSummary = {
        threadCoreDiameterMm: m[0] ?? 0,
        staticStress1gMpa: m[1] ?? 0,
        shockStress8gMpa: m[2] ?? 0,
        shockStress15gMpa: m[3] ?? 0,
        safetyFactorNoBumper15g: m[4] ?? 0,
        safetyFactorWithBumper15g: m[5] ?? 0,
        closingTorqueNm: m[6] ?? 0,
        openClearanceToPipeMm: m[7] ?? 0,
      };
      (self as DedicatedWorkerGlobalScope).postMessage(
        { type: 'mesh_ready', parts, mechanics } satisfies WorkerResponse,
        transfers,
      );
      return;
    }

    if (event.data.type === 'export_3mf') {
      const bytes = cfg.export_all_3mf();
      (self as DedicatedWorkerGlobalScope).postMessage(
        {
          type: 'export_ready',
          filename: `waescheschachtklappe_${p.pipePresetId}_v5.3mf`,
          bytes,
          mime: 'model/3mf',
        } satisfies WorkerResponse,
        [bytes.buffer as ArrayBuffer],
      );
      return;
    }

    if (event.data.type === 'export_stl') {
      const bytes = cfg.export_part_stl(event.data.partIndex);
      (self as DedicatedWorkerGlobalScope).postMessage(
        {
          type: 'export_ready',
          filename: `part_${event.data.partIndex}_${p.pipePresetId}.stl`,
          bytes,
          mime: 'model/stl',
        } satisfies WorkerResponse,
        [bytes.buffer as ArrayBuffer],
      );
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    (self as DedicatedWorkerGlobalScope).postMessage({ type: 'error', message } satisfies WorkerResponse);
  }
};
