#!/usr/bin/env sh
# Installs Matrix Falls into the Herdr app's home (real files: Herdr loads images, fonts and mods only
# from real files inside its home). Run it again after a `git pull`.
#
#   tools/install.sh                 the layout, its theme and mods
#   tools/install.sh --integrations  also links the Claude Code activity hook to ~/.claude/hooks
#                                    and the /zaplanuj agenda skill to ~/.claude/skills
set -eu

repo=$(cd "$(dirname "$0")/.." && pwd)
home=${HERDR_APP_HOME:-$HOME/.config/herdr-app}

if [ ! -d "$home" ]; then
  echo "No Herdr app home at $home (start Herdr once, or set HERDR_APP_HOME)." >&2
  exit 1
fi

mkdir -p "$home/layouts" "$home/themes"
cp "$repo/themes/Matrix-Falls.json" "$home/themes/"
for mod in matrix-falls matrix-falls-spaces matrix-falls-agenda; do
  mkdir -p "$home/mods/$mod"
  cp -R "$repo/mods/$mod/." "$home/mods/$mod/"
done
cp "$repo/layouts/Matrix-Falls.json" "$repo/layouts/Matrix-Falls.png" "$home/layouts/"
echo "Installed into $home"

if command -v herdr-app >/dev/null 2>&1; then
  for mod in matrix-falls matrix-falls-spaces matrix-falls-agenda; do
    herdr-app check "$home/mods/$mod"
  done
fi

if [ "${1:-}" = "--integrations" ]; then
  # Both are shared with Pixel Flotilla: a link that is already there stays as it is.
  mkdir -p "$HOME/.claude/hooks" "$HOME/.claude/skills"
  hook="$HOME/.claude/hooks/pixel-flotilla-activity.py"
  skill="$HOME/.claude/skills/zaplanuj"
  if [ -e "$hook" ]; then echo "Kept $hook"; else ln -s "$repo/integrations/claude-code/pixel-flotilla-activity.py" "$hook"; echo "Linked $hook"; fi
  if [ -e "$skill" ]; then echo "Kept $skill"; else ln -s "$repo/integrations/claude-code/skills/zaplanuj" "$skill"; echo "Linked $skill"; fi
  echo "Now register the hook in ~/.claude/settings.json (see README: Activity hook)."
fi

echo 'Switch to it: herdr-app do layout.switch --name Matrix-Falls'
