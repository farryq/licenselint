import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { scanNodeModulesLicenses } from '../src/scanner.js';

describe('licenselint v0.4.0 dual-license & allowlist', () => {
  it('permits (MIT OR GPL-3.0) dual license when MIT is acceptable, and enforces allowlist', () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'licenselint-v040-'));
    try {
      fs.mkdirSync(path.join(tmp, 'node_modules', 'dual-pkg'), { recursive: true });
      fs.writeFileSync(
        path.join(tmp, 'node_modules', 'dual-pkg', 'package.json'),
        JSON.stringify({ name: 'dual-pkg', version: '1.0.0', license: '(MIT OR GPL-3.0-only)' })
      );
      fs.mkdirSync(path.join(tmp, 'node_modules', 'unapproved-pkg'), { recursive: true });
      fs.writeFileSync(
        path.join(tmp, 'node_modules', 'unapproved-pkg', 'package.json'),
        JSON.stringify({ name: 'unapproved-pkg', version: '1.0.0', license: 'MPL-2.0' })
      );

      const defaultRep = scanNodeModulesLicenses(tmp);
      expect(defaultRep.packages.find((p) => p.name === 'dual-pkg')?.status).toBe('ok');

      const strictRep = scanNodeModulesLicenses(tmp, { allow: ['MIT', 'Apache-2.0'] });
      expect(strictRep.packages.find((p) => p.name === 'dual-pkg')?.status).toBe('ok');
      expect(strictRep.packages.find((p) => p.name === 'unapproved-pkg')?.status).toBe('denied');
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });
});
