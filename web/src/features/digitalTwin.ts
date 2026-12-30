/** Digital Twin impact dynamics, granulate counterweight optimizer & Wöhler (S-N) fatigue life model. */

import type { ChuteParams, FillMaterialId } from '../types';

export interface FillMaterialPreset {
  readonly id: FillMaterialId;
  readonly label: string;
  readonly bulkDensityKgM3: number;
  readonly costEurPerKg: number;
  readonly note: string;
}

export const FILL_MATERIALS: readonly FillMaterialPreset[] = [
  { id: 'steel_shot', label: 'Stahlkugeln (Standard · 4,6 kg/L)', bulkDensityKgM3: 4600, costEurPerKg: 4.2, note: 'Sauber, ungiftig, kompakt' },
  { id: 'lead_shot', label: 'Bleischrot (sehr kurz · 6,8 kg/L)', bulkDensityKgM3: 6800, costEurPerKg: 7.5, note: 'Nur dicht verschlossen verwenden (RoHS/REACH beachten)' },
  { id: 'tungsten', label: 'Wolframgranulat (ultra-kurz · 11,2 kg/L)', bulkDensityKgM3: 11200, costEurPerKg: 58.0, note: 'Kürzeste mögliche Bauform, teuer' },
  { id: 'concrete', label: 'Beton / Mörtel (günstig · 2,2 kg/L)', bulkDensityKgM3: 2200, costEurPerKg: 0.4, note: 'Aushärten lassen, größeres Volumen' },
  { id: 'sand', label: 'Quarzsand trocken (1,6 kg/L)', bulkDensityKgM3: 1600, costEurPerKg: 0.3, note: 'Sehr günstig, längste Patrone' },
];

export interface ShortestCwResult {
  readonly minLengthMm: number;
  readonly bulletOdMm: number;
  readonly fillMassKg: number;
  readonly torqueNm: number;
  readonly fillLabel: string;
}

export function calculateShortestCounterweight(
  targetTorqueNm: number,
  bulletOdMm: number,
  wallMm: number,
  dropAngleDeg: number,
  fillId: FillMaterialId,
): ShortestCwResult {
  const fill = FILL_MATERIALS.find((f) => f.id === fillId) ?? FILL_MATERIALS[0]!;
  const safeT = Math.max(0.25, Math.min(4.0, targetTorqueNm));
  const rInM = Math.max(0.010, (bulletOdMm - 2 * wallMm) * 0.5 * 0.001);
  const cosD = Math.max(0.5, Math.cos((dropAngleDeg * Math.PI) / 180));

  for (let lenMm = 45; lenMm <= 360; lenMm++) {
    const lM = lenMm * 0.001;
    const massKg = fill.bulkDensityKgM3 * Math.PI * rInM * rInM * lM;
    const torque = massKg * 9.80665 * (0.02 + 0.62 * lM) * cosD;
    if (torque >= safeT) {
      return {
        minLengthMm: lenMm,
        bulletOdMm,
        fillMassKg: Number(massKg.toFixed(2)),
        torqueNm: Number(torque.toFixed(2)),
        fillLabel: fill.label,
      };
    }
  }
  const lM = 0.36;
  const massKg = fill.bulkDensityKgM3 * Math.PI * rInM * rInM * lM;
  return {
    minLengthMm: 360,
    bulletOdMm,
    fillMassKg: Number(massKg.toFixed(2)),
    torqueNm: Number((massKg * 9.80665 * (0.02 + 0.62 * lM) * cosD).toFixed(2)),
    fillLabel: fill.label,
  };
}

export interface DigitalTwinInput {
  readonly laundryMassKg: number;      // Default 12.5 kg (range 10-15 kg standard)
  readonly dropHeightM: number;        // Default 5.0 m
  readonly dropsPerDay: number;        // Default 8 cycles/day
  readonly chuteFrictionFactor: number;// 0.65..1.0 (0.82 = typical DN300 PVC-U drag+friction)
  readonly targetLifeCycles: number;   // Default 50_000 cycles (~17 years at 8/day)
}

