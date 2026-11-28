export interface PricePoint {
  price: number;
  time: number;
}

/** Ring buffer of recent prices for velocity / spike detection. */
export class PriceBuffer {
  private points: PricePoint[] = [];
  private maxMs: number;

  constructor(maxWindowSeconds = 300) {
    this.maxMs = maxWindowSeconds * 1000;
  }

  push(price: number, time = Date.now()) {
    if (!Number.isFinite(price) || price <= 0) return;
    this.points.push({ price, time });
    this.trim(time);
  }

  private trim(now: number) {
    const cutoff = now - this.maxMs;
    while (this.points.length > 0 && this.points[0].time < cutoff) {
      this.points.shift();
    }
  }

  latest(): PricePoint | null {
    return this.points.length ? this.points[this.points.length - 1] : null;
  }

  /** Points within the last `windowSeconds`. */
  pointsInWindow(windowSeconds: number, now = Date.now()): PricePoint[] {
    const cutoff = now - windowSeconds * 1000;
    return this.points.filter((p) => p.time >= cutoff);
  }

  /** Earliest point within the last `windowSeconds`. */
  earliestInWindow(windowSeconds: number, now = Date.now()): PricePoint | null {
    const pts = this.pointsInWindow(windowSeconds, now);
    return pts.length ? pts[0] : null;
  }

  /** High / low in window for spike detection. */
  rangeInWindow(
    windowSeconds: number,
    now = Date.now()
  ): { high: PricePoint; low: PricePoint; latest: PricePoint } | null {
    const pts = this.pointsInWindow(windowSeconds, now);
    if (pts.length < 2) return null;
    let high = pts[0];
    let low = pts[0];
    for (const p of pts) {
      if (p.price > high.price) high = p;
      if (p.price < low.price) low = p;
    }
    return { high, low, latest: pts[pts.length - 1] };
  }

  clear() {
    this.points = [];
  }
}
