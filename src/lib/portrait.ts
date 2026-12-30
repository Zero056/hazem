/**
 * The lightning portrait: Hazem's photo rebuilt from thousands of electric
 * strands. The strands are traced from the photo by scripts/make_portrait.py;
 * this file loads them and keeps them alive on a WebGL canvas.
 */

export type Portrait = {
  /** Number of line pieces, and how many of them (at the end) are loose forks. */
  pieces: number
  /** One row per piece: ax ay az, bx by bz, bright a/b, along a/b, seed, isFork. */
  data: Float32Array
}

const STRIDE = 12

export async function loadPortrait(url: string, signal?: AbortSignal): Promise<Portrait> {
  const response = await fetch(url, { signal })
  if (!response.ok) throw new Error(`portrait: ${response.status}`)
  const buffer = await response.arrayBuffer()
  const view = new DataView(buffer)
  if (view.getUint32(0, false) !== 0x5a4c5031) throw new Error('portrait: unknown file')
  const side = view.getUint16(4, true)
  const forks = view.getUint16(6, true)
  const strands = view.getUint32(8, true)
  const points = view.getUint32(12, true)

  let at = 16
  const starts = new Int16Array(buffer, at, strands * 2)
  at += strands * 4
  const lengths = new Uint8Array(buffer, at, strands)
  at += strands
  const deltas = new Int8Array(buffer, at, points * 2)
  at += points * 2
  const depth = new Uint8Array(buffer, at, points)
  at += points
  const light = new Uint8Array(buffer, at, points)

  const pieces = points - strands
  const data = new Float32Array(pieces * STRIDE)
  const toUnit = (v: number) => (v / side) * 2 - 1
  let point = 0
  let row = 0
  for (let s = 0; s < strands; s += 1) {
    const length = lengths[s]
    const seed = ((s * 0.61803398875) % 1) * 0.999
    const fork = s >= strands - forks ? 1 : 0
    let x = starts[s * 2]
    let y = starts[s * 2 + 1]
    for (let i = 0; i < length; i += 1, point += 1) {
      const px = x
      const py = y
      x += deltas[point * 2]
      y += deltas[point * 2 + 1]
      if (i === 0) continue
      data.set(
        [
          toUnit(px), -toUnit(py), depth[point - 1] / 255 - 0.45,
          toUnit(x), -toUnit(y), depth[point] / 255 - 0.45,
          light[point - 1] / 255, light[point] / 255,
          (i - 1) / (length - 1), i / (length - 1),
          seed, fork,
        ],
        row,
      )
      row += STRIDE
    }
  }
  return { pieces, data }
}

/** Where and how the portrait is drawn in one frame. Pixels are CSS pixels. */
export type PortraitFrame = {
  width: number
  height: number
  /** Centre and half-size of the portrait. */
  x: number
  y: number
  radius: number
  /** Seconds since the portrait started to form. */
  time: number
  /** Head turn, -1 to 1. */
  turnX: number
  turnY: number
  pointerX: number
  pointerY: number
  /** 0 to 1: how much the strands under the pointer fly apart. */
  hover: number
  /** Where lightning last struck, and how many seconds ago. */
  strikeX: number
  strikeY: number
  strikeAge: number
  /** 0 to 1: how charged it is right now (clicks send a surge through it). */
  surge: number
}

