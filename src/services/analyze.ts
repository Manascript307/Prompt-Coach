import type { AnalyzePromptInput, AnalyzePromptResult } from "../background/gemini";

// Sends a prompt-analysis request to the background service worker.
export async function requestPromptAnalysis(
  payload: AnalyzePromptInput,
): Promise<AnalyzePromptResult> {
  const sendMessage = typeof chrome !== "undefined" ? chrome.runtime?.sendMessage : undefined;
  if (!sendMessage) {
    return { ok: false, error: "network" };
  }

  return new Promise((resolve) => {
    try {
      sendMessage({ type: "ANALYZE_PROMPT", payload }, (response) => {
        if (chrome?.runtime?.lastError || !response || typeof response !== "object") {
          resolve({ ok: false, error: "network" });
          return;
        }
        resolve(response as AnalyzePromptResult);
      });
    } catch {
      resolve({ ok: false, error: "network" });
    }
  });
}
