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

type ChromeTab = {
  id?: number;
  url?: string;
  active?: boolean;
};

type ChromeCommand = {
  name?: string;
  description?: string;
  shortcut?: string;
};

type MessageSender = {
  id?: string;
  url?: string;
  tab?: ChromeTab;
};

type ChromeApi = {
  runtime?: {
    id?: string;
    lastError?: { message?: string };
    openOptionsPage?: () => void;
    sendMessage?: (message: unknown, callback?: (response: unknown) => void) => void;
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
      removeListener?: (
        callback: (
          message: unknown,
          sender: MessageSender,
          sendResponse: (response: unknown) => void,
        ) => boolean | void,
      ) => void;
    };
  };
  commands?: {
    onCommand?: {
      addListener: (callback: (command: string, tab?: ChromeTab) => void) => void;
    };
    getAll?: (callback: (commands: ChromeCommand[]) => void) => void;
  };
  tabs?: {
    query?: (
      queryInfo: { active?: boolean; currentWindow?: boolean },
      callback: (tabs: ChromeTab[]) => void,
    ) => void;
    sendMessage?: (tabId: number, message: unknown, callback?: (response: unknown) => void) => void;
    create?: (createProperties: { url: string }, callback?: (tab: ChromeTab) => void) => void;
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
