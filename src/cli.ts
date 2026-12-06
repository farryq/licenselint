#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import chalk from 'chalk';
import { Command } from 'commander';
import { renderHtmlReport, renderMarkdownReport, renderTerminalReport } from './reporter.js';
import { buildDemoReport, renderThirdPartyNotices, scanNodeModulesLicenses } from './scanner.js';
import {
  filterReportWithAllowlist,
  loadBaseline,
  renderSarifReport,
  saveBaseline,
} from './sarif_baseline.js';
import { loadConfig, renderCycloneDxSbom } from './sbom_config.js';

const program = new Command();

program
  .name('licenselint')
  .description('1-second local dependency license compliance & copyleft auditor + CycloneDX SBOM & THIRD_PARTY_NOTICES.md generator.')
  .version('0.3.0')
  .argument('[dir]', 'Project directory containing node_modules', '.')
  .option('--config <path>', 'Path to .licenselintrc.json config file')
  .option('--deny <list>', 'Comma-separated denied license substrings', 'GPL,AGPL,SSPL')
  .option('--allow-package <list>', 'Comma-separated package names explicitly approved')
  .option('--save-baseline <path>', 'Save currently flagged packages as baseline JSON')
  .option('--baseline <path>', 'Allow packages recorded in baseline JSON')
  .option('--sbom-out <path>', 'Export CycloneDX 1.5 SBOM JSON to this path')
  .option('--notice-out <path>', 'Generate THIRD_PARTY_NOTICES.md at this path')
  .option('-f, --format <type>', 'Output format: table | json | markdown | html | sarif', 'table')
  .option('-o, --out <path>', 'Write audit report to file')
  .option('--fail-on-unknown', 'Also exit with code 1 if any package has UNKNOWN license', false)
  .option('--demo', 'Run with built-in demo license audit', false)
  .action((dir: string, opts) => {
    try {
      const cfg = opts.demo ? {} : loadConfig(dir, opts.config ? String(opts.config) : undefined);
      const deny = (
        cfg.deny && cfg.deny.length > 0
          ? cfg.deny
          : String(opts.deny)
              .split(',')
              .map((s) => s.trim())
              .filter(Boolean)
      );
      let rep = opts.demo ? buildDemoReport() : scanNodeModulesLicenses(dir, { deny });

      if (!opts.demo && opts.saveBaseline) {
        const saved = saveBaseline(path.resolve(String(opts.saveBaseline)), rep);
        console.log(chalk.green(`✓ Baseline saved (${saved.allowedPackages.length} package(s))`));
      }

      const allowSet = new Set<string>(cfg.allowPackages ?? []);
      if (opts.allowPackage) {
        for (const p of String(opts.allowPackage).split(',')) {
          if (p.trim()) allowSet.add(p.trim());
        }
      }
      const effBaseline = opts.baseline ? String(opts.baseline) : cfg.baseline;
      if (!opts.demo && effBaseline && fs.existsSync(effBaseline)) {
        for (const p of loadBaseline(effBaseline)) allowSet.add(p);
      }
      if (allowSet.size > 0) {
        rep = filterReportWithAllowlist(rep, allowSet);
      }

      if (opts.sbomOut) {
        const dest = path.resolve(String(opts.sbomOut));
        fs.mkdirSync(path.dirname(dest), { recursive: true });
        fs.writeFileSync(dest, renderCycloneDxSbom(rep), 'utf8');
        console.log(chalk.green(`✓ CycloneDX 1.5 SBOM written to ${dest}`));
      }

      if (opts.noticeOut) {
        const dest = path.resolve(String(opts.noticeOut));
        fs.mkdirSync(path.dirname(dest), { recursive: true });
        fs.writeFileSync(dest, renderThirdPartyNotices(rep), 'utf8');
        console.log(chalk.green(`✓ Notices written to ${dest}`));
      }

      const fmt = String(opts.format).toLowerCase();
      let output: string;
      if (fmt === 'json') output = JSON.stringify(rep, null, 2);
      else if (fmt === 'markdown') output = renderMarkdownReport(rep);
      else if (fmt === 'html') output = renderHtmlReport(rep);
      else if (fmt === 'sarif') output = renderSarifReport(rep);
      else output = renderTerminalReport(rep);

      if (opts.out) {
        const dest = path.resolve(String(opts.out));
        fs.mkdirSync(path.dirname(dest), { recursive: true });
        fs.writeFileSync(dest, output, 'utf8');
        console.log(chalk.green(`✓ Report written to ${dest}`));
      } else {
        console.log(output);
      }

      if (!opts.demo && (rep.deniedCount > 0 || (opts.failOnUnknown && rep.unknownCount > 0))) {
        process.exitCode = 1;
      }
    } catch (err) {
      console.error(chalk.red(`Error: ${err instanceof Error ? err.message : String(err)}`));
      process.exitCode = 2;
    }
  });

program.parse();
