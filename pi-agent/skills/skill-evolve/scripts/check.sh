#!/bin/bash
# Check for flatten.rb: run it against a real transcript and assert digest shape.
# Usage: check.sh [transcript.jsonl]  (defaults to the largest Claude Code transcript)
set -u
DIR="$(cd "$(dirname "$0")" && pwd)"
T="${1:-$(ls -tS ~/.claude/projects/*/*.jsonl | head -1)}"

OUT=$(ruby "$DIR/flatten.rb" "$T") || { echo "FAIL: flatten.rb exited nonzero"; exit 1; }

fail() { echo "FAIL: $1"; exit 1; }

echo "$OUT" | head -1 | grep -q '^# Session ' || fail "missing '# Session <id>' header"
echo "$OUT" | grep -q '^Skills invoked:' || fail "missing 'Skills invoked:' header line"
echo "$OUT" | grep -q '^## User$' || fail "no user message section"
if grep -q '"type":"tool_use"' "$T"; then
  echo "$OUT" | grep -qE '^~?\[tool\] ' || fail "transcript has tool_use but digest has no tool call lines"
fi
[ "$(echo "$OUT" | wc -c)" -le 15000 ] || fail "digest exceeds 15000 chars"

echo "PASS ($(echo "$OUT" | wc -c | tr -d ' ') chars from $(basename "$T"))"
