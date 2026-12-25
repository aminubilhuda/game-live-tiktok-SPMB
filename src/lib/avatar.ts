/**
 * Resolves a user avatar URL into a safe same-origin image source usable in both
 * <img> elements and Three.js CanvasTexture without CORS tainting.
 */
export function resolveAvatarSrc(avatarUrl?: string | null): string | null {
  if (!avatarUrl) return null;
  const trimmed = avatarUrl.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith("data:image/") || trimmed.startsWith("/")) {
    return trimmed;
  }
  if (/^https?:\/\//i.test(trimmed)) {
    return `/api/avatar?url=${encodeURIComponent(trimmed)}`;
  }
  return null;
}

/**
 * Generates a bright, crisp cartoon student portrait SVG data URI for local simulator/demo
 * users so profile photos above 3D characters & HUD cards look awesome even before connecting TikFinity.
 */
export function buildDemoAvatarDataUri(
  name: string,
  bgHex: string,
  shirtHex: string,
  hairHex: string,
  skinHex: string,
  femaleStyle: boolean
): string {
  const initial = (name.trim().charAt(0) || "S").toUpperCase();
  const hairExtra = femaleStyle
    ? `<circle cx="32" cy="48" r="14" fill="${hairHex}"/><circle cx="96" cy="48" r="14" fill="${hairHex}"/><path d="M26 52 Q24 88 38 96 L90 96 Q104 88 102 52 Z" fill="${hairHex}"/>`
    : `<path d="M32 42 Q45 20 64 22 Q86 20 96 44 Q82 32 64 34 Q46 32 32 42 Z" fill="${hairHex}"/>`;

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 128 128">
    <defs>
      <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="${bgHex}"/>
        <stop offset="100%" stop-color="${shirtHex}"/>
      </linearGradient>
    </defs>
    <rect width="128" height="128" rx="64" fill="url(#bg)"/>
    <circle cx="64" cy="118" r="42" fill="${shirtHex}"/>
    <path d="M50 96 L64 112 L78 96 Z" fill="#ffffff"/>
    ${hairExtra}
    <circle cx="64" cy="58" r="30" fill="${skinHex}"/>
    <path d="M34 52 C34 26 94 26 94 52 C84 39 44 39 34 52 Z" fill="${hairHex}"/>
    <circle cx="52" cy="58" r="4.5" fill="#0f172a"/>
    <circle cx="76" cy="58" r="4.5" fill="#0f172a"/>
    <circle cx="53.5" cy="56.5" r="1.6" fill="#ffffff"/>
    <circle cx="77.5" cy="56.5" r="1.6" fill="#ffffff"/>
    <ellipse cx="44" cy="66" rx="5.5" ry="3" fill="#fb7185" opacity="0.6"/>
    <ellipse cx="84" cy="66" rx="5.5" ry="3" fill="#fb7185" opacity="0.6"/>
    <path d="M55 70 Q64 78 73 70" stroke="#0f172a" stroke-width="3.2" fill="none" stroke-linecap="round"/>
    <title>${initial}</title>
  </svg>`;

  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}
