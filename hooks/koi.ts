// Moonlit Koi: a pond at night under black light, played on the GPU. Fluorescent koi swim in
// it; a press on the bare water scatters pellets of food, and the koi near it turn, hurry over
// and eat, shoving the other pellets aside as they pass, then swim on.
//
// The koi live in a small buffer (where each is, which way it swims, how fast, how hungry),
// moved a frame at a time; the food (where each pellet is and how it moves) and the rings on
// the water have small buffers of their own. The koi are drawn along their spines into a layer
// of their own, the rings' slopes into another, and each koi's light and wake into two more.
// The picture puts the pond together: the bed with its glowing plants seen through the moving
// water, the koi, their light, the plankton their wake lights up, the moon's reflection and
// mist, the rocks and lily pads on top. Over it go the pellets, the sparks of a bite, petals
// and fireflies. Every place is in points, with y pointing up.
import type { Buffer, Spot } from 'claude-code/shader'
import {
  PI,
  abs,
  atan,
  buffer,
  clamp,
  cos,
  dot,
  dt,
  exp,
  first,
  floor,
  fract,
  length,
  max,
  min,
  mix,
  mod,
  normalize,
  picture,
  pointers,
  pow,
  shader,
  shapes,
  sin,
  size,
  smoothstep,
  sqrt,
  step,
  time,
  vec2,
  vec3,
  vec4,
} from 'claude-code/shader'

const TAU = 6.28318531

// A hash with no sine in it.
const hash = (p: vec2) => {
  let p3 = vec3(fract(vec3(p.x, p.y, p.x) * 0.1031))
  p3 = vec3(p3 + dot(p3, vec3(p3.y + 33.33, p3.z + 33.33, p3.x + 33.33)))
  return fract((p3.x + p3.y) * p3.z)
}
const wrapAngle = (a: number) => mod(a + PI, TAU) - PI
const over = (under: vec4, top: vec4) => vec4(top + under * (1 - top.w))
const rot = (q: vec2, a: number) => {
  const c = cos(a)
  const s = sin(a)
  return vec2(c * q.x - s * q.y, s * q.x + c * q.y)
}

// ---- the clock ----------------------------------------------------------------------------

// The pond's own clock, in seconds. The app pauses the shader when Claude isn't the active
// window; this clock moves a tenth of a second at most a frame, so on the way back the koi
// swim on from where they were. It comes round every six hours, to keep its precision.
const tick = () => min(dt, 0.1)
const LAP = 21600
const clock: Buffer = buffer({ size: [1, 1], float: 32, filter: 'nearest' }, () => {
  if (first) {
    return vec4(0, 0, 0, 1)
  }
  return vec4(mod(clock.at(vec2(0, 0)).x + tick(), LAP), 0, 0, 1)
})
const now = () => clock.at(vec2(0, 0)).x
const ageOf = (t0: number) => mod(now() - t0 + LAP, LAP)

// ---- the koi ------------------------------------------------------------------------------

const KOI_LEN = 112
// Where each starts (fractions of the window from its bottom-left), which way it faces, and
// its bend times its length. The still scene draws them here.
const START = [
  vec4(0.14, 0.7, -0.4, 0.8),
  vec4(0.82, 0.3, 2.6, -0.6),
  vec4(0.26, 0.27, 0.9, 0.5),
  vec4(0.9, 0.68, 3.7, 0.9),
  vec4(0.64, 0.86, 3.25, -0.4),
  vec4(0.07, 0.4, 1.45, -0.7),
  vec4(0.42, 0.13, 0.15, 0.6),
  vec4(0.55, 0.56, -2.3, -0.5),
]
// Its length (times KOI_LEN), butterfly (long fins), metallic, and its fins' and glow's colour.
const FISH = [
  vec4(1, 0, 0, 0),
  vec4(0.9, 0, 0, 1),
  vec4(1.06, 0, 0, 2),
  vec4(0.98, 1, 1, 3),
  vec4(1.1, 0, 1, 4),
  vec4(0.92, 0, 0, 0),
  vec4(1, 0, 0, 3),
  vec4(0.9, 1, 1, 5),
]
// Its colour and its three patches' colours: kohaku, tancho, showa, aqua butterfly, electric
// yellow, lime, electric blue, orange butterfly.
const PCOL = [
  vec4(0, 1, 1, 1),
  vec4(0, 8, 8, 8),
  vec4(2, 1, 0, 1),
  vec4(4, 4, 4, 4),
  vec4(3, 3, 3, 3),
  vec4(5, 3, 4, 4),
  vec4(6, 7, 7, 0),
  vec4(7, 7, 7, 7),
]
// The patches: middle along the body (s) and across it (-1 to 1), and the two radii.
const NONE = vec4(0, 0, 0, 0)
const PATCH0 = [
  vec4(0.1, 0, 0.085, 1),
  vec4(0.105, 0, 0.05, 0.58),
  vec4(0.12, 0.15, 0.1, 1),
  NONE,
  NONE,
  vec4(0.33, 0.05, 0.17, 1.05),
  vec4(0.42, 1, 0.3, 0.38),
  NONE,
]
const PATCH1 = [
  vec4(0.37, 0.18, 0.13, 0.95),
  NONE,
  vec4(0.4, -0.45, 0.12, 0.75),
  NONE,
  NONE,
  vec4(0.52, 0.55, 0.045, 0.38),
  vec4(0.42, -1, 0.3, 0.38),
  NONE,
]
const PATCH2 = [
  vec4(0.6, -0.25, 0.09, 0.85),
  NONE,
  vec4(0.58, 0.35, 0.1, 0.9),
  NONE,
  NONE,
  vec4(0.22, -0.6, 0.04, 0.32),
  vec4(0.06, 0, 0.075, 1.2),
  NONE,
]

// Fluorescent, as under black light: UV white, neon red, deep violet, electric yellow, aqua,
// lime, electric blue, neon orange, hot pink.
const palette = (i: number) => {
  if (i < 0.5) {
    return vec3(0.8, 0.87, 1)
  }
  if (i < 1.5) {
    return vec3(1, 0.27, 0.14)
  }
  if (i < 2.5) {
    return vec3(0.15, 0.06, 0.3)
  }
  if (i < 3.5) {
    return vec3(1, 0.86, 0.16)
  }
  if (i < 4.5) {
    return vec3(0.38, 1, 0.88)
  }
  if (i < 5.5) {
    return vec3(0.52, 1, 0.24)
  }
  if (i < 6.5) {
    return vec3(0.22, 0.46, 1)
  }
  if (i < 7.5) {
    return vec3(1, 0.5, 0.1)
  }
  return vec3(1, 0.16, 0.48)
}
// The fins and the glow: cyan, magenta, teal, violet, blue, pink.
const rimColor = (i: number) => {
  if (i < 0.5) {
    return vec3(0.3, 0.9, 1)
  }
  if (i < 1.5) {
    return vec3(1, 0.3, 0.85)
  }
  if (i < 2.5) {
    return vec3(0.2, 1, 0.7)
  }
  if (i < 3.5) {
    return vec3(0.62, 0.45, 1)
  }
  if (i < 4.5) {
    return vec3(0.25, 0.5, 1)
  }
  return vec3(1, 0.4, 0.7)
}
// The colour a koi lights the water with: its own, a little of its patches' and its fins'; a
// dark koi lights it with its patches and fins.
const glowColor = (f: number) => {
  const pc = PCOL[f]!
  const rim = rimColor(FISH[f]!.w)
  if (pc.x > 1.5 && pc.x < 2.5) {
    return vec3(palette(pc.y) * 0.6 + rim * 0.4)
  }
  return vec3(palette(pc.x) * 0.55 + palette(pc.y) * 0.25 + rim * 0.2)
}

const koiLen = (i: number) => KOI_LEN * FISH[i]!.x
// Four koi in a small window, up to eight in a large one.
const activeCount = () => clamp(floor((size.x * size.y) / 240000 + 0.5), 4, 8)
const startPhase = (i: number) => fract(i * 0.37 + 0.11)
const startDepth = (i: number) => 0.28 + 0.3 * fract(i * 0.61 + 0.2)
const swayOf = (v: number) => mix(0.55, 1, clamp(v / 45, 0, 1))
const fullFor = (i: number) => mix(6, 14, fract(i * 0.53 + 0.29))

// Half the body's width at s (0 at the mouth, 1 at the tail's tip), in lengths.
const bodyHalf = (s: number) => {
  const e = 1 - clamp(s / 0.3, 0, 1)
  return 0.125 * sqrt(max(1 - e * e, 0)) * mix(1, 0.27, smoothstep(0.32, 0.8, s))
}

