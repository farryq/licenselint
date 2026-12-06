import fs from 'node:fs';
import type { LicenseAuditReport } from './scanner.js';

export interface BaselineFile {
  version: 1;
  generatedAt: string;
  allowedPackages: string[];
}

export function saveBaseline(destPath: string, report: LicenseAuditReport): BaselineFile {
  const flagged = report.packages
    .filter((p) => p.status !== 'ok')
    .map((p) => p.name)
    .sort();
  const payload: BaselineFile = {
    version: 1,
    generatedAt: new Date().toISOString(),
    allowedPackages: Array.from(new Set(flagged)),
  };
  fs.writeFileSync(destPath, JSON.stringify(payload, null, 2) + '\n', 'utf8');
  return payload;
}

export function loadBaseline(srcPath: string): Set<string> {
  const raw = JSON.parse(fs.readFileSync(srcPath, 'utf8')) as BaselineFile;
  return new Set(Array.isArray(raw.allowedPackages) ? raw.allowedPackages : []);
}

export function filterReportWithAllowlist(
  report: LicenseAuditReport,
  allowedPackages: Set<string>
): LicenseAuditReport {
  const packages = report.packages.map((p) =>
    p.status !== 'ok' && allowedPackages.has(p.name) ? { ...p, status: 'ok' as const } : p
  );
  return {
    ...report,
    deniedCount: packages.filter((p) => p.status === 'denied').length,
    unknownCount: packages.filter((p) => p.status === 'unknown').length,
    packages,
  };
}

export function renderSarifReport(report: LicenseAuditReport): string {
  const flagged = report.packages.filter((p) => p.status !== 'ok');
  return JSON.stringify(
    {
      $schema: 'https://json.schemastore.org/sarif-2.1.0.json',
      version: '2.1.0',
      runs: [
        {
          tool: {
            driver: {
              name: 'licenselint',
              version: '0.2.0',
              informationUri: 'https://github.com/farryq/licenselint',
            },
          },
          results: flagged.map((p) => ({
            ruleId: p.status === 'denied' ? 'LIC001-DENIED-LICENSE' : 'LIC002-UNKNOWN-LICENSE',
            level: p.status === 'denied' ? 'error' : 'warning',
            message: { text: `Package ${p.name}@${p.version} has ${p.status.toUpperCase()} license: ${p.license}` },
            locations: [{ physicalLocation: { artifactLocation: { uri: 'package.json' }, region: { startLine: 1 } } }],
          })),
        },
      ],
    },
    null,
    2
  );
}
