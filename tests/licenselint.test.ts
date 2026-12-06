import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { renderHtmlReport, renderMarkdownReport } from '../src/reporter.js';
import { buildDemoReport, renderThirdPartyNotices, scanNodeModulesLicenses } from '../src/scanner.js';

const tempDirs: string[] = [];
function makeTempDir(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'licenselint-test-'));
  tempDirs.push(dir);
  return dir;
}
afterEach(() => {
  while (tempDirs.length > 0) {
    const d = tempDirs.pop();
    if (d) fs.rmSync(d, { recursive: true, force: true });
  }
});

describe('licenselint', () => {
  it('scans node_modules for copyleft/unknown licenses and generates THIRD_PARTY_NOTICES.md', () => {
    const root = makeTempDir();
    fs.mkdirSync(path.join(root, 'node_modules', 'mit-pkg'), { recursive: true });
    fs.writeFileSync(path.join(root, 'node_modules', 'mit-pkg', 'package.json'), '{"name":"mit-pkg","version":"1.0.0","license":"MIT"}');
    fs.mkdirSync(path.join(root, 'node_modules', 'gpl-pkg'), { recursive: true });
    fs.writeFileSync(path.join(root, 'node_modules', 'gpl-pkg', 'package.json'), '{"name":"gpl-pkg","version":"2.0.0","license":"GPL-3.0"}');

    const rep = scanNodeModulesLicenses(root);
    expect(rep.totalPackages).toBe(2);
    expect(rep.deniedCount).toBe(1);
    expect(renderThirdPartyNotices(rep)).toContain('`gpl-pkg`');
    expect(renderMarkdownReport(rep)).toContain('licenselint Dependency License Report');
    expect(renderHtmlReport(rep)).toContain('<!doctype html>');
  });

  it('builds demo report cleanly', () => {
    const rep = buildDemoReport();
    expect(rep.deniedCount).toBe(1);
    expect(rep.unknownCount).toBe(1);
  });
});
