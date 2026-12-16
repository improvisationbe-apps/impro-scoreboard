/**
 * Outils de rendu canvas des exports réseaux sociaux (photos happy, photos d'équipe) :
 * chargement des images, décors d'équipe (assets/layout), photo en « cover », tampon encreur, export PNG.
 */

/** Proportions des décors assets/layout/<code>-left|right.svg (551 × 1080), si le SVG ne les donne pas. */
const LAYOUT_RATIO = 551 / 1080;

export interface TeamLayouts {
  left: HTMLImageElement;
  right: HTMLImageElement;
}

/** Charge une image (ajoutée à `host` si fourni, pour qu'elle soit affichée) et attend qu'elle soit décodée. */
export async function loadImage(src: string, host?: HTMLElement): Promise<HTMLImageElement> {
  const img = new Image();
  img.src = src;
  if (host) {
    img.style.height = '100%';
    host.appendChild(img);
  }
  try {
    await img.decode();
  } catch {
    throw new Error(`Image introuvable : ${src}`);
  }
  return img;
}

/**
 * Exécute `work` avec les décors des équipes demandées, affichés (quasi invisibles) dans la page pendant ce temps :
 * sans ça, le navigateur dessine les SVG vides dans le canvas.
 */
export async function withTeamLayouts<T>(teams: string[],
                                         work: (layouts: Map<string, TeamLayouts>) => Promise<T>): Promise<T> {
  const host = document.createElement('div');
  host.style.cssText = 'position:fixed;left:0;top:0;height:400px;display:flex;opacity:0.01;pointer-events:none;z-index:-1';
  document.body.appendChild(host);
  try {
    const layouts = new Map<string, TeamLayouts>();
    for (const team of new Set(teams)) {
      layouts.set(team, {
        left: await loadImage(`assets/layout/${team}-left.svg`, host),
        right: await loadImage(`assets/layout/${team}-right.svg`, host),
      });
    }
    // Laisse au navigateur le temps de peindre les décors avant de les recopier.
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    return await work(layouts);
  } finally {
    host.remove();
  }
}

/**
 * Décors collés aux bords gauche et droit, pleine hauteur (comme la présentation des équipes), sur fond noir ou,
 * avec `background: false`, sur fond transparent (pour les poser par-dessus la photo).
 */
export async function drawLayouts(ctx: CanvasRenderingContext2D, layouts: TeamLayouts, background = true,
                                  scale = 1): Promise<void> {
  const {width, height} = ctx.canvas;
  // scale > 1 : décors agrandis (centrés en hauteur, rognés en haut et en bas), donc plus larges vers l'intérieur.
  const layoutHeight = height * scale, top = (height - layoutHeight) / 2;
  const layoutWidth = (img: HTMLImageElement) =>
    layoutHeight * (img.naturalWidth && img.naturalHeight ? img.naturalWidth / img.naturalHeight : LAYOUT_RATIO);
  // Filet de sécurité : si le décor n'est pas encore dessiné, on attend une image d'animation et on redessine.
  for (let attempt = 0; attempt < 5; attempt++) {
    if (background) {
      ctx.fillStyle = '#000';
      ctx.fillRect(0, 0, width, height);
    } else {
      ctx.clearRect(0, 0, width, height);
    }
    ctx.drawImage(layouts.left, 0, top, layoutWidth(layouts.left), layoutHeight);
    ctx.drawImage(layouts.right, width - layoutWidth(layouts.right), top, layoutWidth(layouts.right), layoutHeight);
    if (hasDecor(ctx)) return;
    await new Promise(resolve => requestAnimationFrame(() => setTimeout(resolve, 50)));
  }
}

/** Vrai si le bord gauche du canvas n'est plus noir (ou transparent) uni : le décor a bien été dessiné. */
function hasDecor(ctx: CanvasRenderingContext2D): boolean {
  const {height} = ctx.canvas;
  const {data} = ctx.getImageData(0, Math.round(height / 4), 60, Math.round(height / 2));
  for (let i = 0; i < data.length; i += 4 * 97) {
    if (data[i + 3] > 20 && (data[i] > 20 || data[i + 1] > 20 || data[i + 2] > 20)) return true;
  }
  return false;
}

/** Image en entier (object-fit: contain), centrée, sur `fill` × la largeur du canvas au plus. */
export function drawContain(ctx: CanvasRenderingContext2D, img: HTMLImageElement | HTMLCanvasElement, fill = 0.92): void {
  const {width, height} = ctx.canvas;
  const iw = img instanceof HTMLImageElement ? img.naturalWidth : img.width;
  const ih = img instanceof HTMLImageElement ? img.naturalHeight : img.height;
  const scale = Math.min(width * fill / iw, height * fill / ih);
  const w = iw * scale, h = ih * scale;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, (width - w) / 2, (height - h) / 2, w, h);
}