// The spine as a flexible line at s: along the arc the head has just swum (curvature k),
// swaying more toward the tail. Where it is, and the way across it (x, y, then the across's x, y).
const spineFlex = (head: vec2, ang: number, k: number, phase: number, L: number, sway: number, s: number) => {
  const u = s * L
  const h = k * u * 0.5
  const h2 = h * h
  const chord = u * (1 - h2 / 6 + (h2 * h2) / 120)
  const P = vec2(head - vec2(cos(ang - h), sin(ang - h)) * chord)
  const ta = ang - k * u
  const T = vec2(cos(ta), sin(ta))
  const N = vec2(-T.y, T.x)
  const A = L * sway * (0.015 + 0.075 * s * s)
  const w = TAU * (phase - 0.85 * s)
  const off = A * sin(w)
  const dOff = (L * sway * 0.15 * s * sin(w) - A * cos(w) * TAU * 0.85) / L
  const nrm = vec2(normalize(vec2(N + T * dOff)))
  return vec4(P.x + N.x * off, P.y + N.y * off, nrm.x, nrm.y)
}
// The spine at s, over a skeleton: the head is one rigid bone back to HEAD, turned the way the
// body runs where it ends; behind it the body bends along the arc and sways, hung from the
// bone's end. Ahead of the mouth (s < 0) it runs on along the bone.
const HEAD = 0.3
const spineAt = (head: vec2, ang: number, k: number, phase: number, L: number, sway: number, s: number) => {
  const h = spineFlex(head, ang, k, phase, L, sway, HEAD)
  const fw = vec2(h.w, -h.z)
  const b = spineFlex(head, ang, k, phase, L, sway, max(s, HEAD))
  const bx = b.x + head.x - fw.x * HEAD * L - h.x
  const by = b.y + head.y - fw.y * HEAD * L - h.y
  return s < HEAD ? vec4(head.x - fw.x * s * L, head.y - fw.y * s * L, h.z, h.w) : vec4(bx, by, b.z, b.w)
}
// How far across the strip a koi is drawn on reaches, in lengths: its fins and their glow.
const envelope = (s: number, bf: number) => {
  const ps = (s - 0.3) / 0.14
  return (0.19 + 0.15 * exp(-ps * ps) + 0.11 * smoothstep(0.7, 0.95, s)) * (1 + 0.35 * bf)
}
// The strip runs from a little ahead of the head to a little past the tail, and reaches past
// the envelope by a margin; the koi's halo and its shadow fade out before the strip's edges,
// so neither ends in a hard line however bright the koi glows.
const STRIP0 = -0.16
const STRIP1 = 1.2
const stripMargin = (shadow: number, depth: number) => (shadow > 0.5 ? 4.5 + 6 * (1 - depth) : 6 + 4 * depth * depth)
const stripFade = (s: number, av: number, hw: number) =>
  (1 - smoothstep(hw - 7, hw - 1, av)) * smoothstep(STRIP0, STRIP0 + 0.06, s) * (1 - smoothstep(STRIP1 - 0.06, STRIP1, s))

// ---- food and rings -----------------------------------------------------------------------

// 32 pellets at most, 8 a press. Each floats on its own: the water drifts it, a koi swimming by
// shoves it aside, a hungry mouth draws it in, a splash pushes it out.
const PELLET_LIFE = 40
const PELLETS = 32
const PER_PRESS = 8
const pelletFade = (a: number) => 1 - smoothstep(PELLET_LIFE - 10, PELLET_LIFE, a)

// A ring spreads from where the food lands (kind 1) or where a koi bites (kind 2 and up).
// One bold ring a press, gone within a second.
const ringRadius = (kind: number, a: number) =>
  kind < 1.5 ? 6 + 95 * (1 - exp(-a * 2.6)) : 3 + 36 * (1 - exp(-a * 3.5))
const ringWidth = (kind: number, a: number) => (kind < 1.5 ? 5 + 4 * a : 3.5 + 2 * a)
const ringLife = (kind: number) => (kind < 1.5 ? 1.1 : 0.8)
const ringAmp = (kind: number, a: number) => {
  const f = 1 - a / ringLife(kind)
  return (kind < 1.5 ? 1 : 0.55) * f * f
}

// ---- the pond -----------------------------------------------------------------------------

const moonPos = () => vec2(size.x * 0.8, size.y * 0.76)
const NEON_GREEN = vec3(0.3, 1, 0.5)

// Lily pads: a corner or edge of the window (fractions) and points from it; then the radius,
// the notch's direction, a flower on it (1 a lotus, 2 a bud), and a shade.
const PADS = [
  vec4(0.22, 1, 0, -150),
  vec4(0.22, 1, 72, -198),
  vec4(0.22, 1, -58, -214),
  vec4(1, 0.46, -50, 18),
  vec4(1, 0.46, -146, -44),
  vec4(0.3, 0, 0, 28),
]
const PADR = [
  vec4(46, 2.3, 1, 0),
  vec4(31, -0.7, 0, 0.3),
  vec4(24, 0.9, 0, 0.6),
  vec4(54, 3.5, 2, 0.2),
  vec4(33, 1.3, 0, 0.5),
  vec4(40, -1.5, 0, 0.1),
]
const padPos = (i: number) => vec2(PADS[i]!.x * size.x + PADS[i]!.z, PADS[i]!.y * size.y + PADS[i]!.w)
// Rocks round the pond's edge: where, as the pads; then the radius, how long they are, which
// way, and a seed.
const ROCKS = [
  vec4(1, 1, -36, -26),
  vec4(1, 1, -128, -8),
  vec4(1, 1, -6, -118),
  vec4(0, 0, 44, 30),
  vec4(0, 0, 150, 6),
  vec4(1, 0, -62, 34),
  vec4(1, 0, -156, 10),
]
const ROCKR = [
  vec4(72, 0.78, 0.6, 1),
  vec4(44, 0.72, 0.2, 2),
  vec4(48, 0.8, 1.3, 3),
  vec4(80, 0.75, 0.4, 4),
  vec4(46, 0.7, -0.3, 5),
  vec4(56, 0.74, -0.5, 6),
  vec4(34, 0.78, 0.9, 7),
]
const rockPos = (i: number) => vec2(ROCKS[i]!.x * size.x + ROCKS[i]!.z, ROCKS[i]!.y * size.y + ROCKS[i]!.w)
// Water plants glowing under the black light, in clumps round the edge: a corner or edge of the
// window (fractions), which way the clump leans, its blades' length; then points from that
// corner, and its colour (0 green, 1 teal, 2 pink).
const GRASS = [
  vec4(0, 0, 0.7, 120),
  vec4(1, 1, 3.75, 110),
  vec4(0, 1, -0.55, 95),
  vec4(1, 0, 2.3, 105),
  vec4(0.5, 0, 1.45, 80),
]
const GRASSO = [vec4(96, 12, 0, 0), vec4(-176, -14, 1, 0), vec4(10, -60, 0, 0), vec4(-104, 8, 2, 0), vec4(140, -6, 1, 0)]
const lotusPos = () => vec2(padPos(0) + vec2(6, 4))
const LOTUS_R = 21

// Fireflies wander slowly round a home each, breathing light over 3 to 6 seconds.
const fireflyAt = (i: number, n: number) => {
  const hx = fract(0.3 + i * 0.7548777) * size.x
  const hy = fract(0.6 + i * 0.5698403) * size.y
  const w1 = 0.05 + 0.04 * fract(i * 0.381966)
  const w2 = 0.04 + 0.05 * fract(i * 0.618034 + 0.2)
  const ax = 60 + 50 * fract(i * 0.31)
  const ay = 40 + 40 * fract(i * 0.77)
  const T = 3 + 3 * fract(i * 0.4142)
  const b = 0.5 + 0.5 * sin((n * TAU) / T + i * 2.4)
  return vec3(
    hx + ax * sin(n * w1 + i * 2.1) + 6 * sin(n * 0.7 + i),
    hy + ay * sin(n * w2 + i * 1.3) + 6 * cos(n * 0.53 + i * 1.7),
    b * b * b,
  )
}
// Cherry petals float across, each in its own cycle of 80 to 120 seconds.
const petalAt = (i: number, n: number) => {
  const T = 80 + 40 * fract(i * 0.618034)
  const c = n / T + fract(i * 0.7548777)
  const f = fract(c)
  const m = floor(c) + i * 3
  const run = (0.7 + 0.4 * fract(i * 0.414)) * f * T
  const sx = fract(0.17 + m * 0.7548777) * size.x + 5 * run + 6 * sin(f * T * 0.21 + i)
  const sy = fract(0.71 + m * 0.5698403) * size.y - 1.4 * run + 6 * cos(f * T * 0.17 + i * 2)
  const ang = i * 2.4 + f * T * 0.12 * (fract(i * 0.29) - 0.5)
  return vec4(sx, sy, ang, smoothstep(0, 0.06, f) * (1 - smoothstep(0.92, 1, f)))
}

// ---- the koi's state: a texel a koi in each of three rows ---------------------------------

