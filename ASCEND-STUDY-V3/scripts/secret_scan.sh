#!/usr/bin/env bash
# Secret scan of ASCEND-STUDY-V3 (spec 27: gitleaks in CI). Two passes: every commit that touched
# ASCEND-STUDY-V3, then every file git would commit now (tracked files with their uncommitted
# changes, and new files .gitignore does not exclude). Ignored local files such as .env, where real
# settings belong (spec 27), are left alone. Values are redacted in the output. The old project
# outside ASCEND-STUDY-V3 is not scanned: it is read-only here, and its history is not ours to change.
#
# gitleaks (MIT) is built from source through the Go module proxy, with Go's checksum database
# verifying the module, into the git-ignored .tools/ folder. A binary built from anything but the
# pinned module hash is refused. No account, no paid service, and nothing leaves the machine.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
REPO="$(git -C "$ROOT" rev-parse --show-toplevel)"
MODULE="github.com/zricethezav/gitleaks/v8"
VERSION="v8.30.1"
# As published at https://sum.golang.org/lookup/github.com/zricethezav/gitleaks/v8@v8.30.1
MODULE_HASH="h1:PmEvCfVI7ti9dV3s5aMZUY7sS2GxRvG3yzih7E+cS3w="
BIN="$ROOT/.tools/bin/gitleaks"

built_from_pin() {
  [[ -x "$BIN" ]] &&
    go version -m "$BIN" | awk -v m="$MODULE" '$1 == "mod" && $2 == m { print $3, $4 }' |
    grep -qxF "$VERSION $MODULE_HASH"
}

if ! built_from_pin; then
  echo "building gitleaks $VERSION from source (Go module proxy, checksum database on)"
  GOBIN="$ROOT/.tools/bin" GOPROXY=https://proxy.golang.org GOSUMDB=sum.golang.org go install "$MODULE@$VERSION"
  if ! built_from_pin; then
    echo "$BIN was not built from $MODULE $VERSION ($MODULE_HASH)" >&2
    exit 1
  fi
fi

options=(--config "$ROOT/.gitleaks.toml" --gitleaks-ignore-path "$ROOT/.gitleaksignore"
  --redact=100 --no-banner --exit-code 1)
"$BIN" git "$REPO" --log-opts="--all -- ASCEND-STUDY-V3" "${options[@]}"

# gitleaks reads whole folders, so copy what git would commit into a scratch folder and scan that.
snapshot="$(mktemp -d)"
trap 'rm -rf "$snapshot"' EXIT
(
  cd "$ROOT"
  git ls-files -z --cached --others --exclude-standard |
    while IFS= read -r -d '' file; do
      if [[ -f "$file" || -L "$file" ]]; then printf '%s\0' "$file"; fi
    done |
    xargs -0 -r cp -P --parents -t "$snapshot"
)
"$BIN" dir "$snapshot" "${options[@]}"
