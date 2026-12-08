#!/bin/sh
# Link portable omp config into the live agent directory.
# Idempotent: re-running refreshes links; real files are backed up
# to <name>.bak before being replaced. Safe on Linux and macOS.
set -eu

REPO="$(cd "$(dirname "$0")" && pwd)"
DEST="${PI_CODING_AGENT_DIR:-$HOME/.omp/agent}"

mkdir -p "$DEST"

for item in config.yml AGENTS.md RULES.md models.yml mcp.json skills skills.lock.json; do
    src="$REPO/$item"
    [ -e "$src" ] || continue
    dst="$DEST/$item"

    if [ -L "$dst" ]; then
        cur="$(readlink "$dst")"
        if [ "$cur" = "$src" ]; then
            echo "ok      $item (already linked)"
            continue
        fi
        rm "$dst"
        ln -s "$src" "$dst"
        echo "relinked $item (was -> $cur)"
        continue
    fi

    if [ -e "$dst" ]; then
        mv "$dst" "$dst.bak"
        echo "backup  $item -> $item.bak"
    fi
    ln -s "$src" "$dst"
    echo "linked  $item"
done

echo
echo "Portable omp config now lives in $REPO"
echo "Remote machines: copy omp/machine.yml.example to ~/.config/omp/machine.yml,"
echo "export PI_CONFIG_FILES and INVIDIA_API_KEY in your shell rc (see models.yml)."
