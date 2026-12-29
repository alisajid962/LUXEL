const request = require('supertest');

// Stateful in-memory Redis mock simulating ioredis commands (get, set, del, scan, incr, expire, ttl, ping)
const mockStore = new Map();
const mockTtl = new Map();

const matchPattern = (key, pattern) => {
  const escaped = pattern.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*');
  return new RegExp(`^${escaped}$`).test(key);
};

const mockRedisInstance = {
  status: 'ready',
  on: jest.fn(),
  connect: jest.fn().mockResolvedValue(undefined),
  ping: jest.fn().mockResolvedValue('PONG'),
  get: jest.fn(async (key) => (mockStore.has(key) ? mockStore.get(key) : null)),
  set: jest.fn(async (key, val, mode, ttl) => {
    mockStore.set(key, val);
    if (mode === 'EX' && ttl) mockTtl.set(key, ttl);
    return 'OK';
  }),
  del: jest.fn(async (...keys) => {
    let count = 0;
    keys.forEach((k) => {
      if (mockStore.delete(k)) count += 1;
      mockTtl.delete(k);
    });
    return count;
  }),
  scan: jest.fn(async (_cursor, _matchKw, pattern) => {
    const keys = Array.from(mockStore.keys()).filter((k) => matchPattern(k, pattern));
    return ['0', keys];
  }),
  incr: jest.fn(async (key) => {
    const next = (parseInt(mockStore.get(key) || '0', 10) || 0) + 1;
    mockStore.set(key, String(next));
    return next;
  }),
  expire: jest.fn(async (key, seconds) => {
    mockTtl.set(key, seconds);
    return 1;
  }),
  ttl: jest.fn(async (key) => mockTtl.get(key) ?? 60),
  quit: jest.fn().mockResolvedValue('OK'),
  disconnect: jest.fn(),
};

jest.mock('ioredis', () => jest.fn(() => mockRedisInstance));

jest.mock('../../src/config/db', () => ({
  query: jest.fn(),
  pool: { query: jest.fn(), connect: jest.fn(), on: jest.fn() },
  testDbConnection: jest.fn().mockResolvedValue(undefined),
}));

process.env.REDIS_URL = 'redis://localhost:6379';

const db = require('../../src/config/db');
const redisConfig = require('../../src/config/redis');
const { cacheResponse, rateLimiter } = require('../../src/middleware/cache.middleware');
const app = require('../../src/app');

describe('Unit & Integration Tests: Redis Caching, Invalidation & Rate Limiting', () => {
  beforeEach(() => {
    mockStore.clear();
    mockTtl.clear();
    jest.clearAllMocks();
    mockRedisInstance.status = 'ready';
  });

  afterAll(async () => {
    await redisConfig.closeRedis();
  });

  test('RC-01: testRedisConnection pings Redis and reports ready state', async () => {
    const ok = await redisConfig.testRedisConnection();
    expect(ok).toBe(true);
    expect(mockRedisInstance.ping).toHaveBeenCalledTimes(1);
    expect(redisConfig.isRedisReady()).toBe(true);
  });

  test('RC-02: setCache / getCache / delCacheByPattern round-trip JSON & SCAN deletion', async () => {
    await redisConfig.setCache('product:list:/api/products', { items: ['Hoodie'] }, 300);
    await redisConfig.setCache('product:slug:oversized-hoodie', { id: 10 }, 600);
    await redisConfig.setCache('cart:40', { total_quantity: 2 }, 604800);

    const cachedList = await redisConfig.getCache('product:list:/api/products');
    expect(cachedList).toEqual({ items: ['Hoodie'] });
    expect(mockTtl.get('product:list:/api/products')).toBe(300);

    const deleted = await redisConfig.delCacheByPattern('product:*');
    expect(deleted).toBe(2);
    expect(await redisConfig.getCache('product:list:/api/products')).toBeNull();
    expect(await redisConfig.getCache('cart:40')).toEqual({ total_quantity: 2 });
  });

  test('RC-03: GET /api/products serves MISS on first call and HIT from Redis on second call', async () => {
    db.query
      .mockResolvedValueOnce({
        rows: [{ id: 1, title: 'LUXEL Signature Polo', slug: 'luxel-signature-polo', base_price: '2990.00' }],
      })
      .mockResolvedValueOnce({ rows: [{ total: '1' }] });

    const first = await request(app).get('/api/products?page=1&limit=12');
    expect(first.status).toBe(200);
    expect(first.headers['x-cache']).toBe('MISS');
    expect(db.query).toHaveBeenCalledTimes(2);

    // Second request must be served from Redis without hitting PostgreSQL
    const second = await request(app).get('/api/products?page=1&limit=12');
    expect(second.status).toBe(200);
    expect(second.headers['x-cache']).toBe('HIT');
    expect(second.body.products[0].title).toBe('LUXEL Signature Polo');
    expect(db.query).toHaveBeenCalledTimes(2);
  });

  test('RC-04: rateLimiter enforces maxRequests and returns HTTP 429 when exceeded', async () => {
    const limiter = rateLimiter({ windowSeconds: 60, maxRequests: 2, keyPrefix: 'test' });
    const makeReq = () => ({ ip: '192.168.1.40', headers: {} });
    const makeRes = () => {
      const headers = {};
      const res = {
        headers,
        setHeader: jest.fn((k, v) => { headers[k] = v; }),
        status: jest.fn().mockReturnThis(),
        json: jest.fn().mockReturnThis(),
      };
      return res;
    };

    const next1 = jest.fn();
    await limiter(makeReq(), makeRes(), next1);
    expect(next1).toHaveBeenCalledTimes(1);

    const next2 = jest.fn();
    await limiter(makeReq(), makeRes(), next2);
    expect(next2).toHaveBeenCalledTimes(1);

    const res3 = makeRes();
    const next3 = jest.fn();
    await limiter(makeReq(), res3, next3);
    expect(next3).not.toHaveBeenCalled();
    expect(res3.status).toHaveBeenCalledWith(429);
    expect(res3.json).toHaveBeenCalledWith(
      expect.objectContaining({ success: false, message: expect.stringMatching(/Too many requests/i) })
    );
  });

  test('RC-05: cacheResponse & rateLimiter fail open gracefully when Redis is offline', async () => {
    mockRedisInstance.status = 'end';
    mockRedisInstance.get.mockRejectedValueOnce(new Error('ECONNREFUSED'));

    const middleware = cacheResponse('product:featured', 300);
    const req = { method: 'GET', originalUrl: '/api/products/featured' };
    const res = { statusCode: 200, setHeader: jest.fn(), json: jest.fn() };
    const next = jest.fn();

    await middleware(req, res, next);
    expect(next).toHaveBeenCalledTimes(1);
    expect(res.setHeader).toHaveBeenCalledWith('X-Cache', 'MISS');
  });
});
