'use strict'
// Writes hooks/scene.ts: the pond as hooks/koi.ts draws it at its first frame, as an Svg.
// STILL lies under the shader (it shows where no shader plays, and while the live pond comes
// in over it); MOVING is the same pond with a little gentle motion, for `/koi svg` and mobile.
// Its numbers are koi.ts's: change both together. Places are in points; the Svg's y points
// down, the shader's up, so every y from koi.ts is turned over here.
// Usage: node tools/gen-scene.js [out]
const fs = require('fs')
const path = require('path')

const TAU = 6.28318531
const out = process.argv[2] || path.join(__dirname, '..', 'hooks', 'scene.ts')

// ---- koi.ts's numbers ------------------------------------------------------------------------

const KOI_LEN = 112
const START = [
  [0.14, 0.7, -0.4, 0.8],
  [0.82, 0.3, 2.6, -0.6],
  [0.26, 0.27, 0.9, 0.5],
  [0.9, 0.68, 3.7, 0.9],
  [0.64, 0.86, 3.25, -0.4],
  [0.07, 0.4, 1.45, -0.7],
  [0.42, 0.13, 0.15, 0.6],
  [0.55, 0.56, -2.3, -0.5],
]
const FISH = [
  [1, 0, 0, 0],
  [0.9, 0, 0, 1],
  [1.06, 0, 0, 2],
  [0.98, 1, 1, 3],
  [1.1, 0, 1, 4],
  [0.92, 0, 0, 0],
  [1, 0, 0, 3],
  [0.9, 1, 1, 5],
]
const PCOL = [
  [0, 1, 1, 1],
  [0, 8, 8, 8],
  [2, 1, 0, 1],
  [4, 4, 4, 4],
  [3, 3, 3, 3],
  [5, 3, 4, 4],
  [6, 7, 7, 0],
  [7, 7, 7, 7],
]
const NONE = [0, 0, 0, 0]
const PATCHES = [
  [[0.1, 0, 0.085, 1], [0.37, 0.18, 0.13, 0.95], [0.6, -0.25, 0.09, 0.85]],
  [[0.105, 0, 0.05, 0.58], NONE, NONE],
  [[0.12, 0.15, 0.1, 1], [0.4, -0.45, 0.12, 0.75], [0.58, 0.35, 0.1, 0.9]],
  [NONE, NONE, NONE],
  [NONE, NONE, NONE],
  [[0.33, 0.05, 0.17, 1.05], [0.52, 0.55, 0.045, 0.38], [0.22, -0.6, 0.04, 0.32]],
  [[0.42, 1, 0.3, 0.38], [0.42, -1, 0.3, 0.38], [0.06, 0, 0.075, 1.2]],
  [NONE, NONE, NONE],
]
const PALETTE = [
  [0.8, 0.87, 1],
  [1, 0.27, 0.14],
  [0.15, 0.06, 0.3],
  [1, 0.86, 0.16],
  [0.38, 1, 0.88],
  [0.52, 1, 0.24],
  [0.22, 0.46, 1],
  [1, 0.5, 0.1],
  [1, 0.16, 0.48],
]
const RIM = [
  [0.3, 0.9, 1],
  [1, 0.3, 0.85],
  [0.2, 1, 0.7],
  [0.62, 0.45, 1],
  [0.25, 0.5, 1],
  [1, 0.4, 0.7],
]
// koi.ts's glowColor: the colour a koi lights the water with
const glowColor = i => {
  const pc = PCOL[i]
  const rim = RIM[FISH[i][3]]
  const P = k => PALETTE[k]
  if (pc[0] === 2) return [0, 1, 2].map(c => P(pc[1])[c] * 0.6 + rim[c] * 0.4)
  return [0, 1, 2].map(c => P(pc[0])[c] * 0.55 + P(pc[1])[c] * 0.25 + rim[c] * 0.2)
}
const NEON_GREEN = [0.3, 1, 0.5]
// koi 0 to 5 start in sight; 6 and 7 come in only in a large window
const SHOWN = 6
const PADS = [
  [0.22, 1, 0, -150],
  [0.22, 1, 72, -198],
  [0.22, 1, -58, -214],
  [1, 0.46, -50, 18],
  [1, 0.46, -146, -44],
  [0.3, 0, 0, 28],
]
const PADR = [
  [46, 2.3, 1, 0],
  [31, -0.7, 0, 0.3],
  [24, 0.9, 0, 0.6],
  [54, 3.5, 2, 0.2],
  [33, 1.3, 0, 0.5],
  [40, -1.5, 0, 0.1],
]
const ROCKS = [
  [1, 1, -36, -26],
  [1, 1, -128, -8],
  [1, 1, -6, -118],
  [0, 0, 44, 30],
  [0, 0, 150, 6],
  [1, 0, -62, 34],
  [1, 0, -156, 10],
]
const ROCKR = [
  [72, 0.78, 0.6, 1],
  [44, 0.72, 0.2, 2],
  [48, 0.8, 1.3, 3],
  [80, 0.75, 0.4, 4],
  [46, 0.7, -0.3, 5],
  [56, 0.74, -0.5, 6],
  [34, 0.78, 0.9, 7],
]
const DEEP = [
  [0.18, 0.62, 0.22],
  [0.55, 0.3, 0.28],
  [0.93, 0.16, 0.18],
]
const GRASS = [
  [0, 0, 0.7, 120],
  [1, 1, 3.75, 110],
  [0, 1, -0.55, 95],
  [1, 0, 2.3, 105],
  [0.5, 0, 1.45, 80],
]
const GRASSO = [[96, 12, 0], [-176, -14, 1], [10, -60, 0], [-104, 8, 2], [140, -6, 1]]
const MOON = [0.8, 0.76]
const LOTUS_R = 21

