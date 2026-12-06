import fs from 'node:fs';
import path from 'node:path';
import type { LicenseAuditReport } from './scanner.js';

export interface LicenselintConfig {
  deny?: string[];
  allowPackages?: string[];
  failOnUnknown?: boolean;
  baseline?: string;
}

export function loadConfig(baseDir: string, explicitPath?: string): LicenselintConfig {
  const candidate = explicitPath
    ? path.resolve(explicitPath)
    : path.join(path.resolve(baseDir), '.licenselintrc.json');
  if (!fs.existsSync(candidate) || !fs.statSync(candidate).isFile()) return {};
  return JSON.parse(fs.readFileSync(candidate, 'utf8')) as LicenselintConfig;
}

export function renderCycloneDxSbom(report: LicenseAuditReport): string {
  const sbom = {
    bomFormat: 'CycloneDX',
    specVersion: '1.5',
    version: 1,
    metadata: {
      timestamp: new Date().toISOString(),
      tools: [{ vendor: 'farryq', name: 'licenselint', version: '0.3.0' }],
    },
    components: report.packages.map((p) => ({
      type: 'library',
      name: p.name,
      version: p.version,
      purl: `pkg:npm/${encodeURIComponent(p.name)}@${encodeURIComponent(p.version)}`,
      licenses: p.license && p.license !== 'UNKNOWN' ? [{ license: { id: p.license } }] : [],
    })),
  };
  return JSON.stringify(sbom, null, 2) + '\n';
}
