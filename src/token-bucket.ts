import { Clock, SystemClock } from './clock.js';
import { RateLimitConfig, RateLimitResult, CheckOptions } from './types.js';

interface Bucket {
  tokens: number;
  lastUpdate: number;
}

export class TokenBucketLimiter {
  private data = new Map<string, Bucket>();
  private capacity: number;
  private windowMs: number;
  private clock: Clock;

  constructor(config: RateLimitConfig, clock?: Clock) {
    this.capacity = config.limit;
    this.windowMs = config.windowMs;
    this.clock = clock ?? new SystemClock();
  }

  private getRefillRate(): number {
    return this.capacity / this.windowMs;
  }

  private getBucket(key: string): { tokens: number; lastUpdate: number } | null {
    const bucket = this.data.get(key);
    if (!bucket) return null;

    const now = this.clock.now();
    const timePassed = now - bucket.lastUpdate;
    const tokensToAdd = timePassed * this.getRefillRate();

    return {
      tokens: Math.min(this.capacity, bucket.tokens + tokensToAdd),
      lastUpdate: now,
    };
  }

  check(key: string, options?: CheckOptions): RateLimitResult {
    const now = this.clock.now();
    const cost = options?.cost ?? 1;

    let bucket = this.data.get(key);

    if (!bucket) {
      if (cost > this.capacity) {
        return { allowed: false, remaining: 0, retryAfterMs: Infinity };
      }
      this.data.set(key, { tokens: this.capacity - cost, lastUpdate: now });
      return {
        allowed: true,
        remaining: this.capacity - cost,
        retryAfterMs: 0,
      };
    }

    // Refill
    const timePassed = now - bucket.lastUpdate;
    const tokensToAdd = timePassed * this.getRefillRate();
    bucket.tokens = Math.min(this.capacity, bucket.tokens + tokensToAdd);
    bucket.lastUpdate = now;

    if (bucket.tokens >= cost) {
      bucket.tokens -= cost;
      return {
        allowed: true,
        remaining: Math.floor(bucket.tokens),
        retryAfterMs: 0,
      };
    }

    const tokensNeeded = cost - bucket.tokens;
    const retryAfterMs = tokensNeeded / this.getRefillRate();

    return {
      allowed: false,
      remaining: Math.floor(bucket.tokens),
      retryAfterMs,
    };
  }

  allow(key: string, options?: CheckOptions): boolean {
    return this.check(key, options).allowed;
  }

  remaining(key: string): number {
    const bucket = this.getBucket(key);
    if (!bucket) return this.capacity;
    return Math.floor(bucket.tokens);
  }

  retryAfter(key: string, options?: CheckOptions): number {
    const cost = options?.cost ?? 1;
    const bucket = this.getBucket(key);
    
    if (!bucket || bucket.tokens >= cost) return 0;
    
    const tokensNeeded = cost - bucket.tokens;
    return Math.ceil(tokensNeeded / this.getRefillRate());
  }
}