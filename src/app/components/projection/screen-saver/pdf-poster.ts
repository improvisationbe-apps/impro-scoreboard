/** Plus grand côté, en pixels, d'une page de PDF rendue en image (assez pour un projecteur 4K). */
const MAX_SIDE_PX = 2400;

/** Pages déjà rendues, par fichier et taille : on ne refait pas le rendu à chaque tour du diaporama. */
const cache = new Map<string, Promise<string[]>>();

type PdfJs = typeof import('pdfjs-dist/legacy/build/pdf.mjs');
let pdfjsPromise: Promise<PdfJs> | undefined;

/** pdf.js chargé à la demande (build « legacy », pour le Chromium d'Electron) ; ses fichiers sont copiés dans assets/pdfjs. */
function pdfjs(): Promise<PdfJs> {
  pdfjsPromise ??= import('pdfjs-dist/legacy/build/pdf.mjs').then(lib => {
    lib.GlobalWorkerOptions.workerSrc = assetUrl('pdf.worker.min.mjs');
    return lib;
  });
  return pdfjsPromise;
}

function assetUrl(path: string): string {
  return new URL(`assets/pdfjs/${path}`, document.baseURI).href;
}

/**
 * Rend chaque page d'un PDF en image (data URL JPEG), pour l'afficher comme une affiche.
 * `key` identifie le contenu (nom + taille du fichier) pour le cache.
 */
export function renderPdfPages(key: string, data: Uint8Array): Promise<string[]> {
  let pages = cache.get(key);
  if (!pages) {
    pages = render(data);
    pages.catch(() => cache.delete(key)); // pas de cache pour un échec : on réessaiera au tour suivant
    cache.set(key, pages);
  }
  return pages;
}

async function render(data: Uint8Array): Promise<string[]> {
  const lib = await pdfjs();
  const pdf = await lib.getDocument({
    data,
    standardFontDataUrl: assetUrl('standard_fonts/'),
  }).promise;
  try {
    const images: string[] = [];
    for (let n = 1; n <= pdf.numPages; n++) {
      const page = await pdf.getPage(n);
      const base = page.getViewport({scale: 1});
      const viewport = page.getViewport({scale: MAX_SIDE_PX / Math.max(base.width, base.height)});
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(viewport.width);
      canvas.height = Math.round(viewport.height);
      const canvasContext = canvas.getContext('2d');
      if (!canvasContext) {
        throw new Error('Canvas 2D indisponible');
      }
      await page.render({canvasContext, viewport}).promise;
      images.push(canvas.toDataURL('image/jpeg', 0.92));
      page.cleanup();
    }
    return images;
  } finally {
    await pdf.destroy();
  }
}