/** Image en object-fit: cover, centrée, sur tout le canvas. */
export function drawCover(ctx: CanvasRenderingContext2D, img: HTMLImageElement | HTMLCanvasElement): void {
  const {width, height} = ctx.canvas;
  const iw = img instanceof HTMLImageElement ? img.naturalWidth : img.width;
  const ih = img instanceof HTMLImageElement ? img.naturalHeight : img.height;
  const scale = Math.max(width / iw, height / ih);
  const w = iw * scale, h = ih * scale;
  ctx.drawImage(img, (width - w) / 2, (height - h) / 2, w, h);
}

/**
 * Copie de l'image sans son fond uni : remplissage depuis le haut et les côtés de tous les pixels proches de la couleur du coin
 * haut gauche (écart ≤ `tolerance` par canal), rendus transparents. Le dessin, entouré de ses contours, est gardé.
 * `protectBottom` (fraction de la hauteur) : en bas, le sujet coupé peut avoir la couleur du fond (bande noire d'un
 * maillot) ; dans cette zone on n'efface que ce qui est hors de la largeur du sujet mesurée juste au-dessus.
 */
export function removeFlatBackground(img: HTMLImageElement | HTMLCanvasElement, tolerance = 24,
                                     protectBottom = 0): HTMLCanvasElement {
  const w = img instanceof HTMLImageElement ? img.naturalWidth : img.width;
  const h = img instanceof HTMLImageElement ? img.naturalHeight : img.height;
  const {canvas, ctx} = createCanvas(w, h);
  ctx.drawImage(img, 0, 0);
  const image = ctx.getImageData(0, 0, w, h);
  const d = image.data;
  const [r0, g0, b0] = [d[0], d[1], d[2]];
  const isBackground = (p: number) => d[p * 4 + 3] > 0
    && Math.abs(d[p * 4] - r0) <= tolerance && Math.abs(d[p * 4 + 1] - g0) <= tolerance && Math.abs(d[p * 4 + 2] - b0) <= tolerance;
  const seen = new Uint8Array(w * h);
  const yProtect = Math.round(h * (1 - protectBottom));
  const stack: number[] = [];
  // Départ du haut et des côtés seulement : le sujet est souvent coupé par le bas (maillot), on ne le ronge pas.
  for (let x = 0; x < w; x++) stack.push(x);
  for (let y = 0; y < h; y++) stack.push(y * w, y * w + w - 1);
  while (stack.length) {
    const p = stack.pop()!;
    if (seen[p] || p >= yProtect * w || !isBackground(p)) continue;
    seen[p] = 1;
    d[p * 4 + 3] = 0;
    const x = p % w;
    if (x > 0) stack.push(p - 1);
    if (x < w - 1) stack.push(p + 1);
    if (p >= w) stack.push(p - w);
    if (p < w * (h - 1)) stack.push(p + w);
  }
  if (protectBottom > 0 && yProtect > 0) {
    // Largeur du sujet sur la dernière ligne traitée ; en dessous, on efface seulement ce qui est hors de cette largeur.
    const row = yProtect - 1;
    let left = 0, right = w - 1;
    while (left < w && d[(row * w + left) * 4 + 3] === 0) left++;
    while (right > left && d[(row * w + right) * 4 + 3] === 0) right--;
    for (let y = yProtect; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if ((x < left || x > right) && isBackground(y * w + x)) d[(y * w + x) * 4 + 3] = 0;
      }
    }
  }
  ctx.putImageData(image, 0, 0);
  return canvas;
}

/** Copie de l'image dont les bords gauche et droit s'effacent progressivement sur `fade` × sa largeur. */
export function fadeEdges(img: HTMLImageElement, fade: number): HTMLCanvasElement {
  const {naturalWidth: w, naturalHeight: h} = img;
  const {canvas, ctx} = createCanvas(w, h);
  ctx.drawImage(img, 0, 0);
  if (fade > 0) {
    const f = Math.min(0.5, fade);
    const mask = ctx.createLinearGradient(0, 0, w, 0);
    // Courbe douce (smoothstep) : la photo reste presque opaque sur la majeure partie du fondu, puis s'efface au bord.
    const steps = 8;
    for (let k = 0; k <= steps; k++) {
      const t = k / steps, a = t * t * (3 - 2 * t);
      mask.addColorStop(t * f, `rgba(0,0,0,${a})`);
      mask.addColorStop(1 - t * f, `rgba(0,0,0,${a})`);
    }
    ctx.globalCompositeOperation = 'destination-in';
    ctx.fillStyle = mask;
    ctx.fillRect(0, 0, w, h);
    ctx.globalCompositeOperation = 'source-over';
  }
  return canvas;
}

