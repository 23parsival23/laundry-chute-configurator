/** SolidCraft-inspired Settings Dialog with Appearance, Color-Vision, Navigation Mouse Diagram & Digital Twin defaults. */

import { NAV_PRESETS, getNavPreset, type NavPresetId } from '../navigation/presets';

export type ColorVisionMode = 'off' | 'protan' | 'deutan' | 'tritan';
export type SettingsPageId = 'appearance' | 'navigation' | 'updates';

export interface AppSettings {
  theme: 'solidcraft' | 'navy';
  uiScalePct: number;
  colorVision: ColorVisionMode;
  navPreset: NavPresetId;
}

const KEY_SETTINGS = 'lcc.app.settings.v1';

export const DEFAULT_APP_SETTINGS: AppSettings = {
  theme: 'solidcraft',
  uiScalePct: 100,
  colorVision: 'off',
  navPreset: 'solidworks',
};

export function loadAppSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(KEY_SETTINGS);
    if (!raw) return { ...DEFAULT_APP_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<AppSettings>;
    return {
      theme: parsed.theme === 'navy' ? 'navy' : 'solidcraft',
      uiScalePct: typeof parsed.uiScalePct === 'number' ? Math.max(75, Math.min(200, parsed.uiScalePct)) : 100,
      colorVision: parsed.colorVision === 'protan' || parsed.colorVision === 'deutan' || parsed.colorVision === 'tritan' ? parsed.colorVision : 'off',
      navPreset: parsed.navPreset ? getNavPreset(parsed.navPreset).id : 'solidworks',
    };
  } catch {
    return { ...DEFAULT_APP_SETTINGS };
  }
}

export function saveAppSettings(s: AppSettings): void {
  try {
    localStorage.setItem(KEY_SETTINGS, JSON.stringify(s));
  } catch {
    // Ignore storage quota errors in restricted webviews.
  }
}

export function applyAppSettingsToDom(s: AppSettings): void {
  document.documentElement.dataset.theme = s.theme;
  document.documentElement.dataset.cvd = s.colorVision;
  document.documentElement.style.fontSize = `${Math.round((13 * s.uiScalePct) / 100)}px`;
}

function mouseDiagramSvg(highlight: 'L' | 'M' | 'R'): string {
  const lFill = highlight === 'L' ? '#60a5fa' : '#64748b';
  const mFill = highlight === 'M' ? '#60a5fa' : '#1e293b';
  const rFill = highlight === 'R' ? '#60a5fa' : '#64748b';
  return `<svg width="92" height="128" viewBox="0 0 92 128" aria-hidden="true">
    <rect x="14" y="10" width="64" height="108" rx="30" fill="#475569" stroke="#94a3b8" stroke-width="2"/>
    <path d="M16 48 V40 A28 28 0 0 1 46 12 V48 Z" fill="${lFill}" opacity="0.85"/>
    <path d="M76 48 V40 A28 28 0 0 0 46 12 V48 Z" fill="${rFill}" opacity="0.85"/>
    <line x1="16" y1="48" x2="76" y2="48" stroke="#1e293b" stroke-width="2"/>
    <line x1="46" y1="12" x2="46" y2="48" stroke="#1e293b" stroke-width="2"/>
    <rect x="39" y="20" width="14" height="24" rx="7" fill="${mFill}" stroke="#e2e8f0" stroke-width="2"/>
    <text x="29" y="39" fill="#e2e8f0" font-size="11" font-weight="700" text-anchor="middle">L</text>
    <text x="46" y="36" fill="#0f172a" font-size="10" font-weight="800" text-anchor="middle">M</text>
    <text x="63" y="39" fill="#e2e8f0" font-size="11" font-weight="700" text-anchor="middle">R</text>
  </svg>`;
}

export function renderSettingsModalBody(page: SettingsPageId, draft: AppSettings): string {
  if (page === 'appearance') {
    const scales = [75, 100, 110, 125, 150, 200];
    return `
      <h3>Erscheinungsbild</h3>
      <p class="hint">Kontraststarkes Design, Textskalierung und Farbseh-Unterstützung.</p>
      <div class="settings-row">
        <span>Farbschema</span>
        <select id="setTheme">
          <option value="solidcraft" ${draft.theme === 'solidcraft' ? 'selected' : ''}>SolidCraft Slate (Standard)</option>
          <option value="navy" ${draft.theme === 'navy' ? 'selected' : ''}>Dunkelblau (WCAG AAA)</option>
        </select>
      </div>
      <div class="settings-group">
        <div class="settings-group-title">Skalierung und Text</div>
        <div class="settings-row">
          <input id="setScaleRange" type="range" min="75" max="200" step="5" value="${draft.uiScalePct}" />
          <strong id="setScaleLbl">${draft.uiScalePct} %</strong>
        </div>
        <div class="pill-row">
          ${scales.map((sc) => `<button type="button" class="btn btn-sm ${draft.uiScalePct === sc ? 'btn-primary' : ''}" data-scale="${sc}">${sc} %</button>`).join('')}
        </div>
      </div>
      <div class="settings-group">
        <div class="settings-group-title">Farbsehen (Barrierefreiheit)</div>
        <div class="pill-row">
          ${(['off', 'protan', 'deutan', 'tritan'] as const).map((m) => `<button type="button" class="btn btn-sm ${draft.colorVision === m ? 'btn-primary' : ''}" data-cvd="${m}">${m === 'off' ? 'Aus' : m[0]!.toUpperCase() + m.slice(1)}</button>`).join('')}
        </div>
        <div class="cvd-badges">
          <span class="badge-ok">✓ Fertig</span>
          <span class="badge-warn">▲ Warnung</span>
          <span class="badge-err">✕ Versagen</span>
        </div>
      </div>
    `;
  }
  if (page === 'navigation') {
    const preset = getNavPreset(draft.navPreset);
    return `
      <h3>Navigation</h3>
      <p class="hint">Maus- und Tastaturbelegung für die 3D-Ansicht (Standard: SolidWorks, inkl. FreeCAD).</p>
      <div class="settings-row">
        <span>Mausbelegung</span>
        <select id="setNavPreset">
          ${NAV_PRESETS.map((p) => `<option value="${p.id}" ${p.id === draft.navPreset ? 'selected' : ''}>${p.label}</option>`).join('')}
        </select>
      </div>
      <div class="nav-preview-card">
        <div class="mouse-box">${mouseDiagramSvg(preset.highlightButton)}</div>
        <div class="binding-list">
          ${preset.rows.map((r) => `<div class="binding-row"><div class="kbd-group">${r.keys.map((k) => `<kbd>${k}</kbd>`).join('')}</div><span>${r.action}</span></div>`).join('')}
        </div>
      </div>
    `;
  }
  return `
    <h3>Updates &amp; Datenschutz</h3>
    <p class="hint">Signierte Ed25519-Updates werden direkt von GitHub Releases geprüft. Keine Telemetrie.</p>
    <p class="hint">Den Update-Status und die manuelle Prüfung findest du jederzeit links im Bereich <strong>Updates</strong>.</p>
  `;
}
