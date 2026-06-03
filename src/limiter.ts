
import { SlidingWindowLimiter } from './sliding-window.js';
import { TokenBucketLimiter } from './token-bucket.js';
import { RateLimitConfig, RateLimitResult, CheckOptions } from './types.js';
import { Clock } from './clock.js';

export type Algorithm = 'sliding-window' | 'token-bucket';

export class RateLimiter {
  private engine: SlidingWindowLimiter | TokenBucketLimiter;

  constructor(config: RateLimitConfig & { algorithm: Algorithm }, clock?: Clock) {
    if (config.algorithm === 'token-bucket') {
      this.engine = new TokenBucketLimiter(config, clock);
    } else {
      this.engine = new SlidingWindowLimiter(config, clock);
    }
  }

  check(key: string, options?: CheckOptions): RateLimitResult {
    if (this.engine instanceof TokenBucketLimiter) {
      return this.engine.check(key, options);
    }
    return this.engine.check(key);
  }

  allow(key: string, options?: CheckOptions): boolean {
    return this.check(key, options).allowed;
  }

  remaining(key: string): number {
    return this.engine.remaining(key);
  }

  retryAfter(key: string, options?: CheckOptions): number {
    if (this.engine instanceof TokenBucketLimiter) {
      return this.engine.retryAfter(key, options);
    }
    return this.engine.retryAfter(key);
  }
}