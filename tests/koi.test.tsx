import type { On, ThemeSetArgs } from 'claude-code'
import { expect, mock, test } from 'claude-code/testing'

import { MOVING, STILL } from '../hooks/scene'

const PLUGIN = 'moonlit-koi-theme'
const GLASS = { blur: 4, tint: '#000000', opacity: 0.6 }
const DRAWN = { isDrawn: true, requestId: 'r1' } as const
const START = { cwd: 'C:/work', surface: 'desktop', isInteractive: true } as const
const SHADER = 'koi-shader-2'
const SVG = 'koi-svg-2'
// /koi as the person types it at the prompt.
const RUN = (args: string) =>
  ({ command: 'koi', args, origin: { kind: 'composer' }, presentation: { isFullscreen: false, columns: 80 } }) as const

// A session starting, with what the engine beneath answers its start with.
function starting(on: On) {
  on('session.start', () => ({ cwd: 'C:/work' }))
  on('command.register', () => ({ value: { command: 'koi' } }))
}

// What reaches the engine beneath when the theme is set or cleared.
function engine(on: On, refuseStyle = false) {
  const sets: ThemeSetArgs[] = []
  let clears = 0
  on('theme.set', (_, e) => {
    if (refuseStyle && e.style !== undefined) throw new Error('this build takes no style')
    sets.push(e)
    return { value: DRAWN }
  })
  on('theme.clear', () => {
    clears++
    return { value: { isDrawn: false, reason: 'cleared' } }
  })
  return { sets, last: () => sets[sets.length - 1], clears: () => clears }
}

// `owner` is the plugin that set the backdrop.
const backdrop = (scene: string, surface: 'desktop' | 'mobile' | 'terminal' | 'vscode', owner = PLUGIN) =>
  ({ plugin: PLUGIN, surface, component: 'Backdrop', props: { scene, plugin: owner, glass: GLASS } }) as const

test('a new session sets the live pond by default', async ($, on) => {
  mock.store(on)
  const seen = engine(on)
  starting(on)
  await $.session.start(START)
  const set = seen.last()
  expect(set?.backdrop).toEqual({ scene: SHADER, glass: GLASS })
  expect(set?.style).toBeDefined()
  expect(set !== undefined && 'sound' in set).toBe(false)
})

test('/koi svg is kept, and a new session takes it', async ($, on) => {
  const kept = new Map<string, unknown>()
  on('store.get', (_, e) => ({ value: kept.get(e.key) }))
  on('store.set', (_, e) => {
    kept.set(e.key, e.value)
    return { value: undefined }
  })
  const seen = engine(on)
  starting(on)
  const { text } = await $.command.run(RUN('svg'))
  expect(text).toContain('(svg)')
  expect(kept.get('mode')).toBe('svg')
  await $.session.start(START)
  expect(seen.last()?.backdrop).toEqual({ scene: SVG, glass: GLASS })
  await $.command.run(RUN('shader'))
  expect(seen.last()?.backdrop).toEqual({ scene: SHADER, glass: GLASS })
  expect(kept.get('mode')).toBe('shader')
})

test('the desktop plays the shader over the still pond', async ($, on) => {
  const ui = await $.ui.mount(backdrop(SHADER, 'desktop'))
  const shader = await ui.find({ type: 'Shader' })
  const svg = await ui.find({ type: 'Svg' })
  // the engine hands the app the shader's path from the plugin's root
  expect(shader?.props.module).toBe('hooks/koi.ts')
  expect(svg?.props.source).toBe(STILL)
  expect(svg?.props.isInteractive).toBe(true)
  await ui.unmount()
})

test('svg mode and mobile draw the gently moving pond', async ($, on) => {
  for (const [scene, surface] of [
    [SVG, 'desktop'],
    [SHADER, 'mobile'],
  ] as const) {
    const ui = await $.ui.mount(backdrop(scene, surface))
    expect(await ui.find({ type: 'Shader' })).toBeUndefined()
    const svg = await ui.find({ type: 'Svg' })
    expect(svg?.props.source).toBe(MOVING)
    expect(svg?.props.isInteractive).toBe(true)
    await ui.unmount()
  }
})

test("another theme's backdrop, the terminal and VS Code are left alone", async ($, on) => {
  for (const [scene, surface, owner] of [
    ['rain-shader-3', 'desktop', 'rain-on-glass-theme'],
    // another plugin's backdrop that happens to share the name
    [SHADER, 'desktop', 'another-theme'],
    [SHADER, 'terminal', PLUGIN],
    [SHADER, 'vscode', PLUGIN],
  ] as const) {
    const ui = await $.ui.mount(backdrop(scene, surface, owner))
    expect(await ui.find({ type: 'Shader' })).toBeUndefined()
    expect(await ui.find({ type: 'Svg' })).toBeUndefined()
    await ui.unmount()
  }
})

test('a build that refuses style still gets the look', async ($, on) => {
  mock.store(on)
  const seen = engine(on, true)
  const { text } = await $.command.run(RUN('status'))
  expect(text).toContain('style refused')
  expect(seen.last()?.backdrop).toEqual({ scene: SHADER, glass: GLASS })
  expect(seen.last()?.style).toBeUndefined()
})

test('an unknown word changes nothing', async ($, on) => {
  mock.store(on, { mode: 'svg' })
  const seen = engine(on)
  const { text } = await $.command.run(RUN('banana'))
  expect(text).toBe('koi: look set (svg), isDrawn true')
  expect(seen.last()?.backdrop).toEqual({ scene: SVG, glass: GLASS })
})

test('a stored mode that makes no sense reads as the live pond', async ($, on) => {
  mock.store(on, { mode: 42 })
  const seen = engine(on)
  starting(on)
  await $.session.start(START)
  expect(seen.last()?.backdrop).toEqual({ scene: SHADER, glass: GLASS })
})

test('/koi off clears the theme, and new sessions keep it off until /koi on', async ($, on) => {
  mock.store(on)
  const seen = engine(on)
  starting(on)
  const { text } = await $.command.run(RUN('off'))
  expect(text).toBe('Moonlit Koi is off, in new sessions too. /koi on brings it back.')
  expect(seen.clears()).toBe(1)
  await $.session.start(START)
  expect(seen.sets.length).toBe(0)
  const back = await $.command.run(RUN('on'))
  expect(back.text).toBe('koi: look set (shader), isDrawn true')
  await $.session.start(START)
  expect(seen.sets.length).toBe(2)
  expect(seen.last()?.backdrop).toEqual({ scene: SHADER, glass: GLASS })
})

test("the scenes stay within the Svg's limits", async ($, on) => {
  for (const source of [STILL, MOVING]) {
    expect(source.length).toBeLessThanOrEqual(131072)
    for (const word of ['@media', '<filter', 'shape-rendering']) expect(source.includes(word)).toBe(false)
  }
})
