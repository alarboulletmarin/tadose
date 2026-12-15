// Dessin de l'image de partage (1080 × 1080, canevas Claude Design « tadose — image de partage de la journée »)
// et envoi : feuille de partage du système, sinon téléchargement. Rien ne quitte l'appareil.
import { beanPath } from '@/brand/bean';
import { downloadBlob } from '@/storage/download';
import { SHARE_COLS, SHARE_ROWS, type ShareContent } from './shareImage';

const SIZE = 1080;
const PAD = 64;
const FONT = '"Mona Sans", system-ui, sans-serif';
// carte de la courbe
const CARD_PAD_X = 28;
const LABEL_W = 92;
const CHART_W = SIZE - 2 * PAD - 2 * CARD_PAD_X - LABEL_W;
const CELL = CHART_W / SHARE_COLS;
const CHART_H = SHARE_ROWS * CELL;
const CARD_H = 24 + 40 + 8 + CHART_H + 12 + 26 + 24;
const FOOTER_Y = SIZE - PAD - 6;
const CARD_Y = FOOTER_Y - 28 - 28 - CARD_H;

/** Les tokens de tokens.css, résolus pour le thème actif (light-dark()). */
function tokens(): (name: string) => string {
  const probe = document.createElement('span');
  probe.hidden = true;
  document.body.append(probe);
  const cache = new Map<string, string>();
  const read = (name: string) => {
    if (!cache.has(name)) {
      probe.style.color = `var(--${name})`;
      cache.set(name, getComputedStyle(probe).color);
    }
    return cache.get(name)!;
  };
  for (const n of ['bg', 's1', 'fg', 'muted', 'grid', 'past', 'fut', 'rim', 'line', 'accent', 'on-accent']) read(n);
  probe.remove();
  return read;
}

export async function renderShareImage(c: ShareContent): Promise<Blob> {
  // la police est déjà dans la page (préchargée, mise en cache par le service worker) : aucune requête
  await document.fonts.load(`760 120px ${FONT}`);
  const color = tokens();
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SIZE;
  const ctx = canvas.getContext('2d')!;
  const text = (s: string, x: number, y: number, font: string, fill: string, align: CanvasTextAlign = 'left') => {
    ctx.font = font;
    ctx.fillStyle = fill;
    ctx.textAlign = align;
    ctx.fillText(s, x, y, SIZE - 2 * PAD);
    return ctx.measureText(s).width;
  };
  const cells = (d: string, fill: string, x: number, y: number, cell: number) => {
    if (!d) return;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(cell, cell);
    ctx.fillStyle = fill;
    ctx.fill(new Path2D(d));
    ctx.restore();
  };

  ctx.fillStyle = color('bg');
  ctx.fillRect(0, 0, SIZE, SIZE);

  // en-tête : grain plein et wordmark élargi
  cells(beanPath('full', 0.12), color('past'), PAD, PAD + 2, 2);
  text(c.name, PAD + 64, PAD + 41, `expanded 760 40px ${FONT}`, color('fg'));

  // une seule colonne, lue de haut en bas
  text(c.label, PAD, 192, `500 26px ${FONT}`, color('muted'));
  const w = text(c.total, PAD - 4, 300, `expanded 760 120px ${FONT}`, color('fg'));
  text(c.unit, PAD - 4 + w + 14, 300, `500 42px ${FONT}`, color('muted'));
  text(c.count, PAD, 346, `400 26px ${FONT}`, color('muted'));
  text(c.bed, PAD, 404, `620 34px ${FONT}`, color('fg'));
  text(c.zone, PAD, 442, `400 26px ${FONT}`, color('muted'));
  if (c.efsa) text(c.efsa, PAD, 478, `600 26px ${FONT}`, color('fg'));

  // carte de la courbe : la trame ne passe jamais sous un texte
  ctx.fillStyle = color('s1');
  ctx.beginPath();
  ctx.roundRect(PAD, CARD_Y, SIZE - 2 * PAD, CARD_H, 36);
  ctx.fill();
  const x0 = PAD + CARD_PAD_X + LABEL_W;
  const y0 = CARD_Y + 24 + 40 + 8;
  if (c.now !== null && c.nowCol !== null) {
    ctx.font = `650 24px ${FONT}`;
    const chipW = ctx.measureText(c.now).width + 28;
    const cx = Math.min(Math.max(x0 + (c.nowCol - 0.5) * CELL, PAD + CARD_PAD_X + chipW / 2), SIZE - PAD - CARD_PAD_X - chipW / 2);
    ctx.fillStyle = color('accent');
    ctx.beginPath();
    ctx.roundRect(cx - chipW / 2, CARD_Y + 24, chipW, 40, 12);
    ctx.fill();
    text(c.now, cx, CARD_Y + 24 + 29, `650 24px ${FONT}`, color('on-accent'), 'center');
  }
  const { grid, past, future, rim, line, bed, now } = c.paths;
  cells(grid, color('grid'), x0, y0, CELL);
  cells(past, color('past'), x0, y0, CELL);
  cells(future, color('fut'), x0, y0, CELL);
  cells(rim, color('rim'), x0, y0, CELL);
  cells(line, color('line'), x0, y0, CELL);
  cells(bed, color('muted'), x0, y0, CELL);
  cells(now, color('accent'), x0, y0, CELL);
  ctx.textBaseline = 'middle';
  for (const s of c.scale) text(s.label, PAD + CARD_PAD_X, y0 + (s.row + 0.5) * CELL, `400 22px ${FONT}`, color('muted'));
  ctx.textBaseline = 'alphabetic';
  const last = c.axis.length - 1;
  c.axis.forEach((h, i) =>
    text(h, x0 + (i / last) * CHART_W, y0 + CHART_H + 12 + 20, `400 22px ${FONT}`, color('muted'), i === 0 ? 'left' : i === last ? 'right' : 'center'),
  );

  // pied : le lien, puis la mention des estimations
  const link = text('tadose.app', PAD, FOOTER_Y, `650 28px ${FONT}`, color('fg'));
  const dot = text('·', PAD + link + 12, FOOTER_Y, `400 24px ${FONT}`, color('muted'));
  text(c.footer, PAD + link + 12 + dot + 8, FOOTER_Y, `400 24px ${FONT}`, color('muted'));

  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('toBlob'))), 'image/png'));
}

/** Feuille de partage si l'appareil sait partager un fichier ; sinon téléchargement. Annuler ne fait rien. */
export async function shareFile(file: File): Promise<void> {
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      return;
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') return;
      // partage refusé (geste expiré, type non accepté) : on télécharge
    }
  }
  downloadBlob(file, file.name);
}
