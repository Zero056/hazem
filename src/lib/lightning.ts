/**
 * Procedural lightning — the portfolio's signature ("amulet").
 *
 * Bolts are generated with recursive midpoint displacement, then drawn as a
 * wide electric glow with a thin white-hot core. Branches fork off the main
 * channel and fade faster than the trunk.
 */

export type Point = { x: number; y: number }

export type Bolt = {
  /** Main channel followed by branches; each is a polyline. */
  paths: { points: Point[]; width: number }[]
  born: number
  life: number
  intensity: number
}

function displace(a: Point, b: Point, offset: number, detail: number, out: Point[]) {
  if (offset < detail) {
    out.push(b)
    return
  }
  const mid = {
    x: (a.x + b.x) / 2 + (Math.random() - 0.5) * offset,
    y: (a.y + b.y) / 2 + (Math.random() - 0.5) * offset,
  }
  displace(a, mid, offset / 2, detail, out)
  displace(mid, b, offset / 2, detail, out)
}

/** A jagged polyline between two points. `chaos` scales the sideways jitter. */
export function jagged(from: Point, to: Point, chaos = 0.32, detail = 3): Point[] {
  const length = Math.hypot(to.x - from.x, to.y - from.y)
  const points: Point[] = [from]
  displace(from, to, Math.max(detail * 2, length * chaos), detail, points)
  return points
}

/** A full bolt with forks. */
export function createBolt(
  from: Point,
  to: Point,
  opts: { branches?: number; chaos?: number; width?: number; life?: number; intensity?: number } = {},
): Bolt {
  const { branches = 3, chaos = 0.32, width = 2.2, life = 520, intensity = 1 } = opts
  const trunk = jagged(from, to, chaos)
  const paths = [{ points: trunk, width }]

  for (let i = 0; i < branches; i += 1) {
    const start = trunk[Math.floor(trunk.length * (0.15 + Math.random() * 0.6))]
    if (!start) continue
    const dx = to.x - from.x
    const dy = to.y - from.y
    const length = Math.hypot(dx, dy) * (0.18 + Math.random() * 0.3)
    const angle = Math.atan2(dy, dx) + (Math.random() < 0.5 ? -1 : 1) * (0.35 + Math.random() * 0.7)
    const end = { x: start.x + Math.cos(angle) * length, y: start.y + Math.sin(angle) * length }
    paths.push({ points: jagged(start, end, chaos * 1.1), width: width * 0.45 })
  }

  return { paths, born: performance.now(), life, intensity }
}

function stroke(ctx: CanvasRenderingContext2D, points: Point[]) {
  ctx.beginPath()
  ctx.moveTo(points[0].x, points[0].y)
  for (let i = 1; i < points.length; i += 1) ctx.lineTo(points[i].x, points[i].y)
  ctx.stroke()
}

/**
 * Draws a bolt and returns false once it has fully faded.
 * A quick re-strike flicker is baked in, like real return strokes.
 */
export function drawBolt(ctx: CanvasRenderingContext2D, bolt: Bolt, now: number): boolean {
  const t = (now - bolt.born) / bolt.life
  if (t >= 1) return false

  const flicker = t < 0.35 ? (Math.sin(t * 60) > -0.2 ? 1 : 0.35) : 1
  const alpha = (1 - t) ** 1.6 * flicker * bolt.intensity

  ctx.save()
  ctx.globalCompositeOperation = 'lighter'
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'

  bolt.paths.forEach((path, index) => {
    const a = index === 0 ? alpha : alpha * 0.7
    ctx.strokeStyle = `rgba(59,201,255,${0.16 * a})`
    ctx.lineWidth = path.width * 7
    stroke(ctx, path.points)
    ctx.strokeStyle = `rgba(124,170,255,${0.45 * a})`
    ctx.lineWidth = path.width * 2.4
    stroke(ctx, path.points)
    ctx.strokeStyle = `rgba(240,252,255,${0.95 * a})`
    ctx.lineWidth = Math.max(0.6, path.width * 0.6)
    stroke(ctx, path.points)
  })

  ctx.restore()
  return true
}

export type Spark = { x: number; y: number; vx: number; vy: number; life: number; born: number }

export function createSparks(x: number, y: number, count = 14): Spark[] {
  const now = performance.now()
  return Array.from({ length: count }, () => {
    const angle = Math.random() * Math.PI * 2
    const speed = 1.2 + Math.random() * 3.4
    return {
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 1,
      life: 380 + Math.random() * 420,
      born: now,
    }
  })
}

/** Advances and draws a spark; returns false when it has burnt out. */
export function drawSpark(ctx: CanvasRenderingContext2D, spark: Spark, now: number): boolean {
  const t = (now - spark.born) / spark.life
  if (t >= 1) return false
  const px = spark.x
  const py = spark.y
  spark.x += spark.vx
  spark.y += spark.vy
  spark.vx *= 0.94
  spark.vy = spark.vy * 0.94 + 0.12
  ctx.save()
  ctx.globalCompositeOperation = 'lighter'
  ctx.lineCap = 'round'
  ctx.strokeStyle = `rgba(214,246,255,${(1 - t) * 0.95})`
  ctx.lineWidth = 1.4
  ctx.beginPath()
  ctx.moveTo(px, py)
  ctx.lineTo(spark.x, spark.y)
  ctx.stroke()
  ctx.restore()
  return true
}

/** Sizes a canvas to its CSS box with a capped device-pixel ratio. */
export function fitCanvas(canvas: HTMLCanvasElement, ctx: CanvasRenderingContext2D) {
  const dpr = Math.min(window.devicePixelRatio || 1, 1.75)
  const width = canvas.clientWidth
  const height = canvas.clientHeight
  canvas.width = Math.floor(width * dpr)
  canvas.height = Math.floor(height * dpr)
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  return { width, height }
}
