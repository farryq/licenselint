import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  buildDemoReport,
  filterReportWithAllowlist,
  loadBaseline,
  renderSarifReport,
  saveBaseline,
} from '../src/index.js';

describe('licenselint v0.2.0 SARIF & baseline', () => {
  it('emits valid SARIF 2.1.0 and filters baseline allowlist', () => {
    const demo = buildDemoReport();
    const sarif = JSON.parse(renderSarifReport(demo));
    expect(sarif.version).toBe('2.1.0');
    expect(sarif.runs[0].tool.driver.name).toBe('licenselint');
    expect(sarif.runs[0].results.length).toBe(2);

    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'licenselint-v2-'));
    const bl = path.join(tmp, 'baseline.json');
    saveBaseline(bl, demo);
    const filtered = filterReportWithAllowlist(demo, loadBaseline(bl));
    expect(filtered.deniedCount).toBe(0);
    expect(filtered.unknownCount).toBe(0);
    fs.rmSync(tmp, { recursive: true, force: true });
  });
});
