/** Declarative material presets (strictly separated from calculation core). */

export interface MaterialPreset {
  readonly id: string;
  readonly label: string;
  readonly zLayerStrengthMpa: number;
  readonly densityKgPerDm3: number;
  readonly nozzleTempC: number;
  readonly bedTempC: number;
  readonly fanPercent: number;
  readonly xyHoleCompensationMm: number;
}

export const MATERIAL_PRESETS: readonly MaterialPreset[] = [
  { id: 'petg', label: 'PETG (Standard · robust)', zLayerStrengthMpa: 24.0, densityKgPerDm3: 1.27, nozzleTempC: 242, bedTempC: 80, fanPercent: 40, xyHoleCompensationMm: 0.20 },
  { id: 'asa', label: 'ASA (UV-/temperaturfest)', zLayerStrengthMpa: 21.0, densityKgPerDm3: 1.07, nozzleTempC: 260, bedTempC: 100, fanPercent: 25, xyHoleCompensationMm: 0.22 },
  { id: 'petg-cf', label: 'PETG-CF (steifer)', zLayerStrengthMpa: 22.0, densityKgPerDm3: 1.29, nozzleTempC: 250, bedTempC: 85, fanPercent: 30, xyHoleCompensationMm: 0.18 },
];

export const FLEX_MATERIAL_LABEL = 'TPU 85A–90A (Dichtung 100 % · Puffer 20 % Gyroid)';
