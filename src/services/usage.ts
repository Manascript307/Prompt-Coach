import { DAILY_LIMIT, getStorage, getTodayDate, setStorage } from "../lib/storage";

export type DailyUsage = {
  used: number;
  limit: number;
};

export type UsageService = {
  getDailyUsage: () => Promise<DailyUsage>;
};

export { DAILY_LIMIT, DAILY_LIMIT as DEFAULT_DAILY_LIMIT };

// Reads today's usage count from src/lib/storage.ts and resets when the date rolls over.
const defaultUsageService: UsageService = {
  async getDailyUsage(): Promise<DailyUsage> {
    const today = getTodayDate();
    const { usage } = await getStorage(["usage"]);

    if (usage.date !== today) {
      await setStorage({ usage: { date: today, count: 0 } });
      return { used: 0, limit: DAILY_LIMIT };
    }

    return {
      used: usage.count,
      limit: DAILY_LIMIT,
    };
  },
};

let activeUsageService: UsageService = defaultUsageService;

// Lets the prototype (or tests) supply sample usage counts.
export function setUsageService(service: UsageService) {
  activeUsageService = service;
}

export function getDailyUsage(): Promise<DailyUsage> {
  return activeUsageService.getDailyUsage();
}

export function isLimitReached(usage: DailyUsage): boolean {
  return usage.used >= usage.limit;
}
