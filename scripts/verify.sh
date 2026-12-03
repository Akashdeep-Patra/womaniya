#!/usr/bin/env bash
set -euo pipefail

# Small deterministic verifier for local dev-loop checks.
# This is a helper, not a replacement for CI or visual inspection.

# Treat an inherited empty/zero PORT as unset so the repo default wins.
if [[ -z "${PORT:-}" || "${PORT:-}" == "0" ]]; then
  PORT="5001"
fi
if [[ -z "${URL:-}" ]]; then
  URL="http://127.0.0.1:${PORT}/en"
fi
LOG="${LOG:-/tmp/womaniya-dev.log}"

usage() {
  echo "Usage: $0 [check...]"
  echo ""
  echo "Checks:"
  echo "  server      - is the dev server listening on the port"
  echo "  page        - does the default page respond"
  echo "  static      - typecheck + lint + build"
  echo "  devloop     - server + page + recent log tail"
  echo ""
  echo "Defaults:"
  echo "  PORT=${PORT}"
  echo "  URL=${URL}"
  echo "  LOG=${LOG}"
}

check_server() {
  if command -v lsof >/dev/null 2>&1; then
    if lsof -i :"$PORT" -P -n 2>/dev/null | sed -n '1,200p' | grep -q LISTEN; then
      echo "[server] listening on :${PORT}"
      return 0
    fi
  fi
  echo "[server] no listener found on :${PORT}"
  return 1
}

check_page() {
  local code
  code=$(curl -sS -o /dev/null -w '%{http_code}' --max-time 12 "$URL" || echo "000")
  if [ "$code" = "200" ]; then
    echo "[page] ${URL} -> ${code}"
    return 0
  fi
  echo "[page] ${URL} -> ${code}"
  return 1
}

check_static() {
  echo "[static] typecheck"
  pnpm exec tsc --noEmit
  echo "[static] lint"
  pnpm lint
  echo "[static] build"
  pnpm build
  echo "[static] passed"
}

check_devloop() {
  echo "[devloop] starting checks"
  check_server || true
  check_page || true
  echo "[devloop] log tail:"
  tail -n 30 "$LOG" 2>/dev/null || true
}

if [ "$#" -eq 0 ]; then
  usage
  exit 0
fi

for check in "$@"; do
  case "$check" in
    server) check_server ;;
    page) check_page ;;
    static) check_static ;;
    devloop) check_devloop ;;
    *) echo "Unknown check: $check"; usage; exit 1 ;;
  esac
done
