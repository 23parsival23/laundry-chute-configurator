/** Dynamic BOM generator (full BOM & purchased/norm-parts BOM as CSV). */

import type { ChuteParams } from '../types';

export interface BomLine {
  readonly pos: number;
  readonly category: 'print' | 'purchased';
  readonly name: string;
  readonly qty: number;
  readonly unit: string;
  readonly spec: string;
  readonly note: string;
}

export function derivedPartDims(p: ChuteParams): {
  readonly wallMm: number;
  readonly neckDMm: number;
  readonly capDMm: number;
  readonly shaftLenMm: number;
  readonly bumperWMm: number;
  readonly bumperHMm: number;
} {
  const wallMm = Math.max(3.8, Math.min(5.0, p.bulletOdMm * 0.08));
  const innerD = Math.max(20.0, p.bulletOdMm - 2.0 * wallMm);
  const neckDMm = Math.round(Math.min(innerD - 4.0, Math.max(20.0, Math.min(32.0, p.bulletOdMm * 0.52))));
  const capDMm = Math.round(Math.min(p.bulletOdMm - 8.0, Math.max(neckDMm + 4.0, Math.min(innerD + 2.0, p.bulletOdMm - 8.0))));
  const scale = Math.max(0.68, Math.min(1.25, p.bulletOdMm / 62.0));
  const cheekT = Math.max(7.0, 10.0 * scale);
  const eyeHalfW = 19.0 * scale;
  const shaftLenMm = Math.round((eyeHalfW + cheekT + 4.0) * 2.0);
  const bScale = Math.max(0.8, scale);
  const bumperWMm = Number((23.6 * bScale).toFixed(1));
  const bumperHMm = Number((25.6 * bScale).toFixed(1));
  return { wallMm, neckDMm, capDMm, shaftLenMm, bumperWMm, bumperHMm };
}

