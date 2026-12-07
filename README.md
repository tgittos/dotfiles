# dotfiles

| Path | Installs to | Contents |
|---|---|---|
| `.vimrc`, `.vim/` | `~/.vimrc`, `~/.vim` | Vim config, Pathogen |
| `.claude/agents/` | `~/.claude/agents` | Claude Code subagents |
| `pi-agent/` | `~/.pi/agent` | [pi](https://pi.dev) agent config |
| `pi-agent/skills/` | `~/.pi/agent/skills`, and per skill `~/.claude/skills/<name>` | Skills shared by pi and Claude Code |

## Install

```sh
git clone git@github.com:tgittos/dotfiles ~/src/dotfiles
ln -s ~/src/dotfiles/.vimrc ~/.vimrc
ln -s ~/src/dotfiles/.vim ~/.vim
mkdir -p ~/.claude && ln -s ~/src/dotfiles/.claude/agents ~/.claude/agents
mkdir -p ~/.pi && ln -s ~/src/dotfiles/pi-agent ~/.pi/agent
mkdir -p ~/.claude/skills && ln -s ~/src/dotfiles/pi-agent/skills/design-process ~/.claude/skills/design-process
```

Then install pi, and:

```sh
pi update --extensions
ln -s ../git/github.com/tgittos/pi-subagent/subagent.ts ~/.pi/agent/bin/subagent
git -C ~/src/dotfiles update-index --skip-worktree pi-agent/settings.json
```

## pi-agent

`pi-agent/.gitignore` is a whitelist: only settings, models, agent definitions and the listed extensions are tracked. Credentials, sessions, MCP config, the managed install and fetched packages stay local. Track a new file by adding a `!/path` line.

`settings.json` is committed with public packages only. The live copy is marked `skip-worktree`, so machine-specific packages added with `pi install` stay out of git. To change the committed copy:

```sh
git update-index --no-skip-worktree pi-agent/settings.json
# edit, commit, then restore machine-specific entries
git update-index --skip-worktree pi-agent/settings.json
```

Subagents come from the `tgittos/pi-subagent` fork. Pull upstream changes with `gh repo sync tgittos/pi-subagent`, then `pi update --extensions`.

`design-process` generates images with `draw-things-cli`. Install it with `brew install drawthingsai/draw-things/draw-things-cli`, then `draw-things-cli models ensure --model flux_2_klein_4b_q6p.ckpt`.
