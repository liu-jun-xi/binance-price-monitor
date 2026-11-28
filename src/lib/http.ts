import { binanceConfig } from "./config";

type Dispatcher = { close?: () => void };

let agent: Dispatcher | undefined;
let agentUrl = "";

async function getDispatcher(): Promise<Dispatcher | undefined> {
  if (!binanceConfig.proxyUrl) return undefined;
  if (agent && agentUrl === binanceConfig.proxyUrl) return agent;
  try {
    const undici = await import("undici");
    agent = new undici.ProxyAgent(binanceConfig.proxyUrl) as Dispatcher;
    agentUrl = binanceConfig.proxyUrl;
    return agent;
  } catch (err) {
    console.warn("[http] proxy init failed, using direct fetch", err);
    return undefined;
  }
}

export async function httpFetch(url: string, init?: RequestInit) {
  const dispatcher = await getDispatcher();
  if (!dispatcher) return fetch(url, init);
  const undici = await import("undici");
  return undici.fetch(url, {
    ...init,
    dispatcher: dispatcher as never,
  }) as unknown as Response;
}
