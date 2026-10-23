// Daily quote-card characters.
// Drop transparent WebP/PNG files into src/assets/characters/, numbered 01-name.webp, 02-name.webp ...
// They are picked up automatically, sorted by file name (the number prefix sets the order). One is shown per day (day of year % count).
const files = import.meta.glob('../assets/characters/*.{webp,png,jpg,jpeg}', {
  eager: true,
  query: '?url',
  import: 'default'
}) as Record<string, string>;

export const CHARS: string[] = Object.keys(files)
  .sort()
  .map((k) => files[k]);
