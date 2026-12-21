#!/bin/bash
# Runs the root test typecheck once and reports what matters: total error count (compare against the TESTS-PROGRESS.md baseline)
# plus every error line for each package name given. Full output is kept at node_modules/.cache/typecheck-tests.txt.
# Usage: tools/@rsc-tools/test/typecheck-package.sh [package-name ...]   e.g. tools/@rsc-tools/test/typecheck-package.sh date-utils

cd "$(dirname "$0")/../../.."
OUT="node_modules/.cache/typecheck-tests.txt"
mkdir -p "$(dirname "$OUT")"

pnpm typecheck::tests > "$OUT" 2>&1

TOTAL=$(grep -cE "error TS" "$OUT")
echo "total errors: $TOTAL (full output: $OUT)"

for PKG in "$@"; do
	COUNT=$(grep -c "/$PKG/test/" "$OUT")
	echo "$PKG test errors: $COUNT"
	grep "/$PKG/test/" "$OUT" || true
done

exit 0