// ---- helpers ---------------------------------------------------------------------------------

const fract = x => x - Math.floor(x)
const clamp = (x, a, b) => Math.min(Math.max(x, a), b)
const mix = (a, b, t) => a + (b - a) * t
const smoothstep = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1)
  return t * t * (3 - 2 * t)
}
// koi.ts's hash, in 32-bit floats as the GPU works it
const f32 = Math.fround
const hash = (x, y) => {
  let a = f32(fract(f32(x * 0.1031)))
  let b = f32(fract(f32(y * 0.1031)))
  let c = a
  const d = f32(a * (b + 33.33) + b * (c + 33.33) + c * (a + 33.33))
  a = f32(a + d)
  b = f32(b + d)
  c = f32(c + d)
  return fract(f32(f32(a + b) * c))
}
const n2 = v => Number(v.toFixed(2))
const n1 = v => Number(v.toFixed(1))
const hex = rgb =>
  '#' +
  rgb
    .map(v => Math.round(clamp(v, 0, 1) * 255).toString(16).padStart(2, '0'))
    .join('')
const pts = list => list.map(([x, y]) => `${n1(x)},${n1(y)}`).join(' ')
// a place: a fraction of the window (from the top-left) and points from it
const at = (fx, fy, inner, cls = '') =>
  `<svg x="${n2(fx * 100)}%" y="${n2(fy * 100)}%" width="1" height="1" overflow="visible"${cls ? ` class="${cls}"` : ''}>${inner}</svg>`

// ---- a koi -------------------------------------------------------------------------------------

const bodyHalf = s => {
  const e = 1 - clamp(s / 0.3, 0, 1)
  return 0.125 * Math.sqrt(Math.max(1 - e * e, 0)) * mix(1, 0.27, smoothstep(0.32, 0.8, s))
}
// koi.ts's spineAt, from a head at the origin facing `ang`; y up
const spineAt = (ang, k, phase, L, sway, s) => {
  const u = s * L
  const h = k * u * 0.5
  const h2 = h * h
  const chord = u * (1 - h2 / 6 + (h2 * h2) / 120)
  const P = [-Math.cos(ang - h) * chord, -Math.sin(ang - h) * chord]
  const ta = ang - k * u
  const T = [Math.cos(ta), Math.sin(ta)]
  const N = [-T[1], T[0]]
  const A = L * sway * (0.015 + 0.075 * s * s)
  const w = TAU * (phase - 0.85 * s)
  const off = A * Math.sin(w)
  const dOff = (L * sway * 0.15 * s * Math.sin(w) - A * Math.cos(w) * TAU * 0.85) / L
  const nx = N[0] + T[0] * dOff
  const ny = N[1] + T[1] * dOff
  const nl = Math.hypot(nx, ny)
  return { x: P[0] + N[0] * off, y: P[1] + N[1] * off, nx: nx / nl, ny: ny / nl }
}

