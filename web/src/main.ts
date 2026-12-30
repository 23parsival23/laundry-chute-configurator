/** Full modular TypeScript entrypoint wired to Rust/WASM worker, SolidCraft-style updater & dual themes. */

import './styles.css';
import { DEFAULT_PARAMS, validateParams, type ChuteParams, type MechanicsSummary } from './types';
import { KG_PIPE_PRESETS } from './presets/kgPipes';
import { MATERIAL_PRESETS, FLEX_MATERIAL_LABEL } from './presets/materials';
import { WebGL2Viewport } from './renderer/webgl2Viewport';
import { SUPPORTED_LOCALES, TRANSLATIONS, type SupportedLocale } from './i18n/translations';
import {
  DAILY_CHECK_MS,
  MANUAL_COOLDOWN_MS,
  RELEASES_PAGE_URL,
  checkForUpdatesManually,
  installAvailableUpdate,
  loadUpdatePrefs,
  remindLater,
  saveAutoCheck,
  shouldShowUpdatePill,
  skipVersion,
  type AvailableUpdate,
} from './updater';
import { buildFullBom, buildPurchasedBom, bomToCsv } from './export/bom';
import { generateBomPdf, generateDrawingsPdf } from './export/pdfDrawings';
import {
  autoSizeCounterweight,
  checkPrintBedFit,
  estimatePrintAndCost,
} from './features/engineering';
import type { WorkerRequest, WorkerResponse } from './worker/geometryWorker';

const APP_VERSION = '0.1.3';
const KEY_THEME = 'lcc.ui.theme';
type ThemeId = 'solidcraft' | 'navy';

const state: ChuteParams = { ...DEFAULT_PARAMS };
let locale: SupportedLocale = 'de';
let theme: ThemeId = (localStorage.getItem(KEY_THEME) === 'navy' ? 'navy' : 'solidcraft');
let bedSizeMm = 350;
let filamentEurPerKg = 22;
let lastMechanics: MechanicsSummary | null = null;
let animHandle: number | null = null;
let currentUpdate: AvailableUpdate | null = null;
let lastManualCheckMs = 0;