const VERTEX = `#version 300 es
precision highp float;
layout(location=0) in vec3 a;
layout(location=1) in vec3 b;
layout(location=2) in vec4 lightAlong;
layout(location=3) in vec2 seedFork;
uniform vec2 uSize;
uniform vec3 uPlace;
uniform vec2 uTurn;
uniform vec3 uPointer;
uniform vec3 uStrike;
uniform float uTime;
uniform float uSurge;
uniform float uThick;
out float vSide;
out float vLight;
out float vHeat;

float hash(float n) { return fract(sin(n * 91.3458) * 47453.5453); }
vec3 hash3(float n) { return vec3(hash(n), hash(n + 17.1), hash(n + 41.7)) * 2.0 - 1.0; }

float easeOut(float t) { return 1.0 - pow(1.0 - t, 4.0); }

// How far a spot is thrown by the last strike: a burst around it, then a ring running outward.
float blast(vec2 at) {
  float d = distance(at, uStrike.xy) / uPlace.z;
  float age = uStrike.z;
  float burst = exp(-pow(d / 0.3, 2.0)) * smoothstep(0.0, 0.07, age) * exp(-age * 2.6);
  float ring = exp(-pow((d - age * 1.7) / 0.13, 2.0)) * exp(-age * 2.4) * 0.45;
  return burst + ring;
}

float hovered(vec2 at) {
  return uPointer.z * exp(-pow(distance(at, uPointer.xy) / (uPlace.z * 0.17), 2.0));
}

// Throws strands apart as loose lightning. Each point depends only on its own place,
// so a strand stretches into a jagged arc and never breaks.
vec2 scatter(vec2 at, float along, float seed) {
  float near = hovered(at);
  float hit = blast(at);
  float force = near + hit * 1.5;
  if (force < 0.004) return at;
  vec2 away = (at - uPointer.xy) * near + (at - uStrike.xy) * hit;
  away /= length(away) + uPlace.z * 0.02;
  vec2 own = hash3(seed * 517.0).xy;
  float tick = floor(uTime * 16.0 + seed * 7.0);
  vec2 fine = vec2(hash(tick + along * 83.0 + seed * 211.0), hash(tick * 1.3 + along * 59.0 + seed * 97.0)) - 0.5;
  // Wide bends along the strand, like the path of a bolt.
  float knot = floor(along * 4.0);
  vec2 bend = mix(hash3(seed * 733.0 + knot * 3.1 + tick).xy, hash3(seed * 733.0 + (knot + 1.0) * 3.1 + tick).xy, fract(along * 4.0));
  vec2 drift = vec2(sin(uTime * 2.1 + seed * 60.0), cos(uTime * 1.7 + seed * 90.0)) * 0.05;
  return at + (away * 0.15 + own * 0.17 + drift + bend * 0.035 + fine * 0.014) * force * uPlace.z;
}

vec2 project(vec3 p, float along, float seed, float form, float jolt) {
  // Before it forms, the strand drifts in a wide cloud around its place.
  vec3 cloud = hash3(seed * 913.0) * vec3(2.3, 1.7, 1.5) + hash3(seed * 311.0 + floor(along * 3.0)) * 0.12;
  cloud.xy += 0.12 * vec2(sin(uTime * 1.3 + seed * 40.0), cos(uTime * 1.1 + seed * 70.0));
  p = mix(p * 0.55 + cloud, p, form);

  // Crackle: points jump sideways a few times a second.
  float tick = floor(uTime * 14.0 + seed * 9.0);
  p.xy += (vec2(hash(tick + along * 57.0 + seed * 131.0), hash(tick * 1.7 + along * 91.0 + seed * 77.0)) - 0.5) * jolt;

  // The photo already has perspective: cancel ours at rest, so only turning shows it.
  p.xy *= (4.2 - p.z) / 4.2;
  float sx = sin(uTurn.x), cx = cos(uTurn.x), sy = sin(uTurn.y), cy = cos(uTurn.y);
  p = vec3(cx * p.x + sx * p.z, p.y, cx * p.z - sx * p.x);
  p = vec3(p.x, cy * p.y - sy * p.z, cy * p.z + sy * p.y);
  float lens = 4.2 / (4.2 - p.z);
  return scatter(uPlace.xy + vec2(p.x, -p.y) * lens * uPlace.z, along, seed);
}

void main() {
  float seed = seedFork.x;
  float fork = seedFork.y;
  float form = easeOut(clamp((uTime - 0.15 - seed * 1.0) / 1.7, 0.0, 1.0));

  // Strands near the pointer or a strike get charged.
  vec2 rest = uPlace.xy + vec2(a.x, -a.y) * uPlace.z;
  float near = hovered(rest);
  float hit = blast(rest);
  float jolt = 0.002 + uSurge * 0.02 + (1.0 - form) * 0.05;

  vec2 pa = project(a, lightAlong.z, seed, form, jolt);
  vec2 pb = project(b, lightAlong.w, seed, form, jolt);

  int id = gl_VertexID;
  float end = (id == 1 || id == 2 || id == 4) ? 1.0 : 0.0;
  float side = (id == 2 || id == 4 || id == 5) ? 1.0 : -1.0;
  vec2 dir = pb - pa;
  float len = max(length(dir), 0.001);
  dir /= len;
  float along = mix(lightAlong.z, lightAlong.w, end);

  // A white-hot charge runs along each strand, and a wide wave crosses the face.
  float head = fract(uTime * (0.16 + seed * 0.22) + seed * 23.0) * 2.4 - 0.7;
  float pulse = exp(-pow((along - head) * 5.0, 2.0));
  float wave = exp(-pow((a.y + a.x * 0.35 - (1.5 - mod(uTime, 6.5) * 1.15)) * 5.0, 2.0)) * step(2.6, uTime);
  float landed = exp(-pow((form - 0.93) * 11.0, 2.0)) * step(uTime, 3.2);
  float flicker = 0.9 + 0.1 * hash(floor(uTime * 20.0) + seed * 300.0);

  float light = mix(lightAlong.x, lightAlong.y, end);
  float heat = pulse * 0.3 + wave * 0.4 + near * 0.5 + hit * 0.9 + uSurge * 0.55 + landed * 0.35;
  float power = light * flicker * (1.0 + heat * 0.9) * mix(0.55, 1.0, form);

  // Scattered strands: most go dark and a few stay as bright arcs, or it all turns white.
  float loose = min(1.0, near + hit * 1.3);
  float restLength = length(b.xy - a.xy) * uPlace.z;
  power *= mix(1.0, min(1.0, restLength / len) * (hash(seed * 71.0) < 0.3 ? 1.0 : 0.16), loose);

  // Loose forks only strike now and then.
  float beat = uTime * 0.42 + seed * 37.0;
  float strike = step(0.86 - uSurge * 0.5, hash(floor(beat) + seed * 191.0));
  float age = fract(beat);
  float shown = strike * step(along, age * 9.0) * pow(1.0 - age, 3.0) * step(2.3, uTime);
  power = mix(power, light * shown * 1.7, fork);
  heat = mix(heat, 0.8, fork);

  float reach = uThick * (1.0 + 0.35 * min(heat, 1.5)) * 3.6;
  vec2 at = mix(pa, pb, end) + dir * (end * 2.0 - 1.0) * 0.4 + vec2(-dir.y, dir.x) * side * reach;
  vSide = side;
  // Strands crowd together when the portrait is small, so each one dims a little.
  vLight = power * 1.2 * clamp(uPlace.z / 300.0, 0.66, 1.0);
  vHeat = heat;
  gl_Position = vec4(at.x / uSize.x * 2.0 - 1.0, 1.0 - at.y / uSize.y * 2.0, 0.0, 1.0);
  // Decided per piece, never per corner, or the piece would stretch off screen.
  if (fork > 0.5 && strike < 0.5) gl_Position = vec4(2.0, 2.0, 0.0, 1.0);
}`

