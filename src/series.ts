export type Stats = { avg: number; min: number; max: number; count: number }
export type Series = { metric: string; resource: string; points: (Stats | null)[] }
export type Timeline = {
  start: string
  slots: number
  step_seconds: number
  truncated?: boolean
  series: Series[]
}

// Keep isolated observations visible without joining them across empty buckets.
export function paths(values: (number | null)[], ceiling: number, width: number, height: number) {
  const segments: { x: number; y: number }[][] = []
  values.forEach((value, i) => {
    if (value == null) return
    if (i === 0 || values[i - 1] == null) segments.push([])
    segments
      .at(-1)!
      .push({ x: (i * width) / Math.max(values.length - 1, 1), y: height * (1 - value / ceiling) })
  })
  return segments.map((segment) => ({
    d: 'M' + segment.map(({ x, y }) => x.toFixed(2) + ',' + y.toFixed(2)).join(' L'),
    first: segment[0].x,
    last: segment.at(-1)!,
  }))
}

export function bucketAt(fraction: number, slots: number) {
  return Math.round(Math.max(0, Math.min(fraction, 1)) * (slots - 1))
}
