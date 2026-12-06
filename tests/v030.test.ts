import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { buildDemoReport } from '../src/scanner.js';
import { loadConfig, renderCycloneDxSbom } from '../src/sbom_config.js';

describe('licenselint v0.3.0 CycloneDX SBOM & config', () => {
  it('exports valid CycloneDX 1.5 SBOM JSON and loads .licenselintrc.json', () => {
    const sbom = JSON.parse(renderCycloneDxSbom(buildDemoReport()));
    expect(sbom.bomFormat).toBe('CycloneDX');
    expect(sbom.specVersion).toBe('1.5');
    expect(sbom.components.length).toBe(4);

    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'licenselint-v3-'));
    fs.writeFileSync(path.join(tmp, '.licenselintrc.json'), JSON.stringify({ allowPackages: ['legacy-pdf-lib'] }), 'utf8');
    expect(loadConfig(tmp).allowPackages).toEqual(['legacy-pdf-lib']);
    fs.rmSync(tmp, { recursive: true, force: true });
  });
});