export function buildFullBom(p: ChuteParams): BomLine[] {
  const d = derivedPartDims(p);
  const boltCount = Math.max(2, Math.round(p.clampBoltCount));
  const lines: BomLine[] = [
    { pos: 1, category: 'print', name: 'Clamp_Sleeve', qty: 1, unit: 'Stk.', spec: `${p.materialId.toUpperCase()} · H=${p.sleeveHeightMm} mm · W=${p.sleeveWallMm} mm`, note: `Klemmflansch ${p.clampRotationDeg}°, Bett z=${p.sleeveHeightMm}` },
    { pos: 2, category: 'print', name: 'Lid_Hinge_Monolith', qty: 1, unit: 'Stk.', spec: `${p.materialId.toUpperCase()} · Ø${(p.pipeOdMm + 2 * p.sleeveWallMm + 9.4).toFixed(1)} mm`, note: `Tr ${d.neckDMm}×${p.threadPitchMm} außen, 100 % am Auge` },
    { pos: 3, category: 'print', name: 'CW_Bullet_Body', qty: 1, unit: 'Stk.', spec: `${p.materialId.toUpperCase()} · Ø${p.bulletOdMm} × ${p.bulletLengthMm} mm`, note: `Innengewinde Tr ${d.neckDMm}×${p.threadPitchMm} & Tr ${d.capDMm}×4` },
    { pos: 4, category: 'print', name: 'CW_Bullet_Lid', qty: 1, unit: 'Stk.', spec: `${p.materialId.toUpperCase()} · Tr ${d.capDMm}×4 außen`, note: 'Bündiger Heckdeckel mit Münzschlitz' },
    { pos: 5, category: 'print', name: 'Seal_Ring_TPU', qty: 1, unit: 'Stk.', spec: `TPU 85A–95A · B=${p.tpuRingWidthMm} × 5,7 mm`, note: '100 % konzentrisch drucken' },
  ];
  let nextPos = 6;
  if (p.bumperEnabled) {
    lines.push({ pos: nextPos++, category: 'print', name: 'Stop_Bumper_TPU', qty: 1, unit: 'Stk.', spec: `TPU 85A–90A · ${d.bumperWMm} × ${d.bumperHMm} mm`, note: '20 % Gyroid, 13,7° Schrägfläche' });
  }
  lines.push(
    { pos: nextPos++, category: 'purchased', name: 'Scharnierwelle', qty: 1, unit: 'Stk.', spec: `Edelstahl A2 Ø 8 h6 × ${d.shaftLenMm} mm`, note: `Alternativ M8×${d.shaftLenMm + 8} DIN 912 A2` },
    { pos: nextPos++, category: 'purchased', name: 'Rillenkugellager', qty: 2, unit: 'Stk.', spec: '608-2RS (DIN 625) · Ø22 × Ø8 × 7 mm', note: 'Beidseitig abgedichtet' },
    { pos: nextPos++, category: 'purchased', name: 'Zylinderschrauben', qty: boltCount, unit: 'Stk.', spec: `M${p.clampBoltSizeMm} × ${p.clampBoltSizeMm <= 5 ? 35 : 45} DIN 912 A2`, note: 'Klemmflansch' },
    { pos: nextPos++, category: 'purchased', name: 'Unterlegscheiben (groß)', qty: boltCount * 2, unit: 'Stk.', spec: `M${p.clampBoltSizeMm} DIN 9021 A2`, note: 'Lastverteilung auf Kunststoff' },
    { pos: nextPos++, category: 'purchased', name: 'Sicherungsmuttern', qty: boltCount, unit: 'Stk.', spec: `M${p.clampBoltSizeMm} DIN 985 A2`, note: 'ESC-sicher: KEIN flüssiges Loctite auf ABS/ASA/PETG!' },
    ...(p.compressionLimiterEnabled
      ? [{ pos: nextPos++, category: 'purchased' as const, name: 'Stützhülsen (Compression Limiter)', qty: boltCount * 2, unit: 'Stk.', spec: `SPIROL CL220 M${p.clampBoltSizeMm} geschlitzt`, note: 'Verhindert Kriech-Vorspannverlust' }]
      : []),
    ...(p.tieRodM8Enabled
      ? [{ pos: nextPos++, category: 'purchased' as const, name: 'Zuganker-Gewindestange', qty: 1, unit: 'Stk.', spec: `M8 × ${Math.round(p.bulletLengthMm + 36)} DIN 975 A2-70`, note: 'Entlastet Tr-Halsgewinde von Z-Zug' }]
      : []),
    { pos: nextPos++, category: 'purchased', name: 'Füllgranulat', qty: Number(p.bulletFillMassKg.toFixed(2)), unit: 'kg', spec: 'Stahlkugeln Ø 3–4 mm', note: 'Feinabstimmung nach Zugkraft' },
    { pos: nextPos++, category: 'purchased', name: 'Klebstoff (flexibel)', qty: 1, unit: 'Stk.', spec: 'Cyanacrylat flexibel (z. B. Loctite 406)', note: 'TPU-Ring & oberer Puffer' },
    { pos: nextPos++, category: 'purchased', name: 'Fallrohr (Referenz)', qty: 1, unit: 'Stk.', spec: `KG Rohr Ø ${p.pipeOdMm} / ${p.pipeIdMm} mm`, note: 'EN 1401-1 PVC-U' },
  );
  return lines;
}

export function buildPurchasedBom(p: ChuteParams): BomLine[] {
  return buildFullBom(p).filter((line) => line.category === 'purchased');
}

export function bomToCsv(lines: readonly BomLine[]): string {
  const esc = (v: string | number): string => `"${String(v).replaceAll('"', '""')}"`;
  const header = ['Pos', 'Kategorie', 'Bezeichnung', 'Menge', 'Einheit', 'Spezifikation / Norm', 'Hinweis'].join(';');
  const rows = lines.map((l) =>
    [l.pos, l.category === 'print' ? 'Druckteil' : 'Zukaufteil', l.name, l.qty, l.unit, l.spec, l.note].map(esc).join(';'),
  );
  return [header, ...rows].join('\r\n');
}