// Row 0: where it is, which way it swims, how fast. Row 1: its tail's phase (0 to 2), seconds since
// it last ate, the pellet it ate this frame (its slot plus 1), how much it bends. Row 2: how
// deep it swims, how much it shows, how fast it turns, and 1 once set.
const koi: Buffer = buffer({ size: [8, 3], float: 32, filter: 'nearest' }, p => {
  const i = p.cell.x
  const L = koiLen(i)
  let k0 = koi.at(vec2(i, 0))
  let k1 = koi.at(vec2(i, 1))
  let k2 = koi.at(vec2(i, 2))
  if (first || k2.w < 0.5) {
    const st = START[i]!
    k0 = vec4(st.x * size.x, st.y * size.y, st.z, 22)
    k1 = vec4(startPhase(i), 99, 0, st.w / L)
    k2 = vec4(startDepth(i), i < 5.5 ? 1 : 0, 0, 1)
  } else {
    const t = tick()
    const n = now()
    let pos = vec2(k0.x, k0.y)
    let ang = k0.z
    let v = k0.w
    let phase = k1.x
    let since = k1.y
    let kap = k1.w
    let depth = k2.x
    let alpha = k2.y
    let omega = k2.z
    const dir = vec2(cos(ang), sin(ang))
    const left = vec2(-dir.y, dir.x)
    // it wanders, stays clear of the window's edges, and keeps apart from the others
    const wn = sin(n * 0.23 + i * 1.7) + 0.7 * sin(n * 0.137 + i * 4.1 + 1) + 0.5 * sin(n * 0.051 + i * 2.3)
    let want = vec2(dir + left * wn * 0.32)
    const mid = vec2(pos - dir * L * 0.35)
    const M = 70 + L * 0.6
    const edge = vec2(
      1 - smoothstep(-20, M, mid.x) - smoothstep(size.x - M, size.x + 20, mid.x),
      1 - smoothstep(-20, M, mid.y) - smoothstep(size.y - M, size.y + 20, mid.y),
    )
    let apart = vec2(0, 0)
    for (let j = 0; j < 8; j++) {
      if (abs(j - i) > 0.5) {
        const o0 = koi.at(vec2(j, 0))
        const oa = koi.at(vec2(j, 2)).y
        const omid = vec2(vec2(o0.x, o0.y) - vec2(cos(o0.z), sin(o0.z)) * koiLen(j) * 0.35)
        const d = vec2(mid - omid)
        const dist = length(d)
        const R = (L + koiLen(j)) * 0.5
        if (dist < R && dist > 0.01) {
          apart = vec2(apart + (d / dist) * (1 - dist / R) * oa)
        }
      }
    }
    // hungry again a while after it ate: then it goes for the nearest pellet it can see
    const hungry = since > fullFor(i)
    let best = 100000
    let target = pos
    let bestJ = -1
    if (hungry && alpha > 0.5) {
      for (let j = 0; j < PELLETS; j++) {
        const fd = food.at(vec2(j, 0))
        if (fd.w > 0.5 && ageOf(fd.z) < PELLET_LIFE - 4) {
          const pp = vec2(fd.x, fd.y)
          const d = length(vec2(pp - pos))
          if (d < best) {
            best = d
            target = pp
            bestJ = j
          }
        }
      }
    }
    const seek = best < 420
    if (seek) {
      want = vec2(want * 0.2 + normalize(vec2(target - pos + vec2(0.0001, 0))) * 3 + edge * 0.4 + apart * 0.3)
    } else {
      want = vec2(want + edge * 2.6 + apart * 1.4)
    }
    const cruise = mix(18, 30, fract(i * 0.71 + 0.13)) * (0.85 + 0.2 * sin(n * 0.09 + i * 2))
    const vt = seek ? mix(24, 74, smoothstep(12, 150, best)) : hungry ? cruise : cruise * 0.72
    const diff = wrapAngle(atan(want.y, want.x) - ang)
    const wmax = seek ? 2.6 : 0.95
    omega = mix(omega, clamp(diff * 2, -wmax, wmax), 1 - exp(-t * 5))
    ang = wrapAngle(ang + omega * t)
    v = mix(v, vt, 1 - exp(-t * (vt > v ? 2 : 0.8)))
    pos = vec2(pos + vec2(cos(ang), sin(ang)) * v * t)
    pos = vec2(clamp(pos, vec2(-80, -80), vec2(size + 80)))
    kap = mix(kap, clamp(omega / max(v, 8), -1.6 / L, 1.6 / L), 1 - exp(-t * 3))
    // wrapped at 2, not 1: the fins beat at half the tail's pace, and a wrap at 1 would snap them
    phase = mod(phase + t * (0.45 + v / 34), 2)
    const rest = 0.3 + 0.32 * (0.5 + 0.5 * sin(n * 0.043 + i * 2.4))
    depth = mix(depth, seek ? 0.04 : hungry ? rest : 0.12, 1 - exp(-t * 0.7))
    alpha = i < activeCount() - 0.5 ? min(alpha + t * 0.6, 1) : max(alpha - t * 0.6, 0)
    since = min(since + t, 99)
    let ate = 0
    if (seek && length(vec2(target - pos)) < 7 + L * 0.05) {
      ate = bestJ + 1
      since = 0
    }
    k0 = vec4(pos.x, pos.y, ang, v)
    k1 = vec4(phase, since, ate, kap)
    k2 = vec4(depth, alpha, omega, 1)
  }
  return p.cell.y < 0.5 ? k0 : p.cell.y < 1.5 ? k1 : k2
})

// ---- rings: 16 slots and a counter ---------------------------------------------------------

// Each: where, when it began, its kind (1 food landing, 2 and up a bite: 2 + the koi / 16).
// A press on the bare water spreads a ring, unless another began near it just before.
const rings: Buffer = buffer({ size: [17, 1], float: 32, filter: 'nearest' }, p => {
  const j = p.cell.x
  const n = now()
  const counter = first ? 0 : rings.at(vec2(16, 0)).x
  let mine = first ? vec4(0, 0, 0, 0) : rings.at(vec2(j, 0))
  let r = 0
  for (const ptr of pointers) {
    if (ptr.down > 0.5 && ptr.age <= 0 && ptr.over < 0.5) {
      let near = 0
      for (let k = 0; k < 16; k++) {
        const rk = rings.at(vec2(k, 0))
        if (rk.w > 0.5 && rk.w < 1.5 && ageOf(rk.z) < 0.35 && length(vec2(vec2(rk.x, rk.y) - ptr.at)) < 160) {
          near = 1
        }
      }
      if (near < 0.5) {
        if (abs(mod(counter + r, 16) - j) < 0.5) {
          mine = vec4(ptr.at.x, ptr.at.y, n, 1)
        }
        r += 1
      }
    }
  }
  for (let i = 0; i < 8; i++) {
    if (koi.at(vec2(i, 1)).z > 0.5) {
      const k0 = koi.at(vec2(i, 0))
      if (abs(mod(counter + r, 16) - j) < 0.5) {
        mine = vec4(k0.x, k0.y, n, 2 + i / 16)
      }
      r += 1
    }
  }
  return j > 15.5 ? vec4(mod(counter + r, 16), 0, 0, 0) : mine
})

// ---- food: 32 pellets and a counter -------------------------------------------------------

// Row 0: where each pellet is, when it landed, and 1 while it floats; row 1: how fast it moves.
// A press scatters eight round it; a pellet goes when a koi eats it, or after PELLET_LIFE
// seconds. The counter, at (32, 0), is where the next press's pellets go.
const food: Buffer = buffer({ size: [33, 2], float: 32, filter: 'nearest' }, p => {
  const j = p.cell.x
  const n = now()
  const t = tick()
  const counter = first ? 0 : food.at(vec2(32, 0)).x
  let presses = 0
  for (const ptr of pointers) {
    if (ptr.down > 0.5 && ptr.age <= 0 && ptr.over < 0.5) {
      presses += 1
    }
  }
  if (j > 31.5) {
    return vec4(p.cell.y < 0.5 ? mod(counter + presses * PER_PRESS, PELLETS) : 0, 0, 0, 0)
  }
  let fd = first ? vec4(0, 0, 0, 0) : food.at(vec2(j, 0))
  let fv = first ? vec4(0, 0, 0, 0) : food.at(vec2(j, 1))
  if (fd.w > 0.5 && ageOf(fd.z) > PELLET_LIFE) {
    fd = vec4(fd.x, fd.y, fd.z, 0)
  }
  for (let i = 0; i < 8; i++) {
    if (abs(koi.at(vec2(i, 1)).z - j - 1) < 0.5) {
      fd = vec4(fd.x, fd.y, fd.z, 0)
    }
  }
  if (fd.w > 0.5) {
    let pp = vec2(fd.x, fd.y)
    let v = vec2(vec2(fv.x, fv.y) * exp(-t * 1.4))
    for (let i = 0; i < 8; i++) {
      const k0 = koi.at(vec2(i, 0))
      if (koi.at(vec2(i, 2)).y > 0.3) {
        const L = koiLen(i)
        const dir = vec2(cos(k0.z), sin(k0.z))
        // a koi swimming by shoves the pellets aside and drags them a little along
        const tl = vec2(vec2(k0.x, k0.y) - dir * L * 0.8)
        const u = clamp(dot(vec2(pp - tl), dir) / (L * 0.8), 0, 1)
        const dd = vec2(pp - tl - dir * L * 0.8 * u)
        const d = length(dd)
        const reach = L * mix(0.05, 0.12, smoothstep(0, 0.6, u)) + 9
        if (d < reach && d > 0.01) {
          const f = 1 - d / reach
          v = vec2(v + ((dd / d) * (30 + 1.6 * k0.w) * 4 + dir * k0.w * 1.6) * f * f * t)
        }
        // a hungry mouth draws in the pellets just in front of it
        if (koi.at(vec2(i, 1)).y > fullFor(i)) {
          const m = vec2(vec2(k0.x, k0.y) + dir * 3 - pp)
          const dm = length(m)
          if (dm < 26 && dm > 0.01) {
            v = vec2(v + (m / dm) * (1 - dm / 26) * 170 * t)
          }
        }
      }
    }
    // pellets keep a little apart
    for (let k = 0; k < PELLETS; k++) {
      const ok = food.at(vec2(k, 0))
      const dd = vec2(pp - vec2(ok.x, ok.y))
      const d = length(dd)
      if (abs(k - j) > 0.5 && ok.w > 0.5 && d < 6 && d > 0.01) {
        v = vec2(v + (dd / d) * (6 - d) * 26 * t)
      }
    }
    // a splash pushes the pellets already floating outward as it spreads
    for (let r = 0; r < 16; r++) {
      const rd = rings.at(vec2(r, 0))
      const ar = ageOf(rd.z)
      if (rd.w > 0.5 && rd.w < 1.5 && ar < 0.7) {
        const dd = vec2(pp - vec2(rd.x, rd.y))
        const d = length(dd)
        const x = (d - ringRadius(1, ar)) / 14
        if (d > 0.01) {
          v = vec2(v + (dd / d) * exp(-x * x) * 220 * (1 - ar / 0.7) * t)
        }
      }
    }
    // the water's slow drift; the window's edges turn them back
    const drift = vec2(1.2 * sin(pp.y * 0.006 + n * 0.05), 1.2 * cos(pp.x * 0.005 - n * 0.04))
    pp = vec2(pp + (v + drift) * t)
    v = vec2(
      pp.x < 4 ? abs(v.x) : pp.x > size.x - 4 ? -abs(v.x) : v.x,
      pp.y < 4 ? abs(v.y) : pp.y > size.y - 4 ? -abs(v.y) : v.y,
    )
    pp = vec2(clamp(pp, vec2(2, 2), vec2(size - 2)))
    fd = vec4(pp.x, pp.y, fd.z, fd.w)
    fv = vec4(v.x, v.y, 0, 0)
  }
  // a press scatters its pellets round where it began, flung a little outward
  let q = 0
  for (const ptr of pointers) {
    if (ptr.down > 0.5 && ptr.age <= 0 && ptr.over < 0.5) {
      const m = mod(j - counter - q * PER_PRESS + 64, PELLETS)
      if (m < PER_PRESS - 0.5) {
        const ang = (m * TAU) / PER_PRESS + hash(vec2(n * 13.7 + q, m + 0.5)) * 1.2
        const out = vec2(cos(ang), sin(ang))
        const rad = 2 + 9 * hash(vec2(m + 2.5, n * 7.1 + q))
        const sp = 14 + 30 * hash(vec2(m * 3.1 + 0.7, n * 5.3 + q))
        fd = vec4(ptr.at.x + out.x * rad, ptr.at.y + out.y * rad, n, 1)
        fv = vec4(out.x * sp, out.y * sp, 0, 0)
      }
      q += 1
    }
  }
  return p.cell.y < 0.5 ? fd : fv
})

