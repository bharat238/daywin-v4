// ═══════════════════════════════════════════════════════
// DAYWIN — Dynamic PWA Icon
// Matches exactly the HTML file design:
// 8 rings, tip dots, center % counter, smooth transitions
// ═══════════════════════════════════════════════════════

const ICON_CATS = [
  { name: "Personal",  color: "#1a1a18" },
  { name: "Startup",   color: "#1A73E8" },
  { name: "Career",    color: "#9334E6" },
  { name: "Education", color: "#F9AB00" },
  { name: "Health",    color: "#0F9D58" },
  { name: "Spiritual", color: "#EA4335" },
  { name: "Mental",    color: "#0097A7" },
  { name: "Learning",  color: "#E8710A" },
];

// Matches HTML file: SW=7, GAP=4, CENTER_R=11 scaled to 512
const SW_RATIO  = 7 / 160;   // stroke width ratio
const GAP_RATIO = 4 / 160;   // gap ratio
const CR_RATIO  = 11 / 160;  // center circle ratio

export function drawProgressIcon(
  catPercentages: Record<string, number>,
  size = 512,
  overallPercent?: number
): string {
  const sw      = SW_RATIO  * size;
  const gap     = GAP_RATIO * size;
  const cx      = size / 2;
  const cy      = size / 2;
  const outerR  = (70 / 160) * size;
  const cornerR = size * 0.2;
  const centerR = CR_RATIO  * size;

  const overall = overallPercent !== undefined ? overallPercent : Math.round(
    ICON_CATS.reduce((a, c) => a + (catPercentages[c.name] || 0), 0) / ICON_CATS.length
  );
  const centerCol =
    overall >= 80 ? "#0F9D58" :
    overall >= 55 ? "#1A73E8" :
    overall >= 35 ? "#F9AB00" : "#EA4335";

  let svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">`;
  svg += `<rect width="${size}" height="${size}" rx="${cornerR}" ry="${cornerR}" fill="#ffffff"/>`;

  ICON_CATS.forEach((cat, i) => {
    const r    = outerR - i * (sw + gap);
    if (r < sw * 0.8) return;
    const pct  = catPercentages[cat.name] || 0;
    const circ = 2 * Math.PI * r;
    const filled = circ * (pct / 100);
    const empty  = circ - filled;
    const offset = circ * 0.25;

    // Track ring
    svg += `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${cat.color}" stroke-width="${sw}" opacity="0.12"/>`;

    // Progress arc
    if (pct > 0) {
      svg += `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${cat.color}"
        stroke-width="${sw}" stroke-dasharray="${filled.toFixed(2)} ${empty.toFixed(2)}"
        stroke-dashoffset="${offset.toFixed(2)}" stroke-linecap="round"/>`;
    }

    // Tip dot
    if (pct > 3) {
      const angle = (pct / 100) * 2 * Math.PI - Math.PI / 2;
      const dx = cx + r * Math.cos(angle);
      const dy = cy + r * Math.sin(angle);
      const dr = sw / 2 + size * 0.01;
      svg += `<circle cx="${dx.toFixed(1)}" cy="${dy.toFixed(1)}" r="${(dr + size * 0.011).toFixed(1)}" fill="white"/>`;
      svg += `<circle cx="${dx.toFixed(1)}" cy="${dy.toFixed(1)}" r="${dr.toFixed(1)}" fill="${cat.color}"/>`;
    }
  });

  // Center circle with %
  const fontSize = centerR * 0.85;
  svg += `<circle cx="${cx}" cy="${cy}" r="${centerR}" fill="white" stroke="#e8e6e0" stroke-width="${size * 0.006}"/>`;
  svg += `<text x="${cx}" y="${cy + 1}" text-anchor="middle" dominant-baseline="central"
    font-size="${fontSize.toFixed(1)}" font-weight="700" fill="${centerCol}"
    font-family="-apple-system,BlinkMacSystemFont,sans-serif">${overall}%</text>`;
  svg += `</svg>`;
  return svg;
}

export function updatePWAIcon(
  catPercentages: Record<string, number>,
  overallPercent?: number
): void {
  try {
    // ── Send to Android Kotlin bridge ──
    if ((window as any).DayWinBridge) {
      try {
        const payload = JSON.stringify(catPercentages);
        // If overall is provided, we use it directly, otherwise Kotlin calculates it
        if (overallPercent !== undefined) {
          (window as any).DayWinBridge.updateProgressWithOverall(payload, overallPercent);
        } else {
          (window as any).DayWinBridge.updateProgress(payload);
        }
      } catch (bridgeErr) {
        console.warn("Bridge call failed:", bridgeErr);
      }
    }

    // ── Update Favicon ──
    const svg = drawProgressIcon(catPercentages, 192, overallPercent);
    const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = 192;
      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.drawImage(img, 0, 0, 192, 192);
        const dataUrl = canvas.toDataURL("image/png");
        document.querySelectorAll('link[rel="icon"], link[rel="shortcut icon"]').forEach(el => (el as HTMLLinkElement).href = dataUrl);
        const apple = document.querySelector('link[rel="apple-touch-icon"]') as HTMLLinkElement;
        if (apple) apple.href = dataUrl;
      }
      URL.revokeObjectURL(url);
    };
    img.src = url;
  } catch (e) {
    console.warn("Icon update failed:", e);
  }
}

export function getCatPercentages(
  done: Record<string, boolean>,
  tasks: Array<{ id: string; cat: string }>
): { map: Record<string, number>, overall: number } {
  const totals: Record<string, number> = {};
  const doneCount: Record<string, number> = {};
  
  const mainTasks = tasks.filter(t => t.cat !== "Water");
  mainTasks.forEach(t => {
    totals[t.cat]    = (totals[t.cat]    || 0) + 1;
    if (done[t.id]) doneCount[t.cat] = (doneCount[t.cat] || 0) + 1;
  });

  const map: Record<string, number> = {};
  ICON_CATS.forEach(c => {
    const total = totals[c.name] || 0;
    map[c.name] = total > 0 ? Math.round(((doneCount[c.name] || 0) / total) * 100) : 0;
  });

  const overall = mainTasks.length > 0 ? Math.round((mainTasks.filter(t => done[t.id]).length / mainTasks.length) * 100) : 0;

  return { map, overall };
}
