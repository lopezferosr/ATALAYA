export interface CrosshairEvent {
  source: string;
  time: number | null;
  price: number | null;
  symbol: string;
}

type Listener = (e: CrosshairEvent) => void;
const listeners = new Set<Listener>();

export const crosshairBus = {
  emit(e: CrosshairEvent) {
    listeners.forEach((l) => l(e));
  },
  on(fn: Listener) {
    listeners.add(fn);
    return () => {
      listeners.delete(fn);
    };
  },
};
