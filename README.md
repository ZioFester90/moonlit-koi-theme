# Moonlit Koi Theme

A night koi pond for the **Claude desktop app** (Code tab).

![Moonlit Koi Theme](assets/preview.png)

Koi glide through dark water under a full moon, seen from above, lit as under black
light. Each koi glows in its own fluorescent colours, with neon fins, and lights the water
around it in its own shape; deeper koi dim into the dark blue. They swim on a skeleton: the
head holds firm, the body bends and sways behind it, and the fins keep their shape. Plankton
glitters in their wake, soft discs of light drift far below, and glowing water plants,
lily pads with neon veins, a pink lotus, cherry petals and fireflies fill the pond. The
moon lies reflected on the water, broken by slow swell.

Click the bare water to drop food: a handful of small glowing pellets scatters on the
water. The koi nearby turn and hurry over, and as they pass they shove the other pellets
aside, so the food drifts and the koi have to chase it. A koi that just ate rests a while
before it comes for more, then they go back to wandering.

Panels sit on lightly frosted dark glass and messages on near-opaque bubbles with a neon
border, so text stays easy to read.

## Install

In the Claude desktop app, type this in a Code tab session:

```
/plugin install moonlit-koi-theme --marketplace ZioFester90/moonlit-koi-theme
```

Answer `y` to add the marketplace, then pick the **user** scope so the theme applies
to every session. Or, from a terminal:

```
claude plugin install moonlit-koi-theme --marketplace ZioFester90/moonlit-koi-theme
```

Open a new session (or send a message in an open one) to see it. Only one theme can be
active at a time, so turn off any other theme plugin first.

Then turn on auto-update, as [Updating](#updating) shows: without it, new versions of
the theme never reach you.

## Updating

New versions don't reach you on their own: Claude Code leaves auto-update off for
marketplaces outside Anthropic's own. To turn it on, once:

1. In a Code tab session, run `/plugin` and open the **Marketplaces** tab.
2. Select `moonlit-koi-theme` and turn on auto-update.

From then on, Claude Code checks for a new version within about ten minutes of your first
message in a session and tells you when it installs one. Run `/reload-plugins`, or open a
new session, to see it.

To update by hand instead, pick **Update marketplace** in the same menu, or run these in
a terminal:

```
claude plugin marketplace update moonlit-koi-theme
claude plugin update moonlit-koi-theme@moonlit-koi-theme
```

You never need to reinstall. You can also just ask Claude: the plugin comes with a short
help skill on updating and troubleshooting the theme.

## Commands

| Command | What it does |
| --- | --- |
| `/koi status` | Sets the theme again and reports whether the app draws it |
| `/koi svg` | A lighter pond: the scene with gentle motion, no live koi or feeding |
| `/koi shader` | The live pond again (the default) |
| `/koi off` | Clears the theme, back to the app's own look, in new sessions too |
| `/koi on` | The theme again after `/koi off` |

Your choice between `svg` and `shader`, and `off`, is remembered across sessions.

## Requirements

- The Claude desktop app, Code tab. The terminal and VS Code draw no backdrop, and the
  mobile app never plays the live pond (where it draws a backdrop, it gets the lighter
  one).
- A recent Claude Code, with Shader backdrops and message styles. Built and tested on
  v2.1.341; check yours with `/status`.
- A GPU for the live pond. The shader is light enough for most; on a GPU the app finds
  too slow, or with reduced motion turned on, the app shows the pond standing still,
  and clicks drop no food.

### If you don't see it

- **Windows:** turn on *Settings > Personalization > Colors > Transparency effects*.
  With it off, the app's panels cover the backdrop completely.
- In the Claude app, *Settings > Appearance > Animations* should be **System** (not reduced).
- Run `/koi status`: it reports `isDrawn true`, or the reason the app gives for not drawing.

### Feeding

Only a click that starts on the bare water drops food: clicks on the chat, the sidebar or
the prompt never do. Each click drops eight pellets, and up to 32 can float at once. A
bigger window has more koi, from four up to eight, and the koi keep the same size in every
window.

### On a very big window

The desktop app caps how many pixels the moving backdrop may use. On a very big window,
such as a maximized ultrawide or 4K screen, it draws the pond at a lower resolution and
scales it up, so it looks a little soft. Smaller windows stay sharp.

### When Claude isn't in front

The app pauses the moving backdrop a little while after Claude stops being the active
window, and plays it again when you come back. The koi pick up where they were.

## What it runs

Everything is local. The plugin sends nothing and fetches nothing: no network calls,
no data collection, no files read or written. It only:

- sets the app's theme (colors, backdrop and message style) when a session starts;
- registers the `/koi` command and remembers your one choice (shader or SVG) in the
  plugin's own store;
- draws the backdrop: a vector scene (`hooks/scene.ts`) under a GPU shader
  (`hooks/koi.ts`) that the app compiles and plays itself. The shader reads where you
  press on the bare backdrop, only to drop food there;
- adds a help skill (`skills/koi-theme/SKILL.md`): plain text Claude reads when you ask
  about the theme. It tells Claude to ask you before changing any setting.

## Files

| Path | What it is |
| --- | --- |
| `hooks/register.tsx` | The theme: `/koi`, the backdrop for each surface |
| `hooks/look.ts` | Colors, glass and message style |
| `hooks/koi.ts` | The shader: water, moon, koi and their swimming, food and how it drifts, ripples, glow |
| `hooks/scene.ts` | The still pond and the lighter moving one, generated |
| `hooks/make-colors.js` | Claude Code's own palette helper from its mod kit, copied unchanged |
| `skills/koi-theme/SKILL.md` | The help skill: updating, `/koi`, troubleshooting |
| `tests/koi.test.tsx` | Tests for the command and the backdrop: `claude plugin test .` |
| `tools/gen-scene.js` | Regenerates `hooks/scene.ts`: `node tools/gen-scene.js hooks/scene.ts` |

## License

MIT, see [LICENSE](LICENSE). `hooks/make-colors.js` and `hooks/make-colors.d.ts` come
from Claude Code's mod kit and are not covered by this license.
