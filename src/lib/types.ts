export type MarketType = "spot" | "futures";

export type AlertType = "price" | "velocity";

export type PriceDirection = "above" | "below";

/** once: 达到后只推一次并自动暂停；repeat: 条件仍满足时按冷却重复推送 */
export type PriceNotifyMode = "once" | "repeat";

export type VelocityMode = "percent" | "absolute";

export type VelocityDirection = "up" | "down" | "both";

export interface MonitorRule {
  id: string;
  symbol: string;
  market: MarketType;
  enabled: boolean;
  alertType: AlertType;
  /** price alert */
  targetPrice?: number;
  priceDirection?: PriceDirection;
  priceNotifyMode?: PriceNotifyMode;
  /** velocity alert */
  windowSeconds?: number;
  changePercent?: number;
  changeAbsolute?: number;
  velocityMode?: VelocityMode;
  velocityDirection?: VelocityDirection;
  note?: string;
  cooldownSeconds: number;
  lastTriggeredAt?: number | null;
  createdAt: number;
  updatedAt: number;
}

export interface AppSettings {
  wecomWebhook: string;
  feishuWebhook: string;
  notifyChannels: ("wecom" | "feishu")[];
}

export interface AuthUser {
  username: string;
  /** scrypt salt:hash — never expose to client */
  passwordHash: string;
  updatedAt: number;
}

export interface PriceTick {
  symbol: string;
  market: MarketType;
  price: number;
  time: number;
}

export interface LivePrice {
  symbol: string;
  market: MarketType;
  price: number;
  change24h?: number;
  updatedAt: number;
}

export interface AlertLog {
  id: string;
  monitorId: string;
  symbol: string;
  market: MarketType;
  alertType: AlertType;
  message: string;
  createdAt: number;
  notifyOk: boolean;
}