export const DEFAULT_TWIN_INPUT: DigitalTwinInput = {
  laundryMassKg: 12.5,
  dropHeightM: 5.0,
  dropsPerDay: 8,
  chuteFrictionFactor: 0.82,
  targetLifeCycles: 50000,
};

export interface DigitalTwinResult {
  readonly impactVelocityMs: number;
  readonly kineticEnergyJ: number;
  readonly peakForceN: number;
  readonly threadStressMpa: number;
  readonly lidBendingStressMpa: number;
  readonly hingeShaftStressMpa: number;
  readonly clampBoltStressMpa: number;
  readonly allowableMpa: number;
  readonly maxStressMpa: number;
  readonly criticalZone: string;
  readonly safetyFactor: number;
  readonly failed: boolean;
  readonly estimatedCycles: number;
  readonly estimatedYears: number;
  readonly springAssistNm: number;
}

export function runDigitalTwinAnalysis(p: ChuteParams, input: DigitalTwinInput): DigitalTwinResult {
  const g = 9.80665;
  const vVac = Math.sqrt(2 * g * Math.max(0.5, input.dropHeightM));
  const vEff = vVac * Math.max(0.5, Math.min(1.0, input.chuteFrictionFactor));
  const eKin = 0.5 * input.laundryMassKg * vEff * vEff;

  // Soft textile package deceleration duration (~35–45 ms, slightly longer with TPU bumper cushion)
  const dtImpact = p.bumperEnabled ? 0.048 : 0.032;
  const peakForceN = (input.laundryMassKg * vEff) / dtImpact;

  // Allowable Z-layer tensile/bending strength by selected filament & infill efficiency
  const baseZ = p.materialId === 'asa' ? 21.0 : p.materialId === 'petg-cf' ? 22.0 : 24.0;
  const infillFactor = 0.45 + 0.55 * (p.counterweightInfillPct / 100);
  const allowableMpa = baseZ * infillFactor;

  // 1) Lid bending stress (simply supported circular plate hit at center by soft bag)
  const lidT = Math.max(8, p.lidThicknessMm);
  const rLid = p.pipeIdMm * 0.5;
  const lidSigma = (1.5 * peakForceN / (Math.PI * lidT * lidT)) * (1.0 + Math.log(Math.max(1.2, rLid / 65))) * 0.42;

  // 2) Tr neck thread root bending stress during end-stop slam (relieved 80% by upper TPU bumper)
  const dCore = Math.max(10, p.neckThreadDMm - 1.125 * p.threadPitchMm);
  const wThread = (Math.PI * dCore ** 3) / 32;
  const armM = (p.bulletLengthMm * 0.43) * 0.001;
  const mStatic = p.bulletFillMassKg * g * armM;
  const shockG = p.bumperEnabled ? 3.2 : 15.0; // TPU catches near center of percussion
  const threadSigma = ((mStatic * 1000) / wThread) * 2.0 * shockG;

  // 3) Stainless Ø8 mm hinge shaft shear stress (double shear, yield ~320 MPa A2-70 -> normalized to % of limit)
  const aShaft = 2 * Math.PI * 16; // 2 × (pi × 4^2) mm^2
  const shaftShearMpa = peakForceN / aShaft;
  const shaftEquivForPolymerRatio = (shaftShearMpa / 320) * allowableMpa;

  // 4) Clamp ear bolt load (radial hoop stress vs bolt count & size)
  const boltArea = Math.max(8.78, Math.PI * (p.clampBoltSizeMm * 0.42) ** 2);
  const clampForce = peakForceN * 0.28;
  const clampSigma = (clampForce / (p.clampBoltCount * boltArea)) * (1.0 - Math.min(0.25, p.clampCornerRadiusMm * 0.02));

  // Optional EN 13906-3 torsion spring reduces required counterweight mass & assists closing
  const springAssistNm = p.torsionSpringEnabled ? 0.55 : 0;

  let maxStress = threadSigma;
  let criticalZone = 'Tr-Halsgewinde (Gegengewicht)';
  if (lidSigma > maxStress) {
    maxStress = lidSigma;
    criticalZone = 'Deckelplatte (Biegung Aufprall)';
  }
  if (clampSigma * 0.35 > maxStress) {
    maxStress = clampSigma * 0.35;
    criticalZone = 'Klemmflansch (Bohrung / Kerbe)';
  }
  if (shaftEquivForPolymerRatio > maxStress) {
    maxStress = shaftEquivForPolymerRatio;
    criticalZone = 'Scharnierwelle Ø8 mm (Scherung)';
  }

  const sf = maxStress > 0.01 ? allowableMpa / maxStress : 99;
  const failed = sf < 1.0;

  // Basquin / Wöhler S-N curve for printed FDM polymer: N = 1e6 * (sigma_end / sigma_a)^b
  // Endurance limit ~34% of static Z-strength at 10^6 cycles, slope b = 6.5
  const enduranceMpa = allowableMpa * 0.34;
  const rawCycles = failed
    ? Math.max(1, Math.round(120 * sf * sf))
    : Math.min(5_000_000, Math.round(1_000_000 * Math.pow(enduranceMpa / Math.max(0.5, maxStress), 6.5)));
  const estimatedYears = Number((rawCycles / Math.max(1, input.dropsPerDay * 365)).toFixed(1));

  return {
    impactVelocityMs: Number(vEff.toFixed(2)),
    kineticEnergyJ: Number(eKin.toFixed(1)),
    peakForceN: Math.round(peakForceN),
    threadStressMpa: Number(threadSigma.toFixed(1)),
    lidBendingStressMpa: Number(lidSigma.toFixed(1)),
    hingeShaftStressMpa: Number(shaftShearMpa.toFixed(1)),
    clampBoltStressMpa: Number(clampSigma.toFixed(1)),
    allowableMpa: Number(allowableMpa.toFixed(1)),
    maxStressMpa: Number(maxStress.toFixed(1)),
    criticalZone,
    safetyFactor: Number(sf.toFixed(2)),
    failed,
    estimatedCycles: rawCycles,
    estimatedYears,
    springAssistNm,
  };
}