// ---- the rings' slopes, at half a texel a point --------------------------------------------

// x, y: the slope, to bend what is seen through the water; z: the height; w: the ring's light.
const ripple = buffer({ scale: 0.5, float: 16, filter: 'linear' })
const rippleDraw = shapes(
  { count: 4, instances: 16, cover: 0.5, draw: 'strip', into: ripple, blend: 'add', clear: true },
  (v, inst) => {
    const rd = rings.at(vec2(inst, 0))
    const a = ageOf(rd.z)
    const kind = rd.w
    if (kind < 0.5 || a > ringLife(kind)) {
      return { hide: true }
    }
    const R = ringRadius(kind, a)
    const w = ringWidth(kind, a)
    const reach = R + 3 * w
    const P = vec2(rd.x + (mod(v, 2) * 2 - 1) * reach, rd.y + (floor(v / 2) * 2 - 1) * reach)
    return { at: vec2((P / size) * 2 - 1), a: vec4(rd.x, rd.y, R, w), b: vec4(ringAmp(kind, a), 0, 0, 0) }
  },
  spot => {
    const d = vec2(spot.point - vec2(spot.a.x, spot.a.y))
    const r = length(d)
    const x = (r - spot.a.z) / spot.a.w
    const A = spot.b.x
    const e = exp(-x * x)
    const dh = (A * 1.6 * (1 - 2 * x * x) * e) / spot.a.w
    const g = r > 0.01 ? vec2((d / r) * dh) : vec2(0, 0)
    return vec4(g.x, g.y, A * 1.6 * x * e, A * exp(-x * x * 1.5))
  },
)

// ---- the koi, and their shadows, in a layer as sharp as the picture -----------------------

const patchOn = (col: vec3, pt: vec4, pcol: vec3, s: number, vh: number, k: number, fi: number, aa: number, L: number, w: number) => {
  if (pt.z <= 0) {
    return col
  }
  const q = vec2((s - pt.x) / pt.z, (vh - pt.y) / pt.w)
  const wob = 0.1 * sin(s * 47 + vh * 3.1 + fi * 1.7 + k * 2.3) + 0.06 * sin(s * 91 - vh * 5.3 + k)
  const d = (length(q) + wob - 1) * min(pt.z * L, pt.w * max(w, 1))
  return vec3(mix(col, pcol, 1 - smoothstep(-aa, aa, d)))
}

// Each koi's skeleton: where its head bone is and points (forward), where its pelvic fins' root
// is and the way the spine runs there, and where its tail starts and the way back up its chord.
const bones = buffer({ size: [8, 3], float: 32, filter: 'nearest' }, p => {
  const f = p.cell.x
  const k0 = koi.at(vec2(f, 0))
  const k1 = koi.at(vec2(f, 1))
  const L = koiLen(f)
  const bf = FISH[f]!.y
  const head = vec2(k0.x, k0.y)
  const sw = swayOf(k0.w)
  const h = spineAt(head, k0.z, k1.w, k1.x, L, sw, 0)
  const r = spineAt(head, k0.z, k1.w, k1.x, L, sw, 0.52 / mix(1, 1.12, bf))
  const tO = spineAt(head, k0.z, k1.w, k1.x, L, sw, mix(0.78, 0.66, bf))
  const tE = spineAt(head, k0.z, k1.w, k1.x, L, sw, 0.97)
  const tu = vec2(normalize(vec2(tO.x - tE.x, tO.y - tE.y)))
  return p.cell.y < 0.5 ? vec4(k0.x, k0.y, h.w, -h.z) : p.cell.y < 1.5 ? vec4(r.x, r.y, r.w, -r.z) : vec4(tO.x, tO.y, tu.x, tu.y)
})

// A koi seen from above: its body with its patches, a forked tail, fins like rounded paddles,
// fluorescent as under black light and glowing at the rims, brighter for a while after it
// eats; dimmer when it swims deep. `a` is where on it (along, across in points, which
// koi, 1 for its shadow), `b` its state.
const paintKoi = (spot: Spot) => {
  const s = spot.a.x
  const v = spot.a.y
  const f = floor(spot.a.z + 0.5)
  const phase = spot.b.x
  const since = spot.b.y
  const depth = spot.b.z
  const alpha = spot.b.w
  const L = koiLen(f)
  const fish = FISH[f]!
  const bf = fish.y
  // a deeper koi is a touch softer (and dimmer, below)
  const aa = 0.75 * spot.px + depth * depth * 1.5
  const bs = mix(1, 1.12, bf)
  const sb = s * bs
  const w = bodyHalf(sb) * L
  const av = abs(v)
  const dB = max(max(av - w, (sb - 0.86) * L), -s * L)
  const st0 = mix(0.78, 0.66, bf)
  const spread = mix(0.16, 0.22, bf) * L
  // the tail: a fan that pivots as one piece where the body ends, measured in its own straight
  // frame (from where it starts, along the chord to its tip), so its edges stay smooth
  const pt = vec2(spot.point + vec2(0.8, 0.6) * (spot.a.w > 0.5 ? 6 + 16 * (1 - depth) : 0))
  const bt = bones.at(vec2(f, 2))
  const tu = vec2(bt.z, bt.w)
  const tq = vec2(pt - vec2(bt.x, bt.y))
  const sT = st0 - dot(tq, tu) / L
  const vT = dot(tq, vec2(-tu.y, tu.x))
  const avT = abs(vT)
  const wt = mix(0.032 * L, spread, smoothstep(st0, 0.97, sT))
  const notch = mix(0.925, 0.89, bf)
  const tEnd = notch + (0.985 - notch) * pow(clamp(avT / spread, 0, 1), 1.5) + bf * 0.015 * sin((avT / L) * 40 + phase * TAU)
  const dT = max(max(avT - wt, (sT - tEnd) * L), (st0 - sT) * L)
  if (spot.a.w > 0.5) {
    const soft = 2.5 + 6 * (1 - depth)
    const fade = stripFade(s, av, envelope(s, bf) * L + stripMargin(1, depth))
    return vec4(0, 0, 0, 0.4 * (1 - smoothstep(-soft, soft, min(dB, dT + 3))) * alpha * fade)
  }
  const body = 1 - smoothstep(-aa, aa, dB)
  const tail = 1 - smoothstep(-aa, aa, dT)
  // pectoral fins: from just behind the head, narrow at the root, swept back, beating slowly;
  // long and ruffled on a butterfly koi
  const flap = (0.22 + 0.1 * bf) * sin(TAU * phase * 0.5 + 1.3)
  // measured on the head bone, so they turn with the head and never bend with the body
  const bh = bones.at(vec2(f, 0))
  const qh = vec2(pt - vec2(bh.x, bh.y))
  const qf = vec2(-dot(qh, vec2(bh.z, bh.w)) - (0.2 / bs) * L, abs(dot(qh, vec2(-bh.w, bh.z))) - bodyHalf(0.2) * L * 0.55)
  const th = 0.95 + flap
  const fx = vec2(dot(qf, vec2(cos(th), sin(th))), dot(qf, vec2(-sin(th), cos(th))))
  const lf = mix(0.2, 0.32, bf) * L
  const nar = 0.5 + 0.5 * smoothstep(0, 0.6, fx.x / lf)
  const ruf = 1 + bf * 0.06 * sin(atan(fx.y, fx.x) * 14 + phase * TAU)
  const dP = (length(vec2((fx.x - 0.52 * lf) / (0.52 * lf * ruf), fx.y / (0.3 * lf * nar))) - 1) * 0.3 * lf * nar
  const pect = 1 - smoothstep(-aa, aa, dP)
  // pelvic fins: the same, small, halfway down, rigid in the frame of the spine at their root
  const br = bones.at(vec2(f, 1))
  const qr = vec2(pt - vec2(br.x, br.y))
  const qv = vec2(-dot(qr, vec2(br.z, br.w)), abs(dot(qr, vec2(-br.w, br.z))) - bodyHalf(0.52) * L * 0.55)
  const tv = 0.75 + flap * 0.5
  const vx = vec2(dot(qv, vec2(cos(tv), sin(tv))), dot(qv, vec2(-sin(tv), cos(tv))))
  const lv = mix(0.11, 0.16, bf) * L
  const narV = 0.5 + 0.5 * smoothstep(0, 0.6, vx.x / lv)
  const dV = (length(vec2((vx.x - 0.52 * lv) / (0.52 * lv), vx.y / (0.3 * lv * narV))) - 1) * 0.3 * lv * narV
  const pelv = 1 - smoothstep(-aa, aa, dV)
  // the body's colours, its patches with wobbly edges, the asagi's net, a faint net of scales
  const pc = PCOL[f]!
  const base = palette(pc.x)
  let col = base
  const vh = clamp(v / max(w, 0.5), -1.4, 1.4)
  col = patchOn(col, PATCH0[f]!, palette(pc.y), sb, vh, 0, f, aa, L, w)
  col = patchOn(col, PATCH1[f]!, palette(pc.z), sb, vh, 1, f, aa, L, w)
  col = patchOn(col, PATCH2[f]!, palette(pc.w), sb, vh, 2, f, aa, L, w)
  if (pc.x > 5.5 && pc.x < 6.5) {
    const gx = (s * L) / 5.5
    const gy = v / 4.5
    const net = min(abs(fract(gx + gy) - 0.5), abs(fract(gx - gy) - 0.5))
    const nq = spot.px / 5.5
    const on = (1 - smoothstep(0.05 - 0.5 * nq, 0.12 + 0.5 * nq, net)) * (1 - smoothstep(0.3, 0.5, nq)) * (1 - smoothstep(0.6, 0.8, abs(vh))) * step(0.12, s)
    col = vec3(mix(col, vec3(col * 1.35 + 0.05), on))
  }
  const sgx = (s * L) / 3.6
  const sgy = v / 3.2
  const scl = min(abs(fract(sgx + sgy) - 0.5), abs(fract(sgx - sgy) - 0.5))
  const sq = spot.px / 3.6
  col = vec3(col * (1 + (0.05 + 0.1 * fish.z) * (smoothstep(0.08 - 0.5 * sq, 0.22 + 0.5 * sq, scl) - 0.5) * (1 - smoothstep(0.25, 0.45, sq)) * step(0.14, sb) * (1 - smoothstep(0.7, 0.8, sb)) * (1 - smoothstep(0.6, 0.9, depth))))
  // round across, with a sheen along the back (stronger on a metallic koi), a dorsal line, eyes
  const rr = clamp(av / max(w, 0.5), 0, 1)
  const shade = 0.7 + 0.3 * sqrt(1 - rr * rr)
  const rv0 = v / max(w * 0.3, 0.5)
  col = vec3(col * shade + col * (0.06 + 0.28 * fish.z) * exp(-rv0 * rv0))
  col = vec3(col * (1 - 0.18 * (1 - smoothstep(0.01 * L, 0.018 * L, av)) * step(0.3, sb) * step(sb, 0.62)))
  const de = length(vec2((sb - 0.08) * L, av - 0.68 * bodyHalf(0.085) * L)) - 0.011 * L
  col = vec3(mix(col, vec3(col * 0.25), (1 - smoothstep(-aa, aa, de)) * 0.85))
  // the fins: translucent, in the koi's glow colour, with fine rays
  const rim = rimColor(fish.w)
  const finCol = vec3(mix(rim, base, 0.25))
  const rq = pect > pelv ? fx : vx
  const rays = 0.78 + 0.22 * sin(atan(rq.y, max(rq.x, 0.5)) * 26)
  const tailRays = 0.8 + 0.2 * sin((vT / max(wt, 1)) * 9)
  const finA = max(max(pect, pelv) * mix(0.5, 0.58, bf), tail * mix(0.55, 0.62, bf))
  const finRgb = vec3(finCol * 0.85 * (tail > max(pect, pelv) ? tailRays : rays))
  const a = body + finA * (1 - body)
  let rgb = vec3(col * body + finRgb * finA * (1 - body))
  // deeper, it dims and sinks into the dark blue
  rgb = vec3(rgb * mix(1, 0.62, depth))
  rgb = vec3(mix(rgb, vec3(vec3(0.02, 0.04, 0.12) * a), depth * 0.35))
  // the glow: the fins' rims, a halo round the koi, its edge lit, brighter for a while after it eats
  const glow = (1 + 1.6 * exp(-since / 1.6)) * (1 - 0.45 * depth)
  const finRim = max(max(pect * smoothstep(-2.5, 0, dP), pelv * smoothstep(-2, 0, dV)), tail * smoothstep(-3, 0, dT))
  const dAll = min(min(dB, dT), min(dP, dV))
  const halo = exp(-max(dAll, 0) / (0.035 * L)) * smoothstep(-aa, aa, dAll) * stripFade(s, av, envelope(s, bf) * L + stripMargin(0, depth))
  rgb = vec3(rgb + rim * glow * (0.85 * finRim * (1 - body) + 0.2 * halo) + col * glow * 0.22 * body * smoothstep(-3, 0, dB))
  return vec4(rgb.x * alpha, rgb.y * alpha, rgb.z * alpha, a * alpha)
}

