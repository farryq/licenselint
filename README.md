# 📜 licenselint

**1-second local dependency license compliance & copyleft auditor — catches GPL/AGPL/SSPL/unknown licenses in `node_modules` and generates `THIRD_PARTY_NOTICES.md` in CI.**

[![CI](https://github.com/farryq/licenselint/actions/workflows/ci.yml/badge.svg)](https://github.com/farryq/licenselint/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Node >= 20](https://img.shields.io/badge/Node-%3E%3D20-339933?logo=node.js&logoColor=white)](https://nodejs.org)

## Quick Start

```bash
# Preview immediately with built-in demo audit
npx @farryq/licenselint --demo

# Audit current project & fail CI on copyleft licenses
npx @farryq/licenselint . --deny GPL,AGPL,SSPL

# Generate THIRD_PARTY_NOTICES.md automatically
npx @farryq/licenselint . --notice-out THIRD_PARTY_NOTICES.md
```

## License

[MIT](LICENSE) © 2026 licenselint contributors
