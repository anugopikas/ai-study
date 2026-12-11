const Redis = require("ioredis");

let redisClient;

function getRedisClient() {
  if (!process.env.REDIS_URL) return null;
  if (!redisClient) {
    redisClient = new Redis(process.env.REDIS_URL, {
      lazyConnect: true,
      maxRetriesPerRequest: 1,
      retryStrategy: () => null,
    });
    redisClient.on("error", () => {});
  }
  return redisClient;
}

async function ensureConnected(client) {
  if (!client) return false;
  if (client.status === "wait") {
    await client.connect();
  }
  return client.status === "ready" || client.status === "connecting";
}

async function cacheGet(key) {
  try {
    const client = getRedisClient();
    if (!(await ensureConnected(client))) return null;
    const raw = await client.get(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

async function cacheSet(key, value, ttlSeconds = 300) {
  try {
    const client = getRedisClient();
    if (!(await ensureConnected(client))) return false;
    await client.set(key, JSON.stringify(value), "EX", ttlSeconds);
    return true;
  } catch {
    return false;
  }
}

async function cacheDelete(keys) {
  try {
    const client = getRedisClient();
    if (!(await ensureConnected(client))) return false;
    const list = Array.isArray(keys) ? keys.filter(Boolean) : [keys];
    if (list.length) {
      await client.del(...list);
    }
    return true;
  } catch {
    return false;
  }
}

async function cacheDeletePattern(pattern) {
  try {
    const client = getRedisClient();
    if (!(await ensureConnected(client))) return false;
    const keys = await client.keys(pattern);
    if (keys.length) {
      await client.del(...keys);
    }
    return true;
  } catch {
    return false;
  }
}

async function incrementRateLimit(key, windowSeconds = 60) {
  try {
    const client = getRedisClient();
    if (!(await ensureConnected(client))) return null;
    const count = await client.incr(key);
    if (count === 1) {
      await client.expire(key, windowSeconds);
    }
    return count;
  } catch {
    return null;
  }
}

function resetRedisClientForTests() {
  redisClient = null;
}

module.exports = {
  getRedisClient,
  cacheGet,
  cacheSet,
  cacheDelete,
  cacheDeletePattern,
  incrementRateLimit,
  resetRedisClientForTests,
};
