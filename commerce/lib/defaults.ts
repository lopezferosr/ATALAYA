import type { BusinessInfo, CostInputs } from './types';

export const DEFAULT_BUSINESS: BusinessInfo = {
  legalName: '',
  email: '',
  phone: '',
  address: '',
  country: 'España',
  vatId: '',
  shippingDays: '',
  processingDays: '1-2 días laborables',
  returnDays: 14,
  shippingZones: 'España peninsular',
  freeShippingThreshold: 0,
  returnShippingPaidBy: '',
};

/** Valores de partida editables. Son supuestos habituales, no datos reales de tu negocio. */
export const DEFAULT_COSTS: CostInputs = {
  unitCost: 0,
  shippingCost: 4.5,
  shippingCharged: 0,
  paymentFeePct: 2.9,
  paymentFeeFixed: 0.3,
  vatPct: 21,
  returnRatePct: 5,
  otherVariable: 0.8,
  cpa: 12,
  fixedMonthly: 60,
  targetMarginPct: 60,
};

export interface Preferences {
  currency: string;
  language: string;
  aiModel: string;
  aiWebResearch: boolean;
  lowMarginPct: number;
}

export const DEFAULT_PREFERENCES: Preferences = {
  currency: 'EUR',
  language: 'es',
  aiModel: 'claude-opus-5-5',
  aiWebResearch: true,
  lowMarginPct: 25,
};
