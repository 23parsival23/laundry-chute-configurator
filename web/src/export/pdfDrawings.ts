/** Zero-dependency native PDF 1.4 vector generator for DIN-A3 landscape drawings (420 x 297 mm). */

import { buildFullBom, derivedPartDims } from './bom';
import type { ChuteParams } from '../types';

const PAGE_W = 1190.55; // 420 mm in pt
const PAGE_H = 841.89;  // 297 mm in pt

const WINANSI_MAP: Record<string, string> = {
  'ä': '\\344', 'ö': '\\366', 'ü': '\\374',
  'Ä': '\\304', 'Ö': '\\326', 'Ü': '\\334',
  'ß': '\\337', '°': '\\260', '×': '\\327',
  'Ø': '\\330', '·': '\\267', '—': '-', '–': '-', '±': '\\261',
  '(': '\\(', ')': '\\)', '\\': '\\\\',
};

function escPdf(text: string): string {
  let out = '';
  for (const ch of text) {
    out += WINANSI_MAP[ch] ?? (ch.charCodeAt(0) < 128 ? ch : '?');
  }
  return out;
}

class PdfPage {
  private readonly ops: string[] = [];

  public line(x1: number, y1: number, x2: number, y2: number, w = 1, gray = 0.07): void {
    this.ops.push(`${w.toFixed(2)} w ${gray.toFixed(2)} G ${x1.toFixed(2)} ${(PAGE_H - y1).toFixed(2)} m ${x2.toFixed(2)} ${(PAGE_H - y2).toFixed(2)} l S`);
  }

  public rect(x: number, y: number, w: number, h: number, strokeW = 1.2, fillGray?: number): void {
    const py = PAGE_H - y - h;
    if (fillGray !== undefined) {
      this.ops.push(`${fillGray.toFixed(2)} g ${x.toFixed(2)} ${py.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re f`);
    }
    if (strokeW > 0) {
      this.ops.push(`${strokeW.toFixed(2)} w 0.07 G ${x.toFixed(2)} ${py.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re S`);
    }
  }

  public circle(cx: number, cy: number, r: number, strokeW = 1.4, fillGray?: number): void {
    const k = r * 0.55228475;
    const py = PAGE_H - cy;
    const p = `${(cx + r).toFixed(2)} ${py.toFixed(2)} m ` +
      `${(cx + r).toFixed(2)} ${(py + k).toFixed(2)} ${(cx + k).toFixed(2)} ${(py + r).toFixed(2)} ${cx.toFixed(2)} ${(py + r).toFixed(2)} c ` +
      `${(cx - k).toFixed(2)} ${(py + r).toFixed(2)} ${(cx - r).toFixed(2)} ${(py + k).toFixed(2)} ${(cx - r).toFixed(2)} ${py.toFixed(2)} c ` +
      `${(cx - r).toFixed(2)} ${(py - k).toFixed(2)} ${(cx - k).toFixed(2)} ${(py - r).toFixed(2)} ${cx.toFixed(2)} ${(py - r).toFixed(2)} c ` +
      `${(cx + k).toFixed(2)} ${(py - r).toFixed(2)} ${(cx + r).toFixed(2)} ${(py - k).toFixed(2)} ${(cx + r).toFixed(2)} ${py.toFixed(2)} c`;
    if (fillGray !== undefined) this.ops.push(`${fillGray.toFixed(2)} g ${p} f`);
    if (strokeW > 0) this.ops.push(`${strokeW.toFixed(2)} w 0.07 G ${p} S`);
  }

  public text(x: number, y: number, str: string, size = 11, bold = false): void {
    const font = bold ? 'F2' : 'F1';
    this.ops.push(`0.06 g BT /${font} ${size.toFixed(1)} Tf ${x.toFixed(2)} ${(PAGE_H - y).toFixed(2)} Td (${escPdf(str)}) Tj ET`);
  }

  public drawFrame(title: string, docNo: string, sheet: string, preset: string, material: string): void {
    this.rect(28, 24, PAGE_W - 56, PAGE_H - 48, 1.8);
    this.text(46, 56, title, 16, true);
    this.rect(680, 710, 482, 108, 1.4, 0.96);
    this.line(680, 764, 1162, 764, 1);
    this.line(1010, 710, 1010, 818, 1);
    this.text(692, 728, 'ZEICHNUNGS-NR. / KONFIGURATION', 8.5, false);
    this.text(692, 750, `${docNo} (${preset.toUpperCase()})`, 12.5, true);
    this.text(692, 782, 'WERKSTOFF / ALLGEMEINTOLERANZ', 8.5, false);
    this.text(692, 804, `${material.toUpperCase()} / ISO 2768:2026-m / ISO 22081`, 10.5, false);
    this.text(1022, 728, 'BLATT', 8.5, false);
    this.text(1022, 750, sheet, 13, true);
    this.text(1022, 782, 'FORMAT', 8.5, false);
    this.text(1022, 804, 'DIN A3 quer', 11.5, true);
  }