// Each koi is a strip along its spine, SEGS segments long, wide enough for its fins and
// glow; its shadow is the same strip, offset and soft. Shadows first (instances 0 to 7).
const SEGS = 28
const fishLayer = buffer({ filter: 'linear' })
const fishDraw = shapes(
  { count: 2 * (SEGS + 1), instances: 16, cover: 0.25, draw: 'strip', into: fishLayer, blend: 'over', clear: true },
  (v, inst) => {
    const f = mod(inst, 8)
    const shadow = inst < 7.5 ? 1 : 0
    const k0 = koi.at(vec2(f, 0))
    const k1 = koi.at(vec2(f, 1))
    const k2 = koi.at(vec2(f, 2))
    if (k2.y < 0.004) {
      return { hide: true }
    }
    const L = koiLen(f)
    const s = mix(STRIP0, STRIP1, floor(v / 2) / SEGS)
    const sp = spineAt(vec2(k0.x, k0.y), k0.z, k1.w, k1.x, L, swayOf(k0.w), s)
    const depth = k2.x
    const hw = envelope(s, FISH[f]!.y) * L + stripMargin(shadow, depth)
    const across = (mod(v, 2) * 2 - 1) * hw
    const lift = shadow * (6 + 16 * (1 - depth))
    // across: along the head bone's normal over the bone; behind it along the spine's unwaved
    // normal, which turns only as the koi turns, so the strip never folds however the tail
    // swings. Fins and tail are measured in their own rigid frames in paintKoi
    const ta = k0.z - k1.w * max(s, 0) * L
    const nx = s < HEAD ? sp.z : -sin(ta)
    const ny = s < HEAD ? sp.w : cos(ta)
    const x = sp.x + nx * across - 0.8 * lift
    const y = sp.y + ny * across - 0.6 * lift
    return { at: vec2((x / size.x) * 2 - 1, (y / size.y) * 2 - 1), a: vec4(s, across, f, shadow), b: vec4(k1.x, k1.y, depth, k2.y) }
  },
  spot => paintKoi(spot),
)

// ---- the wake: the koi's glow, left behind them and fading --------------------------------

const wake: Buffer = buffer({ scale: 0.25, float: 16, filter: 'linear' }, p => {
  const t = tick()
  let acc = first ? vec3(0, 0, 0) : vec3(vec3(wake.sample(p.uv).rgb) * exp(-t / 1.4))
  for (let f = 0; f < 8; f++) {
    const k0 = koi.at(vec2(f, 0))
    const L = koiLen(f)
    const dir = vec2(cos(k0.z), sin(k0.z))
    const q = vec2(p.point - vec2(k0.x, k0.y) + dir * L * 0.5)
    const k2 = koi.at(vec2(f, 2))
    if (dot(q, q) < L * L && k2.y > 0.01) {
      const cx = dot(q, dir) / (L * 0.6)
      const cy = dot(q, vec2(-dir.y, dir.x)) / (L * 0.26)
      const strength = k2.y * (0.25 + k0.w / 60) * (1 + 2.5 * exp(-koi.at(vec2(f, 1)).y / 1.6)) * (1 - 0.5 * k2.x)
      acc = vec3(acc + rimColor(FISH[f]!.w) * exp(-(cx * cx * 2.2 + cy * cy * 4)) * strength * t * 0.12)
    }
  }
  return vec4(acc.x, acc.y, acc.z, 1)
})

// ---- each koi's spine at six places, and how wide its light is there ----------------------

const spine = buffer({ size: [8, 6], float: 32, filter: 'nearest' }, p => {
  const f = p.cell.x
  const sj = p.cell.y * 0.19
  const k0 = koi.at(vec2(f, 0))
  const k1 = koi.at(vec2(f, 1))
  const L = koiLen(f)
  const bf = FISH[f]!.y
  const st0 = mix(0.78, 0.66, bf)
  const sp = spineAt(vec2(k0.x, k0.y), k0.z, k1.w, k1.x, L, swayOf(k0.w), sj)
  const fan = mix(0.032, mix(0.16, 0.22, bf), smoothstep(st0, 0.97, sj)) * step(st0, sj)
  const w = p.cell.y < 0.5 ? 0 : max(bodyHalf(sj * mix(1, 1.12, bf)), 0.45 * fan) * L
  return vec4(sp.x, sp.y, w, 0)
})

// ---- each koi's light on the water round it, in its shape, under it -------------------------

