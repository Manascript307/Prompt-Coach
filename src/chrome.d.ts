// Minimal Chrome Extension MV3 declarations so the project compiles without @types/chrome.
type StorageChange = {
  oldValue?: unknown;
  newValue?: unknown;
};

type StorageArea = {
  get: (keys: string | string[] | null, callback: (items: Record<string, unknown>) => void) => void;
  set: (items: Record<string, unknown>, callback?: () => void) => void;
  remove: (keys: string | string[], callback?: () => void) => void;
};

type MessageSender = {
  id?: string;
  url?: string;
  tab?: unknown;
};

type ChromeApi = {
  runtime?: {
    id?: string;
    lastError?: { message?: string };
    openOptionsPage?: () => void;
    sendMessage?: (message: unknown, callback: (response: unknown) => void) => void;
    onInstalled?: {
      addListener: (callback: (details: { reason: string }) => void) => void;
    };
    onMessage?: {
      addListener: (
        callback: (
          message: unknown,
          sender: MessageSender,
          sendResponse: (response: unknown) => void,
        ) => boolean | void,
      ) => void;
    };
  };
  storage?: {
    local?: StorageArea;
    onChanged?: {
      addListener: (
        callback: (changes: Record<string, StorageChange>, areaName: string) => void,
      ) => void;
      removeListener: (
        callback: (changes: Record<string, StorageChange>, areaName: string) => void,
      ) => void;
    };
  };
};

declare const chrome: ChromeApi | undefined;
