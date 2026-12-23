import type { NicheId } from '@/lib/generator/niches';
import type { Palette } from '@/lib/types';

/**
 * Ilustraciones originales en SVG con los colores de la marca. Ocupan el lugar de las fotos mientras no hay
 * imágenes autorizadas. Son decorativas: representan el tipo de producto, nunca el producto concreto.
 */

/** Escenas: 0 portada, 1 en casa, 2 composición, 3 medidas. */
export const ART_SCENES = 4;

function mix(a: string, b: string, t: number): string {
  const ch = (h: string, i: number) => parseInt(h.slice(1 + i * 2, 3 + i * 2), 16);
  return `#${[0, 1, 2].map((i) => Math.round(ch(a, i) * (1 - t) + ch(b, i) * t).toString(16).padStart(2, '0')).join('')}`;
}

interface Tones {
  main: string;
  dark: string;
  soft: string;
  pale: string;
  accent: string;
  white: string;
  line: string;
}

/** Cada objeto se dibuja centrado en (0,0), con la base en y=170 y unos 360 px de ancho. */
const OBJECTS: Record<NicheId, (t: Tones) => string> = {
  calzado: (t) => `
    <path d="M-185 60C-185 20-180-40-165-70c14-8 34-4 48 8 20 16 46 14 62-6 10-12 24-14 34-4C20-28 62 4 118 18c40 10 66 30 68 66 0 14-6 22-18 22H-165c-14 0-20-8-20-22z" fill="${t.main}"/>
    <path d="M-185 60c0-14 1-30 3-46 40 10 74 32 92 92h-75c-14 0-20-8-20-22z" fill="${t.dark}"/>
    <path d="M100 13c6 2 12 4 18 5 40 10 66 30 68 66 0 14-6 22-18 22H84c-6-36 0-70 16-93z" fill="${t.soft}"/>
    <path d="M-190 100h380c4 0 6 3 6 8v14c0 24-14 38-38 38h-312c-24 0-40-14-40-38v-14c0-5 1-8 4-8z" fill="${t.white}"/>
    <path d="M-193 132h388" stroke="${t.pale}" stroke-width="8"/>
    <path d="M-28-52l-34 34M2-32l-32 34M34-12L4 22M68 4L38 40" stroke="${t.white}" stroke-width="11" stroke-linecap="round"/>
    <path d="M-120-62c-10 30-10 60 0 84" stroke="${t.accent}" stroke-width="12" fill="none" stroke-linecap="round"/>`,
  ropa: (t) => `
    <path d="M-70-170c20 34 120 34 140 0l96 46c12 6 16 16 12 28l-26 74-52-14v196c0 8-6 14-14 14H-86c-8 0-14-6-14-14V-36l-52 14-26-74c-4-12 0-22 12-28z" fill="${t.main}"/>
    <path d="M-70-170c20 34 120 34 140 0l-18-8c-18 22-86 22-104 0z" fill="${t.dark}"/>
    <path d="M100-36v196c0 8-6 14-14 14H40c30-60 46-130 60-210z" fill="${t.dark}" opacity=".35"/>
    <rect x="28" y="-70" width="44" height="50" rx="6" fill="${t.accent}"/>
    <path d="M-100 140H100" stroke="${t.soft}" stroke-width="6" stroke-dasharray="10 9"/>`,
  mascotas: (t) => `
    <path d="M-150 60h300l34 92c4 12-4 20-16 20h-336c-12 0-20-8-16-20z" fill="${t.main}"/>
    <ellipse cx="0" cy="60" rx="152" ry="34" fill="${t.dark}"/>
    <path d="M-120 58c10-34 50-30 58-10 14-34 60-34 72 0 10-26 50-24 58 2 14-14 44-6 50 10-60 26-180 26-238-2z" fill="${t.accent}"/>
    <g fill="${t.white}"><ellipse cx="0" cy="136" rx="22" ry="17"/><circle cx="-26" cy="112" r="9"/><circle cx="-9" cy="103" r="9"/><circle cx="9" cy="103" r="9"/><circle cx="26" cy="112" r="9"/></g>
    <g transform="translate(-20 -70) rotate(-20)"><rect x="-70" y="-16" width="140" height="32" fill="${t.white}"/><circle cx="-74" cy="-18" r="24" fill="${t.white}"/><circle cx="-74" cy="18" r="24" fill="${t.white}"/><circle cx="74" cy="-18" r="24" fill="${t.white}"/><circle cx="74" cy="18" r="24" fill="${t.white}"/></g>`,
  infantil: (t) => `
    <rect x="-150" y="140" width="300" height="30" rx="15" fill="${t.dark}"/>
    <rect x="-10" y="-130" width="20" height="280" rx="10" fill="${t.white}"/>
    <rect x="-130" y="86" width="260" height="54" rx="27" fill="${t.main}"/>
    <rect x="-108" y="32" width="216" height="54" rx="27" fill="${t.accent}"/>
    <rect x="-86" y="-22" width="172" height="54" rx="27" fill="${t.soft}"/>
    <rect x="-64" y="-76" width="128" height="54" rx="27" fill="${t.main}"/>
    <circle cx="0" cy="-116" r="40" fill="${t.accent}"/>
    <circle cx="-13" cy="-120" r="5" fill="${t.dark}"/><circle cx="13" cy="-120" r="5" fill="${t.dark}"/><path d="M-12-104c8 8 16 8 24 0" stroke="${t.dark}" stroke-width="5" fill="none" stroke-linecap="round"/>`,
  belleza: (t) => `
    <rect x="-110" y="-60" width="130" height="230" rx="26" fill="${t.main}"/>
    <rect x="-110" y="10" width="130" height="96" fill="${t.white}"/>
    <path d="M-88 40h70M-88 60h86M-88 80h48" stroke="${t.main}" stroke-width="7" stroke-linecap="round"/>
    <rect x="-78" y="-92" width="66" height="34" rx="6" fill="${t.dark}"/>
    <path d="M-66-92v-40c0-30 42-30 42 0v40z" fill="${t.accent}"/>
    <rect x="46" y="70" width="140" height="100" rx="20" fill="${t.white}"/>
    <rect x="38" y="40" width="156" height="42" rx="12" fill="${t.dark}"/>
    <path d="M120-10c-24-30-10-66 0-80 10 14 24 50 0 80z" fill="${t.accent}"/>`,
  cocina: (t) => `
    <path d="M-120-70c0-20 14-30 14-44h72c0 14 14 24 14 44v216c0 14-10 24-24 24h-52c-14 0-24-10-24-24z" fill="${t.main}"/>
    <path d="M-120 30h100v56h-100z" fill="${t.dark}"/>
    <rect x="-112" y="-164" width="84" height="50" rx="12" fill="${t.accent}"/>
    <path d="M-100-60v80" stroke="${t.white}" stroke-width="9" stroke-linecap="round" opacity=".6"/>
    <path d="M30 40h120v90c0 24-16 40-40 40H70c-24 0-40-16-40-40z" fill="${t.white}"/>
    <path d="M150 62c50-6 50 66-4 64" stroke="${t.white}" stroke-width="16" fill="none"/>
    <path d="M30 84h120" stroke="${t.accent}" stroke-width="12"/>
    <path d="M66 14c-14-18 14-28 0-48M108 14c-14-18 14-28 0-48" stroke="${t.dark}" stroke-width="8" fill="none" stroke-linecap="round" opacity=".45"/>`,
  tecnologia: (t) => `
    <path d="M-130 50C-150-190 150-190 130 50" stroke="${t.dark}" stroke-width="30" fill="none" stroke-linecap="round"/>
    <path d="M-98 0C-104-134 104-134 98 0" stroke="${t.soft}" stroke-width="14" fill="none" stroke-linecap="round"/>
    <rect x="-172" y="10" width="74" height="150" rx="34" fill="${t.main}"/>
    <rect x="98" y="10" width="74" height="150" rx="34" fill="${t.main}"/>
    <rect x="-108" y="26" width="34" height="118" rx="17" fill="${t.white}"/>
    <rect x="74" y="26" width="34" height="118" rx="17" fill="${t.white}"/>
    <circle cx="-142" cy="85" r="12" fill="${t.accent}"/><circle cx="142" cy="85" r="12" fill="${t.accent}"/>`,
  deporte: (t) => `
    <rect x="-120" y="-2" width="240" height="26" rx="6" fill="${t.white}"/>
    <rect x="-150" y="-80" width="46" height="182" rx="16" fill="${t.main}"/><rect x="104" y="-80" width="46" height="182" rx="16" fill="${t.main}"/>
    <rect x="-190" y="-50" width="40" height="122" rx="14" fill="${t.dark}"/><rect x="150" y="-50" width="40" height="122" rx="14" fill="${t.dark}"/>
    <path d="M-50-2v26M-25-2v26M0-2v26M25-2v26M50-2v26" stroke="${t.soft}" stroke-width="6"/>
    <rect x="-150" y="126" width="260" height="44" rx="22" fill="${t.accent}"/><circle cx="130" cy="126" r="44" fill="${t.accent}"/><path d="M130 100a26 26 0 1 1-24 36M130 114a12 12 0 1 1-10 18" stroke="${t.dark}" stroke-width="7" fill="none" stroke-linecap="round"/>`,
  joyeria: (t) => `
    <circle cx="0" cy="62" r="96" fill="none" stroke="${t.accent}" stroke-width="26"/>
    <path d="M-66-12a100 100 0 0 1 40-24" stroke="${t.white}" stroke-width="8" fill="none" stroke-linecap="round"/>
    <path d="M-66-112l26-36h80l26 36-66 82z" fill="${t.main}"/>
    <path d="M-66-112H66L0-30z" fill="${t.dark}" opacity=".5"/>
    <path d="M-28-112L0-30l28-82-14-36h-28z" fill="${t.soft}"/>
    <path d="M120-120v44M98-98h44M-130-60v32M-146-44h32" stroke="${t.white}" stroke-width="8" stroke-linecap="round"/>`,
  viaje: (t) => `
    <path d="M-50-130c0-54 100-54 100 0" stroke="${t.dark}" stroke-width="20" fill="none"/>
    <path d="M-120-30c0-66 50-104 120-104S120-96 120-30v164c0 22-14 36-36 36H-84c-22 0-36-14-36-36z" fill="${t.main}"/>
    <path d="M-150 30c-16 0-20 10-20 24v70c0 16 8 24 24 24h26V30zM150 30c16 0 20 10 20 24v70c0 16-8 24-24 24h-26V30z" fill="${t.dark}"/>
    <rect x="-84" y="34" width="168" height="110" rx="20" fill="${t.soft}"/>
    <path d="M-84 74H84" stroke="${t.dark}" stroke-width="7"/><rect x="-10" y="68" width="20" height="34" rx="8" fill="${t.accent}"/>
    <path d="M-76-40H76" stroke="${t.accent}" stroke-width="12" stroke-linecap="round"/>`,
  motor: (t) => `
    <rect x="-150" y="-60" width="230" height="200" rx="34" fill="${t.main}"/>
    <rect x="-126" y="-36" width="182" height="82" rx="16" fill="${t.dark}"/>
    <path d="M-96 26a62 62 0 0 1 122 0" stroke="${t.white}" stroke-width="10" fill="none" stroke-linecap="round"/><path d="M-35 28L-6-8" stroke="${t.accent}" stroke-width="10" stroke-linecap="round"/>
    <circle cx="-92" cy="92" r="20" fill="${t.accent}"/><rect x="-54" y="78" width="104" height="28" rx="14" fill="${t.soft}"/>
    <path d="M-110-60v-34c0-20 10-30 30-30H10c20 0 30 10 30 30v34" stroke="${t.dark}" stroke-width="22" fill="none"/>
    <rect x="-130" y="140" width="50" height="30" rx="8" fill="${t.dark}"/><rect x="10" y="140" width="50" height="30" rx="8" fill="${t.dark}"/>
    <path d="M80 30c70-10 90 30 84 84" stroke="${t.dark}" stroke-width="18" fill="none"/><rect x="146" y="110" width="36" height="58" rx="10" fill="${t.accent}"/>`,
  ambiente: (t) => `
    <g fill="${t.white}"><circle cx="-6" cy="-128" r="30"/><circle cx="34" cy="-150" r="22"/><circle cx="-44" cy="-154" r="18"/><circle cx="66" cy="-122" r="15"/><circle cx="10" cy="-92" r="18"/></g>
    <path d="M0-74c66 0 118 60 118 138 0 66-34 106-72 106H-46c-38 0-72-40-72-106C-118-14-66-74 0-74z" fill="${t.main}"/>
    <path d="M-118 74h236c-4 60-36 96-72 96H-46c-36 0-68-36-72-96z" fill="${t.dark}"/>
    <rect x="-26" y="-88" width="52" height="22" rx="10" fill="${t.dark}"/>
    <path d="M0-20c24 30 34 44 34 60a34 34 0 0 1-68 0c0-16 10-30 34-60z" fill="${t.soft}"/>
    <circle cx="0" cy="120" r="16" fill="${t.accent}"/><path d="M-84 22c4-24 16-42 32-52" stroke="${t.white}" stroke-width="9" fill="none" stroke-linecap="round" opacity=".6"/>`,
  hogar: (t) => `
    <path d="M-150-160h120l40 130h-200z" fill="${t.accent}"/>
    <rect x="-98" y="-30" width="16" height="176" fill="${t.dark}"/><rect x="-146" y="146" width="112" height="24" rx="12" fill="${t.dark}"/>
    <path d="M62 40c-30 20-44 50-44 76 0 32 26 54 72 54s72-22 72-54c0-26-14-56-44-76z" fill="${t.main}"/>
    <rect x="56" y="22" width="68" height="24" rx="10" fill="${t.dark}"/>
    <path d="M90 24C86-40 70-90 40-120M90 24c4-60 20-90 60-114M90 24V-90" stroke="${t.dark}" stroke-width="6" fill="none" stroke-linecap="round"/>
    <g fill="${t.soft}"><ellipse cx="44" cy="-110" rx="16" ry="30" transform="rotate(-32 44 -110)"/><ellipse cx="66" cy="-58" rx="13" ry="26" transform="rotate(-60 66 -58)"/><ellipse cx="146" cy="-86" rx="16" ry="30" transform="rotate(36 146 -86)"/><ellipse cx="114" cy="-40" rx="13" ry="26" transform="rotate(56 114 -40)"/><ellipse cx="90" cy="-104" rx="15" ry="30"/></g>`,
  general: (t) => `
    <path d="M-150-50L0-110l150 60v160L0 170l-150-60z" fill="${t.main}"/>
    <path d="M-150-50L0 10v160l-150-60z" fill="${t.dark}"/>
    <path d="M-150-50L0-110l150 60L0 10z" fill="${t.soft}"/>
    <path d="M-86-76L64-16v52l28-12v-52L-58-86z" fill="${t.accent}"/>
    <path d="M30 112l50-20" stroke="${t.white}" stroke-width="10" stroke-linecap="round"/>`,
};