// A koi at its start, in points from its head, y down: its outline and its paint.
function koi(i, moving) {
  const [, , ang, bendL] = START[i]
  const [lenK, bf, metal, rimI] = FISH[i]
  const L = KOI_LEN * lenK
  const k = bendL / L
  const phase = fract(i * 0.37 + 0.11)
  const depth = 0.28 + 0.3 * fract(i * 0.61 + 0.2)
  const sway = mix(0.55, 1, clamp(22 / 45, 0, 1))
  // a place on the koi, by how far along (s) and across (v, points to its left), y down
  const map = (s, v) => {
    const sp = spineAt(ang, k, phase, L, sway, Math.max(s, 0))
    const ahead = Math.max(-s, 0) * L
    return [sp.x + Math.cos(ang) * ahead + sp.nx * v, -(sp.y + Math.sin(ang) * ahead + sp.ny * v)]
  }
  const bs = mix(1, 1.12, bf)
  const sEnd = 0.86 / bs
  // deeper, it dims and sinks into the dark blue, as koi.ts paints it
  const dim = mix(1, 0.62, depth)
  const deep = [0.02, 0.04, 0.12]
  const tint = rgb => hex(rgb.map((v, c) => mix(v * dim, deep[c], depth * 0.35)))

  // the body
  const left = []
  const right = []
  for (let j = 0; j <= 24; j++) {
    const s = (j / 24) * sEnd
    const w = bodyHalf(s * bs) * L
    left.push(map(s, w))
    right.push(map(s, -w))
  }
  const body = [...left, ...right.reverse()]

  // the tail: from where it starts widening to its forked end
  const st0 = mix(0.78, 0.66, bf)
  const spread = mix(0.16, 0.22, bf) * L
  const notch = mix(0.925, 0.89, bf)
  const wt = s => mix(0.032 * L, spread, smoothstep(st0, 0.97, s))
  const tEnd = av => notch + (0.985 - notch) * Math.pow(clamp(av / spread, 0, 1), 1.5)
  const sStart = av => {
    if (av <= 0.032 * L) return st0
    let lo = st0
    let hi = 1
    for (let n = 0; n < 30; n++) {
      const m = (lo + hi) / 2
      if (wt(m) < av) lo = m
      else hi = m
    }
    return hi
  }
  let vmax = 0
  for (let n = 0; n <= 400; n++) {
    const av = (n / 400) * spread
    if (sStart(av) <= tEnd(av)) vmax = av
  }
  const tailA = []
  const tailB = []
  for (let n = 0; n <= 14; n++) {
    const v = mix(-vmax, vmax, n / 14)
    tailA.push(map(sStart(Math.abs(v)), v))
    tailB.push(map(tEnd(Math.abs(v)), v))
  }
  const tail = [...tailA, ...tailB.reverse()]

  // fins: rounded paddles, swept back
  const flap = (0.22 + 0.1 * bf) * Math.sin(TAU * phase * 0.5 + 1.3)
  const fin = (sRoot, th, lf, side) => {
    const list = []
    for (let n = 0; n < 20; n++) {
      const t = (n / 20) * TAU
      const x = 0.52 * lf * (1 + Math.cos(t))
      const nar = 0.5 + 0.5 * smoothstep(0, 0.6, x / lf)
      const y = 0.3 * lf * nar * Math.sin(t)
      const qx = x * Math.cos(th) - y * Math.sin(th)
      const qy = x * Math.sin(th) + y * Math.cos(th)
      const s = (qx + (sRoot / bs) * L) / L
      const av = qy + bodyHalf(sRoot) * L * 0.55
      list.push(map(s, side * av))
    }
    return list
  }
  const lf = mix(0.2, 0.32, bf) * L
  const lv = mix(0.11, 0.16, bf) * L
  const fins = [
    fin(0.2, 0.95 + flap, lf, 1),
    fin(0.2, 0.95 + flap, lf, -1),
    fin(0.52, 0.75 + flap * 0.5, lv, 1),
    fin(0.52, 0.75 + flap * 0.5, lv, -1),
  ]

  // patches, in the body's own measures, with koi.ts's wobbly edges
  const pc = PCOL[i]
  const patchPaths = []
  PATCHES[i].forEach((p, kp) => {
    if (p[2] <= 0) return
    const list = []
    for (let n = 0; n < 30; n++) {
      const th = (n / 30) * TAU
      let r = 1
      for (let it = 0; it < 3; it++) {
        const sb = p[0] + p[2] * r * Math.cos(th)
        const vh = p[1] + p[3] * r * Math.sin(th)
        const wob = 0.1 * Math.sin(sb * 47 + vh * 3.1 + i * 1.7 + kp * 2.3) + 0.06 * Math.sin(sb * 91 - vh * 5.3 + kp)
        r = 1 - wob
      }
      const sb = p[0] + p[2] * r * Math.cos(th)
      const vh = clamp(p[1] + p[3] * r * Math.sin(th), -1.4, 1.4)
      const s = clamp(sb / bs, 0, sEnd)
      list.push(map(s, vh * bodyHalf(s * bs) * L))
    }
    patchPaths.push(`<path d="M${pts(list)}Z" fill="${tint(PALETTE[pc[kp + 1]])}"/>`)
  })

  // eyes
  const eyes = [1, -1].map(side => {
    const [x, y] = map(0.08 / bs, side * 0.68 * bodyHalf(0.085) * L)
    return `<circle cx="${n1(x)}" cy="${n1(y)}" r="${n1(0.011 * L + 0.3)}" fill="#05060c" fill-opacity=".7"/>`
  })

  // the sheen along its back, and the dorsal line
  const ridge = []
  for (let j = 1; j <= 18; j++) ridge.push(map((j / 24) * sEnd, 0))

  const rimC = RIM[rimI]
  const rim = hex(rimC)
  const glowA = (1 - 0.45 * depth).toFixed(2)
  const base = PALETTE[pc[0]]
  const finFill = tint(rimC.map((v, c) => mix(v, base[c], 0.25) * 0.85))
  const edge = tint(base.map(v => mix(v, 1, 0.3)))
  const id = `k${i}`
  const lift = 6 + 16 * (1 - depth)
  const shadowShift = `translate(${n1(-0.8 * lift)} ${n1(0.6 * lift)})`

  const gc = hex(glowColor(i))
  let g = `<defs><path id="${id}b" d="M${pts(body)}Z"/><path id="${id}t" d="M${pts(tail)}Z"/></defs>`
  const B = `href="#${id}b"`
  const T = `href="#${id}t"`
  // the shadow on the bed: soft, offset away from the moon
  g += `<g transform="${shadowShift}" fill="#000" stroke="#000" stroke-linejoin="round">`
  g += `<use ${B} fill-opacity=".22" stroke-opacity=".08" stroke-width="9"/>`
  g += `<use ${T} fill-opacity=".14" stroke-opacity=".06" stroke-width="6"/>`
  g += `</g>`
  // its light on the water round it, in its shape and under it, as koi.ts's glow layer lays it:
  // wide soft strokes of its outline laid over each other, fainter toward the tail
  const gk = (0.035 * (1 - 0.6 * depth)).toFixed(3)
  g += `<g class="A" fill="none" stroke="${gc}" stroke-opacity="${gk}" stroke-linejoin="round">`
  for (let w = 12; w <= 82; w += 10) g += `<use ${B} stroke-width="${w}"/>`
  g += `<use ${T} stroke-width="12"/><use ${T} stroke-width="24"/>`
  g += `</g>`
  // a halo of its glow
  g += `<g class="L" fill="none" stroke="${rim}" stroke-linejoin="round" stroke-opacity="${(0.13 * glowA).toFixed(3)}">`
  g += `<use ${B} stroke-width="10"/><use ${T} stroke-width="8"/>`
  g += `</g>`
  // fins and tail: translucent, in its glow colour, with glowing rims
  g += `<g fill="${finFill}" fill-opacity="${mix(0.52, 0.6, bf).toFixed(2)}" stroke="${rim}" stroke-opacity="${(0.72 * glowA).toFixed(2)}" stroke-width="1.2" stroke-linejoin="round">`
  for (const fin of fins) g += `<path d="M${pts(fin)}Z"/>`
  g += `<use ${T}/></g>`
  // the body, its patches (kept to the body), its sheen and eyes
  g += `<clipPath id="${id}c"><use ${B}/></clipPath>`
  g += `<use ${B} fill="${tint(PALETTE[pc[0]])}"/>`
  g += `<g clip-path="url(#${id}c)">${patchPaths.join('')}`
  g += `<path d="M${pts(ridge)}" fill="none" stroke="#fff" stroke-opacity="${(0.05 + 0.18 * metal).toFixed(2)}" stroke-width="${n1(0.05 * L)}" stroke-linecap="round"/>`
  g += `<use ${B} fill="none" stroke="#000" stroke-opacity=".15" stroke-width="${n1(0.06 * L)}"/>`
  g += `<use ${B} fill="none" stroke="${edge}" stroke-opacity="${(0.3 * glowA).toFixed(2)}" stroke-width="6"/>`
  g += `</g>`
  g += eyes.join('')
  g += `<use ${B} fill="none" stroke="${rim}" stroke-opacity="${(0.18 * glowA).toFixed(2)}" stroke-width=".8"/>`

  const [fx, fy] = START[i]
  if (!moving) return at(fx, 1 - fy, g)
  // in MOVING it glides a little way ahead and back, slowly
  const dx = n1(Math.cos(ang) * 26)
  const dy = n1(-Math.sin(ang) * 26)
  return `<style>@keyframes g${i}{to{transform:translate(${dx}px,${dy}px)}}</style>` + at(fx, 1 - fy, `<g style="animation:g${i} ${30 + i * 4}s ease-in-out -${i * 7}s infinite alternate">${g}</g>`)
}

