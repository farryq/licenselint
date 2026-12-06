#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import chalk from 'chalk';
import { Command } from 'commander';
import { renderHtmlReport, renderMarkdownReport, renderTerminalReport } from './reporter.js';
import { buildDemoReport, renderThirdPartyNotices, scanNodeModulesLicenses } from './scanner.js';

const program = new Command();

program
  .name('licenselint')
  .description('1-second local dependency license compliance & copyleft auditor + THIRD_PARTY_NOTICES.md generator.')
  .version('0.1.0')
  .argument('[dir]', 'Project directory containing node_modules', '.')
  .option('--deny <list>', 'Comma-separated denied license substrings', 'GPL,AGPL,SSPL')
  .option('--notice-out <path>', 'Generate THIRD_PARTY_NOTICES.md at this path')
  .option('-f, --format <type>', 'Output format: table | json | markdown | html', 'table')
  .option('-o, --out <path>', 'Write audit report to file')
  .option('--fail-on-unknown', 'Also exit with code 1 if any package has UNKNOWN license', false)
  .option('--demo', 'Run with built-in demo license audit', false)
  .action((dir: string, opts) => {
    try {
      const deny = String(opts.deny)
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      const rep = opts.demo ? buildDemoReport() : scanNodeModulesLicenses(dir, { deny });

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
