/** Declarative KG pipe presets (EN 1401-1 PVC-U) & custom entry with proportional sizing. */

export interface PipePreset {
  readonly id: string;
  readonly label: string;
  readonly pipeOdMm: number;
  readonly pipeIdMm: number;
  readonly recommendedSleeveHeightMm: number;
  readonly recommendedBulletOdMm: number;
  readonly recommendedBulletLengthMm: number;
  readonly recommendedFillMassKg: number;
  readonly recommendedNeckThreadDMm: number;
  readonly recommendedLidThicknessMm: number;
}

export const KG_PIPE_PRESETS: readonly PipePreset[] = [
  { id: 'dn110', label: 'KG DN 110 (Ø 110 / 103,6 mm)', pipeOdMm: 110.0, pipeIdMm: 103.6, recommendedSleeveHeightMm: 90, recommendedBulletOdMm: 44, recommendedBulletLengthMm: 105, recommendedFillMassKg: 0.30, recommendedNeckThreadDMm: 24, recommendedLidThicknessMm: 11.5 },
  { id: 'dn125', label: 'KG DN 125 (Ø 125 / 118,6 mm)', pipeOdMm: 125.0, pipeIdMm: 118.6, recommendedSleeveHeightMm: 100, recommendedBulletOdMm: 48, recommendedBulletLengthMm: 115, recommendedFillMassKg: 0.40, recommendedNeckThreadDMm: 24, recommendedLidThicknessMm: 12.5 },
  { id: 'dn160', label: 'KG DN 160 (Ø 160 / 152,0 mm)', pipeOdMm: 160.0, pipeIdMm: 152.0, recommendedSleeveHeightMm: 110, recommendedBulletOdMm: 52, recommendedBulletLengthMm: 135, recommendedFillMassKg: 0.60, recommendedNeckThreadDMm: 28, recommendedLidThicknessMm: 13.5 },
  { id: 'dn200', label: 'KG DN 200 (Ø 200 / 190,2 mm)', pipeOdMm: 200.0, pipeIdMm: 190.2, recommendedSleeveHeightMm: 125, recommendedBulletOdMm: 56, recommendedBulletLengthMm: 155, recommendedFillMassKg: 0.80, recommendedNeckThreadDMm: 28, recommendedLidThicknessMm: 14.5 },
  { id: 'dn250', label: 'KG DN 250 (Ø 250 / 237,6 mm)', pipeOdMm: 250.0, pipeIdMm: 237.6, recommendedSleeveHeightMm: 140, recommendedBulletOdMm: 60, recommendedBulletLengthMm: 178, recommendedFillMassKg: 1.00, recommendedNeckThreadDMm: 32, recommendedLidThicknessMm: 15.5 },
  { id: 'dn300', label: 'KG DN 300 (Ø 315 / 299,6 mm)', pipeOdMm: 315.0, pipeIdMm: 299.6, recommendedSleeveHeightMm: 150, recommendedBulletOdMm: 62, recommendedBulletLengthMm: 198, recommendedFillMassKg: 1.20, recommendedNeckThreadDMm: 32, recommendedLidThicknessMm: 16.0 },
  { id: 'custom', label: 'Freies Maß (manuell)', pipeOdMm: 315.0, pipeIdMm: 299.6, recommendedSleeveHeightMm: 150, recommendedBulletOdMm: 62, recommendedBulletLengthMm: 198, recommendedFillMassKg: 1.20, recommendedNeckThreadDMm: 32, recommendedLidThicknessMm: 16.0 },
];