  public stream(): string {
    return this.ops.join('\n');
  }
}

export function generateDrawingsPdf(p: ChuteParams): Uint8Array {
  const rSock = p.pipeOdMm * 0.5 + 0.2;
  const rOut = rSock + p.sleeveWallMm;
  const lidOd = (rOut + 5.5) * 2 - 2;
  const d = derivedPartDims(p);
  const rows = buildFullBom(p);

  const p1 = new PdfPage();
  p1.drawFrame('Blatt 1: Tuelle (Clamp_Sleeve) & Hauptmasse', 'WSK-01', '1 / 3', p.pipePresetId, p.materialId);
  p1.rect(120, 145, 360, 300, 1.8, 0.89);
  p1.rect(144, 145, 312, 274, 1.4, 1.0);
  p1.text(120, 128, `Aussen-Ø ${(rOut * 2).toFixed(1)} · Passung Ø ${(rSock * 2).toFixed(1)} · Innen-Ø ${p.pipeIdMm.toFixed(1)} mm`, 12, true);
  p1.text(120, 474, `Tüllenhöhe H = ${p.sleeveHeightMm} mm · Wandstärke ${p.sleeveWallMm} mm · Stufe 12 mm`, 11.5, false);
  p1.text(120, 496, `Dichtflansch Ø ${(rOut * 2 + 11).toFixed(1)} mm · TPU-Gegennut 13 x 2,2 mm`, 11.5, false);
  p1.text(550, 180, 'Klemmflansch (rotierbar):', 12.5, true);
  p1.text(550, 206, `- Winkel zum Scharnier: ${p.clampRotationDeg}°`, 11.5, false);
  p1.text(550, 230, `- Schrauben: ${p.clampBoltCount}× M6×45 DIN 912 A2`, 11.5, false);
  p1.text(550, 254, '- Lappenstärke: 16,0 mm · Spalt 3,0 mm', 11.5, false);
  p1.text(550, 304, 'Scharnier & Deckel:', 12.5, true);
  p1.text(550, 330, `- Deckel Ø ${lidOd.toFixed(1)} mm · Dicke ${p.lidThicknessMm} mm`, 11.5, false);
  p1.text(550, 354, '- Tangentialauslauf R 229,1 mm (Verrundung R 5,5)', 11.5, false);
  p1.text(550, 378, `- Oberer TPU-Puffer: ${p.bumperEnabled ? `${d.bumperWMm}×${d.bumperHMm} mm (13,7°)` : 'deaktiviert'}`, 11.5, false);
  p1.text(550, 428, 'Gegengewicht (Patrone):', 12.5, true);
  p1.text(550, 454, `- Ø ${p.bulletOdMm} × ${p.bulletLengthMm} mm · Füllmasse ${p.bulletFillMassKg.toFixed(2)} kg`, 11.5, false);
  p1.text(550, 478, `- Neigung ${p.leverDropAngleDeg}° · Gewinde Tr ${d.neckDMm}×${p.threadPitchMm} / Tr ${d.capDMm}×4`, 11.5, false);

  const p2 = new PdfPage();
  p2.drawFrame('Blatt 2: Norm- & Zukaufteile (bemaßt)', 'WSK-NORM', '2 / 3', p.pipePresetId, p.materialId);
  p2.rect(76, 150, 288, 30, 1.6, 0.85);
  p2.text(76, 136, `1× Welle Edelstahl A2 Ø 8 h6 × ${d.shaftLenMm} mm`, 12, true);
  p2.text(76, 204, `L = ${d.shaftLenMm}.0 mm · Ø 8,0 (h6)`, 10.5, false);
  p2.circle(540, 175, 52, 1.6, 0.89);
  p2.circle(540, 175, 19, 1.4, 1.0);
  p2.text(468, 108, '2× 608-2RS (DIN 625)', 12, true);
  p2.text(484, 248, 'Ø 22 × Ø 8 × 7 mm', 10.5, false);
  p2.rect(76, 336, 36, 56, 1.6, 0.72);
  p2.rect(112, 348, 180, 32, 1.6, 0.86);
  p2.text(76, 320, `${p.clampBoltCount}× M6×45 DIN 912 A2`, 12, true);
  p2.text(76, 412, 'Kopf Ø 10×6 · Schaft M6 × 45 mm', 10.5, false);
  p2.circle(540, 365, 42, 1.6, 0.89);
  p2.circle(540, 365, 15, 1.4, 1.0);
  p2.text(462, 308, `${p.clampBoltCount * 2}× U-Scheibe DIN 9021`, 12, true);
  p2.text(476, 428, 'Ø 18 × Ø 6,4 × 1,6 mm', 10.5, false);
  p2.circle(855, 365, 34, 1.6, 0.89);
  p2.circle(855, 365, 14, 1.4, 1.0);
  p2.text(775, 308, `${p.clampBoltCount}× Mutter M6 DIN 985`, 12, true);
  p2.text(792, 428, 'SW 10 · Höhe 6,0 mm', 10.5, false);
  p2.text(76, 515, 'Weitere Zukaufteile:', 12.5, true);
  p2.text(76, 544, `- Stahlkugeln Ø 3–4 mm: ca. ${p.bulletFillMassKg.toFixed(2)} kg`, 11.5, false);
  p2.text(76, 570, '- Flexibler Cyanacrylat-Klebstoff (z. B. Loctite 406)', 11.5, false);
  p2.text(76, 596, `- Referenz-Fallrohr KG EN 1401-1: Ø ${p.pipeOdMm} / Ø ${p.pipeIdMm} mm`, 11.5, false);

  const p3 = new PdfPage();
  p3.drawFrame('Blatt 3: Gesamt-BOM & Druckhinweise', 'WSK-BOM', '3 / 3', p.pipePresetId, p.materialId);
  let y = 112;
  for (const r of rows) {
    const cat = r.category === 'print' ? 'Druckteil' : 'Zukaufteil';
    p3.text(52, y, `${r.pos} · [${cat}] ${r.name} — ${r.qty} ${r.unit} — ${r.spec} (${r.note})`, 10.5, false);
    p3.line(52, y + 8, 1120, y + 8, 0.4, 0.82);
    y += 30;
  }

  return assemblePdf([p1.stream(), p2.stream(), p3.stream()]);
}

