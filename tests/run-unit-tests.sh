#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
out="$(mktemp -d)"
trap 'rm -rf "$out"' EXIT
javac -d "$out" app/src/main/java/com/shiva/gpscamera/StampRules.java tests/StampRulesTest.java
java -cp "$out" com.shiva.gpscamera.StampRulesTest