const FRAGMENT = `#version 300 es
precision highp float;
in float vSide;
in float vLight;
in float vHeat;
out vec4 color;
void main() {
  float d = abs(vSide) * 3.6;
  float core = exp(-d * d * 1.5);
  float glow = exp(-d * 1.15) * (1.0 - abs(vSide)) * 0.2;
  vec3 deep = vec3(0.22, 0.40, 1.0);
  vec3 cyan = vec3(0.23, 0.79, 1.0);
  vec3 hot = vec3(0.88, 0.98, 1.0);
  vec3 tint = mix(deep, cyan, smoothstep(0.02, 0.24, vLight));
  tint = mix(tint, hot, clamp(smoothstep(0.28, 0.8, vLight) * 0.75 + vHeat * 0.3, 0.0, 1.0));
  vec3 c = tint * core * vLight * 0.95 + mix(deep, cyan, 0.6) * glow * vLight;
  color = vec4(c, max(c.r, max(c.g, c.b)));
}`

export type PortraitPainter = { draw: (frame: PortraitFrame) => void; dispose: () => void }

function compile(gl: WebGL2RenderingContext, type: number, source: string) {
  const shader = gl.createShader(type)
  if (!shader) throw new Error('portrait: no shader')
  gl.shaderSource(shader, source)
  gl.compileShader(shader)
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader) ?? 'portrait: shader')
  return shader
}

function link(gl: WebGL2RenderingContext, vertex: string, fragment: string) {
  const program = gl.createProgram()
  if (!program) throw new Error('portrait: no program')
  gl.attachShader(program, compile(gl, gl.VERTEX_SHADER, vertex))
  gl.attachShader(program, compile(gl, gl.FRAGMENT_SHADER, fragment))
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) ?? 'portrait: link')
  return { program, at: (name: string) => gl.getUniformLocation(program, name) }
}

