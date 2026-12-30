/** SolidCraft-style 3D viewport mouse navigation presets (default: SolidWorks, incl. FreeCAD). */

export type NavPresetId =
  | 'solidworks'
  | 'freecad'
  | 'onshape'
  | 'fusion'
  | 'creo'
  | 'catia'
  | 'nx'
  | 'inventor'
  | 'alias'
  | 'maya'
  | 'tinkercad'
  | 'blender'
  | 'openscad'
  | 'hfss';

export type DragAction = 'none' | 'orbit' | 'pan' | 'zoom';

export interface MouseBindingRow {
  readonly keys: readonly string[];
  readonly action: string;
}

export interface NavPreset {
  readonly id: NavPresetId;
  readonly label: string;
  readonly highlightButton: 'L' | 'M' | 'R';
  readonly rows: readonly MouseBindingRow[];
  resolveDrag(button: number, shift: boolean, ctrl: boolean, alt: boolean): DragAction;
}

export const NAV_PRESETS: readonly NavPreset[] = [
  {
    id: 'solidworks',
    label: 'SolidWorks (Mitte drehen, Shift zoomen)',
    highlightButton: 'M',
    rows: [
      { keys: ['Ctrl/Cmd', 'Mittlere Maustaste ziehen'], action: 'Ansicht verschieben' },
      { keys: ['Umschalt', 'Mittlere Maustaste ziehen'], action: 'Ansicht zoomen' },
      { keys: ['Mittlere Maustaste ziehen'], action: 'Ansicht drehen' },
      { keys: ['Linke Maustaste ziehen'], action: 'Ansicht drehen (Fallback)' },
      { keys: ['Mausrad'], action: 'Zoomen zum Mauszeiger' },
    ],
    resolveDrag: (btn, shift, ctrl) => {
      if (btn === 1 && ctrl) return 'pan';
      if (btn === 1 && shift) return 'zoom';
      if (btn === 1) return 'orbit';
      if (btn === 2) return 'pan';
      return shift ? 'pan' : 'orbit';
    },
  },
  {
    id: 'freecad',
    label: 'FreeCAD (CAD: Mitte verschieben, Mitte+Rechts drehen)',
    highlightButton: 'M',
    rows: [
      { keys: ['Mittlere Maustaste ziehen'], action: 'Ansicht verschieben' },
      { keys: ['Umschalt', 'Rechte Maustaste ziehen'], action: 'Ansicht drehen' },
      { keys: ['Rechte Maustaste ziehen'], action: 'Ansicht drehen' },
      { keys: ['Mausrad'], action: 'Zoomen zum Mauszeiger' },
    ],
    resolveDrag: (btn, shift) => {
      if (btn === 1) return 'pan';
      if (btn === 2) return 'orbit';
      return shift ? 'pan' : 'orbit';
    },
  },
  {
    id: 'onshape',
    label: 'Onshape (Rechte Maustaste drehen)',
    highlightButton: 'R',
    rows: [
      { keys: ['Ctrl/Cmd', 'Rechte Maustaste ziehen'], action: 'Ansicht verschieben' },
      { keys: ['Rechte Maustaste ziehen'], action: 'Ansicht drehen' },
      { keys: ['Mittlere Maustaste ziehen'], action: 'Ansicht verschieben' },
      { keys: ['Mausrad'], action: 'Zoomen zum Mauszeiger' },
    ],
    resolveDrag: (btn, _shift, ctrl) => {
      if (btn === 2 && ctrl) return 'pan';
      if (btn === 2) return 'orbit';
      if (btn === 1) return 'pan';
      return 'orbit';
    },
  },
  {
    id: 'fusion',
    label: 'Fusion (Mitte verschieben, Shift drehen)',
    highlightButton: 'M',
    rows: [
      { keys: ['Umschalt', 'Mittlere Maustaste ziehen'], action: 'Ansicht drehen' },
      { keys: ['Mittlere Maustaste ziehen'], action: 'Ansicht verschieben' },
      { keys: ['Rechte Maustaste ziehen'], action: 'Ansicht drehen' },
      { keys: ['Mausrad'], action: 'Zoomen zum Mauszeiger' },
    ],
    resolveDrag: (btn, shift) => {
      if (btn === 1 && shift) return 'orbit';
      if (btn === 1) return 'pan';
      if (btn === 2) return 'orbit';
      return 'orbit';
    },
  },
  {
    id: 'creo',
    label: 'Creo (Mitte drehen, Strg zoomen)',
    highlightButton: 'M',
    rows: [
      { keys: ['Ctrl/Cmd', 'Mittlere Maustaste ziehen'], action: 'Ansicht zoomen' },
      { keys: ['Umschalt', 'Mittlere Maustaste ziehen'], action: 'Ansicht verschieben' },
      { keys: ['Mittlere Maustaste ziehen'], action: 'Ansicht drehen' },
      { keys: ['Mausrad'], action: 'Zoomen zum Mauszeiger' },
    ],
    resolveDrag: (btn, shift, ctrl) => {
      if (btn === 1 && ctrl) return 'zoom';
      if (btn === 1 && shift) return 'pan';
      if (btn === 1) return 'orbit';
      if (btn === 2) return 'pan';
      return 'orbit';
    },
  },
  {
    id: 'catia',
    label: 'CATIA (Mitte verschieben, Shift drehen)',
    highlightButton: 'M',
    rows: [
      { keys: ['Umschalt', 'Mittlere Maustaste ziehen'], action: 'Ansicht drehen' },
      { keys: ['Ctrl/Cmd', 'Mittlere Maustaste ziehen'], action: 'Ansicht zoomen' },
      { keys: ['Mittlere Maustaste ziehen'], action: 'Ansicht verschieben' },
      { keys: ['Mausrad'], action: 'Zoomen zum Mauszeiger' },
    ],
    resolveDrag: (btn, shift, ctrl) => {
      if (btn === 1 && shift) return 'orbit';
      if (btn === 1 && ctrl) return 'zoom';
      if (btn === 1) return 'pan';
      return 'orbit';
    },
  },
  {
    id: 'nx',
    label: 'NX (Mitte drehen, Shift verschieben)',
    highlightButton: 'M',
    rows: [
      { keys: ['Umschalt', 'Mittlere Maustaste ziehen'], action: 'Ansicht verschieben' },
      { keys: ['Ctrl/Cmd', 'Mittlere Maustaste ziehen'], action: 'Ansicht zoomen' },
      { keys: ['Mittlere Maustaste ziehen'], action: 'Ansicht drehen' },
      { keys: ['Mausrad'], action: 'Zoomen zum Mauszeiger' },
    ],
    resolveDrag: (btn, shift, ctrl) => {
      if (btn === 1 && shift) return 'pan';
      if (btn === 1 && ctrl) return 'zoom';
      if (btn === 1) return 'orbit';
      return 'orbit';
    },
  },
  {
    id: 'inventor',
    label: 'Inventor (Mitte verschieben, Strg zoomen)',
    highlightButton: 'M',
    rows: [
      { keys: ['Umschalt', 'Mittlere Maustaste ziehen'], action: 'Ansicht drehen' },
      { keys: ['Ctrl/Cmd', 'Mittlere Maustaste ziehen'], action: 'Ansicht zoomen' },
      { keys: ['Mittlere Maustaste ziehen'], action: 'Ansicht verschieben' },
      { keys: ['Mausrad'], action: 'Zoomen zum Mauszeiger' },
    ],
    resolveDrag: (btn, shift, ctrl) => {
      if (btn === 1 && shift) return 'orbit';
      if (btn === 1 && ctrl) return 'zoom';
      if (btn === 1) return 'pan';
      return 'orbit';
    },
  },
  {
    id: 'alias',
    label: 'Alias (Navigation mit Shift+Alt)',
    highlightButton: 'M',
    rows: [
      { keys: ['Umschalt', 'Alt', 'Links ziehen'], action: 'Ansicht drehen' },
      { keys: ['Umschalt', 'Alt', 'Mitte ziehen'], action: 'Ansicht verschieben' },
      { keys: ['Umschalt', 'Alt', 'Rechts ziehen'], action: 'Ansicht zoomen' },
      { keys: ['Mausrad'], action: 'Zoomen zum Mauszeiger' },
    ],
    resolveDrag: (btn, shift, _ctrl, alt) => {
      if (shift && alt) {
        if (btn === 1) return 'pan';
        if (btn === 2) return 'zoom';
        return 'orbit';
      }
      if (btn === 1) return 'pan';
      return 'orbit';
    },
  },
  {
    id: 'maya',
    label: 'Maya (Navigation mit Alt)',
    highlightButton: 'M',
    rows: [
      { keys: ['Alt', 'Links ziehen'], action: 'Ansicht drehen' },
      { keys: ['Alt', 'Mitte ziehen'], action: 'Ansicht verschieben' },
      { keys: ['Alt', 'Rechts ziehen'], action: 'Ansicht zoomen' },
      { keys: ['Mausrad'], action: 'Zoomen zum Mauszeiger' },
    ],
    resolveDrag: (btn, _shift, _ctrl, alt) => {
      if (alt) {
        if (btn === 1) return 'pan';
        if (btn === 2) return 'zoom';
        return 'orbit';
      }
      if (btn === 1) return 'pan';
      return 'orbit';
    },
  },
  {
    id: 'tinkercad',
    label: 'Tinkercad (Rechts drehen, Shift verschieben)',
    highlightButton: 'R',
    rows: [
      { keys: ['Umschalt', 'Rechte Maustaste ziehen'], action: 'Ansicht verschieben' },
      { keys: ['Mittlere Maustaste ziehen'], action: 'Ansicht verschieben' },
      { keys: ['Rechte Maustaste ziehen'], action: 'Ansicht drehen' },
      { keys: ['Mausrad'], action: 'Zoomen zum Mauszeiger' },
    ],
    resolveDrag: (btn, shift) => {
      if (btn === 2 && shift) return 'pan';
      if (btn === 1) return 'pan';
      return 'orbit';
    },
  },
  {
    id: 'blender',
    label: 'Blender (Mitte drehen, Shift verschieben)',
    highlightButton: 'M',
    rows: [
      { keys: ['Umschalt', 'Mittlere Maustaste ziehen'], action: 'Ansicht verschieben' },
      { keys: ['Ctrl/Cmd', 'Mittlere Maustaste ziehen'], action: 'Ansicht zoomen' },
      { keys: ['Mittlere Maustaste ziehen'], action: 'Ansicht drehen' },
      { keys: ['Mausrad'], action: 'Zoomen zum Mauszeiger' },
    ],
    resolveDrag: (btn, shift, ctrl) => {
      if (btn === 1 && shift) return 'pan';
      if (btn === 1 && ctrl) return 'zoom';
      if (btn === 1) return 'orbit';
      return 'orbit';
    },
  },
  {
    id: 'openscad',
    label: 'OpenSCAD (Drehen mit linker Maustaste)',
    highlightButton: 'L',
    rows: [
      { keys: ['Linke Maustaste ziehen'], action: 'Ansicht drehen' },
      { keys: ['Rechte Maustaste ziehen'], action: 'Ansicht verschieben' },
      { keys: ['Umschalt', 'Rechte Maustaste ziehen'], action: 'Ansicht zoomen' },
      { keys: ['Mausrad'], action: 'Zoomen zum Mauszeiger' },
    ],
    resolveDrag: (btn, shift) => {
      if (btn === 2 && shift) return 'zoom';
      if (btn === 2 || btn === 1) return 'pan';
      return 'orbit';
    },
  },
  {
    id: 'hfss',
    label: 'HFSS (Alt+links verschieben)',
    highlightButton: 'M',
    rows: [
      { keys: ['Umschalt', 'Alt/Option', 'Links ziehen'], action: 'Ansicht zoomen' },
      { keys: ['Alt/Option', 'Links ziehen'], action: 'Ansicht verschieben' },
      { keys: ['Mausrad'], action: 'Zoomen zum Mauszeiger' },
    ],
    resolveDrag: (btn, shift, _ctrl, alt) => {
      if (alt && shift) return 'zoom';
      if (alt && btn === 0) return 'pan';
      if (btn === 1) return 'pan';
      return 'orbit';
    },
  },
];

export function getNavPreset(id: NavPresetId): NavPreset {
  return NAV_PRESETS.find((p) => p.id === id) ?? NAV_PRESETS[0]!;
}