// ---- the pond ----------------------------------------------------------------------------------

function pebbles(uv) {
  // in a tile of 384 points from the top-left, one at most a cell of 32, as koi.ts lays them
  let s = ''
  for (let cy = 0; cy < 12; cy++) {
    for (let cx = 0; cx < 12; cx++) {
      const wx = cx + 0.37
      const wy = cy + 0.37
      if (hash(wx, wy) < 0.52) continue
      const x = (cx + 0.5 + (hash(wx, wy + 17) - 0.5) * 0.5) * 32
      const y = (cy + 0.5 + (hash(wx, wy + 34) - 0.5) * 0.5) * 32
      const rx = mix(4, 14, hash(wx, wy + 51))
      const ry = rx * mix(0.6, 0.95, hash(wx, wy + 68))
      const op = mix(0.012, 0.035, hash(wx, wy + 85))
      const g = hash(wx, wy + 102)
      if (uv && g <= 0.8) continue
      const fill = uv ? ` fill="${g > 0.93 ? '#9e66ff' : g > 0.87 ? '#40d9ff' : '#4d73ff'}"` : ''
      const o = uv ? 0.036 : op
      for (const ox of [-384, 0, 384]) {
        for (const oy of [-384, 0, 384]) {
          const X = x + ox
          const Y = y + oy
          if (X + rx < 0 || X - rx > 384 || Y + ry < 0 || Y - ry > 384) continue
          s += `<ellipse cx="${n1(X)}" cy="${n1(Y)}" rx="${n1(rx)}" ry="${n1(ry)}"${fill} fill-opacity="${o.toFixed(3)}"/>`
        }
      }
    }
  }
  return s
}

// plankton: a fine blue speck in some cells of 17 points, as koi.ts has them, in a tile of 20
function plankton(moving) {
  let s = ''
  for (let cy = 0; cy < 20; cy++) {
    for (let cx = 0; cx < 20; cx++) {
      const h = hash(cx + 0.37, cy + 0.37)
      if (h < 0.55) continue
      const x = (cx + 0.2 + 0.6 * hash(cx + 3.3, cy + 3.3)) * 17
      const y = (cy + 0.2 + 0.6 * hash(cx + 5.9, cy + 5.9)) * 17
      const b = 0.5 + 0.5 * Math.sin(h * 40)
      const bright = h > 0.88
      const op = (bright ? 0.55 : 0.14) * (moving ? 1 : b)
      if (op < 0.02) continue
      const anim = moving && bright ? ` style="animation:tw ${n1(2 + 3 * fract(h * 13.1))}s ease-in-out -${n1(fract(h * 3.7) * 5)}s infinite alternate"` : ''
      s += `<circle cx="${n1(x)}" cy="${n1(y)}" r="${n1(0.6 + 0.5 * fract(h * 7.7))}" fill-opacity="${op.toFixed(2)}"${anim}/>`
    }
  }
  return s
}
// bokeh: big soft discs of light far below, out of focus, in some cells of 130 points
function bokeh() {
  let s = ''
  for (let cy = 0; cy < 8; cy++) {
    for (let cx = 0; cx < 8; cx++) {
      const h = hash(cx + 9.1, cy + 9.1)
      if (h < 0.72) continue
      const x = (cx + 0.25 + 0.5 * hash(cx + 1.7, cy + 1.7)) * 130
      const y = (cy + 0.25 + 0.5 * hash(cx + 4.4, cy + 4.4)) * 130
      const rad = 8 + 24 * fract(h * 3.7)
      const hb = fract(h * 11.3)
      const op = (0.035 + 0.08 * hb * hb) * (0.8 + 0.2 * Math.sin(h * 20))
      s += `<circle cx="${n1(x)}" cy="${n1(y)}" r="${n1(rad + 2)}" fill="url(#${fract(h * 5.1) > 0.65 ? 'bv' : 'bb'})" opacity="${op.toFixed(3)}"/>`
    }
  }
  return s
}

