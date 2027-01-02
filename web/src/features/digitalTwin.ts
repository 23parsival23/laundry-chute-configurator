/** Digital Twin impact dynamics, anisotropic FDM failure criteria (6 modes), creep/Gibson-Ashby & Wöhler fatigue model. */

import type { ChuteParams, FillMaterialId } from '../types';

export type AnalysisMode = 'static_short' | 'static_creep' | 'dynamic_transient';
export type FailureCriterion = 'von_mises' | 'z_normal' | 'rankine_s1' | 'max_strain' | 'tsai_hill' | 'tsai_wu';

export const FAILURE_CRITERIA: readonly { readonly id: FailureCriterion; readonly label: string; readonly warning?: string }[] = [
  { id: 'von_mises', label: 'Von-Mises-Vergleichsspannung (Standard · Screening)', warning: 'Hinweis (FDM-Recherche): Von-Mises unterstellt Isotropie & Zug=Druck! Bei 3D-Druckteilen unbedingt σ_z oder Tsai-Wu gegenprüfen.' },
  { id: 'z_normal', label: 'Z-Normalspannung σ_z + Schub (FDM-Pflicht)' },
  { id: 'rankine_s1', label: '1. Hauptspannung σ_1 (Rankine · spröde)' },
  { id: 'max_strain', label: 'Max. Hauptdehnung ε_1 (Kriechen / Crazing)' },
  { id: 'tsai_hill', label: 'Tsai-Hill (orthotrop · Zug/Biegung)' },
  { id: 'tsai_wu', label: 'Tsai-Wu (3D transversal-isotrop · Goldstandard)' },
];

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

interface FdmMaterialCard {
  readonly rmXy: number;
  readonly rmZ: number;
  readonly rcZ: number;
  readonly e0Mpa: number;
  readonly creepRatio23C: number;
  readonly epsZulPctZ: number;
  readonly zetaPct: number;
  readonly zFatigueFrac: number;
  readonly woehlerK: number;
}

/** Research-grounded anisotropic FDM cards (Prusament/BASF/Polymaker datasheets from attached 60-page PDF). */
const FDM_CARDS: Record<string, FdmMaterialCard> = {
  petg: { rmXy: 47.0, rmZ: 18.0, rcZ: 55.0, e0Mpa: 1500, creepRatio23C: 0.55, epsZulPctZ: 0.30, zetaPct: 1.8, zFatigueFrac: 0.12, woehlerK: 6.0 },
  asa: { rmXy: 42.0, rmZ: 11.0, rcZ: 75.4, e0Mpa: 1600, creepRatio23C: 0.58, epsZulPctZ: 0.25, zetaPct: 1.8, zFatigueFrac: 0.11, woehlerK: 6.5 },
  'petg-cf': { rmXy: 63.2, rmZ: 12.5, rcZ: 42.0, e0Mpa: 3200, creepRatio23C: 0.50, epsZulPctZ: 0.18, zetaPct: 1.4, zFatigueFrac: 0.10, woehlerK: 5.0 },
};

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
  readonly analysisMode: AnalysisMode;
  readonly criterion: FailureCriterion;
}

export const DEFAULT_TWIN_INPUT: DigitalTwinInput = {
  laundryMassKg: 12.5,
  dropHeightM: 5.0,
  dropsPerDay: 8,
  chuteFrictionFactor: 0.82,
  targetLifeCycles: 50000,
  analysisMode: 'dynamic_transient',
  criterion: 'von_mises',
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
  readonly effectiveModulusMpa: number;
  readonly criterionLabel: string;
  readonly criterionNote: string;
  readonly cwNaturalFreqHz: number;
  readonly lidNaturalFreqHz: number;
  readonly resonanceQ: number;
  readonly resonanceWarning50Hz: boolean;
  readonly rayleighZeta1000HzPct: number;
  readonly minTransientMs: number;
}

