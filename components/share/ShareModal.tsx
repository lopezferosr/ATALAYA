'use client';
import { useEffect, useRef, useState } from 'react';
import { Check, Copy, Download, Loader2, Share2 } from 'lucide-react';
import Modal from '@/components/ui/Modal';
import { layoutStore, settingsStore, useAllScripts } from '@/hooks/stores';
import { feedStatusStore, modalStore, selectedDrawingStore } from '@/hooks/ephemeral';
import { useSymbols, findSymbol } from '@/hooks/useSymbols';
import { getChart } from '@/utils/chartRegistry';
import { tfSeconds } from '@/utils/timeframes';
import { SHARE_FORMATS, renderShareImage, canvasToBlob, type ShareFormat } from '@/utils/shareImage';
import { BRAND, SITE_URL } from '@/config/brand';

let lastFormat: ShareFormat = 'square';

/** «Compartir análisis»: imagen del gráfico activo con dibujos, indicadores y la marca de Atalaya */
export default function ShareModal() {
  const layout = layoutStore.use();
  const settings = settingsStore.use();
  const scripts = useAllScripts();
  const symbols = useSymbols();
  const pane = layout.panes[layout.activePane];
  const sym = findSymbol(symbols, pane.symbol);
  const [format, setFormat] = useState<ShareFormat>(lastFormat);
  const [caption, setCaption] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [url, setUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(true);
  const urlRef = useRef<string | null>(null);
  const close = () => modalStore.set(null);

  const indicatorNames = pane.indicators
    .filter((i) => i.visible)
    .map((i) => scripts.find((s) => s.id === i.scriptId)?.name)
    .filter((n): n is string => !!n);
  const indicatorKey = indicatorNames.join('|');

  // sin tiradores de selección en la imagen
  useEffect(() => selectedDrawingStore.set(null), []);

  // la imagen se prepara antes de pulsar «Compartir»: en iPhone la hoja nativa sólo se abre
  // si se llama en el mismo toque, sin esperas intermedias
  useEffect(() => {
    lastFormat = format;
    setBusy(true);
    const t = setTimeout(async () => {
      const entry = getChart(pane.id);
      if (!entry) {
        setError('No encuentro el gráfico. Ciérralo y vuelve a intentarlo.');
        setBusy(false);
        return;
      }
      try {
        const canvas = renderShareImage(
          entry.chart,
          {
            symbol: sym.symbol,
            name: sym.name,
            timeframe: pane.timeframe,
            candles: entry.candles(),
            precision: entry.precision?.() ?? sym.precision,
            tfSec: tfSeconds(pane.timeframe),
            indicators: indicatorKey ? indicatorKey.split('|') : [],
            caption,
            simulated: feedStatusStore.get()[pane.id]?.feed === 'synthetic',
          },
          format,
          settingsStore.get(),
        );
        const blob = await canvasToBlob(canvas);
        const stamp = new Date().toISOString().slice(0, 16).replace(/[-:T]/g, '');
        const f = new File([blob], `atalaya-${sym.symbol}-${pane.timeframe}-${stamp}.png`, { type: 'image/png' });
        if (urlRef.current) URL.revokeObjectURL(urlRef.current);
        urlRef.current = URL.createObjectURL(blob);
        setUrl(urlRef.current);
        setFile(f);
        setError(null);
      } catch (e) {
        setError(e instanceof Error ? e.message : 'No se pudo crear la imagen');
      }
      setBusy(false);
    }, caption ? 300 : 60);
    return () => clearTimeout(t);
  }, [format, caption, pane.id, pane.timeframe, sym.symbol, sym.name, sym.precision, indicatorKey, settings]);

  useEffect(() => () => {
    if (urlRef.current) URL.revokeObjectURL(urlRef.current);
  }, []);

  const text = `${caption.trim() ? `${caption.trim()}\n\n` : ''}${sym.symbol} · ${pane.timeframe} — analizado con ${BRAND.name} ${SITE_URL}`;
  const canShareFiles = !!file && typeof navigator !== 'undefined' && !!navigator.canShare?.({ files: [file] });
  const canCopy = typeof window !== 'undefined' && 'ClipboardItem' in window && !!navigator.clipboard?.write;

  const share = async () => {
    if (!file) return;
    try {
      await navigator.share({ files: [file], title: `${sym.symbol} · ${BRAND.name}`, text });
    } catch (e) {
      if ((e as Error).name !== 'AbortError') setError('No se pudo abrir la hoja de compartir. Descarga la imagen y súbela tú.');
    }
  };

  const download = () => {
    if (!file || !url) return;
    const a = document.createElement('a');
    a.href = url;
    a.download = file.name;
    document.body.appendChild(a);
    a.click();
    a.remove();
  };

  const copy = async () => {
    if (!file) return;
    try {
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': file })]);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setError('El navegador no deja copiar la imagen. Usa «Descargar».');
    }
  };

  const btn = 'inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-lg px-3 text-[13px] font-medium disabled:opacity-50 compact:h-12';

  return (
    <Modal title="Compartir análisis" onClose={close} width="max-w-2xl">
      <div className="flex flex-col gap-4 p-4 sm:flex-row">
        <div className="flex min-h-[220px] flex-1 items-center justify-center rounded-lg bg-[var(--bg)] p-2">
          {url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={url}
              alt={`Vista previa de ${sym.symbol}`}
              className={`max-h-[46dvh] w-auto max-w-full rounded-md shadow-lg transition-opacity sm:max-h-[60vh] ${busy ? 'opacity-60' : ''}`}
            />
          ) : (
            <Loader2 className="h-5 w-5 animate-spin text-[var(--muted)]" />
          )}
        </div>

        <div className="flex w-full flex-col gap-3 sm:w-60">
          <div>
            <div className="pb-1.5 text-[11px] uppercase tracking-wider text-[var(--muted)]">Formato</div>
            <div className="grid grid-cols-4 gap-1.5 sm:grid-cols-2">
              {(Object.keys(SHARE_FORMATS) as ShareFormat[]).map((f) => {
                const d = SHARE_FORMATS[f];
                const r = d.w / d.h;
                return (
                  <button
                    key={f}
                    onClick={() => setFormat(f)}
                    className={`flex flex-col items-center gap-1 rounded-lg border px-1 py-2 text-[11px] ${
                      f === format ? 'border-[var(--accent)] text-[var(--accent)]' : 'border-[var(--border)] text-[var(--muted)] hover:bg-[var(--hover)]'
                    }`}
                  >
                    <span className="flex h-7 items-center">
                      <span className="block rounded-[3px] border-[1.5px] border-current" style={{ width: r >= 1 ? 22 : 22 * r, height: r >= 1 ? 22 / r : 22 }} />
                    </span>
                    <span className="font-medium text-[var(--text)]">{d.label}</span>
                    <span className="leading-none">{d.hint}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <label className="block">
            <span className="pb-1.5 text-[11px] uppercase tracking-wider text-[var(--muted)]">Comentario (opcional)</span>
            <textarea
              value={caption}
              maxLength={140}
              rows={2}
              onChange={(e) => setCaption(e.target.value)}
              placeholder="Ej.: rotura del rango, objetivo en la resistencia"
              className="mt-1.5 w-full resize-none rounded-md border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-[16px] text-[var(--text)] outline-none focus:border-[var(--accent)] sm:text-[13px]"
            />
          </label>

          {error && <div className="rounded-md bg-[var(--down)]/10 p-2 text-[12px] text-[var(--down)]">{error}</div>}

          <div className="mt-auto flex flex-col gap-2">
            {canShareFiles && (
              <button className={`${btn} bg-[var(--accent)] text-white`} disabled={busy || !file} onClick={share}>
                <Share2 className="h-4 w-4" /> Compartir
              </button>
            )}
            <div className="flex gap-2">
              <button
                className={`${btn} ${canShareFiles ? 'border border-[var(--border)] hover:bg-[var(--hover)]' : 'bg-[var(--accent)] text-white'}`}
                disabled={busy || !file}
                onClick={download}
              >
                <Download className="h-4 w-4" /> Descargar
              </button>
              {canCopy && !canShareFiles && (
                <button className={`${btn} border border-[var(--border)] hover:bg-[var(--hover)]`} disabled={busy || !file} onClick={copy}>
                  {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />} {copied ? 'Copiada' : 'Copiar'}
                </button>
              )}
            </div>
            <p className="text-[11px] leading-relaxed text-[var(--muted)]">
              Se comparte el gráfico activo tal y como lo ves: velas, dibujos e indicadores.
            </p>
          </div>
        </div>
      </div>
    </Modal>
  );
}