const glowLayer = buffer({ scale: 0.125, float: 16, filter: 'linear' }, p => {
  let acc = vec3(0, 0, 0)
  for (let f = 0; f < 8; f++) {
    const k2 = koi.at(vec2(f, 2))
    const L = koiLen(f)
    const mid = spine.at(vec2(f, 2))
    const reach = 0.62 * L + 80
    const q = vec2(p.point - vec2(mid.x, mid.y))
    if (dot(q, q) < reach * reach && k2.y > 0.01) {
      // the distance to a chain of capsules along the spine, and where along it is nearest
      let d = 1000
      let sn = 0
      for (let j = 1; j < 6; j++) {
        const a = spine.at(vec2(f, j - 1))
        const b = spine.at(vec2(f, j))
        const ab = vec2(b.x - a.x, b.y - a.y)
        const ap = vec2(p.point - vec2(a.x, a.y))
        const t = clamp(dot(ap, ab) / max(dot(ab, ab), 0.001), 0, 1)
        const dj = length(vec2(ap - ab * t)) - mix(a.z, b.z, t)
        if (dj < d) {
          d = dj
          sn = (j - 1 + t) * 0.19
        }
      }
      const x = max(d, 0)
      // brightest round the body, fainter toward the tail, so the light sits where the koi is
      const lit = 1 - 0.6 * smoothstep(0.45, 0.95, sn)
      const shape = lit * (0.65 * exp((-x * x) / 200) + 0.35 * exp((-x * x) / 1000)) * (1 - smoothstep(reach - 40, reach, length(q)))
      const k = k2.y * (1 - 0.6 * k2.x) * (1 + 1.5 * exp(-koi.at(vec2(f, 1)).y / 1.6))
      acc = vec3(acc + glowColor(f) * shape * k)
    }
  }
  return vec4(acc.x, acc.y, acc.z, 1)
})

// ---- the bed, once ---------------------------------------------------------------------------

// Dark water, lighter toward the moon, with deeper pools, a few faint pebbles (some glowing
// under the black light) and clumps of glowing water plants.
const waterAt = (P: vec2) => {
  const Dn = sqrt((size.x * size.x + size.y * size.y) * 0.5)
  const t = length(vec2(P - moonPos())) / (0.75 * Dn)
  const c0 = vec3(0.043, 0.075, 0.204)
  const c1 = vec3(0.024, 0.043, 0.129)
  const c2 = vec3(0.012, 0.024, 0.078)
  const c3 = vec3(0.008, 0.012, 0.047)
  if (t < 0.35) {
    return vec3(mix(c0, c1, t / 0.35))
  }
  if (t < 0.7) {
    return vec3(mix(c1, c2, (t - 0.35) / 0.35))
  }
  return vec3(mix(c2, c3, clamp((t - 0.7) / 0.3, 0, 1)))
}
const DEEP = [vec3(0.18, 0.62, 0.22), vec3(0.55, 0.3, 0.28), vec3(0.93, 0.16, 0.18)]
const bed = buffer({ scale: 0.5, filter: 'linear', once: true }, p => {
  const P = p.point
  let c = waterAt(P)
  const Dn = sqrt((size.x * size.x + size.y * size.y) * 0.5)
  for (let k = 0; k < 3; k++) {
    const dd = length(vec2(P.x - DEEP[k]!.x * size.x, P.y - DEEP[k]!.y * size.y)) / (DEEP[k]!.z * Dn)
    c = vec3(c * (1 - 0.45 * max(0, 1 - dd)))
  }
  // pebbles, in a tile of 384 points laid from the top-left corner, as the still scene has them
  const Q = vec2(P.x, size.y - P.y)
  const g = vec2(floor(Q / 32))
  for (let k = 0; k < 9; k++) {
    const cell = vec2(g.x + mod(k, 3) - 1, g.y + floor(k / 3) - 1)
    const wc = vec2(mod(cell, 12) + 0.37)
    if (hash(wc) >= 0.52) {
      const cx = (cell.x + 0.5 + (hash(vec2(wc + vec2(0, 17))) - 0.5) * 0.5) * 32
      const cy = (cell.y + 0.5 + (hash(vec2(wc + vec2(0, 34))) - 0.5) * 0.5) * 32
      const rx = mix(4, 14, hash(vec2(wc + vec2(0, 51))))
      const ry = rx * mix(0.6, 0.95, hash(vec2(wc + vec2(0, 68))))
      const q = vec2((Q.x - cx) / rx, (Q.y - cy) / ry)
      const cov = 1 - smoothstep(-p.px, p.px, (length(q) - 1) * ry)
      const tg = clamp(length(vec2(q * 0.5 + 0.5 - vec2(0.68, 0.3))) / 0.75, 0, 1)
      const pcol = vec3(mix(vec3(0.7, 0.78, 0.92), vec3(0.3, 0.36, 0.48), tg))
      c = vec3(mix(c, pcol, cov * mix(0.012, 0.035, hash(vec2(wc + vec2(0, 85))))))
      // a few glow faintly under the black light, as aquarium gravel
      const uvg = hash(vec2(wc + vec2(0, 102)))
      if (uvg > 0.8) {
        const g3 = uvg > 0.93 ? vec3(0.62, 0.4, 1) : uvg > 0.87 ? vec3(0.25, 0.85, 1) : vec3(0.3, 0.45, 1)
        c = vec3(c + g3 * cov * 0.045 * (0.6 + 0.4 * (1 - tg)))
      }
    }
  }
  // water plants glowing under the black light, in clumps round the edge, softened by the water
  for (let k = 0; k < 5; k++) {
    const gc = GRASS[k]!
    const go = GRASSO[k]!
    const root = vec2(gc.x * size.x + go.x, gc.y * size.y + go.y)
    const tint = go.z < 0.5 ? NEON_GREEN : go.z < 1.5 ? vec3(0.15, 0.95, 0.85) : vec3(1, 0.3, 0.62)
    for (let m = 0; m < 7; m++) {
      const a = gc.z + (m - 3) * 0.21 + 0.08 * sin(m * 2.7 + gc.w)
      const len = gc.w * (0.65 + 0.35 * fract(m * 0.618 + gc.w * 0.01))
      const bend = 0.22 * sin(m * 1.9 + gc.w * 0.1)
      const q = rot(vec2(P - root), -a)
      const t = clamp(q.x / len, 0, 1)
      const y0 = bend * t * t * len
      const dEnd = length(vec2(q.x - len, q.y - bend * len))
      const d = q.x < 0 ? length(q) : q.x > len ? dEnd : abs(q.y - y0) / sqrt(1 + 4 * bend * bend * t * t)
      const wid = mix(3.2, 0.5, t)
      const cov = 1 - smoothstep(wid - p.px, wid + p.px, d)
      const vein = 1 - smoothstep(0, wid * 0.5, d)
      c = vec3(mix(c, vec3(tint * (0.2 + 0.12 * t) + tint * 0.14 * vein), cov * 0.9))
      c = vec3(c + tint * 0.05 * exp(-max(d - wid, 0) / 7) * (1 - cov))
    }
  }
  return vec4(c.x, c.y, c.z, 1)
})

// ---- the surface, once: rocks, lily pads, the lotus and a bud ------------------------------

