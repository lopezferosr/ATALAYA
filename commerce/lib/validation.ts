import { z } from 'zod';

const n = z.number().min(0);

export const CostsSchema = z.object({
  unitCost: n,
  shippingCost: n,
  shippingCharged: n,
  paymentFeePct: n.max(100),
  paymentFeeFixed: n,
  vatPct: n.max(100),
  returnRatePct: n.max(100),
  otherVariable: n,
  cpa: n,
  fixedMonthly: n,
  targetMarginPct: n.max(95),
});

export const BusinessSchema = z.object({
  legalName: z.string().max(200),
  email: z.string().max(200),
  phone: z.string().max(50),
  address: z.string().max(300),
  country: z.string().max(80),
  vatId: z.string().max(40),
  shippingDays: z.string().max(80),
  processingDays: z.string().max(80),
  returnDays: z.number().int().min(14, 'En la UE el mínimo legal es de 14 días').max(365),
  freeShippingThreshold: z.number().min(0).max(10000).default(0),
  shippingZones: z.string().max(300),
  returnShippingPaidBy: z.enum(['', 'cliente', 'tienda']).default(''),
});

export const PreferencesSchema = z.object({
  currency: z.string().length(3),
  language: z.string().min(2).max(5),
  aiModel: z.string().min(3).max(60),
  aiWebResearch: z.boolean(),
  lowMarginPct: z.number().min(0).max(90),
});

export const SupplierSchema = z.object({
  name: z.string().min(1).max(120),
  contactName: z.string().max(120).nullish(),
  email: z.string().max(200).nullish(),
  phone: z.string().max(50).nullish(),
  website: z.string().max(300).nullish(),
  country: z.string().max(80).nullish(),
  leadTimeDays: z.number().int().min(0).max(365).nullish(),
  shippingDays: z.number().int().min(0).max(365).nullish(),
  minOrderQty: z.number().int().min(0).nullish(),
  rating: z.number().int().min(1).max(5).nullish(),
  notes: z.string().max(4000).nullish(),
});

export const ExpenseSchema = z.object({
  storeId: z.string().nullish(),
  category: z.string().min(1).max(60),
  description: z.string().max(300).nullish(),
  amount: z.number().positive(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  recurring: z.boolean().default(false),
  channel: z.string().max(30).nullish(),
});
