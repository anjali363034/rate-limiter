
// tests/limiter.test.ts
import { describe, it } from 'node:test';
import assert from 'node:assert';
import { RateLimiter, FakeClock } from '../index.js';

describe('RateLimiter', () => {
  const clock = new FakeClock();

  it('sliding window: allows then blocks', () => {
    const limiter = new RateLimiter(
      { algorithm: 'sliding-window', limit: 2, windowMs: 1000 },
      clock
    );

    assert.strictEqual(limiter.allow('u1'), true);
    assert.strictEqual(limiter.allow('u1'), true);
    assert.strictEqual(limiter.allow('u1'), false);
  });

  it('sliding window: resets after window', () => {
    const limiter = new RateLimiter(
      { algorithm: 'sliding-window', limit: 1, windowMs: 100 },
      clock
    );

    limiter.allow('u2');
    assert.strictEqual(limiter.allow('u2'), false);

    clock.advance(100);
    assert.strictEqual(limiter.allow('u2'), true);
  });

  it('token bucket: allows burst then refills', () => {
    const limiter = new RateLimiter(
      { algorithm: 'token-bucket', limit: 3, windowMs: 100 },
      clock
    );

    assert.strictEqual(limiter.allow('u3'), true);
    assert.strictEqual(limiter.allow('u3'), true);
    assert.strictEqual(limiter.allow('u3'), true);
    assert.strictEqual(limiter.allow('u3'), false);

    clock.advance(100);
    assert.strictEqual(limiter.allow('u3'), true);
  });

  it('weighted: heavy request costs more', () => {
    const limiter = new RateLimiter(
      { algorithm: 'token-bucket', limit: 5, windowMs: 100 },
      clock
    );

    assert.strictEqual(limiter.allow('u4', { cost: 3 }), true);
    assert.strictEqual(limiter.remaining('u4'), 2);

    assert.strictEqual(limiter.allow('u4', { cost: 2 }), true);
    assert.strictEqual(limiter.remaining('u4'), 0);

    assert.strictEqual(limiter.allow('u4'), false);
  });
});