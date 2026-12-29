const Redis = require('ioredis');

const REDIS_URL = process.env.REDIS_URL || '';
let redisClient = null;
let redisReady = false;

/**
 * Lazily initialize and return the singleton ioredis client.
 * Returns null if REDIS_URL is not configured so local dev & tests run offline safely.
 */
const getRedisClient = () => {
  if (!REDIS_URL) return null;
  if (redisClient) return redisClient;

  redisClient = new Redis(REDIS_URL, {
    lazyConnect: true,
    maxRetriesPerRequest: 1,
    enableOfflineQueue: false,
    connectTimeout: 5000,
    ...(REDIS_URL.startsWith('rediss://') ? { tls: { rejectUnauthorized: false } } : {}),
    retryStrategy(times) {
      if (process.env.NODE_ENV === 'test' || times > 3) return null;
      return Math.min(times * 200, 2000);
    },
  });

  redisClient.on('ready', () => {
    redisReady = true;
  });

  redisClient.on('error', (err) => {
    redisReady = false;
    if (process.env.NODE_ENV !== 'test') {
      console.warn('⚠️ Redis warning (falling back to DB):', err.message);
    }
  });

  redisClient.on('close', () => {
    redisReady = false;
  });

  return redisClient;
};

const isRedisReady = () => {
  const client = getRedisClient();
  return Boolean(client && (redisReady || client.status === 'ready'));
};

const testRedisConnection = async () => {
  const client = getRedisClient();
  if (!client) {
    console.warn('⚠️ REDIS_URL not set. Running without Redis cache.');
    return false;
  }
  try {
    if (client.status === 'wait') {
      await client.connect();
    }
    const pong = await client.ping();
    redisReady = pong === 'PONG';
    console.log('✅ Connected to Redis cache');
    return true;
  } catch (err) {
    redisReady = false;
    console.warn('⚠️ Redis unavailable (continuing without cache):', err.message);
    return false;
  }
};

/**
 * Fetch and parse a JSON-serialized value from Redis.
 * Fails gracefully by returning null if Redis is offline or key does not exist.
 */
const getCache = async (key) => {
  const client = getRedisClient();
  if (!client || !isRedisReady()) return null;
  try {
    const raw = await client.get(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
};

/**
 * Store a JSON-serialized value in Redis with an expiration TTL (seconds).
 */
const setCache = async (key, value, ttlSeconds = 300) => {
  const client = getRedisClient();
  if (!client || !isRedisReady()) return false;
  try {
    const payload = JSON.stringify(value);
    if (ttlSeconds > 0) {
      await client.set(key, payload, 'EX', ttlSeconds);
    } else {
      await client.set(key, payload);
    }
    return true;
  } catch {
    return false;
  }
};

/**
 * Delete one or more exact keys from Redis.
 */
const delCache = async (...keys) => {
  const client = getRedisClient();
  if (!client || !isRedisReady() || keys.length === 0) return 0;
  try {
    return await client.del(...keys);
  } catch {
    return 0;
  }
};

/**
 * Non-blocking pattern invalidation using SCAN (avoids blocking O(N) KEYS command).
 */
const delCacheByPattern = async (pattern) => {
  const client = getRedisClient();
  if (!client || !isRedisReady()) return 0;
  try {
    let cursor = '0';
    let deleted = 0;
    do {
      const [nextCursor, keys] = await client.scan(cursor, 'MATCH', pattern, 'COUNT', 100);
      cursor = nextCursor;
      if (keys.length > 0) {
        deleted += await client.del(...keys);
      }
    } while (cursor !== '0');
    return deleted;
  } catch {
    return 0;
  }
};

const closeRedis = async () => {
  if (redisClient) {
    try {
      await redisClient.quit();
    } catch {
      redisClient.disconnect();
    }
    redisClient = null;
    redisReady = false;
  }
};

module.exports = {
  getRedisClient,
  isRedisReady,
  testRedisConnection,
  getCache,
  setCache,
  delCache,
  delCacheByPattern,
  closeRedis,
};
