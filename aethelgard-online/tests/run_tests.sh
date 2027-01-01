#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
echo "=== [1/2] World & Geometry Invariant Tests ==="
node "$ROOT/tests/test_world.mjs"
echo ""
echo "=== [2/2] Playwright Headless Chrome E2E Tests ==="
python3 -u "$ROOT/tests/test_e2e.py"
echo ""
echo "=== ALL TEST SUITES PASSED ==="
