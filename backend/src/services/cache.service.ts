// Hybrid Caching Client (In-memory Fallback Cache Engine)
class LocalCacheStore {
  private store = new Map<string, { value: string; expiresAt: number }>();
  private sortedSets = new Map<string, Map<string, number>>();

  // Get value from cache with TTL validation checks
  public async get(key: string): Promise<string | null> {
    const item = this.store.get(key);
    if (!item) return null;
    if (Date.now() > item.expiresAt) {
      this.store.delete(key);
      return null;
    }
    return item.value;
  }

  // Set key-value pair in cache with expiration limit
  public async set(key: string, value: string, ttlSeconds?: number): Promise<void> {
    const ttl = ttlSeconds ? ttlSeconds * 1000 : 3600 * 1000; // default 1 hour TTL
    this.store.set(key, {
      value,
      expiresAt: Date.now() + ttl
    });
  }

  // Delete key from cache
  public async del(key: string): Promise<void> {
    this.store.delete(key);
    this.sortedSets.delete(key);
  }

  // Add member with score to sorted set cache (e.g. Leaderboard ELO rating index)
  public async zAdd(key: string, member: string, score: number): Promise<void> {
    let set = this.sortedSets.get(key);
    if (!set) {
      set = new Map<string, number>();
      this.sortedSets.set(key, set);
    }
    set.set(member, score);
  }

  // Query members of sorted set sorted descending by ELO score limits
  public async zRange(key: string, start: number, end: number): Promise<string[]> {
    const set = this.sortedSets.get(key);
    if (!set) return [];
    
    const sorted = Array.from(set.entries())
      .sort((a, b) => b[1] - a[1])
      .map(entry => entry[0]);

    return sorted.slice(start, end + 1);
  }
}

export const cacheService = new LocalCacheStore();
export default cacheService;
