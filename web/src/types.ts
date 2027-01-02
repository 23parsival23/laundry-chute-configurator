/** Unit-explicit TypeScript configuration model (mirrors Rust `ChuteConfig`). */

export type FillMaterialId = 'steel_shot' | 'lead_shot' | 'tungsten' | 'concrete' | 'sand';
export type CounterweightShape = 'bullet' | 'l_shape';

export interface ChuteParams {
  pipePresetId: string;
  pipeOdMm: number;
  pipeIdMm: number;
  sleeveHeightMm: number;
  sleeveWallMm: number;
  clampRotationDeg: number; // default 90 deg from hinge axis
  clampEarThicknessMm: number;
  clampGapMm: number;
  clampBoltCount: number;
  clampBoltSizeMm: number; // 4, 5, 6, 8
  clampCornerRadiusMm: number;
  compressionLimiterEnabled: boolean;
  tieRodM8Enabled: boolean;
  lidThicknessMm: number;
  tpuRingWidthMm: number;
  leverDropAngleDeg: number;
  neckThreadDMm: number;
  threadPitchMm: number;
  bulletOdMm: number;
  bulletLengthMm: number;
  bulletFillMassKg: number;
  counterweightShape: CounterweightShape;
  counterweightWallMm: number;
  counterweightInfillPct: number;
  fillMaterialId: FillMaterialId;
  torsionSpringEnabled: boolean;
  bumperEnabled: boolean;
  bumperContactAngleDeg: number;
  materialId: string;
  modelThreads: boolean;
  sectionCutEnabled: boolean;
  openAngleDeg: number;
}

export interface PartBuffers {
  readonly name: string;
  readonly positions: Float32Array;
  readonly normals: Float32Array;
  readonly indices: Uint32Array;
  readonly color: Float32Array;
}

export interface MechanicsSummary {
  readonly threadCoreDiameterMm: number;
  readonly staticStress1gMpa: number;
  readonly shockStress8gMpa: number;
  readonly shockStress15gMpa: number;
  readonly safetyFactorNoBumper15g: number;
  readonly safetyFactorWithBumper15g: number;
  readonly closingTorqueNm: number;
  readonly openClearanceToPipeMm: number;
}

export const DEFAULT_PARAMS: ChuteParams = {
  pipePresetId: 'dn300',
  pipeOdMm: 315.0,
  pipeIdMm: 299.6,
  sleeveHeightMm: 150.0,
  sleeveWallMm: 6.0,
  clampRotationDeg: 90.0,
  clampEarThicknessMm: 16.0,
  clampGapMm: 3.0,
  clampBoltCount: 3,
  clampBoltSizeMm: 5,
  clampCornerRadiusMm: 5,
  compressionLimiterEnabled: true,
  tieRodM8Enabled: false,
  lidThicknessMm: 16.0,
  tpuRingWidthMm: 8.0,
  leverDropAngleDeg: 15.0,
  neckThreadDMm: 36.0,
  threadPitchMm: 4.0,
  bulletOdMm: 62.0,
  bulletLengthMm: 198.0,
  bulletFillMassKg: 1.20,
  counterweightShape: 'bullet',
  counterweightWallMm: 5.0,
  counterweightInfillPct: 100,
  fillMaterialId: 'steel_shot',
  torsionSpringEnabled: false,
  bumperEnabled: true,
  bumperContactAngleDeg: 91.3,
  materialId: 'petg',
  modelThreads: true,
  sectionCutEnabled: false,
  openAngleDeg: 0,
};

export function validateParams(p: ChuteParams): string[] {
  const errs: string[] = [];
  if (p.pipeOdMm <= p.pipeIdMm + 2) errs.push('Rohr-Außendurchmesser muss > Innendurchmesser + 2 mm sein.');
  if (p.sleeveWallMm < 4) errs.push('Mindestwandstärke der Tülle beträgt 4,0 mm.');
  if (p.sleeveHeightMm < 50 || p.sleeveHeightMm > 400) errs.push('Tüllenhöhe muss zwischen 50 und 400 mm liegen.');
  if (p.clampRotationDeg < 30 || p.clampRotationDeg > 330) errs.push('Klemmflansch-Winkel muss zwischen 30° und 330° liegen.');
  if (p.bulletOdMm - 10 < p.neckThreadDMm + 2) errs.push('Gegengewicht-Durchmesser zu klein für das Halsgewinde.');
  return errs;
}