// water plants glowing under the black light, in clumps round the edge, as koi.ts grows them
function grass() {
  const tints = [NEON_GREEN, [0.15, 0.95, 0.85], [1, 0.3, 0.62]]
  let s = ''
  GRASS.forEach(([gx, gy, a0, len0], k) => {
    const [ox, oy, kind] = GRASSO[k]
    const tint = tints[kind]
    let blades = ''
    let veins = ''
    for (let m = 0; m < 7; m++) {
      const a = a0 + (m - 3) * 0.21 + 0.08 * Math.sin(m * 2.7 + len0)
      const len = len0 * (0.65 + 0.35 * fract(m * 0.618 + len0 * 0.01))
      const bend = 0.22 * Math.sin(m * 1.9 + len0 * 0.1)
      // a place on the blade, along (t) and across (v), turned into the window, y down
      const P = (t, v) => {
        const nx = -2 * bend * t
        const nl = Math.hypot(nx, 1)
        const lx = t * len + (nx / nl) * v
        const ly = bend * t * t * len + v / nl
        return [lx * Math.cos(a) - ly * Math.sin(a), -(lx * Math.sin(a) + ly * Math.cos(a))]
      }
      const up = []
      const down = []
      const mid = []
      for (let j = 0; j <= 8; j++) {
        const t = j / 8
        const w = mix(3.2, 0.5, t)
        up.push(P(t, w))
        down.push(P(t, -w))
        mid.push(P(t, 0))
      }
      blades += `M${pts([...up, ...down.reverse()])}Z`
      veins += `M${pts(mid)}`
    }
    const fill = hex(tint.map(v => v * 0.26))
    let g = `<defs><path id="gr${k}" d="${blades}"/></defs>`
    g += `<use href="#gr${k}" fill="none" stroke="${hex(tint)}" stroke-opacity=".05" stroke-width="12" stroke-linejoin="round" class="A"/>`
    g += `<use href="#gr${k}" fill="${fill}" fill-opacity=".9"/>`
    g += `<path d="${veins}" fill="none" stroke="${hex(tint)}" stroke-opacity=".14" stroke-width="1.2" class="A"/>`
    s += at(gx, 1 - gy, `<g transform="translate(${ox} ${-oy})">${g}</g>`)
  })
  return s
}

function moon(moving) {
  // the disc with its seas, its halo, and a few glints on the swell round it
  let s = ''
  s += `<circle r="240" fill="url(#halo)" class="A"/>`
  s += `<circle r="32" fill="#a9b1c4"/>`
  s += `<ellipse cx="-9" cy="-7" rx="10" ry="9" fill="#737a8c" fill-opacity=".5"/>`
  s += `<ellipse cx="8" cy="4" rx="11" ry="10" fill="#737a8c" fill-opacity=".38"/>`
  s += `<ellipse cx="-3" cy="13" rx="7" ry="6" fill="#737a8c" fill-opacity=".3"/>`
  let n = 0
  for (let j = 0; j < 400 && n < 26; j++) {
    const a = hash(j + 0.5, 1.5) * TAU
    const r = 38 + 70 * Math.pow(hash(j + 0.5, 2.5), 1.6)
    const x = Math.cos(a) * r * 1.2
    const y = Math.sin(a) * r * 0.9
    if (Math.hypot(x, y) < 38) continue
    n++
    const len = 3 + 8 * hash(j + 0.5, 3.5)
    const op = (0.5 * Math.exp(-(r - 38) / 60)).toFixed(2)
    const anim = moving ? ` style="animation:tw ${n1(4 + 5 * hash(j + 0.5, 4.5))}s ease-in-out -${n1(hash(j + 0.5, 5.5) * 8)}s infinite alternate"` : ''
    s += `<ellipse cx="${n1(x)}" cy="${n1(y)}" rx="${n1(len)}" ry=".8" fill="#cce0ff" fill-opacity="${op}"${anim}/>`
  }
  return at(MOON[0], 1 - MOON[1], s)
}

