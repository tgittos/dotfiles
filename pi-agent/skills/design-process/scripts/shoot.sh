#!/bin/sh
# Screenshot an HTML file at desktop (1440px) and phone (390px) width.
# Usage: shoot.sh FILE.html [desktopHeight] [phoneHeight]
# Writes shots/NAME-desktop.png and shots/NAME-phone.png beside the file.
set -eu
[ $# -ge 1 ] || { echo "usage: $0 FILE.html [desktopHeight] [phoneHeight]" >&2; exit 2; }
file=$(cd "$(dirname "$1")" && pwd)/$(basename "$1")
name=$(basename "$file" .html) dir=$(dirname "$file")/shots
dh=${2:-2400} ph=${3:-2400}
chrome=${CHROME:-"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"}
mkdir -p "$dir"
shoot() { "$chrome" --headless=new --disable-gpu --hide-scrollbars --virtual-time-budget=4000 --window-size="$1" --screenshot="$2" "file://$3" 2>/dev/null; }
shoot 1440,$dh "$dir/$name-desktop.png" "$file"
# Chrome won't size a window below ~500px, so phone width renders through a 390px iframe.
printf '<!doctype html><body style="margin:0"><iframe src="file://%s" style="border:0;width:390px;height:%spx"></iframe>' "$file" "$ph" > "$dir/$name-phone.html"
shoot 390,$ph "$dir/$name-phone.png" "$dir/$name-phone.html"
rm "$dir/$name-phone.html"
echo "$dir/$name-desktop.png"; echo "$dir/$name-phone.png"
