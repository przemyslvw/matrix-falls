# Matrix Falls

A black and green layout for [Herdr](https://herdr.dev) with a waterfall of code under the terminals.
The coding agents that are up to something stand in it as figures made of the falling code itself.

![Matrix Falls](preview.png)

The picture above is the gallery poster. Here is the real window, with the demo crew:

![Matrix Falls in the Herdr window](screenshot.png)

- **Working**: the code runs through the figure, faster or slower by what the agent does.
- **Needs you**: its code stands still, a "!" blinks and the label lights up.
- **Done**: slow code and a check.
- **Idle**: the water takes the figure down. The sidebar still lists the agent.

A newcomer comes out from behind the falls as the water in front of it runs dry, in the middle of the
widest free gap, and keeps that place. There are four figures: a suit, a mass of black curls, a high
collar and a bald one with round glasses. Each session draws one at random and keeps it until it ends.
The label names the agent and its space; click a figure to go to its agent.

With the activity hook (below) a Claude Code agent also shows what it does (reading, editing, testing...),
and its subagents gather behind it, up to four and a number for the rest. Kimi and agy started by another
agent with `hc run` are figures of their own, beside their parent.

## Install

Ask your agent to add this layout from its folder on GitHub, or:

```sh
git clone https://github.com/przemyslvw/matrix-falls
cd matrix-falls
tools/install.sh
herdr-app do layout.switch --name Matrix-Falls
```

Your own layout stays as it was: `ctrl-shift-l` cycles through the layouts. Run `tools/install.sh` again
after a `git pull`. Made with Herdr 0.1 on Linux; other systems are untested.

Props of the `falls` block in `layouts/Matrix-Falls.json`:

| Props | What it does |
| --- | --- |
| `{"calm": true}` | nothing moves |
| `{"colors": true}` | each figure in its agent's color, red when it needs you |
| `{"lang": "en"}` or `"pl"` | the labels' language (default: Polish on a Polish system, else English) |
| `{"demo": true}` | a made-up crew in every state; `"flow"`: some of them come and go |

The falls are always moving. On the author's machine the app took 41-43% of one CPU core with this layout
and one working agent (two samples of 8 s); `calm` stops all of it.

### Activity hook (optional, Claude Code)

`tools/install.sh --integrations` links `integrations/claude-code/pixel-flotilla-activity.py` to
`~/.claude/hooks/`. Then register it in `~/.claude/settings.json` for `UserPromptSubmit`, `PreToolUse`,
`PostToolUse`, `PostToolUseFailure`, `PreCompact`, `SubagentStart`, `SubagentStop`, `Stop`, `SessionStart`
and `SessionEnd`, each with an entry like:

```json
{ "hooks": [{ "type": "command", "command": "python3 -I \"$HOME/.claude/hooks/pixel-flotilla-activity.py\" 2>/dev/null || true", "async": true }] }
```

It runs in the background and does nothing outside Herdr. The hook and the agenda below are shared with
[Pixel Flotilla](https://github.com/przemyslvw/pixel-flotilla), hence their names: if you have that layout,
there is nothing to add.

### Agenda (optional)

The chip at the right of the status bar brings planned work back on a later day:

```sh
tools/agenda.py add --in 5d --title "Finish the login refactor" --task "Check PR #42, then step 3 of docs/PLAN.md."
tools/agenda.py list            # also: snooze <id>, done <id>, rm <id>
```

When an item is due, a toast says so; clicking it opens a tab that resumes the Claude Code session
(`--new` starts a fresh one, `--shell` a plain shell). Nothing starts without a click.

## What it reads and runs

- The hook's files in `~/.local/state/pixel-flotilla/`, once a second while a Claude Code agent works.
- Once per start, `sh` to read your system language.
- Who plays whom, in the mod's own `localStorage`.
- The Spaces list is a clone of Herdr's: read-only Git queries in space folders, folder watches, and `hc`
  for machines.
- The agenda chip reads and writes `~/.local/state/pixel-flotilla-agenda/agenda.json`, runs `mkdir -p` and
  `sh` once and `test -d` on an item's folder, and opens tabs only when you click.
- No network calls of its own.

## Remake the art

```sh
python3 -P tools/gen_matrix.py mods/matrix-falls                  # glyph font, window background
python3 -I tools/gen_faces.py mods/matrix-falls/faces.js          # how the light falls on the figures
python3 -I tools/gen_preview.py screenshot.png preview.png layouts/Matrix-Falls.png
```

They need Pillow, the first also fontTools. Tests: `TZ=Europe/Warsaw node --test tests/*.test.mjs` and
`python3 -m unittest discover -s tests`.

## License

MIT, see `LICENSE`. All art is original. An unofficial homage to falling green code: not affiliated with or
endorsed by the makers of any film.
