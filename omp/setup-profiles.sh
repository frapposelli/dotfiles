#!/bin/sh
# Sets up the omp profiles `cubbit` (upstream cubbit/harness, private submodule) and `o` (personal), plus the `o` alias.
# Independent of bootstrap.sh, which links the default profile's config. Idempotent. Pass --force to reset seeded config.
# Update upstream:  git -C cubbit-harness pull --ff-only && git add cubbit-harness && sh setup-profiles.sh
set -eu

REPO="$(cd "$(dirname "$0")" && pwd)"

command -v omp >/dev/null 2>&1 || { echo "omp not found: install it from https://omp.sh first" >&2; exit 1; }

if [ ! -e "$REPO/cubbit-harness/bin/cubbit-harness" ]; then
    # The cubbit org is private: clone with gh's credentials.
    git -C "$REPO" -c credential.helper= -c credential.helper='!gh auth git-credential' \
        submodule update --init -- omp/cubbit-harness ||
        { echo "cubbit-harness submodule unavailable (no access to cubbit/harness?)" >&2; exit 1; }
fi

BUN_BE_BUN=1 omp "$REPO/setup-profiles.ts" "$@"
omp --profile o --alias o
