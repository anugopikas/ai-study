const Redis = require("ioredis");

let redisClient = null;
let lastFailureAt = 0;
const RECONNECT_COOLDOWN_MS = 15000;

function getRedisClient() {
  if (!process.env.REDIS_URL) return null;
  if (redisClient && (redisClient.status === "end" || redisClient.status === "close")) {
    if (Date.now() - lastFailureAt < RECONNECT_COOLDOWN_MS) {
      return null;
    }
    redisClient = null;
  }
  if (!redisClient) {
    if (lastFailureAt && Date.now() - lastFailureAt < RECONNECT_COOLDOWN_MS) {
      return null;
    }
    redisClient = new Redis(process.env.REDIS_URL, {
      lazyConnect: true,
      maxRetriesPerRequest: 1,
      connectTimeout: 1500,
      commandTimeout: 1500,
      retryStrategy: () => null,
    });
    redisClient.on("error", () => {
      lastFailureAt = Date.now();
    });
  }
  return redisClient;
}

async function ensureConnected(client) {
  if (!client) return false;
  if (client.status === "wait") {
    try {
      await client.connect();
    } catch {
      lastFailureAt = Date.now();
      return false;
    }
  }
  return client.status === "ready" || client.status === "connecting";
}

async function pingRedis() {
  try {
    const client = getRedisClient();
    if (!(await ensureConnected(client))) return false;
    if (typeof client.ping !== "function") return client.status === "ready";
    const pong = await client.ping();
    return pong === "PONG";
  } catch {
    return false;
  }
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
    if (typeof client.scan === "function") {
      let cursor = "0";
      do {
        const [nextCursor, keys] = await client.scan(cursor, "MATCH", pattern, "COUNT", 100);
        cursor = nextCursor;
        if (keys.length) {
          await client.del(...keys);
        }
      } while (cursor !== "0");
    } else if (typeof client.keys === "function") {
      const keys = await client.keys(pattern);
      if (keys.length) {
        await client.del(...keys);
      }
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
  lastFailureAt = 0;
}

module.exports = {
  getRedisClient,
  pingRedis,
  cacheGet,
  cacheSet,
  cacheDelete,
  cacheDeletePattern,
  incrementRateLimit,
  resetRedisClientForTests,
};