function downloadBlob(bytes: BlobPart, filename: string, mime: string): void {
  const blob = new Blob([bytes], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function downloadDataUrl(dataUrl: string, filename: string): void {
  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = filename;
  a.click();
}

function init(): void {
  document.documentElement.dataset.theme = theme;
  const isTauri = '__TAURI_INTERNALS__' in window;
  if ('serviceWorker' in navigator && window.location.protocol.startsWith('http')) {
    if (isTauri) {
      navigator.serviceWorker.getRegistrations().then((regs) => {
        for (const reg of regs) void reg.unregister();
      }).catch(() => {
        // Ignore unavailable service worker API during desktop startup.
      });
      if ('caches' in window) {
        caches.keys().then((keys) => {
          for (const key of keys) void caches.delete(key);
        }).catch(() => {
          // Ignore cache cleanup errors during desktop startup.
        });
      }
    } else {
      navigator.serviceWorker.register('./sw.js').catch(() => {
        // Service worker registration is optional outside HTTPS/PWA contexts.
      });
    }
  }

  const root = document.getElementById('app');
  if (!root) return;

  const initialPrefs = loadUpdatePrefs();

  root.innerHTML = `
    <div class="app-shell">
      <header class="topbar">
        <div class="brand">
          <h1 id="tTitle"></h1>
          <span id="tSubtitle"></span>
        </div>
        <div class="topbar-actions">
          <button id="updatePill" type="button" class="update-pill hidden"></button>
          <label class="field-row" for="themeSelect">
            <span class="hint">Design</span>
            <select id="themeSelect" style="width:auto">
              <option value="solidcraft" ${theme === 'solidcraft' ? 'selected' : ''}>SolidCraft Slate</option>
              <option value="navy" ${theme === 'navy' ? 'selected' : ''}>Dunkelblau (AAA)</option>
            </select>
          </label>
          <label class="field-row" for="langSelect">
            <span id="tLangLabel" class="hint"></span>
            <select id="langSelect" style="width:auto">
              ${SUPPORTED_LOCALES.map((l) => `<option value="${l.code}" ${l.code === locale ? 'selected' : ''}>${l.label}</option>`).join('')}
            </select>
          </label>
          <button id="btnUpdate" type="button" class="btn btn-primary"></button>
        </div>
      </header>
      <div id="updateBanner" role="status" class="status-box hidden" style="border-radius:0;border-left:none;border-right:none;border-top:none;padding:6px 16px;display:flex;justify-content:space-between;align-items:center">
        <span id="updateStatus"></span>
        <button id="btnCloseUpdateBanner" type="button" class="btn btn-sm">✕</button>
      </div>

      <div class="workspace">
        <aside class="sidebar">
          <section class="card">
            <h2 id="tPipeGroup"></h2>
            <label class="field">KG Preset (EN 1401-1)
              <select id="preset">
                ${KG_PIPE_PRESETS.map((p) => `<option value="${p.id}" ${p.id === state.pipePresetId ? 'selected' : ''}>${p.label}</option>`).join('')}
              </select>
            </label>
            <div id="customPipeRow" class="field-grid hidden">
              <label class="field">OD (mm)
                <input id="pipeOd" type="number" min="60" max="500" step="0.5" value="${state.pipeOdMm}" />
              </label>
              <label class="field">ID (mm)
                <input id="pipeId" type="number" min="50" max="490" step="0.5" value="${state.pipeIdMm}" />
              </label>
            </div>
            <label class="field">
              <span class="field-row"><span>Tüllenhöhe (mm)</span><strong id="sleeveHLbl">${state.sleeveHeightMm}</strong></span>
              <input id="sleeveH" type="range" min="70" max="250" step="1" value="${state.sleeveHeightMm}" />
            </label>
            <label class="field">
              <span class="field-row"><span>Wandstärke (mm)</span><strong id="sleeveWLbl">${state.sleeveWallMm.toFixed(1)}</strong></span>
              <input id="sleeveW" type="range" min="4" max="12" step="0.5" value="${state.sleeveWallMm}" />
            </label>
            <label class="field">Material
              <select id="material">
                ${MATERIAL_PRESETS.map((m) => `<option value="${m.id}" ${m.id === state.materialId ? 'selected' : ''}>${m.label}</option>`).join('')}
              </select>
            </label>
            <div class="hint">${FLEX_MATERIAL_LABEL}</div>
          </section>

          <section class="card">
            <h2 id="tClampGroup"></h2>
            <label class="field">
              <span class="field-row"><span>Winkel zum Scharnier</span><strong id="clampLbl">${state.clampRotationDeg}°</strong></span>
              <input id="clampRot" type="range" min="30" max="330" step="1" value="${state.clampRotationDeg}" />
            </label>
            <label class="field">
              <span class="field-row"><span>Schrauben (M6×45)</span><strong id="boltLbl">${state.clampBoltCount}×</strong></span>
              <input id="boltCount" type="range" min="2" max="5" step="1" value="${state.clampBoltCount}" />
            </label>
          </section>

          <section class="card">
            <h2 id="tCwGroup"></h2>
            <div class="field-grid">
              <label class="field">Ø Patrone (mm)
                <input id="cwOd" type="number" min="44" max="82" step="1" value="${state.bulletOdMm}" />
              </label>
              <label class="field">Länge (mm)
                <input id="cwLen" type="number" min="110" max="250" step="1" value="${state.bulletLengthMm}" />
              </label>
              <label class="field">Füllmasse (kg)
                <input id="cwKg" type="number" min="0.2" max="2.0" step="0.05" value="${state.bulletFillMassKg}" />
              </label>
              <label class="field">Neigung (°)
                <input id="cwDrop" type="number" min="0" max="30" step="1" value="${state.leverDropAngleDeg}" />
              </label>
            </div>
            <label class="field-row">
              <span>Oberer Stop_Bumper_TPU (0° Hubverlust)</span>
              <input id="bumperOn" type="checkbox" ${state.bumperEnabled ? 'checked' : ''} />
            </label>
            <div class="field-row">
              <label class="field" style="flex:1">Ziel-Schließmoment (Nm)
                <input id="targetTorque" type="number" min="0.3" max="4.0" step="0.1" value="1.5" />
              </label>
              <button id="btnAutoCw" type="button" class="btn btn-primary" style="margin-top:16px">Auto-Auslegung</button>
            </div>
          </section>

          <section class="card">
            <h2>Druckbett & Kosten</h2>
            <div class="field-grid">
              <label class="field">Druckbett
                <select id="bedSize">
                  <option value="220">220 × 220 mm</option>
                  <option value="256">256 × 256 mm</option>
                  <option value="350" selected>350 × 350 mm</option>
                </select>
              </label>
              <label class="field">Filament (€/kg)
                <input id="eurKg" type="number" min="5" max="150" step="1" value="${filamentEurPerKg}" />
              </label>
            </div>
            <div id="bedStatus" class="status-box ok"></div>
            <div id="costStatus" class="hint"></div>
          </section>

          <section class="card">
            <h2 id="tExportGroup"></h2>
            <div class="btn-grid">
              <button id="btn3mf" type="button" class="btn btn-primary">3MF (Alle Teile)</button>
              <button id="btnStl0" type="button" class="btn">STL (Tülle)</button>
              <button id="btnStl1" type="button" class="btn">STL (Deckel)</button>
              <button id="btnStlSeal" type="button" class="btn">STL (Dichtring)</button>
              <button id="btnStl2" type="button" class="btn">STL (Patrone)</button>
              <button id="btnStl3" type="button" class="btn">STL (Heckdeckel)</button>
              <button id="btnStl5" type="button" class="btn">STL (TPU-Puffer)</button>
            </div>
            <div class="hint" id="tFullBomLbl"></div>
            <div class="btn-grid">
              <button id="btnBomAllPdf" type="button" class="btn btn-primary">PDF</button>
              <button id="btnBomAllCsv" type="button" class="btn">CSV</button>
            </div>
            <div class="hint" id="tBuyBomLbl"></div>
            <div class="btn-grid">
              <button id="btnBomBuyPdf" type="button" class="btn btn-primary">PDF</button>
              <button id="btnBomBuyCsv" type="button" class="btn">CSV</button>
            </div>
            <div class="hint" id="tDwgLbl"></div>
            <div class="btn-grid">
              <button id="btnDwgPdf" type="button" class="btn btn-primary">Zeichnungen PDF</button>
              <button id="btnPng" type="button" class="btn">Snapshot PNG</button>
            </div>
            <div class="btn-grid">
              <button id="btnSaveJson" type="button" class="btn">JSON speichern</button>
              <button id="btnLoadJson" type="button" class="btn">JSON laden</button>
            </div>
            <input id="jsonInput" type="file" accept="application/json,.json" class="hidden" />
          </section>

          <section class="card">
            <div class="field-row">
              <h2>Updates</h2>
              <span class="info-dot" title="Dies ist Laundry Chute Configurator v${APP_VERSION}. Die Suche fragt ausschließlich GitHub nach dem neuesten signierten Release und sendet sonst keine Daten.">i</span>
            </div>
            <div class="field-row">
              <span id="updateCardBadge" class="hint">Version v${APP_VERSION}</span>
              <button id="btnCheckNowCard" type="button" class="btn btn-sm">Jetzt suchen</button>
            </div>
            <div id="lastCheckedLbl" class="hint">Zuletzt geprüft: ${initialPrefs.lastCheckedAt ?? 'noch nie'}</div>
            <label class="field-row">
              <span>Beim Start und einmal täglich prüfen</span>
              <input id="chkAutoUpdate" type="checkbox" ${initialPrefs.autoCheck ? 'checked' : ''} />
            </label>
          </section>

          <div id="status" role="status" class="status-box">Initialisiere WASM-Worker…</div>
        </aside>

        <section class="viewport-wrap">
          <canvas id="gl"></canvas>
          <div class="hud-top">
            <div class="hud-group">
              <button id="vIso" type="button" class="btn btn-sm">Iso</button>
              <button id="vFront" type="button" class="btn btn-sm">Front</button>
              <button id="vSide" type="button" class="btn btn-sm">Seite</button>
              <button id="vBottom" type="button" class="btn btn-sm">Unten</button>
              <button id="vReset" type="button" class="btn btn-sm">Reset</button>
            </div>
            <div class="hud-group">
              <button id="btnDrop" type="button" class="btn btn-primary btn-sm"></button>
              <label class="field-row" style="gap:4px">
                <input id="secCut" type="checkbox" />
                <span>Schnitt XZ</span>
              </label>
              <input id="secY" type="range" min="-200" max="200" step="2" value="0" style="width:110px" />
            </div>
          </div>
          <div class="hud-bottom">
            <label class="hud-slider">
              <span>Öffnung: <strong id="openLbl">0°</strong></span>
              <input id="openAng" type="range" min="0" max="92" step="0.5" value="0" />
            </label>
            <div id="metricsPill" class="metrics-pill">Linke Maustaste: Drehen · Rechte/Shift: Verschieben · Rad: Zoom am Cursor</div>
          </div>
        </section>
      </div>
    </div>

    <div id="updateModal" class="modal-backdrop hidden" role="dialog" aria-modal="true" aria-labelledby="updateModalTitle">
      <div class="modal-card">
        <div class="modal-header">
          <h3 id="updateModalTitle">Update verfügbar</h3>
          <button id="btnCloseModal" type="button" class="btn btn-sm">✕</button>
        </div>
        <div class="modal-body">
          <div id="updateModalVersion" style="font-weight:700"></div>
          <div class="hint" id="updateModalInstalled">Installiert ist v${APP_VERSION}.</div>
          <div id="updateNotes" class="release-notes"></div>
          <div id="updateProgressWrap" class="hidden">
            <div class="progress-track"><div id="updateProgressFill" class="progress-fill"></div></div>
            <div id="updateProgressText" class="hint" style="margin-top:4px">Download startet…</div>
          </div>
          <div id="updateModalError" class="status-box err hidden"></div>
        </div>
        <div class="modal-footer">
          <div class="field-row">
            <a id="btnDownloadBrowser" class="btn" href="${RELEASES_PAGE_URL}" target="_blank" rel="noopener noreferrer">Im Webbrowser herunterladen</a>
          </div>
          <div class="modal-actions-right">
            <button id="btnInstallUpdate" type="button" class="btn btn-primary">Installieren (schließt App)</button>
            <button id="btnSkipVersion" type="button" class="btn">Diese Version überspringen</button>
            <button id="btnRemindLater" type="button" class="btn">Später erinnern</button>
          </div>
        </div>
      </div>
    </div>`;

  const canvas = document.getElementById('gl') as HTMLCanvasElement;
  const statusEl = document.getElementById('status') as HTMLDivElement;
  const updateStatusEl = document.getElementById('updateStatus') as HTMLSpanElement;
  const updateBannerEl = document.getElementById('updateBanner') as HTMLDivElement;
  const updatePillEl = document.getElementById('updatePill') as HTMLButtonElement;
  const updateCardBadgeEl = document.getElementById('updateCardBadge') as HTMLSpanElement;
  const lastCheckedLblEl = document.getElementById('lastCheckedLbl') as HTMLDivElement;
  const updateModalEl = document.getElementById('updateModal') as HTMLDivElement;
  const bedStatusEl = document.getElementById('bedStatus') as HTMLDivElement;
  const costStatusEl = document.getElementById('costStatus') as HTMLDivElement;
  const metricsPillEl = document.getElementById('metricsPill') as HTMLDivElement;
  const openLbl = document.getElementById('openLbl') as HTMLElement;
  const openSlider = document.getElementById('openAng') as HTMLInputElement;

  const viewport = new WebGL2Viewport(canvas);
  const applyTheme = (t: ThemeId): void => {
    theme = t;
    document.documentElement.dataset.theme = t;
    localStorage.setItem(KEY_THEME, t);
    if (t === 'solidcraft') {
      viewport.setBackgroundColor(0.106, 0.122, 0.149); // #1b1f26
    } else {
      viewport.setBackgroundColor(0.043, 0.071, 0.125); // #0b1220
    }
  };
  applyTheme(theme);

  const worker = new Worker(new URL('./worker/geometryWorker.ts', import.meta.url), { type: 'module' });

  const openUpdateDialog = (upd: AvailableUpdate): void => {
    (document.getElementById('updateModalVersion') as HTMLDivElement).textContent = `Version ${upd.version} ist verfügbar`;
    (document.getElementById('updateNotes') as HTMLDivElement).textContent =
      upd.body?.trim() || 'Signiertes Update von GitHub Releases (Ed25519-verifiziert).';
    (document.getElementById('updateProgressWrap') as HTMLDivElement).classList.add('hidden');
    (document.getElementById('updateModalError') as HTMLDivElement).classList.add('hidden');
    (document.getElementById('btnInstallUpdate') as HTMLButtonElement).disabled = false;
    updateModalEl.classList.remove('hidden');
  };

  const runUpdateCheck = async (manual: boolean): Promise<void> => {
    if (manual) {
      const now = Date.now();
      if (now - lastManualCheckMs < MANUAL_COOLDOWN_MS) {
        updateBannerEl.className = 'status-box';
        updateStatusEl.textContent = 'Bitte kurz warten (30 s Pause zwischen manuellen Prüfungen).';
        return;
      }
      lastManualCheckMs = now;
      updateBannerEl.className = 'status-box';
      updateStatusEl.textContent = 'Prüfe auf signierte Updates…';
    }

    const res = await checkForUpdatesManually(APP_VERSION);
    const prefs = loadUpdatePrefs();
    lastCheckedLblEl.textContent = `Zuletzt geprüft: ${prefs.lastCheckedAt ?? 'gerade eben'}`;

    if (res.status === 'available' && res.update) {
      currentUpdate = res.update;
      updateCardBadgeEl.textContent = `✓ Update v${res.version} verfügbar`;
      if (manual || shouldShowUpdatePill(res.update.version, prefs)) {
        updatePillEl.textContent = `Update auf v${res.version}`;
        updatePillEl.classList.remove('hidden');
      }
      if (manual) {
        updateBannerEl.classList.add('hidden');
        openUpdateDialog(res.update);
      }
    } else if (manual) {
      updateCardBadgeEl.textContent = res.status === 'up-to-date' ? `✓ v${APP_VERSION} aktuell` : `Version v${APP_VERSION}`;
      updateBannerEl.className = `status-box ${res.status === 'up-to-date' ? 'ok' : res.status === 'error' ? 'err' : ''}`;
      updateStatusEl.textContent = res.message;
    }
  };

  const applyTranslations = (): void => {
    const t = TRANSLATIONS[locale];
    const opt = SUPPORTED_LOCALES.find((l) => l.code === locale);
    document.documentElement.lang = locale;
    document.documentElement.dir = opt?.dir ?? 'ltr';
    const setText = (id: string, val: string): void => {
      const el = document.getElementById(id);
      if (el) el.textContent = val;
    };
    setText('tTitle', t.appTitle);
    setText('tSubtitle', t.subtitle);
    setText('tLangLabel', t.languageLabel);
    setText('tPipeGroup', t.pipeGroup);
    setText('tClampGroup', t.clampGroup);
    setText('tCwGroup', t.counterweightGroup);
    setText('btnUpdate', t.checkUpdates);
    setText('btnDrop', t.dropLaundry);
    setText('tExportGroup', t.exportGroup);
    setText('tFullBomLbl', t.fullBom);
    setText('tBuyBomLbl', t.purchasedBom);
    setText('tDwgLbl', t.drawingsLabel);
    updateStatusEl.textContent = t.updateOfflineHint;
  };

  const refreshEngineeringBadges = (): void => {
    const fit = checkPrintBedFit(state, bedSizeMm);
    const prefix = fit.status === 'ok' ? '✓' : fit.status === 'diagonal' ? '◆' : '▲';
    bedStatusEl.textContent = `${prefix} ${fit.message} (Spannmaß ${fit.partSpanMm.toFixed(0)} mm)`;
    bedStatusEl.className = `status-box ${fit.status === 'ok' ? 'ok' : fit.status === 'split_required' ? 'err' : ''}`;

    const cost = estimatePrintAndCost(state, filamentEurPerKg);
    costStatusEl.textContent = `Druck: ca. ${cost.filamentGrams} g · ${cost.printHours} h · Filament ${cost.filamentEur.toFixed(2)} € + Normteile ${cost.hardwareEur.toFixed(2)} € = ${cost.totalEur.toFixed(2)} €`;
  };

  const syncInputsFromState = (): void => {
    (document.getElementById('pipeOd') as HTMLInputElement).value = String(state.pipeOdMm);
    (document.getElementById('pipeId') as HTMLInputElement).value = String(state.pipeIdMm);
    (document.getElementById('sleeveH') as HTMLInputElement).value = String(state.sleeveHeightMm);
    (document.getElementById('sleeveHLbl') as HTMLElement).textContent = String(state.sleeveHeightMm);
    (document.getElementById('sleeveW') as HTMLInputElement).value = String(state.sleeveWallMm);
    (document.getElementById('sleeveWLbl') as HTMLElement).textContent = state.sleeveWallMm.toFixed(1);
    (document.getElementById('clampRot') as HTMLInputElement).value = String(state.clampRotationDeg);
    (document.getElementById('clampLbl') as HTMLElement).textContent = `${state.clampRotationDeg}°`;
    (document.getElementById('boltCount') as HTMLInputElement).value = String(state.clampBoltCount);
    (document.getElementById('boltLbl') as HTMLElement).textContent = `${state.clampBoltCount}×`;
    (document.getElementById('cwOd') as HTMLInputElement).value = String(state.bulletOdMm);
    (document.getElementById('cwLen') as HTMLInputElement).value = String(state.bulletLengthMm);
    (document.getElementById('cwKg') as HTMLInputElement).value = String(state.bulletFillMassKg);
    (document.getElementById('cwDrop') as HTMLInputElement).value = String(state.leverDropAngleDeg);
    (document.getElementById('bumperOn') as HTMLInputElement).checked = state.bumperEnabled;
    document.getElementById('customPipeRow')?.classList.toggle('hidden', state.pipePresetId !== 'custom');
  };

  const rebuild = (): void => {
    refreshEngineeringBadges();
    const errs = validateParams(state);
    if (errs.length > 0) {
      statusEl.textContent = `⚠ ${errs[0]}`;
      statusEl.className = 'status-box err';
      return;
    }
    viewport.setPivot(state.pipeOdMm, state.sleeveWallMm, state.bulletOdMm);
    worker.postMessage({ type: 'rebuild', params: state } satisfies WorkerRequest);
  };

  worker.onmessage = (e: MessageEvent<WorkerResponse>) => {
    if (e.data.type === 'mesh_ready') {
      lastMechanics = e.data.mechanics;
      viewport.setParts(e.data.parts);
      statusEl.className = 'status-box ok';
      statusEl.textContent = `✓ Bereit · SF (mit Puffer): ${lastMechanics.safetyFactorWithBumper15g.toFixed(1)}× · Luft 90°: ${lastMechanics.openClearanceToPipeMm.toFixed(1)} mm`;
      metricsPillEl.textContent = `Schließmoment: ${lastMechanics.closingTorqueNm.toFixed(2)} Nm · SF ohne Puffer: ${lastMechanics.safetyFactorNoBumper15g.toFixed(1)}× · Tr ${state.neckThreadDMm}×${state.threadPitchMm}`;
    } else if (e.data.type === 'export_ready') {
      downloadBlob(new Uint8Array(e.data.bytes), e.data.filename, e.data.mime);
    } else {
      statusEl.className = 'status-box err';
      statusEl.textContent = `⚠ Fehler: ${e.data.message}`;
    }
  };

  // Theme, language & SolidCraft-style updater bindings
  document.getElementById('themeSelect')?.addEventListener('change', (ev) => {
    applyTheme((ev.target as HTMLSelectElement).value as ThemeId);
  });
  document.getElementById('langSelect')?.addEventListener('change', (ev) => {
    locale = (ev.target as HTMLSelectElement).value as SupportedLocale;
    applyTranslations();
  });
  document.getElementById('btnCloseUpdateBanner')?.addEventListener('click', () => {
    updateBannerEl.classList.add('hidden');
  });
  document.getElementById('btnUpdate')?.addEventListener('click', () => void runUpdateCheck(true));
  document.getElementById('btnCheckNowCard')?.addEventListener('click', () => void runUpdateCheck(true));
  document.getElementById('updatePill')?.addEventListener('click', () => {
    if (currentUpdate) openUpdateDialog(currentUpdate);
  });
  document.getElementById('chkAutoUpdate')?.addEventListener('change', (ev) => {
    saveAutoCheck((ev.target as HTMLInputElement).checked);
  });
  document.getElementById('btnCloseModal')?.addEventListener('click', () => {
    updateModalEl.classList.add('hidden');
  });
  document.getElementById('btnSkipVersion')?.addEventListener('click', () => {
    if (currentUpdate) skipVersion(currentUpdate.version);
    updatePillEl.classList.add('hidden');
    updateModalEl.classList.add('hidden');
  });
  document.getElementById('btnRemindLater')?.addEventListener('click', () => {
    remindLater(3);
    updatePillEl.classList.add('hidden');
    updateModalEl.classList.add('hidden');
  });
  document.getElementById('btnInstallUpdate')?.addEventListener('click', async () => {
    if (!currentUpdate) return;
    const installBtn = document.getElementById('btnInstallUpdate') as HTMLButtonElement;
    const progWrap = document.getElementById('updateProgressWrap') as HTMLDivElement;
    const progFill = document.getElementById('updateProgressFill') as HTMLDivElement;
    const progText = document.getElementById('updateProgressText') as HTMLDivElement;
    const errBox = document.getElementById('updateModalError') as HTMLDivElement;

    installBtn.disabled = true;
    errBox.classList.add('hidden');
    progWrap.classList.remove('hidden');
    progFill.style.width = '5%';
    progText.textContent = 'Lade signiertes Update herunter…';

    try {
      await installAvailableUpdate(currentUpdate, (p) => {
        if (p.phase === 'finished') {
          progFill.style.width = '100%';
          progText.textContent = 'Verifiziert — Installation startet, App wird neu gestartet…';
        } else if (p.totalBytes > 0) {
          const pct = Math.min(99, Math.round((p.downloadedBytes / p.totalBytes) * 100));
          progFill.style.width = `${pct}%`;
          progText.textContent = `Download: ${pct} % (${(p.downloadedBytes / 1048576).toFixed(2)} / ${(p.totalBytes / 1048576).toFixed(2)} MB)`;
        }
      });
    } catch (err) {
      installBtn.disabled = false;
      errBox.classList.remove('hidden');
      errBox.textContent = `⚠ Installation fehlgeschlagen: ${err instanceof Error ? err.message : String(err)}`;
    }
  });

  // Pipe & sleeve controls
  document.getElementById('preset')?.addEventListener('change', (ev) => {
    const preset = KG_PIPE_PRESETS.find((x) => x.id === (ev.target as HTMLSelectElement).value);
    if (!preset) return;
    state.pipePresetId = preset.id;
    state.pipeOdMm = preset.pipeOdMm;
    state.pipeIdMm = preset.pipeIdMm;
    state.sleeveHeightMm = preset.recommendedSleeveHeightMm;
    state.bulletOdMm = preset.recommendedBulletOdMm;
    state.bulletLengthMm = preset.recommendedBulletLengthMm;
    state.bulletFillMassKg = preset.recommendedFillMassKg;
    state.neckThreadDMm = preset.recommendedNeckThreadDMm;
    state.lidThicknessMm = preset.recommendedLidThicknessMm;
    syncInputsFromState();
    rebuild();
  });
  document.getElementById('pipeOd')?.addEventListener('change', (ev) => {
    state.pipeOdMm = Number((ev.target as HTMLInputElement).value);
    rebuild();
  });
  document.getElementById('pipeId')?.addEventListener('change', (ev) => {
    state.pipeIdMm = Number((ev.target as HTMLInputElement).value);
    rebuild();
  });
  document.getElementById('sleeveH')?.addEventListener('input', (ev) => {
    state.sleeveHeightMm = Number((ev.target as HTMLInputElement).value);
    (document.getElementById('sleeveHLbl') as HTMLElement).textContent = String(state.sleeveHeightMm);
    rebuild();
  });
  document.getElementById('sleeveW')?.addEventListener('input', (ev) => {
    state.sleeveWallMm = Number((ev.target as HTMLInputElement).value);
    (document.getElementById('sleeveWLbl') as HTMLElement).textContent = state.sleeveWallMm.toFixed(1);
    rebuild();
  });
  document.getElementById('material')?.addEventListener('change', (ev) => {
    state.materialId = (ev.target as HTMLSelectElement).value;
    rebuild();
  });

  // Clamp controls
  document.getElementById('clampRot')?.addEventListener('input', (ev) => {
    state.clampRotationDeg = Number((ev.target as HTMLInputElement).value);
    (document.getElementById('clampLbl') as HTMLElement).textContent = `${state.clampRotationDeg}°`;
    rebuild();
  });
  document.getElementById('boltCount')?.addEventListener('input', (ev) => {
    state.clampBoltCount = Number((ev.target as HTMLInputElement).value);
    (document.getElementById('boltLbl') as HTMLElement).textContent = `${state.clampBoltCount}×`;
    rebuild();
  });

  // Counterweight & bumper controls
  document.getElementById('cwOd')?.addEventListener('change', (ev) => {
    state.bulletOdMm = Number((ev.target as HTMLInputElement).value);
    rebuild();
  });
  document.getElementById('cwLen')?.addEventListener('change', (ev) => {
    state.bulletLengthMm = Number((ev.target as HTMLInputElement).value);
    rebuild();
  });
  document.getElementById('cwKg')?.addEventListener('change', (ev) => {
    state.bulletFillMassKg = Number((ev.target as HTMLInputElement).value);
    rebuild();
  });
  document.getElementById('cwDrop')?.addEventListener('change', (ev) => {
    state.leverDropAngleDeg = Number((ev.target as HTMLInputElement).value);
    rebuild();
  });
  document.getElementById('bumperOn')?.addEventListener('change', (ev) => {
    state.bumperEnabled = (ev.target as HTMLInputElement).checked;
    rebuild();
  });
  document.getElementById('btnAutoCw')?.addEventListener('click', () => {
    const torque = Number((document.getElementById('targetTorque') as HTMLInputElement).value);
    const sized = autoSizeCounterweight(torque, state.leverDropAngleDeg, state.pipeIdMm);
    state.bulletOdMm = sized.bulletOdMm;
    state.bulletLengthMm = sized.bulletLengthMm;
    state.bulletFillMassKg = sized.fillMassKg;
    syncInputsFromState();
    rebuild();
  });

  // Bed & cost
  document.getElementById('bedSize')?.addEventListener('change', (ev) => {
    bedSizeMm = Number((ev.target as HTMLSelectElement).value);
    refreshEngineeringBadges();
  });
  document.getElementById('eurKg')?.addEventListener('change', (ev) => {
    filamentEurPerKg = Number((ev.target as HTMLInputElement).value);
    refreshEngineeringBadges();
  });

  // 3D viewport controls
  document.getElementById('vIso')?.addEventListener('click', () => viewport.setViewPreset('iso'));
  document.getElementById('vFront')?.addEventListener('click', () => viewport.setViewPreset('front'));
  document.getElementById('vSide')?.addEventListener('click', () => viewport.setViewPreset('side'));
  document.getElementById('vBottom')?.addEventListener('click', () => viewport.setViewPreset('bottom'));
  document.getElementById('vReset')?.addEventListener('click', () => viewport.setViewPreset('reset'));

  const secCutEl = document.getElementById('secCut') as HTMLInputElement;
  const secYEl = document.getElementById('secY') as HTMLInputElement;
  const updateClip = (): void => viewport.setSectionCut(secCutEl.checked, Number(secYEl.value));
  secCutEl.addEventListener('change', updateClip);
  secYEl.addEventListener('input', updateClip);

  openSlider.addEventListener('input', () => {
    if (animHandle !== null) {
      cancelAnimationFrame(animHandle);
      animHandle = null;
    }
    const deg = Number(openSlider.value);
    openLbl.textContent = `${deg.toFixed(0)}°`;
    viewport.setOpenAngle(deg);
  });

  document.getElementById('btnDrop')?.addEventListener('click', () => {
    if (animHandle !== null) cancelAnimationFrame(animHandle);
    const start = performance.now();
    const durationMs = 2400;
    const step = (now: number): void => {
      const t = (now - start) / durationMs;
      if (t >= 1) {
        openSlider.value = '0';
        openLbl.textContent = '0°';
        viewport.setOpenAngle(0);
        animHandle = null;
        return;
      }
      const targetPeak = state.bumperEnabled ? 91.3 : 92.0;
      let deg = 0;
      if (t < 0.28) {
        deg = targetPeak * Math.sin(((t / 0.28) * Math.PI) / 2);
      } else if (t < 0.62) {
        deg = targetPeak;
      } else {
        const u = (t - 0.62) / 0.38;
        deg = targetPeak * (1 - u * u) * Math.cos(u * 0.4);
      }
      const clamped = Math.max(0, Math.min(92, deg));
      openSlider.value = clamped.toFixed(1);
      openLbl.textContent = `${clamped.toFixed(0)}°`;
      viewport.setOpenAngle(clamped);
      animHandle = requestAnimationFrame(step);
    };
    animHandle = requestAnimationFrame(step);
  });

  // Exports
  document.getElementById('btn3mf')?.addEventListener('click', () => worker.postMessage({ type: 'export_3mf', params: state } satisfies WorkerRequest));
  const bindStl = (id: string, partIndex: number): void => {
    document.getElementById(id)?.addEventListener('click', () => worker.postMessage({ type: 'export_stl', params: state, partIndex } satisfies WorkerRequest));
  };
  bindStl('btnStl0', 0);    // Clamp_Sleeve
  bindStl('btnStl1', 1);    // Lid_Hinge_Monolith
  bindStl('btnStlSeal', 2); // Seal_Ring_TPU
  bindStl('btnStl2', 3);    // CW_Bullet_Body
  bindStl('btnStl3', 4);    // CW_Bullet_Lid
  bindStl('btnStl5', 5);    // Stop_Bumper_TPU

  document.getElementById('btnBomAllPdf')?.addEventListener('click', () => {
    downloadBlob(new Uint8Array(generateBomPdf(state, false)), `gesamt_bom_${state.pipePresetId}.pdf`, 'application/pdf');
  });
  document.getElementById('btnBomAllCsv')?.addEventListener('click', () => {
    downloadBlob(bomToCsv(buildFullBom(state)), `gesamt_bom_${state.pipePresetId}.csv`, 'text/csv;charset=utf-8');
  });
  document.getElementById('btnBomBuyPdf')?.addEventListener('click', () => {
    downloadBlob(new Uint8Array(generateBomPdf(state, true)), `zukaufteile_bom_${state.pipePresetId}.pdf`, 'application/pdf');
  });
  document.getElementById('btnBomBuyCsv')?.addEventListener('click', () => {
    downloadBlob(bomToCsv(buildPurchasedBom(state)), `zukaufteile_bom_${state.pipePresetId}.csv`, 'text/csv;charset=utf-8');
  });
  document.getElementById('btnDwgPdf')?.addEventListener('click', () => {
    downloadBlob(new Uint8Array(generateDrawingsPdf(state)), `technische_zeichnungen_${state.pipePresetId}.pdf`, 'application/pdf');
  });
  document.getElementById('btnPng')?.addEventListener('click', () => {
    downloadDataUrl(viewport.capturePng(), `waescheschachtklappe_${state.pipePresetId}.png`);
  });
  document.getElementById('btnSaveJson')?.addEventListener('click', () => {
    downloadBlob(JSON.stringify(state, null, 2), `waescheschacht_config_${state.pipePresetId}.json`, 'application/json');
  });

  const jsonInput = document.getElementById('jsonInput') as HTMLInputElement;
  document.getElementById('btnLoadJson')?.addEventListener('click', () => jsonInput.click());
  jsonInput.addEventListener('change', async () => {
    const file = jsonInput.files?.[0];
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text()) as Partial<ChuteParams>;
      const candidate: ChuteParams = { ...state, ...parsed };
      const errs = validateParams(candidate);
      if (errs.length > 0) {
        statusEl.className = 'status-box err';
        statusEl.textContent = `⚠ Ungültige JSON-Konfiguration: ${errs[0]}`;
        return;
      }
      Object.assign(state, candidate);
      (document.getElementById('preset') as HTMLSelectElement).value = state.pipePresetId;
      (document.getElementById('material') as HTMLSelectElement).value = state.materialId;
      syncInputsFromState();
      rebuild();
    } catch {
      statusEl.className = 'status-box err';
      statusEl.textContent = '⚠ JSON-Datei konnte nicht gelesen werden.';
    }
    jsonInput.value = '';
  });

  applyTranslations();
  syncInputsFromState();
  rebuild();

  // Automatic update check on startup + once daily when enabled (default ON)
  if (isTauri && initialPrefs.autoCheck) {
    setTimeout(() => void runUpdateCheck(false), 1500);
    setInterval(() => {
      if (loadUpdatePrefs().autoCheck) void runUpdateCheck(false);
    }, DAILY_CHECK_MS);
  }
}

init();
