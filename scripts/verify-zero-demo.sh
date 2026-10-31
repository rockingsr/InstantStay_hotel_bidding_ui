#!/usr/bin/env bash
set -euo pipefail

echo "🔍 Running InStay v6.1 Zero-Demo & Pure-Integer Verification Gate..."

if grep -rnE "(handleSimulateUpiSuccess|simulate-success|INITIAL_HOTELS|Math\.random\(\)|youpi_payment_gateway|123456|sandbox_otp|['\"]/split['\"])" apps/ packages/ \
  --exclude-dir=node_modules --exclude-dir=.next --exclude-dir=dist \
  --exclude="._*" \
  --exclude="*.test.ts" --exclude="*.test.tsx" --exclude="*.spec.ts"; then
  echo "❌ FATAL: Prototype or mock artifact detected in runtime source code."
  exit 1
fi

if grep -rnE "[\*/]\s*(0\.05|0\.10|0\.12|0\.18|1\.05|0\.005|0\.001)" apps/ packages/ \
  --exclude-dir=node_modules --exclude-dir=.next --exclude-dir=dist \
  --exclude="._*" \
  --exclude="*.test.ts" --exclude="*.test.tsx" --exclude="*.spec.ts"; then
  echo "❌ FATAL: Floating-point tax multiplier or divisor detected. Use pure integer divRound() in @instay/shared-types/financials."
  exit 1
fi

echo "✅ Zero-demo verification passed: No banned prototype constructs or floating-point tax math found."
