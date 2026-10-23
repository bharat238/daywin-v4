/** SVG string for the DayWin app icon (white rounded square, concentric progress rings, dots, centre %). Used for the live favicon. */
export function appIconSvg(sz: number, vals: { c: string; p: number }[], pct: number) {
  const h = sz / 2, sw = sz / 17;
  let out = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${sz} ${sz}" width="${sz}" height="${sz}"><rect x="1" y="1" width="${sz - 2}" height="${sz - 2}" rx="${sz * 0.27}" fill="#fff" stroke="#E6E3DC"/>`;
  for (let i = 0; i < vals.length; i++) {
    const r = h * 0.84 - sw / 2 - i * (sw * 1.28);
    if (r < sw * 1.2) break;
    const c = 2 * Math.PI * r, p = Math.max(0, Math.min(100, vals[i].p)) / 100, a = -Math.PI / 2 + p * 2 * Math.PI;
    out += `<circle cx="${h}" cy="${h}" r="${r.toFixed(1)}" fill="none" stroke="${vals[i].c}" stroke-width="${sw}" opacity=".14"/>`;
    if (p > 0) {
      out += `<circle cx="${h}" cy="${h}" r="${r.toFixed(1)}" fill="none" stroke="${vals[i].c}" stroke-width="${sw}" stroke-linecap="round" stroke-dasharray="${(c * p).toFixed(2)} ${(c * (1 - p)).toFixed(2)}" transform="rotate(-90 ${h} ${h})"/>`;
      if (p < 1) out += `<circle cx="${(h + r * Math.cos(a)).toFixed(1)}" cy="${(h + r * Math.sin(a)).toFixed(1)}" r="${(sw * 0.8).toFixed(1)}" fill="${vals[i].c}" stroke="#fff" stroke-width="${(sw * 0.25).toFixed(1)}"/>`;
    }
  }
  return out + `<text x="${h}" y="${h + sz * 0.035}" text-anchor="middle" font-family="Urbanist,system-ui,sans-serif" font-weight="800" font-size="${sz * 0.085}" fill="#12805C">${pct}%</text></svg>`;
}
