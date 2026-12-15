import fs from 'node:fs';
import path from 'node:path';

export interface PackageLicenseInfo {
  name: string;
  version: string;
  license: string;
  status: 'ok' | 'denied' | 'unknown';
  repository?: string;
}

export interface LicenseAuditReport {
  rootDir: string;
  totalPackages: number;
  deniedList: string[];
  deniedCount: number;
  unknownCount: number;
  byLicense: Record<string, number>;
  packages: PackageLicenseInfo[];
}

function extractLicenseString(pkg: Record<string, unknown>): string {
  const lic = pkg.license;
  if (typeof lic === 'string' && lic.trim()) return lic.trim();
  if (lic && typeof lic === 'object' && typeof (lic as Record<string, unknown>).type === 'string') {
    return String((lic as Record<string, unknown>).type).trim();
  }
  if (Array.isArray(pkg.licenses)) {
    const names = pkg.licenses
      .map((x) => (x && typeof x === 'object' ? String((x as Record<string, unknown>).type ?? '') : String(x)))
      .filter(Boolean);
    if (names.length > 0) return names.join(' OR ');
  }
  return 'UNKNOWN';
}

function extractRepoUrl(pkg: Record<string, unknown>): string | undefined {
  const repo = pkg.repository;
  if (typeof repo === 'string') return repo;
  if (repo && typeof repo === 'object' && typeof (repo as Record<string, unknown>).url === 'string') {
    return String((repo as Record<string, unknown>).url);
  }
  return undefined;
}

function isDenied(license: string, deniedList: string[], allowList?: string[]): boolean {
  const clean = license.replace(/[()]/g, '').trim();
  const branches = clean.split(/\s+OR\s+/i).map((b) => b.trim()).filter(Boolean);
  if (allowList && allowList.length > 0) {
    const allowedUp = allowList.map((a) => a.toUpperCase());
    const anyAllowed = branches.some((b) => allowedUp.some((a) => b.toUpperCase() === a || b.toUpperCase().includes(a)));
    if (!anyAllowed) return true;
  }
  const branchDenied = (b: string) => {
    const up = b.toUpperCase();
    return deniedList.some((d) => d && up.includes(d.toUpperCase()));
  };
  return branches.length > 0 && branches.every(branchDenied);
}

export function scanNodeModulesLicenses(
  rootDir: string,
  options: { deny?: string[]; allow?: string[] } = {}
): LicenseAuditReport {
  const root = path.resolve(rootDir);
  const nmDir = path.join(root, 'node_modules');
  const deny = options.deny ?? ['GPL', 'AGPL', 'SSPL'];
  const allow = options.allow;
  const packages: PackageLicenseInfo[] = [];

  function inspectPkgDir(pkgDir: string): void {
    const pkgJson = path.join(pkgDir, 'package.json');
    if (!fs.existsSync(pkgJson)) return;
    try {
      const data = JSON.parse(fs.readFileSync(pkgJson, 'utf8')) as Record<string, unknown>;
      const name = String(data.name ?? path.basename(pkgDir));
      const version = String(data.version ?? '0.0.0');
      const license = extractLicenseString(data);
      const status: PackageLicenseInfo['status'] =
        license === 'UNKNOWN' ? 'unknown' : isDenied(license, deny, allow) ? 'denied' : 'ok';
      packages.push({
        name,
        version,
        license,
        status,
        repository: extractRepoUrl(data),
      });
    } catch {
      // ignore malformed package.json
    }
  }

  if (fs.existsSync(nmDir)) {
    for (const entry of fs.readdirSync(nmDir, { withFileTypes: true })) {
      if (entry.name.startsWith('.') || !entry.isDirectory()) continue;
      const full = path.join(nmDir, entry.name);
      if (entry.name.startsWith('@')) {
        for (const sub of fs.readdirSync(full, { withFileTypes: true })) {
          if (sub.isDirectory()) inspectPkgDir(path.join(full, sub.name));
        }
      } else {
        inspectPkgDir(full);
      }
    }
  }

  return summarizePackages(root, packages, deny);
}

