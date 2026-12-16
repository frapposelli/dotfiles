#!/bin/sh
# Link the shared omp settings into the default profile's agent directory and seed machine-local files.
# Idempotent: a real config.yml is backed up to config.yml.bak before being replaced by the link.
# Profiles (`cubbit`, `o`) are separate: see setup-profiles.sh. Only the default profile is touched here.
set -eu

REPO="$(cd "$(dirname "$0")" && pwd)"
DEST="${PI_CODING_AGENT_DIR:-$HOME/.omp/agent}"

mkdir -p "$DEST"

src="$REPO/config.yml"
dst="$DEST/config.yml"
if [ -L "$dst" ] && [ "$(readlink "$dst")" = "$src" ]; then
    echo "ok      config.yml (already linked)"
else
    if [ -e "$dst" ] || [ -L "$dst" ]; then
        mv "$dst" "$dst.bak"
        echo "backup  config.yml -> config.yml.bak"
    fi
    ln -s "$src" "$dst"
    echo "linked  config.yml"
fi

# Machine-specific files ship as *.example; copy once, then edit the copy (never overwritten).
for name in AGENTS.md models.yml; do
    if [ -e "$DEST/$name" ]; then
        echo "ok      $name (exists)"
    else
        cp "$REPO/$name.example" "$DEST/$name"
        echo "seeded  $name from $name.example: edit it for this machine"
    fi
done

echo
echo "Remote machines: copy machine.yml.example to ~/.config/omp/machine.yml and export"
echo "PI_CONFIG_FILES and INVIDIA_API_KEY in your shell rc (see models.yml.example)."
