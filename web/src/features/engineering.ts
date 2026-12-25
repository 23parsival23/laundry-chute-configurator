/** Pure TypeScript helpers for print bed fit, auto counterweight sizing, and print/cost estimation. */

import type { ChuteParams } from '../types';

export type BedFitStatus = 'ok' | 'diagonal' | 'split_required';

export interface BedFitResult {
  readonly status: BedFitStatus;
  readonly bedSizeMm: number;
  readonly partSpanMm: number;
  readonly diagonalMm: number;
  readonly message: string;
}

export function checkPrintBedFit(p: ChuteParams, bedSizeMm: number): BedFitResult {
  const rOut = p.pipeOdMm * 0.5 + 0.2 + p.sleeveWallMm;
  const lidOd = (rOut + 5.5) * 2 - 2;
  const hingeSpan = lidOd + 28; // includes protruding hinge eye & Tr 32x4 collar
  const diagonal = Math.SQRT2 * bedSizeMm;

  if (hingeSpan <= bedSizeMm - 8) {
    return { status: 'ok', bedSizeMm, partSpanMm: hingeSpan, diagonalMm: diagonal, message: `Passt direkt auf ${bedSizeMm}×${bedSizeMm} mm.` };
  }
  if (lidOd <= bedSizeMm - 6 && hingeSpan <= diagonal - 24) {
    return { status: 'diagonal', bedSizeMm, partSpanMm: hingeSpan, diagonalMm: diagonal, message: `Diagonal (45°) auf ${bedSizeMm}×${bedSizeMm} mm drucken.` };
  }
  return { status: 'split_required', bedSizeMm, partSpanMm: hingeSpan, diagonalMm: diagonal, message: `Zu groß für ${bedSizeMm}×${bedSizeMm} mm — Trennschnitt / Schwalbenschwanz aktivieren.` };
}

export interface AutoCounterweightResult {
  readonly bulletOdMm: number;
  readonly bulletLengthMm: number;
  readonly fillMassKg: number;
}

export function autoSizeCounterweight(targetTorqueNm: number, dropAngleDeg: number, pipeIdMm: number): AutoCounterweightResult {
  const safeTorque = Math.max(0.25, Math.min(4.0, targetTorqueNm));
  const cosDrop = Math.max(0.5, Math.cos((dropAngleDeg * Math.PI) / 180));
  const baseLen = Math.max(115, Math.min(240, 110 + pipeIdMm * 0.29));
  const armM = (20 + baseLen * 0.62) * 0.001;
  const massKg = Math.max(0.25, Math.min(2.0, safeTorque / (9.80665 * armM * cosDrop)));
  const odMm = Math.max(46, Math.min(80, Math.round(42 + Math.sqrt(massKg) * 19)));
  return {
    bulletOdMm: odMm,
    bulletLengthMm: Math.round(baseLen),
    fillMassKg: Number(massKg.toFixed(2)),
  };
}

export interface CostEstimate {
  readonly filamentGrams: number;
  readonly printHours: number;
  readonly filamentEur: number;
  readonly hardwareEur: number;
  readonly totalEur: number;
}

export function estimatePrintAndCost(p: ChuteParams, filamentEurPerKg: number): CostEstimate {
  const rOut = p.pipeOdMm * 0.5 + 0.2 + p.sleeveWallMm;
  const sleeveVolCm3 = (Math.PI * (rOut * rOut - (rOut - p.sleeveWallMm) ** 2) * p.sleeveHeightMm) / 1000;
  const lidVolCm3 = (Math.PI * (rOut + 4.5) ** 2 * (p.lidThicknessMm * 0.58)) / 1000;
  const bulletVolCm3 = (Math.PI * (p.bulletOdMm * 0.5) ** 2 * p.bulletLengthMm * 0.34) / 1000;
  const tpuVolCm3 = (Math.PI * rOut * 2 * 45) / 1000 + (p.bumperEnabled ? 6 : 0);
  const density = p.materialId === 'asa' ? 1.07 : p.materialId === 'petg-cf' ? 1.29 : 1.27;
  const filamentGrams = Math.round((sleeveVolCm3 + lidVolCm3 + bulletVolCm3) * density * 0.72 + tpuVolCm3 * 1.21);
  const printHours = Number((filamentGrams / 52).toFixed(1));
  const filamentEur = Number(((filamentGrams / 1000) * filamentEurPerKg).toFixed(2));
  const hardwareEur = Number((6.5 + p.clampBoltCount * 0.85 + p.bulletFillMassKg * 4.2).toFixed(2));
  return {
    filamentGrams,
    printHours,
    filamentEur,
    hardwareEur,
    totalEur: Number((filamentEur + hardwareEur).toFixed(2)),
  };
}

export function buildSlicerModifierConfigXml(p: ChuteParams): string {
  return `<?xml version="1.0" encoding="UTF-8"?>
<config>
  <object id="1">
    <metadata key="name" value="Clamp_Sleeve"/>
    <metadata key="wall_loops" value="6"/>
    <metadata key="sparse_infill_density" value="100%"/>
    <metadata key="modifier_zone" value="M6_clamp_flange_and_hinge_clevis"/>
  </object>
  <object id="2">
    <metadata key="name" value="Lid_Hinge_Monolith"/>
    <metadata key="wall_loops" value="6"/>
    <metadata key="sparse_infill_density" value="100%"/>
    <metadata key="modifier_zone" value="Tr32x4_stud_and_608_bearing_eye"/>
  </object>
  <object id="3">
    <metadata key="name" value="Seal_Ring_TPU"/>
    <metadata key="sparse_infill_density" value="100%"/>
  </object>
  <object id="4">
    <metadata key="name" value="CW_Bullet_Body"/>
    <metadata key="wall_loops" value="5"/>
    <metadata key="xy_hole_compensation" value="0.20mm"/>
    <metadata key="modifier_zone" value="neck_and_rear_cap_internal_threads"/>
  </object>
  <object id="5">
    <metadata key="name" value="CW_Bullet_Lid"/>
    <metadata key="wall_loops" value="4"/>
  </object>
  <object id="6">
    <metadata key="name" value="Stop_Bumper_TPU"/>
    <metadata key="enabled" value="${p.bumperEnabled ? 'true' : 'false'}"/>
    <metadata key="sparse_infill_pattern" value="gyroid"/>
    <metadata key="sparse_infill_density" value="20%"/>
  </object>
</config>`;
}
