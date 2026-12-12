import type { EngineInterface, Register, ThemeResult } from 'claude-code'

import { lookFor, problems, STYLE, type Mode } from './look'
import { MOVING, STILL } from './scene'

const PLUGIN = 'moonlit-koi-theme'
const ALT = 'A koi pond at night under black light: glowing koi swimming under a moon reflected in dark water, neon lily pads, glowing water plants, a lotus and fireflies'

const readMode = async ($: EngineInterface): Promise<Mode> =>
  (await $.store.get('mode')) === 'svg' ? 'svg' : 'shader'

// `/koi off` holds in new sessions too, until another `/koi` sets the look again.
const isOff = async ($: EngineInterface): Promise<boolean> => (await $.store.get('off')) === true

// Sets the whole look and says, in a dim transcript line, what the app answered.
const apply = async ($: EngineInterface, mode: Mode): Promise<string> => {
  const unpainted = problems.find(line => line.startsWith("Desktop won't paint"))

  if (unpainted !== undefined) {
    $.ui.log(`koi: ${unpainted}`)
  }
  let set: ThemeResult
  let note = ''

  try {
    set = await $.theme.set({ ...lookFor(mode), style: STYLE })
  } catch (error) {
    note = ` (style refused: ${String(error)})`
    set = await $.theme.set(lookFor(mode))
  }
  const line = set.isDrawn
    ? `koi: look set (${mode}), isDrawn true${note}`
    : `koi: look set (${mode}), isDrawn false: ${set.reason}${note}`
  $.ui.log(line, { to: 'debug' })

  return line
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    await $.command.register({
      name: 'koi',
      description: 'Moonlit Koi look: /koi shader | svg | status | on | off',
    })
    if (!(await isOff($))) {
      await apply($, await readMode($))
    }

    return next(e)
  })

  on('command.run', { command: 'koi' }, async ($, e) => {
    const arg = e.args.trim().toLowerCase()

    if (arg === 'off') {
      await $.store.set('off', true)
      await $.theme.clear()

      return { text: 'Moonlit Koi is off, in new sessions too. /koi on brings it back.' }
    }
    if (await isOff($)) {
      await $.store.set('off', false)
    }
    let mode = await readMode($)

    if (arg === 'shader' || arg === 'svg') {
      mode = arg
      await $.store.set('mode', arg)
    }

    return { text: await apply($, mode) }
  })

  on('ui.render', { component: 'Backdrop' }, ($, e, next) => {
    if (e.props.plugin !== PLUGIN || (e.surface !== 'desktop' && e.surface !== 'mobile')) {
      return next(e)
    }
    const match = /^koi-(shader|svg)-\d+$/.exec(e.props.scene)

    if (match === null) {
      return next(e)
    }
    const { Shader, Svg } = $.ui.resolve(e)

    // No shader plays on mobile, and `svg` mode asks for none: the still pond, gently moving.
    if (e.surface === 'mobile' || match[1] === 'svg') {
      return <Svg source={MOVING} alt={ALT} isInteractive />
    }

    // Under the shader, the same pond standing still: it shows where the shader can't play
    // (Reduce Motion, a slow GPU) and while the live pond comes in over it.
    return (
      <Shader module="./koi.ts">
        <Svg source={STILL} alt={ALT} isInteractive />
      </Shader>
    )
  })
}
