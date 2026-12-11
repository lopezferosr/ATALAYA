'use client';
import { useMemo } from 'react';
import { DEFAULT_SYMBOLS } from '@/utils/defaults';
import { customSymbolsStore } from './stores';
import type { SymbolInfo } from '@/types';
import { normalizeSymbol } from '@/config/symbols';

export function useSymbols(): SymbolInfo[] {
  const custom = customSymbolsStore.use();
  return useMemo(() => {
    const map = new Map<string, SymbolInfo>();
    [...DEFAULT_SYMBOLS, ...custom].forEach((s) => map.set(s.symbol, normalizeSymbol(s)));
    return [...map.values()];
  }, [custom]);
}

export function findSymbol(list: SymbolInfo[], symbol: string): SymbolInfo {
  return (
    list.find((s) => s.symbol === symbol) ?? {
      symbol,
      name: symbol,
      provider: 'synthetic',
      category: 'custom',
      precision: 2,
    }
  );
}
