import chalk from 'chalk';
import Table from 'cli-table3';
import type { LicenseAuditReport } from './scanner.js';

export function renderTerminalReport(rep: LicenseAuditReport): string {
  const lines: string[] = [];
  lines.push(chalk.bold.cyan('\n  licenselint — Dependency License & Copyleft Compliance Audit\n'));
  lines.push(
    `  Packages: ${chalk.bold(String(rep.totalPackages))} · Denied (${rep.deniedList.join(', ')}): ${
      rep.deniedCount > 0 ? chalk.red.bold(String(rep.deniedCount)) : chalk.green('0')
    } · Unknown: ${rep.unknownCount > 0 ? chalk.yellow(String(rep.unknownCount)) : chalk.green('0')}\n`
  );

  const summary = new Table({ head: ['License', 'Packages'], style: { head: ['cyan'] } });
  for (const [lic, count] of Object.entries(rep.byLicense).sort((a, b) => b[1] - a[1])) {
    summary.push([lic, String(count)]);
  }
  lines.push(summary.toString());

  const flagged = rep.packages.filter((p) => p.status !== 'ok');
  if (flagged.length > 0) {
    lines.push(chalk.bold('\n  Flagged Packages:'));
    for (const p of flagged) {
      const badge = p.status === 'denied' ? chalk.red.bold('[DENIED]') : chalk.yellow('[UNKNOWN]');
      lines.push(`  ${badge} ${p.name}@${p.version} — ${p.license}`);
    }
  } else {
    lines.push(chalk.green('\n  ✓ All dependencies comply with license policy.'));
  }
  return `${lines.join('\n')}\n`;
}

export function renderMarkdownReport(rep: LicenseAuditReport): string {
  const flagged = rep.packages.filter((p) => p.status !== 'ok');
  return [
    '## licenselint Dependency License Report',
    '',
    `- **Total packages**: ${rep.totalPackages}`,
    `- **Denied (${rep.deniedList.join(', ')})**: **${rep.deniedCount}**`,
    `- **Unknown licenses**: ${rep.unknownCount}`,
    '',
    ...(flagged.length
      ? ['### Flagged Packages', ...flagged.map((p) => `- **[${p.status.toUpperCase()}]** \`${p.name}@${p.version}\`: \`${p.license}\``), '']
      : ['_All packages comply with license policy._', '']),
  ].join('\n');
}

export function renderHtmlReport(rep: LicenseAuditReport): string {
  const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const rows = rep.packages
    .map(
      (p) =>
        `<tr><td><code>${esc(p.name)}</code></td><td>${esc(p.version)}</td><td>${esc(p.license)}</td><td class="${esc(p.status)}">${esc(p.status.toUpperCase())}</td></tr>`
    )
    .join('');
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>licenselint Report</title><style>body{background:#0b1020;color:#e5e7eb;font-family:system-ui,sans-serif;max-width:960px;margin:2rem auto;padding:0 1rem}table{width:100%;border-collapse:collapse}th,td{border-bottom:1px solid #1f2937;padding:.55rem;text-align:left}th{color:#38bdf8}.denied{color:#f87171;font-weight:700}.unknown{color:#fbbf24}.ok{color:#34d399}</style></head><body><h1>licenselint Report (${rep.totalPackages} packages)</h1><p>Denied: <strong class="denied">${rep.deniedCount}</strong> &middot; Unknown: <strong class="unknown">${rep.unknownCount}</strong></p><table><thead><tr><th>Package</th><th>Version</th><th>License</th><th>Status</th></tr></thead><tbody>${rows}</tbody></table></body></html>`;
}
