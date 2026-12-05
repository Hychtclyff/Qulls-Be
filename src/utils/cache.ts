import { Redis } from "ioredis";

interface MemoryEntry {
  value: string;
  expiresAt: number;
}

const memoryStore = new Map<string, MemoryEntry>();
let redisClient: Redis | null = null;
let redisReady = false;
let cacheHits = 0;
let cacheMisses = 0;

function getRedisClient(): Redis | null {
  if (process.env.NODE_ENV === "test") return null;
  const url = process.env.REDIS_URL?.trim();
  if (!url) return null;

  if (!redisClient) {
    redisClient = new Redis(url, {
      lazyConnect: true,
      maxRetriesPerRequest: 1,
      connectTimeout: 1500,
      enableOfflineQueue: false,
    });

    redisClient.on("ready", () => {
      redisReady = true;
    });
    redisClient.on("error", () => {
      redisReady = false;
    });
    redisClient.on("close", () => {
      redisReady = false;
    });

    void redisClient.connect().catch(() => {
      redisReady = false;
    });
  }

  return redisClient;
}

function pruneMemoryIfLarge() {
  if (memoryStore.size <= 500) return;
  const now = Date.now();
  for (const [k, entry] of memoryStore.entries()) {
    if (entry.expiresAt <= now) {
      memoryStore.delete(k);
    }
  }
}

export const cacheService = {
  async get<T>(key: string): Promise<T | null> {
    const client = getRedisClient();
    if (client && redisReady) {
      try {
        const raw = await client.get(key);
        if (raw) {
          cacheHits += 1;
          return JSON.parse(raw) as T;
        }
      } catch {
        // Fallback to memory
      }
    }

    const mem = memoryStore.get(key);
    if (mem) {
      if (mem.expiresAt > Date.now()) {
        cacheHits += 1;
        return JSON.parse(mem.value) as T;
      }
      memoryStore.delete(key);
    }

    cacheMisses += 1;
    return null;
  },

  async set<T>(key: string, value: T, ttlSeconds: number): Promise<void> {
    const serialized = JSON.stringify(value);
    const client = getRedisClient();
    if (client && redisReady) {
      try {
        await client.set(key, serialized, "EX", ttlSeconds);
      } catch {
        // Fallback to memory
      }
    }

    pruneMemoryIfLarge();
    memoryStore.set(key, {
      value: serialized,
      expiresAt: Date.now() + ttlSeconds * 1000,
    });
  },

  async getOrSet<T>(
    key: string,
    ttlSeconds: number,
    fetcher: () => Promise<T>,
  ): Promise<T> {
    if (process.env.NODE_ENV === "test") {
      return fetcher();
    }
    const cached = await this.get<T>(key);
    if (cached !== null) {
      return cached;
    }
    const fresh = await fetcher();
    await this.set(key, fresh, ttlSeconds);
    return fresh;
  },

  async delByPrefix(prefix: string): Promise<void> {
    for (const k of memoryStore.keys()) {
      if (k.startsWith(prefix)) {
        memoryStore.delete(k);
      }
    }

    const client = getRedisClient();
    if (client && redisReady) {
      try {
        const keys = await client.keys(`${prefix}*`);
        if (keys.length > 0) {
          await client.del(...keys);
        }
      } catch {
        // Ignore Redis error
      }
    }
  },

  getStats() {
    getRedisClient();
    return {
      mode: redisReady ? ("redis" as const) : ("memory" as const),
      redisConfigured: Boolean(process.env.REDIS_URL?.trim()),
      redisConnected: redisReady,
      hits: cacheHits,
      misses: cacheMisses,
      memoryKeys: memoryStore.size,
    };
  },
};