export function createCanvas(width: number, height: number): {canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D} {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return {canvas, ctx: canvas.getContext('2d', {willReadFrequently: true})!};
}

/** Copie redimensionnée du canvas (lissage haute qualité) ; sans taille, le canvas tel quel. */
export function resize(canvas: HTMLCanvasElement, size?: {width: number; height: number}): HTMLCanvasElement {
  if (!size || (size.width === canvas.width && size.height === canvas.height)) return canvas;
  const out = createCanvas(size.width, size.height);
  out.ctx.imageSmoothingEnabled = true;
  out.ctx.imageSmoothingQuality = 'high';
  out.ctx.drawImage(canvas, 0, 0, size.width, size.height);
  return out.canvas;
}

export function canvasToBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) =>
    canvas.toBlob(b => b ? resolve(b) : reject(new Error('Export PNG impossible')), 'image/png'));
}

export function downloadBlob(blob: Blob, filename: string): void {
  const link = document.createElement('a');
  link.download = filename;
  link.href = URL.createObjectURL(blob);
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

/* ------------------------------------------------------------------------------------------------------------ */
/* Tampon encreur                                                                                               */
/* ------------------------------------------------------------------------------------------------------------ */

export interface InkStampOptions {
  /** Logo de l'équipe : ses couleurs sont ignorées, seuls ses traits sombres prennent l'encre. */
  logo: HTMLImageElement;
  /** Texte du haut du contour, ex. "AIGLES 2026-2027". */
  topText: string;
  /** Texte du bas du contour, lisible à l'endroit, ex. "IMPROVISATION.BE". */
  bottomText: string;
  /** Couleur de l'encre. */
  ink: string;
  /** Diamètre du tampon en pixels. */
  size: number;
  /** Inclinaison du logo dans le tampon, en degrés (positif = vers la droite). */
  logoRotation?: number;
  /**
   * Seuil d'encrage du logo (luminosité 0-255) : plus il est bas, moins les tons moyens prennent l'encre (on garde la
   * silhouette et les traits sombres). 235 par défaut ; ~150 pour un logo aux couleurs moyennes.
   */
  logoInkThreshold?: number;
  /** Vrai : la silhouette ignore la bordure blanche « autocollant » du logo et suit le dessin lui-même. */
  logoIgnoreWhiteBorder?: boolean;
  /** Graine du grain d'encre : même graine = même rendu (l'aperçu et l'export sont identiques). */
  seed?: number;
}

/**
 * Tampon rond façon cachet de la poste : double anneau, texte sur le contour, logo au centre, le tout d'une seule
 * encre avec un grain irrégulier (encre plus ou moins chargée, petits manques).
 */
export function renderInkStamp({logo, topText, bottomText, ink, size, logoRotation = 0, logoInkThreshold = 235, logoIgnoreWhiteBorder = false, seed = 1}: InkStampOptions): HTMLCanvasElement {
  const {canvas, ctx} = createCanvas(size, size);
  const c = size / 2;
  ctx.fillStyle = ctx.strokeStyle = '#000'; // dessin en noir, recoloré en encre à la fin

  // Anneaux : épais à l'extérieur, fin à l'intérieur ; le texte passe entre les deux.
  const outer = c * 0.94, inner = c * 0.68;
  const outerWidth = size * 0.035, innerWidth = size * 0.014;
  ctx.lineWidth = outerWidth;
  ctx.beginPath();
  ctx.arc(c, c, outer, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = innerWidth;
  ctx.beginPath();
  ctx.arc(c, c, inner, 0, Math.PI * 2);
  ctx.stroke();

  // Texte centré dans la bande libre entre les deux traits (bords intérieurs des anneaux, pas leurs axes).
  drawContourText(ctx, topText, bottomText, c, ((outer - outerWidth / 2) + (inner + innerWidth / 2)) / 2, size * 0.1);

  // Logo : l'encre suit l'obscurité du logo (traits et zones sombres), les parties claires restent « papier ».
  const logoBox = inner * 1.7;
  const scale = Math.min(logoBox / logo.naturalWidth, logoBox / logo.naturalHeight);
  const lw = logo.naturalWidth * scale, lh = logo.naturalHeight * scale;
  const logoCtx = createCanvas(size, size).ctx;
  // Le logo, incliné, reste dans l'anneau intérieur.
  logoCtx.beginPath();
  logoCtx.arc(c, c, inner - innerWidth, 0, Math.PI * 2);
  logoCtx.clip();
  logoCtx.translate(c, c);
  logoCtx.rotate(logoRotation * Math.PI / 180);
  logoCtx.drawImage(logo, -lw / 2, -lh / 2, lw, lh);
  const logoData = logoCtx.getImageData(0, 0, size, size);
  const outline = logoOutline(logoData, Math.max(2, Math.round(size * 0.008)), logoIgnoreWhiteBorder);

  const stamp = ctx.getImageData(0, 0, size, size);
  const [r, g, b] = hexToRgb(ink);
  const random = mulberry32(seed);
  const d = stamp.data, l = logoData.data;
  for (let i = 0; i < d.length; i += 4) {
    const lum = 0.299 * l[i] + 0.587 * l[i + 1] + 0.114 * l[i + 2];
    // Encre selon l'obscurité (traits, ailes, bec), plus le contour de la silhouette pour qu'elle reste lisible.
    const logoInk = Math.max((l[i + 3] / 255) * Math.min(1, Math.max(0, (logoInkThreshold - lum) / 80)), outline[i / 4]);
    let alpha = Math.max(d[i + 3] / 255, logoInk);
    // Grain : encre plus ou moins chargée, et quelques manques.
    const n = random();
    alpha *= 0.82 + 0.18 * random();
    if (n < 0.04) alpha *= 0.2;
    d[i] = r;
    d[i + 1] = g;
    d[i + 2] = b;
    d[i + 3] = Math.round(alpha * 255);
  }
  ctx.putImageData(stamp, 0, 0);

  // Usure : grandes zones moins encrées, pour éviter un tampon trop parfait.
  ctx.globalCompositeOperation = 'destination-out';
  for (let k = 0; k < 10; k++) {
    const x = random() * size, y = random() * size, rad = size * (0.05 + random() * 0.12);
    const grad = ctx.createRadialGradient(x, y, 0, x, y, rad);
    grad.addColorStop(0, `rgba(0,0,0,${0.15 + random() * 0.25})`);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }
  ctx.globalCompositeOperation = 'source-over';
  return canvas;
}

/** Contour de la silhouette du logo (pixels opaques à moins de `width` px d'un pixel transparent), de 0 à 1. */
function logoOutline({data, width: w, height: h}: ImageData, width: number, ignoreWhite = false): Float32Array {
  const out = new Float32Array(w * h);
  const opaque = (x: number, y: number) => {
    if (x < 0 || y < 0 || x >= w || y >= h) return false;
    const i = (y * w + x) * 4;
    if (data[i + 3] <= 40) return false;
    // Bordure blanche ignorée : un pixel presque blanc compte comme vide.
    return !ignoreWhite || Math.min(data[i], data[i + 1], data[i + 2]) < 225;
  };
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (!opaque(x, y)) continue;
      let edge = false;
      for (let dy = -width; dy <= width && !edge; dy += width) {
        for (let dx = -width; dx <= width && !edge; dx += width) {
          if (!opaque(x + dx, y + dy)) edge = true;
        }
      }
      if (edge) out[y * w + x] = 1;
    }
  }
  return out;
}