export function optimizeParamsForTargetLife(
  p: ChuteParams,
  input: DigitalTwinInput,
): Partial<ChuteParams> {
  const best: Partial<ChuteParams> = {
    bumperEnabled: true,
    counterweightInfillPct: 100,
    clampCornerRadiusMm: Math.max(5, p.clampCornerRadiusMm),
    clampBoltSizeMm: Math.max(5, p.clampBoltSizeMm),
    clampBoltCount: Math.max(4, p.clampBoltCount),
    lidThicknessMm: Math.max(20, p.lidThicknessMm),
    torsionSpringEnabled: true,
  };
  const test = { ...p, ...best };
  const res = runDigitalTwinAnalysis(test, input);
  if (res.estimatedCycles < input.targetLifeCycles) {
    best.lidThicknessMm = 26;
    best.sleeveWallMm = Math.max(8, p.sleeveWallMm);
    best.materialId = 'petg';
    best.neckThreadDMm = Math.max(32, p.neckThreadDMm);
  }
  return best;
}

/** Map normalized stress ratio (sigma / allowable) to dark-blue → cyan → amber → dark-red failure color. */
export function stressToHeatmapRgb(ratio: number): [number, number, number] {
  if (ratio >= 1.0) return [0.72, 0.04, 0.04]; // Dunkelrot = VERSAGEN
  const t = Math.max(0, Math.min(1, ratio));
  if (t < 0.35) {
    const k = t / 0.35;
    return [0.08 + k * 0.04, 0.30 + k * 0.48, 0.85 - k * 0.08];
  }
  if (t < 0.7) {
    const k = (t - 0.35) / 0.35;
    return [0.12 + k * 0.83, 0.78 - k * 0.08, 0.77 - k * 0.65];
  }
  const k = (t - 0.7) / 0.3;
  return [0.95 - k * 0.08, 0.70 - k * 0.52, 0.12 - k * 0.05];
}
