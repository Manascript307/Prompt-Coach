import type { KeyStatus } from "../lib/storage";
import { setKeyTestService } from "../services/keyTest";
import { DEFAULT_DAILY_LIMIT, setUsageService, type DailyUsage } from "../services/usage";

export type PageBackground = "light" | "dark";

export const PROTOTYPE_USAGE: Record<"normal" | "limitReached", DailyUsage> = {
  normal: { used: 0, limit: DEFAULT_DAILY_LIMIT },
  limitReached: { used: DEFAULT_DAILY_LIMIT, limit: DEFAULT_DAILY_LIMIT },
};

export function simulatedKeyStatus(key: string): Exclude<KeyStatus, "untested"> {
  return key.startsWith("AIza") ? "success" : "error";
}

// Installs fake demo behavior for the prototype without leaking mocks into real screens.
export function initPrototypeServices() {
  setKeyTestService({
    untestedHelp: (
      <>
        This is a simulated test. Try a sample key like <code>AIza-demo</code>.
      </>
    ),
    defaultErrorDetail: (
      <>
        Make sure the key starts with <code>AIza</code> and try again.
      </>
    ),
    testKey(apiKey: string) {
      return new Promise((resolve) => {
        window.setTimeout(() => {
          resolve({ status: simulatedKeyStatus(apiKey) });
        }, 1500);
      });
    },
  });

  setUsageService({
    async getDailyUsage() {
      return PROTOTYPE_USAGE.normal;
    },
  });
}