function glPainter(canvas: HTMLCanvasElement, gl: WebGL2RenderingContext, portrait: Portrait): PortraitPainter {
  const strands = link(gl, VERTEX, FRAGMENT)

  const shape = gl.createVertexArray()
  const buffer = gl.createBuffer()
  gl.bindVertexArray(shape)
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
  gl.bufferData(gl.ARRAY_BUFFER, portrait.data, gl.STATIC_DRAW)
  const layout: [number, number][] = [[3, 0], [3, 3], [4, 6], [2, 10]]
  layout.forEach(([count, offset], index) => {
    gl.enableVertexAttribArray(index)
    gl.vertexAttribPointer(index, count, gl.FLOAT, false, STRIDE * 4, offset * 4)
    gl.vertexAttribDivisor(index, 1)
  })
  gl.enable(gl.BLEND)
  gl.blendFunc(gl.ONE, gl.ONE)

  gl.useProgram(strands.program)
  const at = {
    size: strands.at('uSize'), place: strands.at('uPlace'), turn: strands.at('uTurn'), pointer: strands.at('uPointer'), strike: strands.at('uStrike'),
    time: strands.at('uTime'), surge: strands.at('uSurge'), thick: strands.at('uThick'),
  }

  return {
    draw(f) {
      // Drawn above screen resolution: hair-thin strands need it to stay smooth.
      const ratio = Math.min((window.devicePixelRatio || 1) * 1.5, 2)
      const w = Math.round(f.width * ratio)
      const h = Math.round(f.height * ratio)
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w
        canvas.height = h
      }
      gl.viewport(0, 0, w, h)
      gl.clear(gl.COLOR_BUFFER_BIT)
      gl.uniform2f(at.size, f.width, f.height)
      gl.uniform3f(at.place, f.x, f.y, f.radius)
      gl.uniform2f(at.turn, f.turnX * 0.27, f.turnY * 0.13)
      gl.uniform3f(at.pointer, f.pointerX, f.pointerY, f.hover)
      gl.uniform3f(at.strike, f.strikeX, f.strikeY, f.strikeAge)
      gl.uniform1f(at.time, f.time)
      gl.uniform1f(at.surge, f.surge)
      gl.uniform1f(at.thick, Math.max(0.24, f.radius / 1050))
      gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, portrait.pieces)
    },
    dispose() {
      gl.deleteBuffer(buffer)
      gl.deleteVertexArray(shape)
      gl.deleteProgram(strands.program)
    },
  }
}

/** Still picture for browsers without WebGL 2. Redraws only when it moves. */
function flatPainter(canvas: HTMLCanvasElement, ctx: CanvasRenderingContext2D, { data, pieces }: Portrait): PortraitPainter {
  let last = ''
  return {
    draw(f) {
      const key = [f.width, f.height, f.x, f.y, f.radius].map(Math.round).join()
      if (key === last) return
      last = key
      const ratio = Math.min(window.devicePixelRatio || 1, 2)
      canvas.width = f.width * ratio
      canvas.height = f.height * ratio
      ctx.scale(ratio, ratio)
      ctx.globalCompositeOperation = 'lighter'
      ctx.lineWidth = Math.max(0.6, f.radius / 340)
      for (let i = 0; i < pieces; i += 1) {
        const o = i * STRIDE
        if (data[o + 11]) continue
        const light = (data[o + 6] + data[o + 7]) / 2
        ctx.strokeStyle = light > 0.55 ? `rgba(200,243,255,${light})` : `rgba(59,170,255,${light})`
        ctx.beginPath()
        ctx.moveTo(f.x + data[o] * f.radius, f.y - data[o + 1] * f.radius)
        ctx.lineTo(f.x + data[o + 3] * f.radius, f.y - data[o + 4] * f.radius)
        ctx.stroke()
      }
    },
    dispose() {
      last = ''
    },
  }
}

export function createPainter(canvas: HTMLCanvasElement, portrait: Portrait): PortraitPainter | null {
  const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false })
  if (gl) return glPainter(canvas, gl, portrait)
  const ctx = canvas.getContext('2d')
  return ctx ? flatPainter(canvas, ctx, portrait) : null
}
