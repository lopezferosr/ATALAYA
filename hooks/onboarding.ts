'use client';
import { createPersistentStore } from '@/utils/persistentStore';

/** Si ya se vio (o se saltó) el tutorial de bienvenida */
export const onboardingStore = createPersistentStore<{ seen: boolean; at: number | null }>('atalaya:onboarding', { seen: false, at: null });

export const markOnboardingSeen = () => onboardingStore.set({ seen: true, at: Date.now() });
