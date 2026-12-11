/**
 * Convierte el enlace de un directo de YouTube, Twitch o Kick en la URL de su reproductor incrustable.
 * Devuelve null si el enlace no se reconoce.
 */
export interface Embed {
  platform: 'youtube' | 'twitch' | 'kick';
  src: string;
}

const YT_ID = /^[\w-]{11}$/;

export function parseEmbed(raw: string | null | undefined, host = typeof window !== 'undefined' ? window.location.hostname : 'localhost'): Embed | null {
  const text = (raw ?? '').trim();
  if (!text) return null;
  let url: URL;
  try {
    url = new URL(/^https?:\/\//i.test(text) ? text : `https://${text}`);
  } catch {
    return null;
  }
  const h = url.hostname.replace(/^(www\.|m\.)/, '');
  const parts = url.pathname.split('/').filter(Boolean);

  if (h === 'youtu.be' && YT_ID.test(parts[0] ?? '')) return yt(parts[0]);
  if (h === 'youtube.com' || h === 'youtube-nocookie.com') {
    const v = url.searchParams.get('v');
    if (v && YT_ID.test(v)) return yt(v);
    if (['live', 'embed', 'shorts'].includes(parts[0]) && YT_ID.test(parts[1] ?? '')) return yt(parts[1]);
    // canal: muestra su directo actual
    if (parts[0] === 'channel' && /^UC[\w-]{22}$/.test(parts[1] ?? '')) {
      return { platform: 'youtube', src: `https://www.youtube-nocookie.com/embed/live_stream?channel=${parts[1]}&autoplay=1&playsinline=1` };
    }
    return null;
  }
  if (h === 'twitch.tv' && /^\w{3,25}$/.test(parts[0] ?? '')) {
    return { platform: 'twitch', src: `https://player.twitch.tv/?channel=${parts[0].toLowerCase()}&parent=${encodeURIComponent(host)}&autoplay=true` };
  }
  if (h === 'kick.com' && /^[\w-]{3,25}$/.test(parts[0] ?? '')) {
    return { platform: 'kick', src: `https://player.kick.com/${parts[0].toLowerCase()}` };
  }
  return null;
}

const yt = (id: string): Embed => ({ platform: 'youtube', src: `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&playsinline=1` });