export function generateBomPdf(p: ChuteParams, onlyPurchased: boolean): Uint8Array {
  const rows = onlyPurchased
    ? buildFullBom(p).filter((r) => r.category === 'purchased')
    : buildFullBom(p);
  const page = new PdfPage();
  const title = onlyPurchased ? 'Zukaufteile-BOM (Norm- & Kaufteile)' : 'Gesamt-BOM (Druck- & Zukaufteile)';
  page.drawFrame(title, onlyPurchased ? 'WSK-BOM-BUY' : 'WSK-BOM-ALL', '1 / 1', p.pipePresetId, p.materialId);
  let y = 112;
  for (const r of rows) {
    const cat = r.category === 'print' ? 'Druckteil' : 'Zukaufteil';
    page.text(52, y, `${r.pos} · [${cat}] ${r.name} — ${r.qty} ${r.unit} — ${r.spec} (${r.note})`, 10.5, false);
    page.line(52, y + 8, 1120, y + 8, 0.4, 0.82);
    y += 30;
  }
  return assemblePdf([page.stream()]);
}

function assemblePdf(streams: readonly string[]): Uint8Array {
  const objects: string[] = [];
  objects.push('<< /Type /Catalog /Pages 2 0 R >>');
  const pageIds: number[] = [];
  const nextBase = 5;
  for (let i = 0; i < streams.length; i++) pageIds.push(nextBase + i * 2);
  objects.push(`<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${streams.length} >>`);
  objects.push('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
  objects.push('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');

  for (let i = 0; i < streams.length; i++) {
    const s = streams[i] ?? '';
    const contentId = nextBase + i * 2 + 1;
    objects.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_W} ${PAGE_H}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${contentId} 0 R >>`);
    objects.push(`<< /Length ${s.length} >>\nstream\n${s}\nendstream`);
  }

  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [0];
  for (let i = 0; i < objects.length; i++) {
    offsets.push(pdf.length);
    pdf += `${i + 1} 0 obj\n${objects[i]}\nendobj\n`;
  }
  const xrefPos = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objects.length; i++) {
    pdf += `${String(offsets[i] ?? 0).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF`;
  return new TextEncoder().encode(pdf);
}