function rock(i) {
  const [fx, fy, ox, oy] = ROCKS[i]
  const [r0, squash, turn, seed] = ROCKR[i]
  const outline = []
  for (let n = 0; n < 48; n++) {
    const an = (n / 48) * TAU
    const rad = r0 * (1 + 0.07 * Math.sin(3 * an + seed * 1.7) + 0.04 * Math.sin(5 * an + seed * 3.1))
    const qx = Math.cos(an) * rad
    const qy = Math.sin(an) * rad * squash
    // turned by `turn` (y up), then y turned over
    const x = qx * Math.cos(turn) - qy * Math.sin(turn)
    const y = qx * Math.sin(turn) + qy * Math.cos(turn)
    outline.push([x, -y])
  }
  // lit from the moon's side
  const mx = MOON[0] * 1512 - (fx * 1512 + ox)
  const my = MOON[1] * 945 - (fy * 945 + oy)
  const ml = Math.hypot(mx, my)
  const lx = (0.5 + 0.32 * (mx / ml)).toFixed(2)
  const ly = (0.5 - 0.32 * (my / ml)).toFixed(2)
  let s = ''
  s += `<polygon points="${pts(outline)}" transform="translate(-9 11)" fill="#000" fill-opacity=".35" stroke="#000" stroke-opacity=".15" stroke-width="14" stroke-linejoin="round"/>`
  s += `<radialGradient id="r${i}" cx="${lx}" cy="${ly}" r=".75"><stop offset="0" stop-color="#1b2029"/><stop offset=".55" stop-color="#0c0e14"/><stop offset="1" stop-color="#050609"/></radialGradient>`
  s += `<linearGradient id="rr${i}" x1="${n2(0.5 + 0.5 * (mx / ml))}" y1="${n2(0.5 - 0.5 * (my / ml))}" x2="${n2(0.5 - 0.5 * (mx / ml))}" y2="${n2(0.5 + 0.5 * (my / ml))}"><stop offset="0" stop-color="#4d73ff" stop-opacity=".45"/><stop offset=".35" stop-color="#4d73ff" stop-opacity="0"/></linearGradient>`
  s += `<polygon points="${pts(outline)}" fill="url(#r${i})" stroke="url(#rr${i})" stroke-width="3"/>`
  s += `<polygon points="${pts(outline)}" fill="url(#moss)" transform="scale(.8)"/>`
  s += `<polygon points="${pts(outline)}" fill="url(#mossg)" transform="scale(.62)" class="A"/>`
  return at(fx, 1 - fy, `<g transform="translate(${ox} ${-oy})">${s}</g>`)
}

function pad(i) {
  const [fx, fy, ox, oy] = PADS[i]
  const [r, notchA, flower, shade] = PADR[i]
  const a0 = notchA + 0.17
  const a1 = notchA - 0.17 + TAU
  const p = a => `${n1(Math.cos(a) * r)},${n1(-Math.sin(a) * r)}`
  const leaf = `M0,0 L${p(a0)} A${r},${r} 0 1 0 ${p(a1)} Z`
  // lit on the moon's side
  const mx = MOON[0] * 1512 - (fx * 1512 + ox)
  const my = MOON[1] * 945 - (fy * 945 + oy)
  const ml = Math.hypot(mx, my)
  const k = 0.9 + 0.2 * shade
  let s = ''
  s += `<circle cx="-5" cy="7" r="${r + 3}" fill="#000" fill-opacity=".22"/>`
  s += `<g fill="none" stroke="#4dff80" class="A"><circle r="${r + 2}" stroke-opacity=".1" stroke-width="5"/><circle r="${r + 6}" stroke-opacity=".045" stroke-width="12"/></g>`
  s += `<linearGradient id="p${i}" x1="${n2(0.5 - 0.5 * (mx / ml))}" y1="${n2(0.5 + 0.5 * (my / ml))}" x2="${n2(0.5 + 0.5 * (mx / ml))}" y2="${n2(0.5 - 0.5 * (my / ml))}">`
  s += `<stop offset="0" stop-color="${hex([0.015 * k, 0.05 * k, 0.03 * k])}"/><stop offset="1" stop-color="${hex([0.03 * k, 0.09 * k, 0.05 * k])}"/></linearGradient>`
  s += `<path d="${leaf}" fill="url(#p${i})" stroke="#40bf60" stroke-opacity=".85" stroke-width="2.6"/>`
  // veins
  let veins = ''
  for (let n = 0; n < 14; n++) {
    const an = notchA + ((n + 0.5) / 14) * TAU
    if (Math.abs(((an - notchA + Math.PI) % TAU) - Math.PI) < 0.3) continue
    veins += `M${n1(Math.cos(an) * r * 0.2)},${n1(-Math.sin(an) * r * 0.2)}L${n1(Math.cos(an) * r * 0.92)},${n1(-Math.sin(an) * r * 0.92)}`
  }
  s += `<path d="${veins}" stroke="#4dff80" stroke-opacity=".22" stroke-width="1.2"/>`
  s += `<path d="M${p(a0)} L0,0 L${p(a1)}" fill="none" stroke="#4dff80" stroke-opacity=".5" stroke-width="1.4"/>`
  if (flower === 1) s += lotus(6, -4)
  if (flower === 2) s += bud(-10, -8)
  return at(fx, 1 - fy, `<g transform="translate(${ox} ${-oy})">${s}</g>`)
}

