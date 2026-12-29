const { getRedisClient, isRedisReady, getCache, setCache } = require('../config/redis');

/**
 * Cache-Aside Express middleware.
 * Checks Redis using keyBuilder(req); on HIT returns cached JSON immediately with X-Cache: HIT.
 * On MISS intercepts res.json() to persist the 2xx response in Redis with ttlSeconds.
 */
const cacheResponse = (keyBuilder, ttlSeconds = 300) => async (req, res, next) => {
  if (req.method !== 'GET') return next();

  const cacheKey = typeof keyBuilder === 'function' ? keyBuilder(req) : keyBuilder;
  const cached = await getCache(cacheKey);
  if (cached !== null) {
    res.setHeader('X-Cache', 'HIT');
    return res.json(cached);
  }

  res.setHeader('X-Cache', 'MISS');
  const originalJson = res.json.bind(res);
  res.json = (body) => {
    if (res.statusCode >= 200 && res.statusCode < 300 && body && body.success !== false) {
      setCache(cacheKey, body, ttlSeconds).catch(() => {});
    }
    return originalJson(body);
  };

  return next();
};

/**
 * Redis Fixed-Window Rate Limiter middleware.
 * Uses atomic INCR + EXPIRE on key `rate:<prefix>:<ip>` and fails open if Redis is offline.
 */
const rateLimiter = ({ windowSeconds = 60, maxRequests = 60, keyPrefix = 'api' } = {}) => {
  return async (req, res, next) => {
    const client = getRedisClient();
    if (!client || !isRedisReady()) {
      return next();
    }

    const clientIp = req.ip || req.headers['x-forwarded-for'] || 'unknown';
    const key = `rate:${keyPrefix}:${clientIp}`;

    try {
      const count = await client.incr(key);
      if (count === 1) {
        await client.expire(key, windowSeconds);
      }
      const ttl = await client.ttl(key);
      const remaining = Math.max(0, maxRequests - count);

      res.setHeader('X-RateLimit-Limit', String(maxRequests));
      res.setHeader('X-RateLimit-Remaining', String(remaining));
      res.setHeader('X-RateLimit-Reset', String(ttl > 0 ? ttl : windowSeconds));

      if (count > maxRequests) {
        return res.status(429).json({
          success: false,
          message: 'Too many requests, please try again later.',
          retryAfter: ttl > 0 ? ttl : windowSeconds,
        });
      }
      return next();
    } catch {
      // Fail open so transient Redis errors do not block legitimate API traffic
      return next();
    }
  };
};

module.exports = {
  cacheResponse,
  rateLimiter,
};