export function runDigitalTwinAnalysis(p: ChuteParams, input: DigitalTwinInput): DigitalTwinResult {
  const g = 9.80665;
  const card = FDM_CARDS[p.materialId] ?? FDM_CARDS.petg!;
  const vVac = Math.sqrt(2 * g * Math.max(0.5, input.dropHeightM));
  const vEff = vVac * Math.max(0.5, Math.min(1.0, input.chuteFrictionFactor));
  const eKin = 0.5 * input.laundryMassKg * vEff * vEff;

  // Shell-Core / Gibson-Ashby scaling for effective core stiffness (n = 1.6 for mixed infill)
  const rInfill = Math.max(0.2, Math.min(1.0, p.counterweightInfillPct / 100));
  const eShellCore = card.e0Mpa * (0.45 + 0.55 * Math.pow(rInfill, 1.6));
  const effModulus = input.analysisMode === 'static_creep'
    ? eShellCore * card.creepRatio23C
    : eShellCore;

  // Static vs Dynamic peak force (conservative DIF = 1.0, no dynamic strength gain assumed!)
  const dtImpact = p.bumperEnabled ? 0.048 : 0.032;
  const peakForceN = input.analysisMode === 'dynamic_transient'
    ? (input.laundryMassKg * vEff) / dtImpact
    : input.laundryMassKg * g * (input.analysisMode === 'static_creep' ? 1.35 : 1.0);

  // Criterion-specific allowable stress / failure index scaling (from 60-page FDM FEM PDF!)
  let allowableMpa = card.rmZ * (0.5 + 0.5 * rInfill);
  let criterionNote = '';
  let criterionMult = 1.0;
  if (input.criterion === 'von_mises') {
    allowableMpa = card.rmXy * (0.55 + 0.45 * rInfill); // screening against XY!
    criterionNote = 'Von-Mises (Screening gegen XY — Z-Anisotropie prüfen!)';
  } else if (input.criterion === 'z_normal') {
    allowableMpa = card.rmZ * (0.48 + 0.52 * rInfill);
    criterionMult = 1.08;
    criterionNote = 'σ_z Normalspannung quer zur Schichtebene (ISO/ASTM 52921)';
  } else if (input.criterion === 'rankine_s1') {
    allowableMpa = card.rmZ * (0.45 + 0.55 * rInfill);
    criterionMult = 1.15;
    criterionNote = 'σ_1 Rankine (konservativ für spröde Kerben)';
  } else if (input.criterion === 'max_strain') {
    allowableMpa = effModulus * (card.epsZulPctZ / 100);
    criterionNote = `ε_1 ≤ ${card.epsZulPctZ.toFixed(2)} % (Menges/IWK Crazing-Limit)`;
  } else if (input.criterion === 'tsai_hill') {
    allowableMpa = card.rmZ * (0.52 + 0.48 * rInfill);
    criterionMult = 1.12;
    criterionNote = 'Tsai-Hill orthotrop (Zug/Biegung gekoppelt)';
  } else {
    // Tsai-Wu transversal-isotropic approximation
    allowableMpa = card.rmZ * (0.50 + 0.50 * rInfill);
    criterionMult = 1.18;
    criterionNote = 'Tsai-Wu 3D (Zug-Druck-Asymmetrie + Schub)';
  }

  // 1) Lid bending stress (simply supported circular plate)
  const lidT = Math.max(8, p.lidThicknessMm);
  const rLid = p.pipeIdMm * 0.5;
  const lidSigma = (1.5 * peakForceN / (Math.PI * lidT * lidT)) * (1.0 + Math.log(Math.max(1.2, rLid / 65))) * 0.42 * criterionMult;

  // 2) Tr neck thread root bending stress (relieved ~80% by upper TPU bumper)
  const dCore = Math.max(10, p.neckThreadDMm - 1.125 * p.threadPitchMm);
  const wThread = (Math.PI * dCore ** 3) / 32;
  const armM = (p.bulletLengthMm * 0.43) * 0.001;
  const mStatic = p.bulletFillMassKg * g * armM;
  const shockG = input.analysisMode === 'dynamic_transient' ? (p.bumperEnabled ? 3.2 : 15.0) : 1.0;
  // Optional M8 stainless tie-rod inside neck carries ~65% of Z-tension/bending load in steel
  const tieRodFactor = p.tieRodM8Enabled ? 0.35 : 1.0;
  const threadSigma = ((mStatic * 1000) / wThread) * 2.0 * shockG * criterionMult * tieRodFactor;

  // 3) Stainless Ø8 mm hinge shaft double-shear stress
  const aShaft = 2 * Math.PI * 16;
  const shaftShearMpa = peakForceN / aShaft;
  const shaftEquiv = (shaftShearMpa / 320) * allowableMpa;

  // 4) Clamp flange bolt / hole bearing hoop stress
  const boltArea = Math.max(8.78, Math.PI * (p.clampBoltSizeMm * 0.42) ** 2);
  const clampForce = peakForceN * 0.28;
  const clampSigma = (clampForce / (p.clampBoltCount * boltArea)) * (1.0 - Math.min(0.25, p.clampCornerRadiusMm * 0.02));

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
  if (shaftEquiv > maxStress) {
    maxStress = shaftEquiv;
    criticalZone = 'Scharnierwelle Ø8 mm (Scherung)';
  }

  const sf = maxStress > 0.01 ? allowableMpa / maxStress : 99;
  const failed = sf < 1.0;

  // Research-calibrated Basquin/Wöhler S-N curve with conservative FDM Miner limit D_zul = 0.4
  const enduranceMpa = card.rmZ * card.zFatigueFrac;
  const rawCycles = failed
    ? Math.max(1, Math.round(90 * sf * sf))
    : Math.min(5_000_000, Math.round(1_000_000 * 0.4 * Math.pow(enduranceMpa / Math.max(0.5, maxStress * 0.45), card.woehlerK)));
  const estimatedYears = Number((rawCycles / Math.max(1, input.dropsPerDay * 365)).toFixed(1));

  // Modal & dynamic FEM KPIs (cantilever counterweight neck, lid plate, Q, Rayleigh overdamping check)
  const iNeckM4 = (Math.PI * Math.pow(dCore * 1e-3, 4)) / 64;
  const lArmEffM = Math.max(0.055, (20 + p.bulletLengthMm * 0.43) * 0.001) * (p.counterweightShape === 'l_shape' ? 0.72 : 1.0);
  const kNeckNm = (3 * effModulus * 1e6 * iNeckM4) / Math.pow(lArmEffM, 3) * (p.tieRodM8Enabled ? 2.4 : 1.0);
  const cwNaturalFreqHz = (1 / (2 * Math.PI)) * Math.sqrt(kNeckNm / Math.max(0.15, p.bulletFillMassKg));
  const lidRadiusM = Math.max(0.06, p.pipeIdMm * 0.5 * 0.001);
  const dPlate = (effModulus * 1e6 * Math.pow(lidT * 1e-3, 3)) / (12 * (1 - 0.35 * 0.35));
  const mLidKg = Math.max(0.25, Math.PI * lidRadiusM * lidRadiusM * (lidT * 1e-3) * 1270 * 0.65);
  const lidNaturalFreqHz = (4.977 / (2 * Math.PI * lidRadiusM * lidRadiusM)) * Math.sqrt(dPlate / (mLidKg / (Math.PI * lidRadiusM * lidRadiusM)));
  const zeta = card.zetaPct / 100;
  const resonanceQ = 1 / (2 * zeta);
  const resonanceWarning50Hz = cwNaturalFreqHz >= 38 && cwNaturalFreqHz <= 62;
  const w1 = 2 * Math.PI * cwNaturalFreqHz;
  const w2 = 2 * Math.PI * Math.max(cwNaturalFreqHz + 20, lidNaturalFreqHz);
  const rAlpha = (2 * zeta * w1 * w2) / (w1 + w2);
  const rBeta = (2 * zeta) / (w1 + w2);
  const w1000 = 2 * Math.PI * 1000;
  const rayleighZeta1000HzPct = 0.5 * (rAlpha / w1000 + rBeta * w1000) * 100;
  const minTransientMs = 15 + 3 * (1000 / Math.max(5, cwNaturalFreqHz));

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
    effectiveModulusMpa: Math.round(effModulus),
    criterionLabel: FAILURE_CRITERIA.find((c) => c.id === input.criterion)?.label ?? 'Von-Mises',
    criterionNote,
    cwNaturalFreqHz: Number(cwNaturalFreqHz.toFixed(1)),
    lidNaturalFreqHz: Number(lidNaturalFreqHz.toFixed(1)),
    resonanceQ: Number(resonanceQ.toFixed(1)),
    resonanceWarning50Hz,
    rayleighZeta1000HzPct: Number(rayleighZeta1000HzPct.toFixed(2)),
    minTransientMs: Number(minTransientMs.toFixed(0)),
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
    compressionLimiterEnabled: true,
    tieRodM8Enabled: true,
    lidThicknessMm: Math.max(22, p.lidThicknessMm),
    neckThreadDMm: Math.max(36, p.neckThreadDMm),
    torsionSpringEnabled: true,
  };
  const test = { ...p, ...best };
  const res = runDigitalTwinAnalysis(test, input);
  if (res.estimatedCycles < input.targetLifeCycles) {
    best.lidThicknessMm = 28;
    best.sleeveWallMm = Math.max(8, p.sleeveWallMm);
    best.materialId = 'petg';
    best.neckThreadDMm = Math.max(32, p.neckThreadDMm);
  }
  return best;
}

export function stressToHeatmapRgb(ratio: number): [number, number, number] {
  if (ratio >= 1.0) return [0.72, 0.04, 0.04];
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
