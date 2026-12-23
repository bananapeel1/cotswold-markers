import type { Season } from "@/lib/markerPainting";

/** The finisher's print: A4 at 300 dots an inch, drawn on the walker's own device. */
export const SHEET = { w: 2480, h: 3508 };
const EDGE = 90;
const INNER = { w: SHEET.w - 2 * EDGE, h: SHEET.h - 2 * EDGE };
export const printMap = (season: Season) => `/images/way/print-v1/map-${season}.webp`;

/** Every post's painting on one sheet a season: the host refuses 57 small downloads at once. */
export const printSheet = (season: Season) => `/images/paint/sheets-v1/${season}.webp`;
const PIC = { w: 300, h: 200, across: 8 };
export const sheetCell = (code: string) => {
  const i = parseInt(code.slice(2), 10) - 1;
  return { x: (i % PIC.across) * PIC.w, y: Math.floor(i / PIC.across) * PIC.h };
};

export interface Cell { x: number; y: number; w: number; h: number }

/** Places for the pictures around the sheet, clockwise from the top left. There may be one more than asked for. */
export function frameCells(count: number): Cell[] {
  const half = Math.ceil(count / 2);
  let across = half - 2;
  // Pictures are 3 wide to 2 high: take the largest that still fit down the sheet
  for (let n = 4; n < half - 2; n++) if ((half - n + 2) * (INNER.w / n) * (2 / 3) <= INNER.h) { across = n; break; }
  const down = half - across;
  const w = INNER.w / across;
  const h = INNER.h / (down + 2);
  const cell = (col: number, row: number): Cell => ({ x: EDGE + col * w, y: EDGE + row * h, w, h });
  return [
    ...Array.from({ length: across }, (_, i) => cell(i, 0)),
    ...Array.from({ length: down }, (_, i) => cell(across - 1, i + 1)),
    ...Array.from({ length: across }, (_, i) => cell(across - 1 - i, down + 1)),
    ...Array.from({ length: down }, (_, i) => cell(0, down - i)),
  ];
}

const day = (iso: string, year: boolean) =>
  new Date(iso).toLocaleDateString("en-GB", { timeZone: "Europe/London", day: "numeric", month: "long", ...(year && { year: "numeric" }) });

/** "between 4 April and 12 October 2026", or nothing when a date is missing. */
export function printDates(dates: (string | undefined)[]): string {
  if (!dates.length || dates.some((d) => !d)) return "";
  const sorted = (dates as string[]).toSorted((a, b) => Date.parse(a) - Date.parse(b));
  const [first, last] = [sorted[0], sorted.at(-1)!];
  if (day(first, true) === day(last, true)) return `on ${day(last, true)}`;
  const sameYear = day(first, true).slice(-4) === day(last, true).slice(-4);
  return `between ${day(first, !sameYear)} and ${day(last, true)}`;
}

async function load(src: string, tries = 3): Promise<HTMLImageElement> {
  try {
    return await loadOnce(src);
  } catch (e) {
    if (tries < 2) throw e;
    await new Promise((r) => setTimeout(r, 1500));
    return load(src, tries - 1);
  }
}

function loadOnce(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`${src} did not load`));
    img.src = src;
  });
}

export interface PrintPost { code: string; season: Season; x: number; y: number }

export async function drawPrint({ posts, name, dates, season }: { posts: PrintPost[]; name: string; dates: string; season: Season }): Promise<Blob> {
  const style = getComputedStyle(document.documentElement);
  const head = style.getPropertyValue("--font-manrope") || "sans-serif";
  const body = style.getPropertyValue("--font-inter") || "sans-serif";
  const seasons = [...new Set(posts.map((p) => p.season))];
  const [map, logo, ...sheets] = await Promise.all([
    load(printMap(season)),
    load("/images/strip/v1/there-summer.webp"),
    ...seasons.map((s) => load(printSheet(s))),
    document.fonts.load(`800 100px ${head}`), document.fonts.load(`500 40px ${body}`),
  ] as Promise<HTMLImageElement>[]);

  const canvas = document.createElement("canvas");
  canvas.width = SHEET.w;
  canvas.height = SHEET.h;
  const c = canvas.getContext("2d")!;
  c.fillStyle = "#fcf9f2";
  c.fillRect(0, 0, SHEET.w, SHEET.h);
  c.imageSmoothingQuality = "high";

  const cells = frameCells(posts.length);
  const gap = 5;
  cells.forEach(({ x, y, w, h }, i) => {
    if (i < posts.length) {
      // Trim the picture's torn edge, so the frame reads as one band
      const from = sheetCell(posts[i].code);
      const sw = PIC.w * 0.94;
      const sh = Math.min(PIC.h * 0.92, (sw * (h - 2 * gap)) / (w - 2 * gap));
      c.drawImage(sheets[seasons.indexOf(posts[i].season)], from.x + (PIC.w - sw) / 2, from.y + (PIC.h - sh) / 2, sw, sh, x + gap, y + gap, w - 2 * gap, h - 2 * gap);
    } else {
      const k = h / logo.naturalHeight;
      c.drawImage(logo, x + (w - logo.naturalWidth * k) / 2, y, logo.naturalWidth * k, h);
    }
  });

  const { w: cw, h: ch } = cells[0];
  const left = EDGE + cw;
  const width = INNER.w - 2 * cw;
  const mid = SHEET.w / 2;
  const line = (text: string, y: number, size: number, weight: number, font: string, colour: string) => {
    c.font = `${weight} ${size}px ${font}`;
    const wide = c.measureText(text).width;
    if (wide > width - 120) c.font = `${weight} ${(size * (width - 120)) / wide}px ${font}`;
    c.fillStyle = colour;
    c.textAlign = "center";
    c.fillText(text, mid, y);
  };
  let y = EDGE + ch + 170;
  line("The whole Cotswold Way", y, 138, 800, head, "#154212");
  if (name) line(name, (y += 128), 88, 700, head, "#1c1c18");
  line(`Tapped all ${posts.length} TrailTap posts${dates && ` ${dates}`}`, (y += 82), 44, 500, body, "#42493e");

  const foot = SHEET.h - EDGE - ch - 44;
  const top = y + 24;
  const mh = Math.min(foot - 52 - top, ((width - 20) * map.naturalHeight) / map.naturalWidth);
  const mw = (mh * map.naturalWidth) / map.naturalHeight;
  const mx = left + (width - mw) / 2;
  c.drawImage(map, mx, top, mw, mh);
  for (const p of posts) {
    c.beginPath();
    c.arc(mx + (p.x / 100) * mw, top + (p.y / 100) * mh, 12, 0, 2 * Math.PI);
    c.fillStyle = "#154212";
    c.fill();
    c.lineWidth = 5;
    c.strokeStyle = "#fcf9f2";
    c.stroke();
  }
  line("Chipping Campden to Bath, 102 miles.  trailtap.uk.  Heights from Mapzen Terrain Tiles.", foot, 28, 500, body, "#42493e");

  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("The picture came out empty"))), "image/jpeg", 0.92));
}