const lotus = (q: vec2, rf: number, pxT: number) => {
  const an = atan(q.y, q.x)
  let acc = vec4(0, 0, 0, 0)
  for (let ring = 0; ring < 2; ring++) {
    const off = 0.2 + ring * (PI / 8)
    const len = rf * (1 - 0.32 * ring)
    const wid = 0.42 - 0.06 * ring
    const k = floor((an - off) / (TAU / 8) + 0.5)
    const pq = rot(q, -(off + (k * TAU) / 8))
    const x = pq.x / len
    const hw = wid * sin(PI * clamp(x, 0, 1)) * (1 - 0.25 * x) * len
    const cov = (1 - smoothstep(-pxT, pxT, abs(pq.y) - hw)) * step(0, pq.x) * (1 - step(len, pq.x))
    let c = vec3(mix(vec3(0.75, 0.22, 0.62), vec3(1, 0.18, 0.6), smoothstep(0.3, 1, x)))
    c = vec3(mix(c, vec3(1, 0.55, 0.85), 0.35 * ring))
    c = vec3(c + vec3(1, 0.45, 0.85) * (1 - smoothstep(0, 1.6, hw - abs(pq.y))) * 0.7)
    acc = over(acc, vec4(c.x * 0.86 * cov, c.y * 0.86 * cov, c.z * 0.86 * cov, cov))
  }
  const mid = 1 - smoothstep(rf * 0.17 - pxT, rf * 0.17 + pxT, length(q))
  return over(acc, vec4(mid, 0.88 * mid, 0.3 * mid, mid))
}
const bud = (q: vec2, pxT: number) => {
  const b = vec2(rot(q, -0.7) / 9)
  const e = length(vec2(b.x, b.y * 1.7 * (1 + 0.45 * b.x))) - 1
  const cov = 1 - smoothstep(-pxT / 9, pxT / 9, e)
  const c = vec3(mix(vec3(0.1, 0.45, 0.22), vec3(1, 0.25, 0.65), smoothstep(-0.6, 0.5, b.x)))
  return vec4(c.x * 0.85 * cov, c.y * 0.85 * cov, c.z * 0.85 * cov, cov)
}
const surface = buffer({ filter: 'linear', once: true }, p => {
  const P = p.point
  const pxT = p.px
  let acc = vec4(0, 0, 0, 0)
  // rocks: their shadows on the water, then each a dome lit by the moon, with glowing moss on top
  for (let i = 0; i < 7; i++) {
    const rr = ROCKR[i]!
    const q = vec2(rot(vec2(P - rockPos(i) + vec2(9, 11)), -rr.z) / vec2(1, rr.y))
    acc = over(acc, vec4(0, 0, 0, 0.5 * (1 - smoothstep(-8, 10, length(q) - rr.x))))
  }
  for (let i = 0; i < 7; i++) {
    const rr = ROCKR[i]!
    const q = vec2(rot(vec2(P - rockPos(i)), -rr.z) / vec2(1, rr.y))
    const an = atan(q.y, q.x)
    const rad = rr.x * (1 + 0.07 * sin(3 * an + rr.w * 1.7) + 0.04 * sin(5 * an + rr.w * 3.1))
    const d = (length(q) - rad) * rr.y
    const cov = 1 - smoothstep(-pxT, pxT, d)
    if (cov > 0) {
      const n2 = vec2(q / rad)
      const flat = vec2(rot(vec2(n2.x, n2.y / rr.y), rr.z) * 0.9)
      const nrm = vec3(normalize(vec3(flat.x, flat.y, sqrt(max(1 - dot(n2, n2), 0)))))
      const toMoon = vec2(normalize(vec2(moonPos() - rockPos(i))))
      const lit = max(dot(nrm, vec3(normalize(vec3(toMoon.x * 0.75, toMoon.y * 0.75, 0.66)))), 0)
      let col = vec3(vec3(0.045, 0.05, 0.07) * (0.45 + 1.1 * lit))
      const w = vec2(vec2(P - rockPos(i)) / 9)
      const patchy = 0.5 + 0.25 * sin(w.x * 1.3 + rr.w) * sin(w.y * 1.1 - rr.w * 2) + 0.15 * sin(w.x * 3.1 + w.y * 2.3)
      const moss = smoothstep(0.35, 0.75, nrm.z) * smoothstep(0.45, 0.62, patchy)
      col = vec3(mix(col, vec3(vec3(0.03, 0.1, 0.06) * (0.6 + 0.9 * lit)), moss * 0.85))
      // moss that glows under the black light, in fine specks
      const mc = vec2(floor(P / 4))
      const mpx = (mc.x + 0.25 + 0.5 * hash(vec2(mc + 2.1))) * 4
      const mpy = (mc.y + 0.25 + 0.5 * hash(vec2(mc + 5.3))) * 4
      const sp = step(0.8, hash(vec2(mc + rr.w * 7))) * (1 - smoothstep(0.5, 1.3, length(vec2(P.x - mpx, P.y - mpy)))) * moss
      col = vec3(col + NEON_GREEN * sp * 0.3)
      // the moon's cold light on the rim
      col = vec3((col + vec3(0.3, 0.45, 1) * pow(lit, 6) * 0.3 * smoothstep(-14, -2, d)) * (1 - 0.45 * smoothstep(-5, 0, d)))
      acc = over(acc, vec4(col.x * cov, col.y * cov, col.z * cov, cov))
    }
  }
  for (let i = 0; i < 6; i++) {
    const r = PADR[i]!.x
    const d = length(vec2(P - padPos(i) + vec2(5, 7)))
    acc = over(acc, vec4(0, 0, 0, 0.32 * (1 - smoothstep(r - 6, r + 6, d))))
  }
  for (let i = 0; i < 6; i++) {
    const pr = PADR[i]!
    const c = padPos(i)
    const q = vec2(P - c)
    const d = length(q)
    const r = pr.x
    const an = wrapAngle(atan(q.y, q.x) - pr.y)
    const cov = (1 - smoothstep(-pxT, pxT, d - r)) * smoothstep(-pxT, pxT, (abs(an) - 0.17) * d)
    // its glow on the water round it, under the black light
    const gl = 0.16 * exp(-max(d - r, 0) / 7) * smoothstep(r - 1, r + 1, d) * smoothstep(0, 0.3, abs(an))
    acc = over(acc, vec4(NEON_GREEN.x * gl, NEON_GREEN.y * gl, NEON_GREEN.z * gl, 0))
    if (cov > 0) {
      const lit = dot(vec2(q / max(d, 0.001)), vec2(normalize(vec2(moonPos() - c)))) * smoothstep(0, r, d)
      let col = vec3(mix(vec3(0.015, 0.05, 0.03), vec3(0.03, 0.09, 0.05), 0.5 + 0.5 * lit) * (0.9 + 0.2 * pr.w))
      // veins and rim that glow neon green
      const vein = (1 - smoothstep(0, 0.1, abs(sin(an * 7)))) * smoothstep(r * 0.12, r * 0.35, d) * (1 - smoothstep(r - 5, r - 2, d))
      col = vec3(col + NEON_GREEN * vein * 0.22)
      col = vec3(mix(col, vec3(NEON_GREEN * 0.75), smoothstep(r - 3.2, r - 1, d) * 0.85))
      col = vec3(col + NEON_GREEN * 0.5 * (1 - smoothstep(0.6, 2.2, abs((abs(an) - 0.17) * d))) * step(r * 0.15, d))
      col = vec3(col * (1 - 0.3 * (1 - smoothstep(1, 3, d))))
      acc = over(acc, vec4(col.x * cov, col.y * cov, col.z * cov, cov))
    }
    if (pr.z > 0.5 && pr.z < 1.5) {
      acc = over(acc, lotus(vec2(P - lotusPos()), LOTUS_R, pxT))
    }
    if (pr.z > 1.5) {
      acc = over(acc, bud(vec2(P - c + vec2(10, -8)), pxT))
    }
  }
  return acc
})

// ---- a noise that tiles, once: the mist's wisps -------------------------------------------

const vnoise = (q: vec2, n: number) => {
  const i = vec2(floor(q))
  const u = vec2(q - i)
  const f = vec2(u * u * (3 - u * 2))
  const a = hash(vec2(mod(i, n) + 0.5))
  const b = hash(vec2(mod(vec2(i + vec2(1, 0)), n) + 0.5))
  const c = hash(vec2(mod(vec2(i + vec2(0, 1)), n) + 0.5))
  const d = hash(vec2(mod(vec2(i + vec2(1, 1)), n) + 0.5))
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y)
}
const noise = buffer({ size: [256, 256], filter: 'linear', wrap: 'repeat', once: true }, p => {
  const uv = p.uv
  const r = 0.55 * vnoise(vec2(uv * 4), 4) + 0.3 * vnoise(vec2(uv * 8), 8) + 0.15 * vnoise(vec2(uv * 16), 16)
  const g = 0.55 * vnoise(vec2(uv * 5 + 3.7), 5) + 0.3 * vnoise(vec2(uv * 10 + 1.3), 10) + 0.15 * vnoise(vec2(uv * 20 + 7.1), 20)
  return vec4(r, g, 0, 1)
})

// ---- the picture ----------------------------------------------------------------------------

// Plankton: a fine blue speck in some cells of 17 points, drifting slowly, breathing. x is how
// bright it is on its own, y how much of it a koi's wake lights up as it swims by.
const plankton = (P: vec2, n: number) => {
  const q = vec2(P.x - n * 2.2, P.y - n * 1.1)
  const cell = vec2(floor(q / 17))
  const h = hash(vec2(cell + 0.37))
  if (h < 0.55) {
    return vec2(0, 0)
  }
  const ax = (cell.x + 0.2 + 0.6 * hash(vec2(cell + 3.3))) * 17
  const ay = (cell.y + 0.2 + 0.6 * hash(vec2(cell + 5.9))) * 17
  const r = length(vec2(q.x - ax, q.y - ay))
  const core = exp((-r * r) / (0.5 + 0.9 * fract(h * 7.7)))
  const b = 0.5 + 0.5 * sin(n * (0.4 + 0.5 * fract(h * 13.1)) + h * 40)
  return vec2(core * b * (h > 0.88 ? 0.55 : 0.14), core + 0.25 * exp(-r / 2.5))
}
// Bokeh: big soft discs of light far below, out of focus, in some cells of 130 points.
const bokeh = (P: vec2, n: number) => {
  const q = vec2(P.x + n * 1.3, P.y - n * 0.9)
  const cell = vec2(floor(q / 130))
  const h = hash(vec2(cell + 9.1))
  if (h < 0.72) {
    return vec3(0, 0, 0)
  }
  const ax = (cell.x + 0.25 + 0.5 * hash(vec2(cell + 1.7))) * 130
  const ay = (cell.y + 0.25 + 0.5 * hash(vec2(cell + 4.4))) * 130
  const rad = 8 + 24 * fract(h * 3.7)
  const d = length(vec2(q.x - ax, q.y - ay)) - rad
  const disc = (1 - smoothstep(-rad * 0.35, 2, d)) * (0.7 + 0.3 * smoothstep(-rad, 0, d))
  const tint = fract(h * 5.1) > 0.65 ? vec3(0.55, 0.35, 1) : vec3(0.2, 0.45, 1)
  const hb = fract(h * 11.3)
  return vec3(tint * disc * (0.035 + 0.08 * hb * hb) * (0.8 + 0.2 * sin(n * 0.3 + h * 20)))
}
// The moon's reflection: a disc with its seas, a halo, and glints round it on the swell.
const moonLight = (P: vec2, off: vec2, swell: vec2, n: number) => {
  const m0 = vec2(P + off * 1.2 + swell * 0.4 - moonPos())
  const m = vec2(m0.x + 0.4 * sin(m0.y * 0.23 + n * 0.8), m0.y)
  const d = length(m)
  const halo = 0.1 * exp(-d / 60) + 0.05 * exp(-d / 190)
  // far from the moon there is only its halo
  if (d > 260) {
    return vec3(vec3(0.45, 0.62, 1) * halo)
  }
  const disc = 1 - smoothstep(31, 32.5, d)
  const s1 = vec2(m - vec2(-9, 7))
  const s2 = vec2(m - vec2(8, -4))
  const s3 = vec2(m - vec2(-3, -13))
  const seas = 1 - 0.16 * exp(-dot(s1, s1) / 90) - 0.12 * exp(-dot(s2, s2) / 120) - 0.1 * exp(-dot(s3, s3) / 50)
  // glints: rows 7 points tall, each row's cells 30 points wide and shifted its own way, one
  // sliver a cell, lit now and then as the swell turns it to the moon
  const g = vec2(P + off * 3 + swell * 2 - moonPos())
  const row = floor(g.y / 7)
  const gx = g.x + hash(vec2(row, 3.7)) * 30
  const col = floor(gx / 30)
  const h = hash(vec2(col + 0.5, row + 0.5))
  const ix = gx - (col + 0.5) * 30 - (h - 0.5) * 14
  const iy = g.y - (row + 0.5) * 7
  const sl = 1 - smoothstep(0.55, 1, length(vec2(ix / (3 + 8 * fract(h * 7.3)), iy / 0.85)))
  const on = smoothstep(0.55, 1, sin(n * (0.22 + 0.2 * fract(h * 3.1)) + h * TAU))
  const dg = length(g)
  const glit = sl * on * step(0.45, fract(h * 17.3)) * exp(-max(dg - 32, 0) / 38) * smoothstep(31, 37, dg) * 0.9
  return vec3(vec3(0.88, 0.92, 1) * disc * seas * 0.7 + vec3(0.8, 0.88, 1) * glit + vec3(0.45, 0.62, 1) * halo)
}