function lotus(cx, cy) {
  // two rings of eight petals and a golden middle, as koi.ts draws it
  let s = `<g transform="translate(${cx} ${cy})">`
  for (let ring = 0; ring < 2; ring++) {
    const off = 0.2 + ring * (Math.PI / 8)
    const len = LOTUS_R * (1 - 0.32 * ring)
    const wid = 0.42 - 0.06 * ring
    for (let n = 0; n < 8; n++) {
      const a = off + (n * TAU) / 8
      const up = []
      const down = []
      for (let j = 0; j <= 12; j++) {
        const x = j / 12
        const hw = wid * Math.sin(Math.PI * x) * (1 - 0.25 * x) * len
        up.push([x * len, hw])
        down.push([x * len, -hw])
      }
      const shape = [...up, ...down.reverse()].map(([x, y]) => [x * Math.cos(a) - y * Math.sin(a), -(x * Math.sin(a) + y * Math.cos(a))])
      s += `<polygon points="${pts(shape)}" fill="url(#lp${ring})" stroke="#ff73d9" stroke-opacity=".7" stroke-width=".9"/>`
    }
  }
  s += `<circle r="${n1(LOTUS_R * 0.17)}" fill="#ffe04d"/></g>`
  s += `<circle cx="${cx}" cy="${cy}" r="110" fill="url(#lglow)" class="A"/>`
  return s
}
function bud(cx, cy) {
  return `<g transform="translate(${cx} ${cy}) rotate(${n1((-0.7 * 180) / Math.PI)})"><ellipse rx="9" ry="5.3" fill="url(#bud)"/></g>`
}

function firefly(i, moving) {
  const hx = fract(0.3 + i * 0.7548777)
  const hy = fract(0.6 + i * 0.5698403)
  const ax = 60 + 50 * fract(i * 0.31)
  const ay = 40 + 40 * fract(i * 0.77)
  const ox = ax * Math.sin(i * 2.1) + 6 * Math.sin(i)
  const oy = ay * Math.sin(i * 1.3) + 6 * Math.cos(i * 1.7)
  const T = 3 + 3 * fract(i * 0.4142)
  const b = 0.5 + 0.5 * Math.sin(i * 2.4)
  const lit = moving ? 0.9 : b * b * b
  if (!moving && lit < 0.02) return ''
  const anim = moving ? ` style="animation:fly ${n1(T * 1.6)}s ease-in-out -${n1(fract(i * 0.61) * T)}s infinite alternate"` : ''
  return at(hx, 1 - hy, `<circle cx="${n1(ox)}" cy="${n1(-oy)}" r="16" fill="url(#fly)" fill-opacity="${lit.toFixed(2)}" class="A"${anim}/>`)
}

function petal(i, moving) {
  const T = 80 + 40 * fract(i * 0.618034)
  const c = fract(i * 0.7548777)
  const f = fract(c)
  const m = Math.floor(c) + i * 3
  const op = smoothstep(0, 0.06, f) * (1 - smoothstep(0.92, 1, f))
  if (op < 0.02) return ''
  const run = (0.7 + 0.4 * fract(i * 0.414)) * f * T
  const fx = fract(0.17 + m * 0.7548777)
  const fy = fract(0.71 + m * 0.5698403)
  const ox = 5 * run + 6 * Math.sin(f * T * 0.21 + i)
  const oy = -1.4 * run + 6 * Math.cos(f * T * 0.17 + i * 2)
  const ang = i * 2.4 + f * T * 0.12 * (fract(i * 0.29) - 0.5)
  const sc = 5.5 + 2 * fract((i + 32) * 0.618)
  const shape = []
  for (let n = 0; n < 20; n++) {
    const t = (n / 20) * TAU
    const x = Math.cos(t)
    const y = Math.sin(t) * 0.62 * (0.55 + 0.45 * smoothstep(-1, 0.6, x))
    shape.push([x * sc, -y * sc])
  }
  const anim = moving ? ` style="animation:drift ${50 + i * 7}s ease-in-out -${i * 5}s infinite alternate"` : ''
  return at(
    fx,
    1 - fy,
    `<g transform="translate(${n1(ox)} ${n1(-oy)})"><g${anim}><polygon points="${pts(shape)}" transform="rotate(${n1((-ang * 180) / Math.PI)})" fill="#cf5d9f" fill-opacity="${(op * 0.9).toFixed(2)}" stroke="#ff59bf" stroke-opacity="${(op * 0.22).toFixed(2)}" stroke-width="3"/></g></g>`,
  )
}

