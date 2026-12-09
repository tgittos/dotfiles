#!/usr/bin/env bash
# Install the latest asciinema and/or agg release binaries from GitHub into ~/.local/bin.
# Usage: bash install.sh [asciinema] [agg]   (no args = both)
set -euo pipefail

dest="$HOME/.local/bin"
mkdir -p "$dest"

case "$(uname -s)-$(uname -m)" in
  Darwin-arm64)  target=aarch64-apple-darwin ;;
  Darwin-x86_64) target=x86_64-apple-darwin ;;
  Linux-aarch64) target=aarch64-unknown-linux-gnu ;;
  Linux-x86_64)  target=x86_64-unknown-linux-gnu ;;
  *) echo "unsupported platform: $(uname -s)-$(uname -m)" >&2; exit 1 ;;
esac

install_one() {
  local repo=$1 tag url tmp
  tag=$(curl -fsSL "https://api.github.com/repos/asciinema/$repo/releases/latest" \
        | python3 -c 'import json,sys; print(json.load(sys.stdin)["tag_name"])')
  url="https://github.com/asciinema/$repo/releases/download/$tag/$repo-$target"
  tmp=$(mktemp)
  curl -fsSL -o "$tmp" "$url"
  chmod +x "$tmp"
  [ "$(uname -s)" = Darwin ] && xattr -d com.apple.quarantine "$tmp" 2>/dev/null || true
  mv "$tmp" "$dest/$repo"
  echo "installed $repo $tag -> $dest/$repo"
}

tools=("$@")
[ ${#tools[@]} -eq 0 ] && tools=(asciinema agg)
for t in "${tools[@]}"; do install_one "$t"; done

case ":$PATH:" in *":$dest:"*) ;; *) echo "note: $dest is not on PATH" >&2 ;; esac