const pond = picture(p => {
  const uv = p.uv
  const P = p.point
  const n = now()
  // the water moves: a slow swell, and the rings; what is under it bends with them
  const rp = ripple.sample(uv)
  const swell = vec2(
    sin(P.x * 0.031 + P.y * 0.017 + n * 0.7) + 0.5 * sin(P.x * 0.067 - P.y * 0.041 - n * 0.9),
    sin(P.y * 0.027 - P.x * 0.012 + n * 0.55) + 0.5 * sin(P.y * 0.059 + P.x * 0.036 + n * 0.8),
  )
  const off = vec2(vec2(rp.x, rp.y) * 12 + swell * 0.8)
  let col = vec3(vec3(bed.sample(vec2(vec2(P + off) / size)).rgb) + bokeh(vec2(P + off * 2), n))
  // each koi's own light on the water round it, under the koi
  col = vec3(col + vec3(glowLayer.sample(uv).rgb) * 0.3)
  const fsh = fishLayer.sample(vec2(vec2(P + vec2(rp.x, rp.y) * 9.6) / size))
  col = vec3(col * (1 - fsh.w) + vec3(fsh.rgb))
  // the plankton, which a koi's wake lights up as it swims by
  const pl = plankton(vec2(P + off * 1.5), n)
  col = vec3(col + vec3(0.3, 0.55, 1) * pl.x + vec3(wake.sample(uv).rgb) * (0.04 + 2.6 * pl.y))
  col = vec3(col + moonLight(P, off, swell, n))
  // mist drifting low over the water, lit by the moon
  const m1 = noise.sample(vec2(P / 900 + vec2(n * 0.004, n * 0.0015))).r
  const m2 = noise.sample(vec2(P / 520 + vec2(-n * 0.003, n * 0.0025))).g
  const lightHere = 0.35 + 1.2 * exp(-length(vec2(P - moonPos())) / 420)
  col = vec3(col + vec3(0.38, 0.42, 0.95) * smoothstep(0.12, 0.55, m1 * m2) * 0.05 * lightHere)
  // the rings' light, and the faint sheen of the sky toward the top
  col = vec3(col + vec3(0.35, 0.85, 1) * rp.w * 0.3 + vec3(0.006, 0.01, 0.03) * uv.y)
  const top = surface.sample(uv)
  col = vec3(col * (1 - top.w) + vec3(top.rgb))
  const dl = length(vec2(P - lotusPos()))
  col = vec3(col + vec3(1, 0.25, 0.7) * exp(-dl / 34) * (0.14 + 0.05 * sin(n * 0.9)))
  // darker toward the corners, and a grain too faint to see, to hide steps in the dark tones
  const vq = vec2((uv.x - 0.5), (uv.y - 0.5) * 1.15)
  col = vec3(col * (1 - 0.38 * smoothstep(0.35, 0.85, length(vq))))
  const grain = fract(dot(p.pixel, vec2(0.7548777, 0.5698403))) - 0.5
  col = vec3(max(vec3(col + grain / 255), vec3(0, 0, 0)))
  // opaque once it has come in, over a second and a half, premultiplied
  const a = smoothstep(0, 1.5, time)
  return vec4(col.x * a, col.y * a, col.z * a, a)
})

// ---- over the picture: pellets, bites, petals, fireflies -----------------------------------

// Instances 0-31 the pellets, 32-47 the bites, 48-59 petals, 60-69 fireflies.
// `a`: the middle, the kind, the quad's half width. `b`: what each kind needs.
const overDraw = shapes(
  { count: 4, instances: 70, cover: 0.2, draw: 'strip', blend: 'over' },
  (v, inst) => {
    const n = now()
    let cx = 0
    let cy = 0
    let half = 24
    let kind = 0
    let data = vec4(0, 0, 0, 0)
    let hide = 0
    if (inst < 31.5) {
      const fd = food.at(vec2(inst, 0))
      hide = fd.w < 0.5 ? 1 : 0
      cx = fd.x
      cy = fd.y
      half = 15
      data = vec4(ageOf(fd.z), inst, 0, 0)
    } else if (inst < 47.5) {
      const rd = rings.at(vec2(inst - 32, 0))
      const a = ageOf(rd.z)
      hide = rd.w < 1.5 || a > 0.9 ? 1 : 0
      cx = rd.x
      cy = rd.y
      half = 36
      kind = 1
      data = vec4(a, FISH[clamp(floor((rd.w - 2) * 16 + 0.5), 0, 7)]!.w, fract(rd.x * 0.137), 0)
    } else if (inst < 59.5) {
      const pt = petalAt(inst - 48, n)
      hide = pt.w < 0.01 ? 1 : 0
      cx = pt.x
      cy = pt.y
      half = 12
      kind = 2
      data = vec4(pt.z, pt.w, 5.5 + 2 * fract((inst - 16) * 0.618), 0)
    } else {
      const ff = fireflyAt(inst - 60, n)
      hide = ff.z < 0.01 ? 1 : 0
      cx = ff.x
      cy = ff.y
      half = 32
      kind = 3
      data = vec4(ff.z, 0, 0, 0)
    }
    if (hide > 0.5) {
      return { hide: true }
    }
    const x = cx + (mod(v, 2) * 2 - 1) * half
    const y = cy + (floor(v / 2) * 2 - 1) * half
    return { at: vec2((x / size.x) * 2 - 1, (y / size.y) * 2 - 1), a: vec4(cx, cy, kind, half), b: data }
  },
  spot => {
    const d = vec2(spot.point - vec2(spot.a.x, spot.a.y))
    const kind = spot.a.z
    const r = length(d)
    const px = spot.px
    const rise = smoothstep(0, 1.5, time)
    if (kind < 0.5) {
      // a pellet: a small warm glowing bead that lands with a little bounce, then sinks and fades
      const a = spot.b.x
      const rc = 2 * (1 + 0.6 * exp(-a * 7))
      const core = 1 - smoothstep(rc - px, rc + px, r)
      const pulse = 0.88 + 0.12 * sin(a * 2.2 + spot.b.y * 1.7)
      const coreC = vec3(mix(vec3(1, 0.95, 0.78), vec3(1, 0.72, 0.38), smoothstep(0, rc, r)))
      const halo = vec3(vec3(1, 0.5, 0.32) * (0.55 * exp(-r / 2.6) + 0.16 * exp(-r / 5.5)) * pulse * (1 - smoothstep(9, 14.5, r)))
      const k = pelletFade(a) * smoothstep(0, 0.15, a) * rise
      const c = vec3(coreC * core + halo * (1 - core))
      return vec4(c.x * k, c.y * k, c.z * k, core * k)
    }
    if (kind < 1.5) {
      // a bite: a few sparks of the koi's glow, flung out and fading
      const a = spot.b.x
      const k = 1 - a / 0.9
      const rad = 4 + 24 * (1 - exp(-a * 4))
      let acc = 0
      for (let n = 0; n < 6; n++) {
        const an = n * 1.0472 + spot.b.z * 6.28 + a * 0.6
        const reach = rad * (0.8 + 0.4 * fract(n * 0.618 + spot.b.z))
        const sp = vec2(d - vec2(cos(an), sin(an)) * reach)
        const dd = length(sp)
        acc += exp((-dd * dd) / 3) + 0.25 * exp(-dd / 4)
      }
      const c = vec3(vec3(mix(rimColor(spot.b.y), vec3(1, 1, 1), 0.35)) * acc * k * k * 0.9 * rise)
      return vec4(c.x, c.y, c.z, 0)
    }
    if (kind < 2.5) {
      // a cherry petal floating on the water, glowing faintly pink under the black light
      const sc = spot.b.z
      const q = vec2(rot(d, -spot.b.x) / sc)
      const e0 = length(vec2(q.x, q.y / (0.62 * (0.55 + 0.45 * smoothstep(-1, 0.6, q.x))))) - 1
      const e = max(e0, 0.2 - length(vec2(q - vec2(1.02, 0))))
      const cov0 = 1 - smoothstep(-px / sc, px / sc, e)
      const k = spot.b.y * 0.92 * rise
      const cov = cov0 * k
      const rimP = 0.25 * exp((-max(e, 0) * sc) / 2.5) * (1 - cov0) * k
      const c = vec3(mix(vec3(0.95, 0.42, 0.75), vec3(1, 0.7, 0.88), smoothstep(-1, 0.8, q.x)) * 0.75)
      return vec4(c.x * cov + rimP, c.y * cov + 0.35 * rimP, c.z * cov + 0.75 * rimP, cov)
    }
    // a firefly over the water, breathing light
    const light = (exp((-r * r) / 2.2) * 1.2 + 0.3 * exp(-r / 5) + 0.08 * exp(-r / 14)) * spot.b.x * rise
    return vec4(0.7 * light, light, 0.4 * light, 0)
  },
)

export default shader({
  fps: 30,
  passes: [noise, bed, surface, clock, koi, rings, food, ripple, rippleDraw, bones, fishLayer, fishDraw, wake, spine, glowLayer, pond, overDraw],
})
