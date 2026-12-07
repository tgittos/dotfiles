#!/bin/sh
# Generate an image locally with draw-things-cli.
# Usage: illustrate.sh OUT.png "prompt" [16:9|4:3|1:1|3:4]
set -eu
[ $# -ge 2 ] || { echo "usage: $0 OUT.png \"prompt\" [16:9|4:3|1:1|3:4]" >&2; exit 2; }
out=$1 prompt=$2 ratio=${3:-16:9}
# draw-things-cli requires each side to be a multiple of 64.
case $ratio in
  16:9) w=1344 h=768 ;;
  4:3)  w=1152 h=896 ;;
  1:1)  w=1024 h=1024 ;;
  3:4)  w=896  h=1152 ;;
  *) echo "ratio must be 16:9, 4:3, 1:1 or 3:4" >&2; exit 2 ;;
esac
model=${ILLUSTRATE_MODEL:-flux_2_klein_4b_q6p.ckpt}
cli=${DRAW_THINGS_CLI:-$(command -v draw-things-cli || echo /opt/homebrew/bin/draw-things-cli)}
if [ ! -x "$cli" ]; then
  echo "draw-things-cli not found. Install it and the model:" >&2
  echo "  brew install drawthingsai/draw-things/draw-things-cli" >&2
  echo "  draw-things-cli models ensure --model $model" >&2
  exit 1
fi
mkdir -p "$(dirname "$out")"
"$cli" generate --model "$model" --prompt "$prompt" --width $w --height $h --disable-preview --output "$out" >/dev/null
echo "$out"