export function summarizePackages(
  rootDir: string,
  packages: PackageLicenseInfo[],
  deniedList: string[]
): LicenseAuditReport {
  const sorted = [...packages].sort((a, b) => a.name.localeCompare(b.name));
  const byLicense: Record<string, number> = {};
  for (const p of sorted) {
    byLicense[p.license] = (byLicense[p.license] ?? 0) + 1;
  }
  return {
    rootDir,
    totalPackages: sorted.length,
    deniedList,
    deniedCount: sorted.filter((p) => p.status === 'denied').length,
    unknownCount: sorted.filter((p) => p.status === 'unknown').length,
    byLicense,
    packages: sorted,
  };
}

export type LicenseRiskTier = 'permissive' | 'weak-copyleft' | 'strong-copyleft' | 'unknown';

export function classifyLicenseRisk(license: string): LicenseRiskTier {
  const up = license.trim().toUpperCase();
  if (!up || up === 'UNKNOWN' || up === 'UNLICENSED') return 'unknown';
  const clean = up.replace(/[()]/g, '');
  const branches = clean.split(/\s+OR\s+/).map((b) => b.trim());
  const isPermissive = (b: string) => /^(?:MIT|ISC|APACHE-2\.0|BSD-2-CLAUSE|BSD-3-CLAUSE|0BSD|CC0-1\.0|UNLICENSE|ZLIB|WTFPL)$/.test(b);
  if (branches.some(isPermissive)) return 'permissive';
  if (branches.every((b) => /(?:AGPL|GPL|SSPL|EUPL|OSL)/.test(b) && !/LGPL/.test(b))) return 'strong-copyleft';
  if (branches.some((b) => /(?:LGPL|MPL|EPL|CDDL|CPL)/.test(b))) return 'weak-copyleft';
  return 'unknown';
}

export function renderCsvReport(rep: LicenseAuditReport): string {
  const esc = (s: string) => (/[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s);
  const rows = ['Package,Version,License,RiskTier,Status,Repository'];
  for (const p of rep.packages) {
    rows.push(
      [p.name, p.version, p.license, classifyLicenseRisk(p.license), p.status, p.repository ?? ''].map(esc).join(',')
    );
  }
  return `${rows.join('\n')}\n`;
}

export function renderThirdPartyNotices(rep: LicenseAuditReport): string {
  const lines = [
    '# Third-Party Open-Source Notices',
    '',
    `Generated by \`licenselint\` (${rep.totalPackages} packages).`,
    '',
    '| Package | Version | License | Repository |',
    '| :--- | :--- | :--- | :--- |',
  ];
  for (const p of rep.packages) {
    lines.push(`| \`${p.name}\` | ${p.version} | ${p.license} | ${p.repository ?? '—'} |`);
  }
  return `${lines.join('\n')}\n`;
}

export interface CommercialReadiness {
  ready: boolean;
  blockers: string[];
  reviewNeeded: string[];
  permissiveCount: number;
  summary: string;
}

export function evaluateCommercialReadiness(report: LicenseAuditReport): CommercialReadiness {
  const blockers: string[] = [];
  const reviewNeeded: string[] = [];
  let permissiveCount = 0;

  for (const pkg of report.packages) {
    const tier = classifyLicenseRisk(pkg.license);
    if (tier === 'strong-copyleft') blockers.push(`${pkg.name}@${pkg.version} (${pkg.license})`);
    else if (tier === 'weak-copyleft' || tier === 'unknown') reviewNeeded.push(`${pkg.name}@${pkg.version} (${pkg.license})`);
    else permissiveCount++;
  }

  const ready = blockers.length === 0;
  const summary = ready
    ? `PASS: 0 strong-copyleft blockers (${permissiveCount} permissive, ${reviewNeeded.length} review-needed).`
    : `BLOCKED: ${blockers.length} strong-copyleft package(s) require legal clearance or replacement.`;

  return { ready, blockers, reviewNeeded, permissiveCount, summary };
}

export function buildDemoReport(): LicenseAuditReport {
  return summarizePackages(
    '/demo/app',
    [
      { name: 'chalk', version: '5.4.1', license: 'MIT', status: 'ok' },
      { name: 'commander', version: '13.1.0', license: 'MIT', status: 'ok' },
      { name: 'legacy-pdf-lib', version: '2.1.0', license: 'AGPL-3.0-only', status: 'denied' },
      { name: 'internal-helper', version: '0.4.2', license: 'UNKNOWN', status: 'unknown' },
    ],
    ['GPL', 'AGPL', 'SSPL']
  );
}
