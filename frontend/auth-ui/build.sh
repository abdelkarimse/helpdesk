#!/usr/bin/env bash
# Build helpdesk-auth-ui.jar from src/main/resources (no Maven required).
set -euo pipefail

cd "$(dirname "$0")"
RES="src/main/resources"
OUT="helpdesk-auth-ui.jar"

if [ ! -f "$RES/theme/helpdesk/login/resources/img/helpdesk.png" ]; then
  echo "warning: helpdesk.png is missing -> the header logo will not render." >&2
  echo "         copy it to $RES/theme/helpdesk/login/resources/img/" >&2
fi

rm -f "$OUT"
( cd "$RES" && jar cf "../../../$OUT" META-INF theme )

echo "built $OUT"
jar tf "$OUT"