export function buildArt(niche: NicheId, p: Palette, scene: number): string {
  const t: Tones = {
    main: p.primary,
    dark: mix(p.primary, '#000000', 0.35),
    soft: mix(p.primary, '#ffffff', 0.55),
    pale: mix(p.primary, '#ffffff', 0.82),
    accent: p.accent,
    white: '#ffffff',
    line: mix(p.primary, '#ffffff', 0.7),
  };
  const wall = mix(p.primary, '#ffffff', 0.86);
  const floor = mix(p.primary, '#ffffff', 0.74);
  const warm = mix(p.accent, '#ffffff', 0.62);
  const obj = OBJECTS[niche](t);
  const place = (x: number, y: number, s: number, r = 0) => `<g transform="translate(${x} ${y}) rotate(${r}) scale(${s})">${obj}</g>`;
  const shadow = (x: number, y: number, rx: number) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${Math.round(rx * 0.11)}" fill="${t.dark}" opacity=".18"/>`;
  const scenes = [
    // Portada: el objeto sobre un pedestal delante de un arco.
    `<rect width="800" height="800" fill="${wall}"/><path d="M150 800V400a250 250 0 0 1 500 0v400z" fill="${warm}"/><circle cx="640" cy="170" r="62" fill="${p.accent}"/><rect y="640" width="800" height="160" fill="${floor}"/><path d="M190 620h420v180H190z" fill="${t.white}"/><path d="M190 620h420v26H190z" fill="${t.line}"/>${shadow(400, 621, 210)}${place(400, 412, 1.22)}`,
    // En casa: ventana, balda y planta.
    `<rect width="800" height="800" fill="${warm}"/><rect x="70" y="80" width="250" height="330" rx="125" fill="${t.white}"/><path d="M195 80v330M70 250h250" stroke="${warm}" stroke-width="12"/><circle cx="250" cy="170" r="34" fill="${p.accent}"/><rect y="600" width="800" height="200" fill="${floor}"/><rect x="0" y="592" width="800" height="22" fill="${t.dark}"/><path d="M96 592l-14-92h104l-14 92z" fill="${t.soft}"/><g fill="${t.main}" opacity=".85"><ellipse cx="104" cy="450" rx="22" ry="60" transform="rotate(-24 104 450)"/><ellipse cx="134" cy="430" rx="22" ry="72"/><ellipse cx="166" cy="450" rx="22" ry="60" transform="rotate(24 166 450)"/></g>${shadow(500, 596, 200)}${place(500, 402, 1.13)}`,
    // Composición: bloques de color con el objeto inclinado.
    `<rect width="800" height="800" fill="${wall}"/><path d="M0 0h400v400H0z" fill="${warm}"/><path d="M400 400h400v400H400z" fill="${t.soft}"/><circle cx="600" cy="200" r="150" fill="${t.white}"/><path d="M0 800a400 400 0 0 1 400-400v400z" fill="${floor}"/>${place(400, 400, 1.45, -10)}`,
    // Medidas: papel cuadriculado con cotas.
    `<rect width="800" height="800" fill="${t.white}"/><path d="${Array.from({ length: 15 }, (_, i) => `M${(i + 1) * 50} 0v800M0 ${(i + 1) * 50}h800`).join('')}" stroke="${t.pale}" stroke-width="2"/><circle cx="400" cy="390" r="270" fill="${wall}"/>${shadow(400, 590, 200)}${place(400, 386, 1.18)}<path d="M160 690h480M160 668v44M640 668v44M700 170v430M678 170h44M678 600h44" stroke="${t.dark}" stroke-width="7" stroke-linecap="round"/>`,
  ];
  const svg = scenes[((scene % ART_SCENES) + ART_SCENES) % ART_SCENES];
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 800" width="800" height="800">${svg}</svg>`.replace(/\n\s*/g, '');
}

export const artDataUri = (svg: string) => `data:image/svg+xml,${encodeURIComponent(svg)}`;
export const artAssetName = (scene: number) => `ilustracion-${scene + 1}.svg`;
