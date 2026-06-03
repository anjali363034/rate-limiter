import { Clock, SystemClock } from './clock.js';
import { RateLimitConfig, RateLimitResult } from './types.js';

interface Entry {
  timestamps: number[];
  lastSeen: number;
}

export class SlidingWindowLimiter {
  private data = new Map<string, Entry>();
  private limit: number;
  private windowMs: number;
  private clock: Clock;

  constructor(config: RateLimitConfig, clock?: Clock) {
    this.limit = config.limit;
    this.windowMs = config.windowMs;
    this.clock = clock ?? new SystemClock();
  }

  check(key: string): RateLimitResult {
    const now = this.clock.now();
    const entry = this.data.get(key);

    let timestamps = entry ? [...entry.timestamps] : [];

    // Remove expired from front
    const cutoff = now - this.windowMs;
    while (timestamps.length > 0 && timestamps[0] <= cutoff) {
      timestamps.shift();
    }

    const current = timestamps.length;
    const allowed = current < this.limit;

    if (allowed) {
      timestamps.push(now);
    }

    this.data.set(key, { timestamps, lastSeen: now });

    return {
      allowed,
      remaining: Math.max(0, this.limit - timestamps.length),
      retryAfterMs: allowed ? 0 : timestamps[0] + this.windowMs - now,
    };
  }

  allow(key: string): boolean {
    return this.check(key).allowed;
  }

  remaining(key: string): number {
    return this.check(key).remaining;
  }

  retryAfter(key: string): number {
    const ms = this.check(key).retryAfterMs;
    return Math.ceil(ms / 1000);
  }
}