function scene(moving) {
  let s = '<svg xmlns="http://www.w3.org/2000/svg" width="100%" height="100%">'
  // light adds over the water
  s += '<style>.A{mix-blend-mode:plus-lighter}.L{mix-blend-mode:plus-lighter}'
  if (moving) {
    s += '@keyframes tw{from{opacity:.25}to{opacity:1}}'
    s += '@keyframes fly{from{opacity:.05;transform:translate(-10px,6px)}to{opacity:1;transform:translate(10px,-6px)}}'
    s += '@keyframes drift{to{transform:translate(40px,-11px)}}'
  }
  s += '</style><defs>'
  // the water: lighter toward the moon, a percentage radius being of the window's diagonal / √2
  s += `<radialGradient id="water" gradientUnits="userSpaceOnUse" cx="${MOON[0] * 100}%" cy="${n2((1 - MOON[1]) * 100)}%" r="75%">`
  s += '<stop offset="0" stop-color="#0b1334"/><stop offset=".35" stop-color="#060b21"/><stop offset=".7" stop-color="#030614"/><stop offset="1" stop-color="#02030c"/></radialGradient>'
  DEEP.forEach(([x, y, r], k) => {
    s += `<radialGradient id="d${k}" gradientUnits="userSpaceOnUse" cx="${x * 100}%" cy="${n2((1 - y) * 100)}%" r="${r * 100}%"><stop offset="0" stop-opacity=".45"/><stop offset="1" stop-opacity="0"/></radialGradient>`
  })
  s += '<radialGradient id="pb" cx=".68" cy=".3" r=".75"><stop offset="0" stop-color="#b3c7eb"/><stop offset="1" stop-color="#4d5c7a"/></radialGradient>'
  s += `<pattern id="bed" width="384" height="384" patternUnits="userSpaceOnUse"><g fill="url(#pb)">${pebbles(false)}</g>${pebbles(true)}</pattern>`
  s += `<pattern id="sky" width="340" height="340" patternUnits="userSpaceOnUse"><g fill="#4d8cff">${plankton(moving)}</g></pattern>`
  s += `<pattern id="bok" width="1040" height="1040" patternUnits="userSpaceOnUse">${bokeh()}</pattern>`
  s += '<radialGradient id="bv"><stop offset="0" stop-color="#8c59ff" stop-opacity=".7"/><stop offset=".6" stop-color="#8c59ff" stop-opacity=".9"/><stop offset=".85" stop-color="#8c59ff" stop-opacity=".5"/><stop offset="1" stop-color="#8c59ff" stop-opacity="0"/></radialGradient>'
  s += '<radialGradient id="bb"><stop offset="0" stop-color="#3373ff" stop-opacity=".7"/><stop offset=".6" stop-color="#3373ff" stop-opacity=".9"/><stop offset=".85" stop-color="#3373ff" stop-opacity=".5"/><stop offset="1" stop-color="#3373ff" stop-opacity="0"/></radialGradient>'
  s += '<radialGradient id="halo"><stop offset="0" stop-color="#739eff" stop-opacity=".2"/><stop offset=".25" stop-color="#739eff" stop-opacity=".07"/><stop offset="1" stop-color="#739eff" stop-opacity="0"/></radialGradient>'
  s += '<radialGradient id="fly"><stop offset="0" stop-color="#d9ff99"/><stop offset=".12" stop-color="#b3ff66" stop-opacity=".6"/><stop offset=".4" stop-color="#b3ff66" stop-opacity=".1"/><stop offset="1" stop-color="#b3ff66" stop-opacity="0"/></radialGradient>'
  s += '<radialGradient id="moss" cx=".45" cy=".4" r=".6"><stop offset="0" stop-color="#0d2914" stop-opacity=".75"/><stop offset=".7" stop-color="#0d2914" stop-opacity=".35"/><stop offset="1" stop-color="#0d2914" stop-opacity="0"/></radialGradient>'
  s += `<pattern id="mossg" width="24" height="24" patternUnits="userSpaceOnUse" fill="#4dff80" fill-opacity=".3">${[[3, 5], [14, 2], [9, 13], [20, 10], [5, 20], [17, 19]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r=".9"/>`).join('')}</pattern>`
  s += '<radialGradient id="lglow"><stop offset="0" stop-color="#ff40b3" stop-opacity=".16"/><stop offset=".3" stop-color="#ff40b3" stop-opacity=".06"/><stop offset="1" stop-color="#ff40b3" stop-opacity="0"/></radialGradient>'
  s += '<linearGradient id="lp0" x2="1"><stop offset="0" stop-color="#bf389e"/><stop offset="1" stop-color="#ff2e99"/></linearGradient>'
  s += '<linearGradient id="lp1" x2="1"><stop offset="0" stop-color="#d665b5"/><stop offset="1" stop-color="#ff69bb"/></linearGradient>'
  s += '<linearGradient id="bud" x1="1" x2="0"><stop offset="0" stop-color="#ff40a6"/><stop offset=".55" stop-color="#9e2e73"/><stop offset="1" stop-color="#1a7338"/></linearGradient>'
  s += '<radialGradient id="vig" cx=".5" cy=".5" r=".85"><stop offset=".41" stop-opacity="0"/><stop offset=".75" stop-opacity=".2"/><stop offset="1" stop-opacity=".38"/></radialGradient>'
  s += '</defs>'
  s += '<rect width="100%" height="100%" fill="url(#water)"/>'
  DEEP.forEach((_, k) => (s += `<rect width="100%" height="100%" fill="url(#d${k})"/>`))
  s += '<rect width="100%" height="100%" fill="url(#bed)"/>'
  s += grass()
  s += '<rect width="100%" height="100%" fill="url(#bok)" class="A"/>'
  for (let i = 0; i < SHOWN; i++) s += koi(i, moving)
  s += `<rect width="100%" height="100%" fill="url(#sky)" class="A"/>`
  s += moon(moving)
  for (let i = 0; i < 7; i++) s += rock(i)
  for (let i = 0; i < 6; i++) s += pad(i)
  for (let i = 0; i < 12; i++) s += petal(i, moving)
  for (let i = 0; i < 14; i++) s += firefly(i, moving)
  s += '<rect width="100%" height="100%" fill="url(#vig)"/>'
  s += '</svg>'
  return s
}

const STILL = scene(false)
const MOVING = scene(true)
const ts =
  '// Generated by tools/gen-scene.js: the still pond under the shader, and the gently moving\n' +
  '// one where no shader plays.\n' +
  `export const STILL = ${JSON.stringify(STILL)}\n` +
  `export const MOVING = ${JSON.stringify(MOVING)}\n`
fs.writeFileSync(out, ts)
// for the preview page
fs.writeFileSync(path.join(__dirname, 'preview', 'scene.svg'), STILL)
fs.writeFileSync(path.join(__dirname, 'preview', 'moving.svg'), MOVING)
console.log(`STILL ${STILL.length} chars, MOVING ${MOVING.length} chars -> ${out}`)
