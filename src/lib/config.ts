/** Override endpoints when default Binance hosts are unreachable (e.g. need proxy / mirror). */
export const binanceConfig = {
  spotRest: process.env.BINANCE_SPOT_REST || "https://api.binance.com",
  futuresRest: process.env.BINANCE_FUTURES_REST || "https://fapi.binance.com",
  spotWs: process.env.BINANCE_SPOT_WS || "wss://stream.binance.com:9443",
  futuresWs: process.env.BINANCE_FUTURES_WS || "wss://fstream.binance.com",
  /** Optional HTTP(S) proxy, e.g. http://127.0.0.1:7890 */
  proxyUrl: process.env.HTTPS_PROXY || process.env.HTTP_PROXY || "",
};
