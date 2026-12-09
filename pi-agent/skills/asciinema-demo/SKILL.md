---
name: asciinema-demo
description: Use when asked to record a terminal demo, screencast, terminal GIF, or asciinema/asciicast (.cast) recording of a CLI, script, or TUI — e.g. "record a demo of this", "make a GIF for the README", "capture a terminal session".
---

# Recording terminal demos with asciinema

You have no interactive TTY, so `asciinema rec` runs headless and records only
what the command prints. A demo is therefore a **script that fakes the typing
and runs the real commands**, recorded with `asciinema rec --headless -c`.

## 1. Install if missing

```bash
command -v asciinema || bash <skill-dir>/scripts/install.sh asciinema
command -v agg       || bash <skill-dir>/scripts/install.sh agg   # only if a GIF is wanted
```

The script installs the latest GitHub release binaries into `~/.local/bin`.
Use it instead of Homebrew, pip, or cargo — that's where the user keeps these
tools, and package managers give older or different builds (pip `asciinema`
is the old 2.x Python version).

## 2. Write the demo script — keep it next to the outputs

Save it as `demo.sh` beside the `.cast` so the demo can be re-recorded after
the code changes. Do not delete it.

```bash
#!/usr/bin/env bash
# demo.sh — re-record with: asciinema rec --headless --overwrite ... -c "bash demo.sh" demo.cast
cd "$(dirname "$0")"                                # deterministic cwd
PS='\033[1;32m$\033[0m '                            # fake prompt

run() {                                             # type the command, then run it
  printf "$PS"
  local s="$1"
  for ((i = 0; i < ${#s}; i++)); do printf '%s' "${s:i:1}"; sleep 0.04; done
  sleep 0.4; printf '\n'
  eval "$1"
  sleep 1.5                                         # let the viewer read the output
}

run 'python3 -c "import this" | head -5'
run 'uname -a'
sleep 1                                             # hold the final frame
```

For an **interactive program** (REPL, TUI, prompts), drive it with `expect`
inside the recording instead of `run`:

```tcl
# drive.exp — record with: asciinema rec --headless ... -c "expect drive.exp" demo.cast
set timeout 10
spawn -noecho python3 -q
expect ">>> "
foreach c [split "print(6*7)" ""] { send -- $c; after 50 }
send "\r"; expect ">>> "; after 1500
send "exit()\r"; expect eof
```

## 3. Record

```bash
asciinema rec --headless --overwrite -q \
  --window-size 100x24 -i 2 -t "Short title" \
  -c "bash demo.sh" demo.cast
```

| Flag | Why |
|---|---|
| `--headless` | No TTY available; say it explicitly to avoid warnings |
| `--window-size COLSxROWS` | Otherwise the size is arbitrary. Pick wide enough that output doesn't wrap; ~100x24 suits a README |
| `-i 2` | Caps idle pauses (slow commands) at 2s on playback |
| `--overwrite` | Re-recording otherwise fails on an existing file |
| `--return` | Add when the demo must fail loudly if a command fails |

## 4. Convert

```bash
agg --font-size 16 demo.cast demo.gif         # GIF for READMEs / PRs / Slack
asciinema convert demo.cast demo.txt          # plain text, for checking
```

Other `agg` knobs: `--theme monokai|dracula|solarized-dark|...`, `--speed 1.5`,
`--idle-time-limit 2`, `--last-frame-duration 3`.

## 5. Verify before reporting

1. `cat demo.txt` — every command and its expected output appears, no errors,
   no wrapped or truncated lines, no absolute paths or secrets you don't want
   published (recordings capture everything printed, including env values).
2. Look at the GIF's **last** frame to check it's legible and nothing is cut
   off. `read` on a GIF shows only the first frame, which is usually an empty
   terminal — that's not a broken recording. Extract the last frame with
   whichever is available, then `read last.png`:
   - `ffmpeg -sseof -0.1 -i demo.gif -frames:v 1 last.png`
   - `python3 -c 'from PIL import Image; im=Image.open("demo.gif"); im.seek(im.n_frames-1); im.convert("RGB").save("last.png")'`

   If neither ffmpeg nor Pillow is installed, rely on `demo.txt` and say the
   GIF wasn't visually checked. Delete `last.png` afterwards.
3. Report the paths of `demo.sh`, `demo.cast`, and any GIF, plus the
   re-record command.

Never run `asciinema upload` (it publishes to asciinema.org) unless the user
explicitly asks for it.

## Common mistakes

| Mistake | Fix |
|---|---|
| Recording `-c "cmd1; cmd2"` directly | The viewer sees output with no commands. Use the `run` helper |
| Installing via brew/pip | Use `scripts/install.sh` → `~/.local/bin` |
| Deleting `demo.sh` after recording | Keep it; it's how the demo gets refreshed |
| No pause after output / at the end | GIF loops before anyone can read it |
| `spawn` line shows in expect recordings | Use `spawn -noecho` |
| Not looking at the result | Do step 5; a demo with an error in it is worse than none |
