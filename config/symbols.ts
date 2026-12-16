import type { AssetClass, SymbolInfo } from '@/types';

/**
 * Registro de símbolos por categoría.
 *  - CRYPTO → Binance (REST + WebSocket público, sin API key)
 *  - FOREX & METALS → /api/market (Twelve Data con API key; Yahoo Finance sin ella)
 */
export const CRYPTO_SYMBOLS: SymbolInfo[] = [
  { symbol: 'BTCUSDT', name: 'Bitcoin / Tether', provider: 'binance', category: 'crypto', precision: 2, contractSize: 1, basePrice: 95000, dailyVol: 0.03 },
  { symbol: 'ETHUSDT', name: 'Ethereum / Tether', provider: 'binance', category: 'crypto', precision: 2, contractSize: 1, basePrice: 3500, dailyVol: 0.035 },
  { symbol: 'SOLUSDT', name: 'Solana / Tether', provider: 'binance', category: 'crypto', precision: 3, contractSize: 1, basePrice: 190, dailyVol: 0.045 },
  { symbol: 'BNBUSDT', name: 'BNB / Tether', provider: 'binance', category: 'crypto', precision: 2, contractSize: 1, basePrice: 700, dailyVol: 0.03 },
  { symbol: 'XRPUSDT', name: 'XRP / Tether', provider: 'binance', category: 'crypto', precision: 4, contractSize: 1, basePrice: 2.2, dailyVol: 0.05 },
];

export const FOREX_METAL_SYMBOLS: SymbolInfo[] = [
  { symbol: 'XAUUSD', name: 'Oro Spot / Dólar', provider: 'market', providerSymbol: 'XAU/USD', yahooSymbol: 'GC=F', spot: { swissquote: 'XAU/USD', goldApi: 'XAU' }, capitalSymbol: 'GOLD', category: 'metal', precision: 2, basePrice: 2650, dailyVol: 0.009, contractSize: 100 },
  { symbol: 'XAGUSD', name: 'Plata / Dólar', provider: 'market', providerSymbol: 'XAG/USD', yahooSymbol: 'SI=F', spot: { swissquote: 'XAG/USD', goldApi: 'XAG' }, capitalSymbol: 'SILVER', category: 'metal', precision: 3, basePrice: 31, dailyVol: 0.015, contractSize: 5000 },
  { symbol: 'EURUSD', name: 'Euro / Dólar', provider: 'market', providerSymbol: 'EUR/USD', yahooSymbol: 'EURUSD=X', category: 'forex', precision: 5, basePrice: 1.085, dailyVol: 0.0045, contractSize: 100000 },
  { symbol: 'GBPUSD', name: 'Libra / Dólar', provider: 'market', providerSymbol: 'GBP/USD', yahooSymbol: 'GBPUSD=X', category: 'forex', precision: 5, basePrice: 1.27, dailyVol: 0.005, contractSize: 100000 },
  { symbol: 'USDJPY', name: 'Dólar / Yen', provider: 'market', providerSymbol: 'USD/JPY', yahooSymbol: 'JPY=X', category: 'forex', precision: 3, basePrice: 152, dailyVol: 0.006, contractSize: 100000 },
  { symbol: 'NAS100', name: 'Nasdaq 100', provider: 'market', providerSymbol: 'NDX', yahooSymbol: '^NDX', oandaSymbol: 'NAS100_USD', capitalSymbol: 'US100', category: 'index', precision: 2, basePrice: 21000, dailyVol: 0.012, contractSize: 1 },
];

export const SYMBOL_REGISTRY: SymbolInfo[] = [...CRYPTO_SYMBOLS, ...FOREX_METAL_SYMBOLS];

export function assetClassOf(s: SymbolInfo): AssetClass {
  return s.category === 'crypto' || s.provider === 'binance' ? 'crypto' : 'forex';
}

export const ASSET_CLASS_LABEL: Record<AssetClass, string> = { crypto: 'Cripto', forex: 'Forex/Oro' };

/** Twelve Data: "EURUSD" → "EUR/USD" si no hay mapeo explícito */
export function toTwelveDataSymbol(s: SymbolInfo): string {
  if (s.providerSymbol) return s.providerSymbol;
  return /^[A-Z]{6}$/.test(s.symbol) ? `${s.symbol.slice(0, 3)}/${s.symbol.slice(3)}` : s.symbol;
}

/** OANDA: "XAU/USD" → "XAU_USD", "EURUSD" → "EUR_USD" si no hay mapeo explícito */
export function toOandaSymbol(s: SymbolInfo): string {
  if (s.oandaSymbol) return s.oandaSymbol;
  return toTwelveDataSymbol(s).replace('/', '_');
}

/** Capital.com (epic): "GOLD", "US100"… o "EURUSD" si no hay mapeo explícito */
export function toCapitalSymbol(s: SymbolInfo): string {
  if (s.capitalSymbol) return s.capitalSymbol;
  return toTwelveDataSymbol(s).replace('/', '');
}

/** Yahoo: "EURUSD" → "EURUSD=X", "XAU/USD" → "XAUUSD=X" si no hay mapeo explícito */
export function toYahooSymbol(s: SymbolInfo): string {
  if (s.yahooSymbol) return s.yahooSymbol;
  const base = (s.providerSymbol ?? s.symbol).replace('/', '');
  return /^[A-Z]{6}$/.test(base) ? `${base}=X` : base;
}

/** Normaliza símbolos guardados por versiones anteriores */
export function normalizeSymbol(s: SymbolInfo): SymbolInfo {
  const provider = (s.provider as string) === 'twelvedata' ? 'market' : s.provider;
  return provider === s.provider ? s : { ...s, provider };
}