/**
 * Contour du tampon : `top` en arc en haut (sens des aiguilles d'une montre), `bottom` en arc en bas lisible à
 * l'endroit, une étoile de chaque côté. Chaque texte est centré et réduit si besoin pour tenir dans sa moitié.
 */
function drawContourText(ctx: CanvasRenderingContext2D, top: string, bottom: string, center: number, radius: number,
                         fontSize: number): void {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  const font = (px: number) => `800 ${px}px Poppins, "Segoe UI", Arial, sans-serif`;
  // Chaque texte occupe au plus 70 % de sa moitié de cercle (le reste pour les étoiles et l'air autour).
  const maxArc = Math.PI * radius * 0.7;
  const letterSpacing = 0.08;
  const fit = (text: string) => {
    ctx.font = font(fontSize);
    const w = [...text].reduce((a, ch) => a + ctx.measureText(ch).width, 0) * (1 + letterSpacing);
    return w > maxArc ? fontSize * maxArc / w : fontSize;
  };
  const size = Math.min(fit(top), fit(bottom));
  ctx.font = font(size);
  // Centrage sur la hauteur réelle des majuscules : ligne de base à mi-hauteur de capitale du rayon.
  const capHeight = ctx.measureText('H').actualBoundingBoxAscent || size * 0.7;

  const drawArc = (text: string, middle: number, clockwise: boolean) => {
    const chars = [...text];
    const widths = chars.map(ch => ctx.measureText(ch).width * (1 + letterSpacing));
    const total = widths.reduce((a, w) => a + w, 0) / radius;
    const dir = clockwise ? 1 : -1;
    let angle = middle - dir * total / 2;
    for (const [i, ch] of chars.entries()) {
      const step = widths[i] / radius;
      angle += dir * step / 2;
      ctx.save();
      ctx.translate(center + Math.cos(angle) * radius, center + Math.sin(angle) * radius);
      // En haut, le pied des lettres vers le centre ; en bas, la tête vers le centre (texte à l'endroit).
      ctx.rotate(clockwise ? angle + Math.PI / 2 : angle - Math.PI / 2);
      ctx.fillText(ch, 0, capHeight / 2);
      ctx.restore();
      angle += dir * step / 2;
    }
  };
  drawArc(top, -Math.PI / 2, true);
  drawArc(bottom, Math.PI / 2, false);

  for (const angle of [0, Math.PI]) {
    ctx.save();
    ctx.translate(center + Math.cos(angle) * radius, center + Math.sin(angle) * radius);
    ctx.rotate(angle + Math.PI / 2);
    ctx.fillText('★', 0, capHeight / 2);
    ctx.restore();
  }
  ctx.restore();
}

