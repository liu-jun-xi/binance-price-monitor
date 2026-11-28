import fs from "fs";
import path from "path";
import { hashPassword } from "./password";
import type { AlertLog, AppSettings, AuthUser, MonitorRule } from "./types";

const DATA_DIR = path.join(process.cwd(), "data");
const DB_PATH = path.join(DATA_DIR, "store.json");

interface Store {
  monitors: MonitorRule[];
  settings: AppSettings;
  logs: AlertLog[];
  user: AuthUser;
}

const DEFAULT_SETTINGS: AppSettings = {
  wecomWebhook: "",
  feishuWebhook: "",
  notifyChannels: ["wecom", "feishu"],
};

function defaultUser(): AuthUser {
  return {
    username: "admin",
    passwordHash: hashPassword("123456"),
    updatedAt: Date.now(),
  };
}

function emptyStore(): Store {
  return {
    monitors: [],
    settings: { ...DEFAULT_SETTINGS },
    logs: [],
    user: defaultUser(),
  };
}

function ensureStore(): Store {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(DB_PATH)) {
    const store = emptyStore();
    fs.writeFileSync(DB_PATH, JSON.stringify(store, null, 2), "utf-8");
    return store;
  }
  try {
    const raw = fs.readFileSync(DB_PATH, "utf-8");
    const parsed = JSON.parse(raw) as Partial<Store>;
    const store: Store = {
      monitors: parsed.monitors ?? [],
      settings: { ...DEFAULT_SETTINGS, ...(parsed.settings ?? {}) },
      logs: parsed.logs ?? [],
      user:
        parsed.user?.username && parsed.user?.passwordHash
          ? parsed.user
          : defaultUser(),
    };
    if (!parsed.user?.username || !parsed.user?.passwordHash) {
      writeStore(store);
    }
    return store;
  } catch {
    const store = emptyStore();
    fs.writeFileSync(DB_PATH, JSON.stringify(store, null, 2), "utf-8");
    return store;
  }
}

function writeStore(store: Store) {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(DB_PATH, JSON.stringify(store, null, 2), "utf-8");
}

export function listMonitors(): MonitorRule[] {
  return ensureStore().monitors.sort((a, b) => b.createdAt - a.createdAt);
}

export function getMonitor(id: string): MonitorRule | null {
  return ensureStore().monitors.find((m) => m.id === id) ?? null;
}

export function createMonitor(
  input: Omit<MonitorRule, "id" | "createdAt" | "updatedAt" | "lastTriggeredAt">
): MonitorRule {
  const store = ensureStore();
  const now = Date.now();
  const monitor: MonitorRule = {
    ...input,
    id: crypto.randomUUID(),
    symbol: input.symbol.toUpperCase(),
    lastTriggeredAt: null,
    createdAt: now,
    updatedAt: now,
  };
  store.monitors.unshift(monitor);
  writeStore(store);
  return monitor;
}

export function updateMonitor(
  id: string,
  patch: Partial<MonitorRule>
): MonitorRule | null {
  const store = ensureStore();
  const idx = store.monitors.findIndex((m) => m.id === id);
  if (idx < 0) return null;
  const next: MonitorRule = {
    ...store.monitors[idx],
    ...patch,
    id,
    symbol: (patch.symbol ?? store.monitors[idx].symbol).toUpperCase(),
    updatedAt: Date.now(),
  };
  store.monitors[idx] = next;
  writeStore(store);
  return next;
}

export function deleteMonitor(id: string): boolean {
  const store = ensureStore();
  const before = store.monitors.length;
  store.monitors = store.monitors.filter((m) => m.id !== id);
  if (store.monitors.length === before) return false;
  writeStore(store);
  return true;
}

export function markTriggered(
  id: string,
  at: number,
  extra?: Partial<MonitorRule>
) {
  updateMonitor(id, { lastTriggeredAt: at, ...extra });
}

export function getSettings(): AppSettings {
  return ensureStore().settings;
}

export function saveSettings(settings: AppSettings): AppSettings {
  const store = ensureStore();
  store.settings = settings;
  writeStore(store);
  return settings;
}

export function addAlertLog(log: Omit<AlertLog, "id">): AlertLog {
  const store = ensureStore();
  const entry: AlertLog = { ...log, id: crypto.randomUUID() };
  store.logs.unshift(entry);
  store.logs = store.logs.slice(0, 500);
  writeStore(store);
  return entry;
}

export function listAlertLogs(limit = 50): AlertLog[] {
  return ensureStore().logs.slice(0, limit);
}

export function getAuthUser(): AuthUser {
  return ensureStore().user;
}

export function updateAuthUser(input: {
  username: string;
  passwordHash: string;
}): AuthUser {
  const store = ensureStore();
  store.user = {
    username: input.username,
    passwordHash: input.passwordHash,
    updatedAt: Date.now(),
  };
  writeStore(store);
  return store.user;
}
