# Matrix Falls

Herdr's own window in black and green, with a waterfall of code under the terminals. The agents that are up
to something stand in it as figures made of the falling code; idle ones run down with the water.

![Matrix Falls](preview.png)

## What you see

- **Window**: the default regions. Sidebar 268 px (brand 46, spaces, agents, footer 69), tab bar 42, panes
  as rounded cards (radius 10, gap 8, header 30), hidden Files/Changes panel 368, the falls 108, status
  bar 28 with the agenda chip (280) at its right.
- **Theme** `Matrix-Falls`: background `#050d08`, text `#c4f5d0`, accent and cursor `#35f07a`, border
  `#17452a`, chrome `#07150c`. Terminals at 0.6 opacity over `art/bg.png`, dim columns of code with a face
  in dark glasses at the lower right.
- **The falls**: mirrored katakana and digits, 5x7 px glyphs in 9x12 px cells, on `#030a06`. Three sheets
  over each other: slow and dim, middle, fast and bright with near-white heads. Mist and a row of foam at
  the bottom, dark at the top edge.
- **Figures**: 105x75 px busts, shaded and lit from the upper left, in the falls' green, with two label
  lines (11 px): agent and space, then what it does. Four kinds: a suit, black curls, a high collar, a bald
  one with round glasses. All wear dark glasses; the heads are the same size.

## How it behaves

- **Working**: characters move down through the figure while its light stays put. The pace follows the
  activity: 55 ms a row when running or testing, 150 thinking, 210 compacting.
- **Blocked**: its code stands still, a "!" blinks, the second line turns near-white.
- **Done**: 260 ms a row and a check. **Idle**: not in the falls.
- **Coming in**: the same water, column for column and frame for frame, runs in front of the new figure;
  then each column runs dry from the top at the falls' own pace, a last drop along its edge, while the light
  behind comes up. The label comes last. Several newcomers come one at a time, 450 ms apart.
- **Going**: the label fades, a few drops run over the figure, and its light runs down part by part, the
  brightest first, so the face smears into the foam (3 s).
- **Places**: a newcomer takes the middle of the widest gap and stays there; nobody slides.
- **Who is who**: a session draws among the figures least used in the falls and keeps the draw through idle
  spells and restarts (14 days unseen). Known by the Claude session from the hook's file, else the terminal.
- **Subagents**: copies at two thirds behind the agent, each coming and going by itself, at most four, the
  rest as "+2". Kimi and agy children of an agent get a figure beside it.
- **Click**: `agent.focus`; for a child, `terminal.peek`. The tooltip has the space, tab, title and status.

## Built from

- `layouts/Matrix-Falls.json`: the tree above, from the shipped mods `workspace-chrome`, `agents`, `tabs`,
  `pane`, `files`, `changes`, `workspace-status`, and these:
- `mods/matrix-falls`: the strip. `falls.js` makes sheets of code as `.frames()` text, one element per
  shade; `portrait.js` draws the figures from `faces.js` (28x15 brightness values for the characters, six
  nested contour paths for the glow); `cast.js` draws figures and places; `main.js` is the view.
  Props: `demo` (`true` or `"flow"`), `calm`, `colors`, `lang`.
- `mods/matrix-falls-spaces`: Herdr's `spaces` with avatars in the theme's ansi colors.
- `mods/matrix-falls-agenda`: the agenda chip; items come from `tools/agenda.py`.
- `integrations/claude-code`: the activity hook, `{act, subs, session, t}` per terminal, and the agenda skill.
- `tools/gen_matrix.py`, `gen_faces.py`, `gen_preview.py` make the font, background, faces and poster.

## Watch out

- `.loop()` swings there and back, so nothing can fall with it. `.frames()` steps through whole blocks of
  text natively, and every view shares one clock, so sheets with the same frame time stay in step.
- Herdr interrupts a render that computes for too long and shows the last one that worked. Keep sheets small
  and repeat them (41, 37 and 53 columns), build paths once, and prepare a figure between renders.
- A font without a full name and a PostScript name (name IDs 4 and 6) is skipped, with nothing in `status`.
- `herdr-app check` doesn't play an entrance: look at the window while an agent comes in.
- Extra or faster water at an entrance looks wrong, and so does any rectangle behind a figure: dim the falls
  with nested ovals.
- `on_size_change` reports zoomed px; divide by `settings().zoom`.

## Done when

- `herdr-app check` passes for the three mods and `herdr-app status` shows no errors.
- `{"demo": "flow"}` shows every state, agents coming out from behind the water and running down with it,
  and nobody else moving.
- A working agent stands in the falls with its label, and a click goes to it.
- An idle window shows only the falls.
