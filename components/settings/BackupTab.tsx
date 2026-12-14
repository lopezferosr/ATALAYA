'use client';
import { useRef, useState } from 'react';
import { Download, Upload } from 'lucide-react';
import { createBackup, downloadBackup, parseBackup, restoreBackup } from '@/utils/backup';
import type { BackupFile } from '@/utils/backup';
import Button from '@/components/ui/Button';

/** Exportar / importar toda la configuración (para pasarla del PC al móvil, o como copia) */
export default function BackupTab() {
  const [apiKey, setApiKey] = useState(false);
  const [shots, setShots] = useState(true);
  const [busy, setBusy] = useState(false);
  const [pending, setPending] = useState<{ file: BackupFile; summary: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);

  return (
    <div className="space-y-5 text-xs">
      <section className="space-y-2">
        <h3 className="text-[13px] font-semibold">Exportar</h3>
        <p className="text-[var(--muted)]">
          Descarga un archivo con tus ajustes, scripts, dibujos, indicadores, alertas, plantillas, watchlist, simulador y diario. Ábrelo en otro navegador o en el móvil con «Importar».
        </p>
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={shots} onChange={(e) => setShots(e.target.checked)} className="accent-[var(--accent)]" />
          Incluir capturas del diario (el archivo pesa más)
        </label>
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={apiKey} onChange={(e) => setApiKey(e.target.checked)} className="accent-[var(--accent)]" />
          Incluir mi API key de Twelve Data (guarda el archivo en un sitio seguro)
        </label>
        <Button
          variant="primary"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            try {
              downloadBackup(await createBackup({ includeApiKey: apiKey, includeShots: shots }));
            } finally {
              setBusy(false);
            }
          }}
        >
          <Download className="h-3.5 w-3.5" /> Descargar copia
        </Button>
      </section>

      <section className="space-y-2 border-t border-[var(--border)] pt-4">
        <h3 className="text-[13px] font-semibold">Importar</h3>
        <p className="text-[var(--muted)]">Sustituye los datos de este navegador por los del archivo. Si la copia no trae API key, se conserva la que tengas aquí.</p>
        <input
          ref={input}
          type="file"
          accept="application/json,.json"
          className="hidden"
          onChange={async (e) => {
            const f = e.target.files?.[0];
            e.target.value = '';
            if (!f) return;
            setError(null);
            try {
              setPending(parseBackup(await f.text()));
            } catch (err) {
              setPending(null);
              setError(err instanceof Error ? err.message : String(err));
            }
          }}
        />
        <Button onClick={() => input.current?.click()}>
          <Upload className="h-3.5 w-3.5" /> Elegir archivo…
        </Button>
        {error && <p className="text-[var(--down)]">{error}</p>}
        {pending && (
          <div className="space-y-2 rounded-lg border border-[var(--border)] p-3">
            <div>Copia del {new Date(pending.file.exportedAt).toLocaleString('es-ES')}:</div>
            <div className="text-[var(--muted)]">{pending.summary}</div>
            <div className="flex gap-2">
              <Button
                variant="danger"
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  try {
                    await restoreBackup(pending.file);
                    window.location.reload();
                  } catch (err) {
                    setError(err instanceof Error ? err.message : String(err));
                    setBusy(false);
                  }
                }}
              >
                Reemplazar mis datos y recargar
              </Button>
              <Button variant="ghost" onClick={() => setPending(null)}>Cancelar</Button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
