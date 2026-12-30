#!/bin/sh
# Makes the SVG files of the explorer from the generated images.
# Usage, from the repo root:
# MISE_ENV=art mise exec -- prototypes/art/explorer/build.sh <images>
set -e
art=prototypes/art/explorer
work=assets/work/explorer
mkdir -p "$work/redraw"
uv run --script "$art/prep.py" "$1" "$work/flat"
uv run --script "$art/prep-woodland.py" "$1" "$work/flat"
for piece in head-side head-front torso leg arm hand hand-open boot woodland; do
  linocut redraw "$art/$piece.json"
done
python "$art/finish.py" "$work/redraw" prototypes/public/explorer
