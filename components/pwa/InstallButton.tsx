'use client';
import { Download } from 'lucide-react';
import { pwaStore, promptInstall, openInstallHelp } from '@/hooks/pwa';

/** Botón de la barra superior: sólo aparece si la app se puede instalar y aún no lo está */
export default function InstallButton({ className }: { className: string }) {
  const pwa = pwaStore.use();
  if (pwa.standalone || (!pwa.canPrompt && !pwa.ios)) return null;
  return (
    <button
      className={className}
      title="Instalar la app"
      onClick={() => (pwa.canPrompt ? void promptInstall() : openInstallHelp())}
    >
      <Download className="h-4 w-4" />
    </button>
  );
}
