import { describe, expect, it } from 'vitest';
import { buildDemoReport, classifyLicenseRisk, renderCsvReport } from '../src/scanner.js';

describe('licenselint v0.5.0 risk tier & CSV compliance export', () => {
  it('classifies permissive, weak-copyleft, strong-copyleft, and exports legal-ready CSV', () => {
    expect(classifyLicenseRisk('MIT')).toBe('permissive');
    expect(classifyLicenseRisk('(MIT OR GPL-3.0-only)')).toBe('permissive');
    expect(classifyLicenseRisk('MPL-2.0')).toBe('weak-copyleft');
    expect(classifyLicenseRisk('AGPL-3.0-only')).toBe('strong-copyleft');
    expect(classifyLicenseRisk('UNKNOWN')).toBe('unknown');

    const csv = renderCsvReport(buildDemoReport());
    expect(csv).toContain('Package,Version,License,RiskTier,Status,Repository');
    expect(csv).toContain('legacy-pdf-lib,2.1.0,AGPL-3.0-only,strong-copyleft,denied,');
  });
});
