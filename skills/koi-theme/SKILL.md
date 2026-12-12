---
name: koi-theme
description: Help with the Moonlit Koi theme for the Claude desktop app. Use when the user asks how to update it, how to turn its auto-update on, what the /koi commands do, why the koi pond doesn't show or doesn't move, why clicking doesn't feed the koi, why it looks soft on a big screen, or why it stops when Claude isn't in front.
---

# Moonlit Koi theme

The `moonlit-koi-theme` plugin, from the marketplace of the same name
(github.com/ZioFester90/moonlit-koi-theme), draws a koi pond at night in the Claude
desktop app's Code tab, lit as under black light: fluorescent koi with neon fins, glowing
water plants and lily pads, a pink lotus, plankton, cherry petals and fireflies, under the
moon's reflection. A click on the bare water scatters eight small pellets; the koi nearby
come to eat and shove the other pellets aside as they pass.

## Updating

Claude Code leaves auto-update off for marketplaces outside Anthropic's own, so a new
version of the theme doesn't arrive by itself. Tell the user how to turn it on, once:
`/plugin`, then the **Marketplaces** tab, select `moonlit-koi-theme` and turn on
auto-update. From then on, Claude Code checks within about ten minutes of the first
message in a session and says when it installed one.

To update right away, either:

- `/plugin`, **Marketplaces**, `moonlit-koi-theme`, **Update marketplace**; or
- in a terminal: `claude plugin marketplace update moonlit-koi-theme`, then
  `claude plugin update moonlit-koi-theme@moonlit-koi-theme`.

Then `/reload-plugins` in an open session, or a new session, shows it. Reinstalling is
never needed.

If the user asks you to turn auto-update on for them, it changes their Claude Code
configuration: say what you will change and wait for their yes. The `/plugin` toggle
stores it as `"autoUpdate": true` on the `moonlit-koi-theme` entry of
`~/.claude/plugins/known_marketplaces.json`. Add only that key and keep the rest of the
file as it is.

## Commands

| Command | What it does |
| --- | --- |
| `/koi status` | Sets the theme again and reports whether the app draws it |
| `/koi svg` | A lighter pond: the scene with gentle motion, no live koi or feeding |
| `/koi shader` | The live pond again (the default) |
| `/koi off` | Clears the theme, in new sessions too |
| `/koi on` | The theme again after `/koi off` |

The choice between `svg` and `shader`, and `off`, is remembered across sessions.

## When the pond doesn't show

- Only the desktop app's Code tab draws a backdrop: not the terminal or VS Code. The
  mobile app never plays the live pond; where it draws a backdrop, it gets the lighter
  one.
- `/koi off` holds in new sessions too: `/koi on` brings the theme back.
- Only one theme is active at a time: another theme plugin can take its place.
  `/koi status` sets this one again.
- Windows: *Settings > Personalization > Colors > Transparency effects* must be on.
- In the Claude app, *Settings > Appearance > Animations* should be **System**. With
  reduced motion, or on a slow GPU, the app shows the pond standing still.
- `/koi status` reports `isDrawn true`, or the reason the app gives.

## When clicking doesn't feed them

- Only a press that starts on the bare backdrop drops food, outside the app's panels.
  Presses on the chat, the sidebar or the prompt never do.
- Food needs the live pond: not in `/koi svg`, with reduced motion, on a slow GPU or on
  mobile. `/koi shader` brings the live pond back.
- A koi that just ate rests a while before it comes for more food; others nearby come
  instead. A bigger window has more koi, from four up to eight.

## When it looks soft

On a very big window (a maximized ultrawide or 4K screen) the desktop app draws the
moving backdrop at a capped resolution and scales it up, so the koi look a little soft.
The theme can't change that. Smaller windows stay sharp.

## When it stops

The app pauses the moving backdrop a little while after Claude stops being the active
window, to save power, and plays it again when Claude is in front. The koi pick up where
they were; nothing is wrong. The theme can't change that either.
