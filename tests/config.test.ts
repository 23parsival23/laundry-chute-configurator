import { describe, expect, it } from 'vitest';
import { KG_PIPE_PRESETS } from '../web/src/presets/kgPipes';
import { DEFAULT_PARAMS, validateParams } from '../web/src/types';

describe('KG pipe presets and validation', () => {
  it('defaults to DN 300 with clamp rotated 90 degrees from hinge', () => {
    expect(DEFAULT_PARAMS.pipePresetId).toBe('dn300');
    expect(DEFAULT_PARAMS.pipeOdMm).toBe(315.0);
    expect(DEFAULT_PARAMS.pipeIdMm).toBe(299.6);
    expect(DEFAULT_PARAMS.clampRotationDeg).toBe(90.0);
    expect(validateParams(DEFAULT_PARAMS)).toEqual([]);
  });

  it('includes DN 110 through DN 300 plus custom entry', () => {
    const ids = KG_PIPE_PRESETS.map((p) => p.id);
    expect(ids).toEqual(['dn110', 'dn125', 'dn160', 'dn200', 'dn250', 'dn300', 'custom']);
  });

  it('allows full 30-330 degree clamp rotation and rejects out-of-range values', () => {
    expect(validateParams({ ...DEFAULT_PARAMS, clampRotationDeg: 270 })).toEqual([]);
    expect(validateParams({ ...DEFAULT_PARAMS, sleeveWallMm: 2.5 }).length).toBeGreaterThan(0);
    expect(validateParams({ ...DEFAULT_PARAMS, clampRotationDeg: 15 }).length).toBeGreaterThan(0);
    expect(validateParams({ ...DEFAULT_PARAMS, clampRotationDeg: 345 }).length).toBeGreaterThan(0);
  });
});
