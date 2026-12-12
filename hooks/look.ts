import type { ThemeSetArgs, ThemeStyle } from 'claude-code'

import { makeColors } from './make-colors.js'

// A pond at night under black light: near-black indigo surfaces, cool text, and neon roles,
// the cyan of a koi's fins as the accent.
const made = makeColors({
  label: 'Moonlit Koi',
  only: 'dark',
  roles: { accent: '#3fd9ff', danger: '#ff4d8d', success: '#5cff9d', warning: '#ffd23f', pro: '#b07cff' },
  dark: {
    gray: {
      anchors: {
        'surface-0': '#04050d',
        'surface-1': '#080a17',
        'surface-2': '#0d1021',
        'surface-3': '#13172c',
        'text-primary': '#eef0fa',
        'text-secondary': '#c7cbe0',
        'text-muted': '#9ea4c2',
      },
    },
  },
})

export const problems: string[] = made.problems

// `shader` plays the live pond; `svg` shows the still pond alone, gently moving.
export type Mode = 'shader' | 'svg'

// The backdrop redraws only when the scene's name changes, so the name carries the mode.
// LOOK goes up whenever a drawing changes, so an update shows after /reload-plugins.
export const LOOK = 2
export const sceneName = (mode: Mode) => `koi-${mode}-${LOOK}`

// A small blur, a black tint: a wide blur is drawn from a scaled-down copy of the backdrop
// and shows blocks and bands, and a near-black tint fades into faint vertical stripes.
export const GLASS = { blur: 4, tint: '#000000', opacity: 0.6 }

export const lookFor = (mode: Mode): ThemeSetArgs => ({
  colors: made.theme,
  backdrop: { scene: sceneName(mode), glass: GLASS },
})

// Messages sit on nearly opaque dark glass so the words stay readable over the pond; yours
// with a neon pink edge and glow, Claude's with a faint cyan one, like the koi's fins.
export const STYLE: ThemeStyle = {
  UserMessage: {
    backgroundColor: '#0d0a1af2',
    radius: 16,
    borderColor: '#ff4fa84d',
    borderWidth: 1,
    paddingX: 14,
    paddingY: 10,
    shadow: { x: 0, y: 0, blur: 18, color: '#ff3fa426' },
  },
  AssistantMessage: {
    backgroundColor: '#05070fee',
    radius: 14,
    borderColor: '#3fd9ff26',
    borderWidth: 1,
    paddingX: 14,
    paddingY: 10,
  },
  ToolUse: { backgroundColor: '#05070fee', radius: 10, paddingX: 8 },
}
