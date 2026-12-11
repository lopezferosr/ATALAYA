'use client';
import { useState } from 'react';
import type { ReactNode } from 'react';
import type { ChartSettings, ChartType, LineStyleName, TimezoneId } from '@/types';
import { settingsStore } from '@/hooks/stores';
import { DEFAULT_SETTINGS, THEME_PRESETS } from '@/utils/defaults';
import Modal from '@/components/ui/Modal';
import ColorField from '@/components/ui/ColorField';
import Button from '@/components/ui/Button';

type Tab = 'candles' | 'canvas' | 'scale' | 'themes' | 'data';
const TABS: { id: Tab; label: string }[] = [
  { id: 'candles', label: 'Velas' },
  { id: 'canvas', label: 'Lienzo / Fondo' },
  { id: 'scale', label: 'Crosshair y Escala' },
  { id: 'themes', label: 'Temas rápidos' },
  { id: 'data', label: 'Datos' },
];

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3 py-1.5 text-xs">
      <span className="text-[var(--muted)]">{label}</span>
      {children}
    </div>
  );
}

function Toggle({ checked, onChange }: { checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <button
      onClick={() => onChange(!checked)}
      className={`relative h-5 w-9 rounded-full transition-colors ${checked ? 'bg-[#2962ff]' : 'bg-[var(--border)]'}`}
    >
      <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white transition-all ${checked ? 'left-[18px]' : 'left-0.5'}`} />
    </button>
  );
}

const selectCls = 'rounded border border-[var(--border)] bg-[var(--bg)] px-2 py-1 text-xs';

export default function SettingsModal({ onClose }: { onClose: () => void }) {
  const s = settingsStore.use();
  const [tab, setTab] = useState<Tab>('candles');
  // Cambios en tiempo real: cada cambio se aplica y se guarda al instante
  const set = (patch: Partial<ChartSettings>) => settingsStore.set({ ...settingsStore.get(), ...patch });

  return (
    <Modal
      title="Configuración del gráfico"
      onClose={onClose}
      width="max-w-2xl"
      footer={
        <>
          <Button variant="ghost" onClick={() => settingsStore.set({ ...DEFAULT_SETTINGS, twelveDataApiKey: s.twelveDataApiKey })}>
            Restablecer valores
          </Button>
          <Button variant="primary" onClick={onClose}>Listo</Button>
        </>
      }
    >
      <div className="flex min-h-[420px]">
        <nav className="w-44 shrink-0 border-r border-[var(--border)] p-2">
          {TABS.map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`block w-full rounded px-3 py-2 text-left text-xs ${tab === t.id ? 'bg-[#2962ff]/15 text-[#2962ff]' : 'hover:bg-[var(--hover)]'}`}
            >
              {t.label}
            </button>
          ))}
        </nav>
        <div className="flex-1 overflow-y-auto p-4">
          {tab === 'candles' && (
            <div>
              <Row label="Tipo de gráfico">
                <select className={selectCls} value={s.chartType} onChange={(e) => set({ chartType: e.target.value as ChartType })}>
                  <option value="candles">Velas japonesas</option>
                  <option value="hollow">Velas huecas</option>
                  <option value="bars">Barras OHLC</option>
                  <option value="line">Línea</option>
                  <option value="area">Área</option>
                </select>
              </Row>
              <ColorField label="Cuerpo alcista" value={s.upColor} onChange={(v) => set({ upColor: v })} />
              <ColorField label="Cuerpo bajista" value={s.downColor} onChange={(v) => set({ downColor: v })} />
              <ColorField label="Mecha alcista" value={s.wickUpColor} onChange={(v) => set({ wickUpColor: v })} />
              <ColorField label="Mecha bajista" value={s.wickDownColor} onChange={(v) => set({ wickDownColor: v })} />
              <ColorField label="Borde alcista" value={s.borderUpColor} onChange={(v) => set({ borderUpColor: v })} />
              <ColorField label="Borde bajista" value={s.borderDownColor} onChange={(v) => set({ borderDownColor: v })} />
              <ColorField label="Color línea / área" value={s.lineColor} onChange={(v) => set({ lineColor: v })} />
            </div>
          )}
          {tab === 'canvas' && (
            <div>
              <Row label="Fondo">
                <select className={selectCls} value={s.bgMode} onChange={(e) => set({ bgMode: e.target.value as 'solid' | 'gradient' })}>
                  <option value="solid">Sólido</option>
                  <option value="gradient">Degradado vertical</option>
                </select>
              </Row>
              {s.bgMode === 'solid' ? (
                <ColorField label="Color de fondo" value={s.bgColor} onChange={(v) => set({ bgColor: v })} />
              ) : (
                <>
                  <ColorField label="Color superior" value={s.bgTopColor} onChange={(v) => set({ bgTopColor: v })} />
                  <ColorField label="Color inferior" value={s.bgBottomColor} onChange={(v) => set({ bgBottomColor: v })} />
                </>
              )}
              <Row label="Cuadrícula vertical"><Toggle checked={s.vertGridVisible} onChange={(v) => set({ vertGridVisible: v })} /></Row>
              {s.vertGridVisible && <ColorField label="Color cuadrícula vertical" value={s.vertGridColor} onChange={(v) => set({ vertGridColor: v })} />}
              <Row label="Cuadrícula horizontal"><Toggle checked={s.horzGridVisible} onChange={(v) => set({ horzGridVisible: v })} /></Row>
              {s.horzGridVisible && <ColorField label="Color cuadrícula horizontal" value={s.horzGridColor} onChange={(v) => set({ horzGridColor: v })} />}
              <ColorField label="Texto de los ejes" value={s.textColor} onChange={(v) => set({ textColor: v })} />
              <ColorField label="Bordes de los ejes" value={s.scaleBorderColor} onChange={(v) => set({ scaleBorderColor: v })} />
            </div>
          )}
          {tab === 'scale' && (
            <div>
              <Row label="Estilo de línea del cursor">
                <select className={selectCls} value={s.crosshairStyle} onChange={(e) => set({ crosshairStyle: e.target.value as LineStyleName })}>
                  <option value="dotted">Punteada</option>
                  <option value="solid">Continua</option>
                  <option value="dashed">Discontinua</option>
                </select>
              </Row>
              <ColorField label="Color del crosshair" value={s.crosshairColor} onChange={(v) => set({ crosshairColor: v })} />
              <Row label="Zona horaria">
                <select className={selectCls} value={s.timezone} onChange={(e) => set({ timezone: e.target.value as TimezoneId })}>
                  <option value="UTC">UTC</option>
                  <option value="America/New_York">America/New_York</option>
                  <option value="Europe/Madrid">Europe/Madrid</option>
                  <option value="Asia/Tokyo">Asia/Tokyo</option>
                </select>
              </Row>
              <Row label="Cuenta regresiva de cierre de vela"><Toggle checked={s.showCountdown} onChange={(v) => set({ showCountdown: v })} /></Row>
            </div>
          )}
          {tab === 'themes' && (
            <div className="grid grid-cols-2 gap-3">
              {Object.entries(THEME_PRESETS).map(([id, t]) => {
                const bg = t.values.bgMode === 'gradient' ? `linear-gradient(${t.values.bgTopColor}, ${t.values.bgBottomColor})` : t.values.bgColor;
                return (
                  <button
                    key={id}
                    onClick={() => set(t.values)}
                    className="overflow-hidden rounded-md border border-[var(--border)] text-left hover:border-[#2962ff]"
                  >
                    <div className="relative h-20" style={{ background: bg }}>
                      <svg viewBox="0 0 100 40" className="absolute inset-0 h-full w-full" preserveAspectRatio="none">
                        {[10, 22, 34, 46, 58, 70, 82].map((x, i) => {
                          const up = i % 3 !== 1;
                          const y = 12 + ((i * 7) % 14);
                          return (
                            <g key={x}>
                              <line x1={x + 3} x2={x + 3} y1={y - 5} y2={y + 15} stroke={up ? s.upColor : s.downColor} strokeWidth="0.8" />
                              <rect x={x} y={y} width="6" height="10" fill={up ? s.upColor : s.downColor} />
                            </g>
                          );
                        })}
                      </svg>
                    </div>
                    <div className="px-3 py-2 text-xs font-medium">{t.label}</div>
                  </button>
                );
              })}
            </div>
          )}
          {tab === 'data' && (
            <div className="space-y-3 text-xs">
              <p className="text-[var(--muted)]">
                Las criptomonedas usan la API pública de Binance (REST + WebSocket). Para Forex, metales e índices
                (XAUUSD, EURUSD, NAS100) puedes pegar tu API Key de <span className="text-[var(--text)]">Twelve Data</span>.
                Sin clave se usa un generador OHLCV realista para que todo funcione al instante.
              </p>
              <label className="block">
                <span className="mb-1 block text-[var(--muted)]">API Key de Twelve Data</span>
                <input
                  type="password"
                  value={s.twelveDataApiKey}
                  onChange={(e) => set({ twelveDataApiKey: e.target.value })}
                  placeholder="Pega aquí tu API Key"
                  className="w-full rounded border border-[var(--border)] bg-[var(--bg)] px-2 py-1.5 font-mono"
                />
              </label>
              <p className="text-[var(--muted)]">
                Plan gratuito: ~8 peticiones/minuto. El precio en vivo se consulta cada 15 s por símbolo. Si la petición
                falla, el gráfico vuelve automáticamente al generador sintético y muestra un aviso.
              </p>
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
}
