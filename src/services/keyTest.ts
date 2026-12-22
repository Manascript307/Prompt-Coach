import type { ReactNode } from "react";
import type { TestKeyStatus } from "../background/gemini";
import type { KeyStatus } from "../lib/storage";

export type KeyTestResult = {
  status: Exclude<KeyStatus, "untested">;
  errorDetail?: ReactNode;
};

export type KeyTestService = {
  testKey: (apiKey: string) => Promise<KeyTestResult>;
  untestedHelp: ReactNode;
  defaultErrorDetail: ReactNode;
};

function mapBackgroundStatus(status: TestKeyStatus): KeyTestResult {
  switch (status) {
    case "ok":
      return { status: "success" };
    case "wrongKey":
      return {
        status: "error",
        errorDetail: "That API key was not accepted. Check your key and try again.",
      };
    case "rateLimited":
      return {
        status: "error",
        errorDetail: "Too many requests right now. Wait a moment and try again.",
      };
    case "network":
      return {
        status: "error",
        errorDetail: "Couldn’t reach Gemini. Check your internet connection and try again.",
      };
  }
}

// Default extension key tester: delegates via chrome.runtime.sendMessage to the background worker.
const defaultKeyTestService: KeyTestService = {
  untestedHelp: "We’ll send a small check to Gemini to confirm your key works.",
  defaultErrorDetail: "Check that your Gemini API key is valid and try again.",
  async testKey(apiKey: string): Promise<KeyTestResult> {
    if (!apiKey.trim()) {
      return {
        status: "error",
        errorDetail: "Paste your Gemini API key before testing.",
      };
    }

    const sendMessage = typeof chrome !== "undefined" ? chrome.runtime?.sendMessage : undefined;
    if (!sendMessage) {
      return {
        status: "error",
        errorDetail: "Load the extension in Chrome to test a real Gemini API key.",
      };
    }

    return new Promise((resolve) => {
      try {
        sendMessage({ type: "TEST_GEMINI_KEY", apiKey }, (response) => {
          if (chrome?.runtime?.lastError) {
            resolve(mapBackgroundStatus("network"));
            return;
          }
          const status = (response as { status?: TestKeyStatus } | undefined)?.status;
          if (
            status === "ok" ||
            status === "wrongKey" ||
            status === "rateLimited" ||
            status === "network"
          ) {
            resolve(mapBackgroundStatus(status));
            return;
          }
          resolve(mapBackgroundStatus("network"));
        });
      } catch {
        resolve(mapBackgroundStatus("network"));
      }
    });
  },
};

let activeKeyTestService: KeyTestService = defaultKeyTestService;

// Lets the prototype (or tests) supply a custom key-testing implementation.
export function setKeyTestService(service: KeyTestService) {
  activeKeyTestService = service;
}

export function getKeyTestCopy() {
  return {
    untestedHelp: activeKeyTestService.untestedHelp,
    defaultErrorDetail: activeKeyTestService.defaultErrorDetail,
  };
}

export async function testGeminiKey(apiKey: string): Promise<KeyTestResult> {
  return activeKeyTestService.testKey(apiKey);
}
