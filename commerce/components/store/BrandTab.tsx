'use client';

import { useMemo, useState } from 'react';
import { Download, Wand2 } from 'lucide-react';
import { buildLogoSvg, FONT_OPTIONS, FONT_PAIRS, googleFontsHref, SYMBOL_NAMES } from '@/lib/brandkit';
import { contrast, ensureAccessible, paletteFromHue, readableOn } from '@/lib/color';
import type { Brand, Palette } from '@/lib/types';
import { Badge, Button, Card, CardHeader, EmptyState, Field, Input, Notice, OriginBadge, Select, Textarea, cx } from '../ui';
import type { TabProps } from './StoreWorkspace';

const PALETTE_LABELS: Record<keyof Palette, string> = {
  primary: 'Principal', primaryText: 'Texto sobre principal', accent: 'Acento', background: 'Fondo', surface: 'Superficie', text: 'Texto', muted: 'Texto secundario', border: 'Bordes',
};

export function BrandTab({ store, save, goTo }: TabProps) {
  const initial = store.brand as Brand | null;
  const [b, setB] = useState<Brand | null>(initial);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ tone: 'ok' | 'bad'; text: string } | null>(null);
  const svg = useMemo(() => (b ? buildLogoSvg({ name: b.name, style: b.logo.style, symbol: b.logo.symbol, palette: b.palette, font: b.fonts.heading }) : ''), [b]);

  if (!b) return <Card><EmptyState title="Aún no hay marca" text="Genérala desde la pestaña Generación." action={<button className="text-sm font-medium text-brand" onClick={() => goTo('generar')}>Ir a Generación</button>} /></Card>;

  const setPal = (k: keyof Palette, v: string) => {
    const palette = { ...b.palette, [k]: v };
    if (k === 'primary') palette.primaryText = readableOn(v);
    setB({ ...b, palette });
  };

  async function persist() {
    if (!b) return;
    setSaving(true);
    setMsg(null);
    try {
      await save({ brand: { ...b, origin: b.origin === 'ia' || b.origin === 'plantilla' ? b.origin : 'usuario' } });
      setMsg({ tone: 'ok', text: 'Marca guardada' });
    } catch (e) {
      setMsg({ tone: 'bad', text: (e as Error).message });
    }
    setSaving(false);
  }

  const textContrast = contrast(b.palette.text, b.palette.background);
  const btnContrast = contrast(b.palette.primaryText, b.palette.primary);

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
      <link rel="stylesheet" href={googleFontsHref(b.fonts)} />
      <div className="space-y-6">
        <Card>
          <CardHeader title="Nombre y mensaje" action={<OriginBadge origin={b.origin} />} />
          <div className="space-y-4 p-5">
            <div>
              <p className="mb-2 text-[13px] font-medium text-ink-2">Opciones de nombre</p>
              <div className="flex flex-wrap gap-2">
                {b.nameOptions.map((o) => (
                  <button key={o.name} title={o.rationale} onClick={() => setB({ ...b, name: o.name })} className={cx('rounded-full border px-3 py-1.5 text-sm transition', o.name === b.name ? 'border-brand bg-brand-soft font-medium text-brand-ink' : 'border-line hover:border-ink-3')}>
                    {o.name}
                  </button>
                ))}
              </div>
              <p className="mt-2 text-xs text-ink-3">Antes de registrar el nombre, comprueba el dominio y las bases de marcas (OEPM, EUIPO). La plataforma no puede garantizar su disponibilidad.</p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Nombre de marca"><Input value={b.name} onChange={(e) => setB({ ...b, name: e.target.value })} /></Field>
              <Field label="Eslogan"><Input value={b.tagline} onChange={(e) => setB({ ...b, tagline: e.target.value })} /></Field>
            </div>
            <Field label="Misión"><Textarea rows={2} value={b.mission} onChange={(e) => setB({ ...b, mission: e.target.value })} /></Field>
            <div className="grid gap-4 sm:grid-cols-3">
              <Field label="Tono" hint="Separado por comas"><Input value={b.voice.tone.join(', ')} onChange={(e) => setB({ ...b, voice: { ...b.voice, tone: e.target.value.split(',').map((x) => x.trim()) } })} /></Field>
              <Field label="Sí hacemos"><Textarea rows={3} value={b.voice.do.join('\n')} onChange={(e) => setB({ ...b, voice: { ...b.voice, do: e.target.value.split('\n') } })} /></Field>
              <Field label="Evitamos"><Textarea rows={3} value={b.voice.dont.join('\n')} onChange={(e) => setB({ ...b, voice: { ...b.voice, dont: e.target.value.split('\n') } })} /></Field>
            </div>
          </div>
        </Card>

        <Card>
          <CardHeader
            title="Identidad visual"
            action={<Button variant="secondary" onClick={() => setB({ ...b, palette: ensureAccessible(paletteFromHue(Math.floor(Math.random() * 360), (['neutro', 'calido', 'frio', 'vibrante'] as const)[Math.floor(Math.random() * 4)])) })}><Wand2 size={14} /> Otra paleta</Button>}
          />
          <div className="space-y-5 p-5">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {(Object.keys(PALETTE_LABELS) as (keyof Palette)[]).map((k) => (
                <label key={k} className="flex items-center gap-2.5 rounded-lg border border-line p-2">
                  <input type="color" value={b.palette[k]} onChange={(e) => setPal(k, e.target.value)} className="size-8 cursor-pointer rounded border-0 bg-transparent p-0" />
                  <span className="min-w-0 leading-tight"><span className="block truncate text-xs font-medium">{PALETTE_LABELS[k]}</span><span className="text-[11px] text-ink-3 uppercase">{b.palette[k]}</span></span>
                </label>
              ))}
            </div>
            <div className="flex flex-wrap gap-2 text-xs">
              <Badge tone={textContrast >= 4.5 ? 'ok' : 'bad'}>Contraste texto {textContrast.toFixed(1)}:1</Badge>
              <Badge tone={btnContrast >= 4.5 ? 'ok' : 'bad'}>Contraste botón {btnContrast.toFixed(1)}:1</Badge>
              <span className="text-ink-3">Al guardar se corrigen los contrastes por debajo de AA (4,5:1).</span>
            </div>
            <div className="grid gap-4 sm:grid-cols-4">
              <Field label="Pareja tipográfica">
                <Select value={FONT_PAIRS.find((f) => f.heading === b.fonts.heading && f.body === b.fonts.body)?.id ?? ''} onChange={(e) => { const f = FONT_PAIRS.find((x) => x.id === e.target.value); if (f) setB({ ...b, fonts: { heading: f.heading, body: f.body } }); }}>
                  <option value="">Personalizada</option>
                  {FONT_PAIRS.map((f) => <option key={f.id} value={f.id}>{f.heading} + {f.body}</option>)}
                </Select>
              </Field>
              <Field label="Títulos"><Select value={b.fonts.heading} onChange={(e) => setB({ ...b, fonts: { ...b.fonts, heading: e.target.value } })}>{FONT_OPTIONS.map((f) => <option key={f}>{f}</option>)}</Select></Field>
              <Field label="Texto"><Select value={b.fonts.body} onChange={(e) => setB({ ...b, fonts: { ...b.fonts, body: e.target.value } })}>{FONT_OPTIONS.map((f) => <option key={f}>{f}</option>)}</Select></Field>
              <Field label={`Redondeo: ${b.radius}px`}><input type="range" min={0} max={24} value={b.radius} onChange={(e) => setB({ ...b, radius: Number(e.target.value) })} className="mt-2 w-full accent-brand" /></Field>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Estilo de logotipo">
                <Select value={b.logo.style} onChange={(e) => setB({ ...b, logo: { ...b.logo, style: e.target.value as Brand['logo']['style'] } })}>
                  <option value="simbolo">Símbolo + nombre</option><option value="monograma">Monograma + nombre</option><option value="wordmark">Solo nombre (wordmark)</option>
                </Select>
              </Field>
              <Field label="Símbolo">
                <Select value={b.logo.symbol} disabled={b.logo.style !== 'simbolo'} onChange={(e) => setB({ ...b, logo: { ...b.logo, symbol: e.target.value as Brand['logo']['symbol'] } })}>
                  {SYMBOL_NAMES.map((s) => <option key={s} value={s}>{s}</option>)}
                </Select>
              </Field>
            </div>
          </div>
        </Card>
        <div className="flex items-center gap-3">
          <Button onClick={persist} disabled={saving}>{saving ? 'Guardando…' : 'Guardar marca'}</Button>
          {msg && <Notice tone={msg.tone}>{msg.text}</Notice>}
        </div>
      </div>

      <div className="space-y-4 lg:sticky lg:top-16 lg:self-start">
        <Card className="overflow-hidden">
          <div className="grid place-items-center p-8" style={{ background: b.palette.background }}>
            <div dangerouslySetInnerHTML={{ __html: svg }} className="[&_svg]:h-12 [&_svg]:w-auto" />
          </div>
          <div className="grid place-items-center p-6" style={{ background: b.palette.primary }}>
            <div className="text-center" style={{ color: b.palette.primaryText, fontFamily: `'${b.fonts.heading}'` }}>
              <p className="text-2xl font-bold">{b.name}</p>
              <p className="mt-1 text-sm opacity-90" style={{ fontFamily: `'${b.fonts.body}'` }}>{b.tagline}</p>
            </div>
          </div>
          <div className="space-y-3 p-5" style={{ background: b.palette.background, color: b.palette.text, fontFamily: `'${b.fonts.body}'` }}>
            <p className="text-lg font-semibold" style={{ fontFamily: `'${b.fonts.heading}'` }}>Así se verá tu tienda</p>
            <p className="text-sm" style={{ color: b.palette.muted }}>Texto de ejemplo con la tipografía y los colores de tu marca.</p>
            <span className="inline-block px-4 py-2 text-sm font-semibold" style={{ background: b.palette.primary, color: b.palette.primaryText, borderRadius: b.radius }}>Comprar ahora</span>
          </div>
        </Card>
        <div className="flex gap-2">
          <a href={`/api/stores/${store.id}/logo`} className="inline-flex h-9 flex-1 items-center justify-center gap-2 rounded-lg border border-line bg-white text-sm font-medium hover:bg-canvas"><Download size={14} /> Logo SVG</a>
          <a href={`/api/stores/${store.id}/logo?tipo=icono`} className="inline-flex h-9 flex-1 items-center justify-center gap-2 rounded-lg border border-line bg-white text-sm font-medium hover:bg-canvas"><Download size={14} /> Icono SVG</a>
        </div>
        <p className="text-xs text-ink-3">Las descargas usan la última versión guardada. Logotipo original generado geométricamente con tipografías de licencia libre (OFL).</p>
      </div>
    </div>
  );
}