/* ------------------------------------------------------------------------------------------------------------ */
/* Emplacement libre                                                                                            */
/* ------------------------------------------------------------------------------------------------------------ */

export interface FreeSpot {
  x: number;
  y: number;
  /** Diamètre du plus grand cercle libre à cet endroit. */
  diameter: number;
}

/**
 * Plus grand cercle sans personne : `layer` contient seulement la photo détourée, à sa place dans l'image finale.
 * Un pixel est occupé s'il est (presque) opaque ; le cercle reste aussi à `margin` px des bords de l'image.
 * `area` limite la recherche à une moitié de l'image ; à taille presque égale, on préfère le haut.
 */
export function findFreeSpot(layer: HTMLCanvasElement, area: 'left' | 'right' | 'any', margin: number): FreeSpot {
  const step = 8; // résolution de la recherche (px)
  const W = Math.ceil(layer.width / step), H = Math.ceil(layer.height / step);
  const {data} = layer.getContext('2d')!.getImageData(0, 0, layer.width, layer.height);
  // Distance (en cases) au plus proche pixel occupé ou au bord : transformée de distance chamfer 3-4.
  const INF = 1e9;
  const dist = new Float32Array(W * H);
  for (let gy = 0; gy < H; gy++) {
    for (let gx = 0; gx < W; gx++) {
      let occupied = false;
      for (let y = gy * step; y < Math.min(layer.height, (gy + 1) * step) && !occupied; y += 2) {
        for (let x = gx * step; x < Math.min(layer.width, (gx + 1) * step); x += 2) {
          if (data[(y * layer.width + x) * 4 + 3] > 30) { occupied = true; break; }
        }
      }
      dist[gy * W + gx] = occupied ? 0 : INF;
    }
  }
  const at = (x: number, y: number) => x < 0 || y < 0 || x >= W || y >= H ? 0 : dist[y * W + x];
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = y * W + x;
      dist[i] = Math.min(dist[i], at(x - 1, y) + 3, at(x, y - 1) + 3, at(x - 1, y - 1) + 4, at(x + 1, y - 1) + 4);
    }
  }
  for (let y = H - 1; y >= 0; y--) {
    for (let x = W - 1; x >= 0; x--) {
      const i = y * W + x;
      dist[i] = Math.min(dist[i], at(x + 1, y) + 3, at(x, y + 1) + 3, at(x + 1, y + 1) + 4, at(x - 1, y + 1) + 4);
    }
  }
  let best: FreeSpot = {x: layer.width / 2, y: layer.height / 2, diameter: 0};
  let bestScore = -1;
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const cx = (x + 0.5) * step, cy = (y + 0.5) * step;
      if (area === 'left' && cx > layer.width / 2 || area === 'right' && cx < layer.width / 2) continue;
      const radius = (dist[y * W + x] / 3) * step - margin;
      // Les bords de l'image comptent comme occupés (déjà dans la transformée) ; on retire la marge.
      const score = radius * (1 - 0.05 * cy / layer.height);
      if (score > bestScore) {
        bestScore = score;
        best = {x: cx, y: cy, diameter: Math.max(0, radius * 2)};
      }
    }
  }
  return best;
}

function hexToRgb(hex: string): [number, number, number] {
  const n = parseInt(hex.replace('#', ''), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** Générateur pseudo-aléatoire reproductible. */
function mulberry32(seed: number): () => number {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
