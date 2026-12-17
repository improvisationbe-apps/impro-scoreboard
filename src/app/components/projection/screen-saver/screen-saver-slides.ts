import {IMG_EXTENSIONS, PDF_EXTENSIONS} from "@constants/media-extentions.constants";
import {renderPdfPages} from "./pdf-poster";

/** Une diapositive de l'écran de veille. */
export type Slide =
  | { kind: 'logo' }
  | { kind: 'social'; network: 'facebook' | 'instagram' }
  | { kind: 'website' }
  | { kind: 'poster'; src: string; file: string; page?: number };

/** Diapositives fixes, jouées après les affiches. */
export const FIXED_SLIDES: Slide[] = [
  {kind: 'website'},
  {kind: 'social', network: 'facebook'},
  {kind: 'social', network: 'instagram'},
  {kind: 'logo'},
];

/**
 * Identifiant stable d'une diapositive, partagé entre la régie et la projection (localStorage) :
 * « logo », « facebook », « instagram », « website » ou « poster:<nom du fichier> » (« poster:<fichier>#<n> » pour la page n > 1
 * d'un PDF).
 */
export function slideId(slide: Slide): string {
  switch (slide.kind) {
    case 'logo':
      return 'logo';
    case 'social':
      return slide.network;
    case 'website':
      return 'website';
    case 'poster':
      return slide.page && slide.page > 1 ? `poster:${slide.file}#${slide.page}` : `poster:${slide.file}`;
  }
}

/** Libellé de la diapositive dans la régie. */
export function slideLabel(slide: Slide): string {
  switch (slide.kind) {
    case 'logo':
      return 'Logo';
    case 'social':
      return slide.network === 'facebook' ? 'Suivez-nous sur Facebook' : 'Suivez-nous sur Instagram';
    case 'website':
      return 'Site web';
    case 'poster':
      return `Affiche : ${slide.file}` + (slide.page ? ` (page ${slide.page})` : '');
  }
}

/** Le tour complet : les affiches, le site web, « Suivez-nous » (Facebook puis Instagram), et le logo. */
export function buildSlides(posters: Slide[]): Slide[] {
  return [...posters, ...FIXED_SLIDES];
}

/**
 * Affiches du dossier AFFICHES, dans l'ordre alphabétique (préfixer 01-, 02-… pour choisir l'ordre) : images, et PDF
 * dont chaque page devient une affiche. Un PDF illisible est ignoré.
 * Hors Electron (navigateur), pas d'accès au dossier : aucune affiche.
 */
export async function loadPosterSlides(): Promise<Slide[]> {
  const api = window.electronAPI;
  if (!api?.getAffichesFolder) {
    return [];
  }
  try {
    const [folder, files] = await Promise.all([api.getAffichesFolder(), api.listAffichesFiles()]);
    const sorted = files.sort((a, b) => a.localeCompare(b, 'fr', {numeric: true}));
    const slides = await Promise.all(sorted.map(async (file): Promise<Slide[]> => {
      const extension = file.split('.').pop()?.toLowerCase() ?? '';
      if (IMG_EXTENSIONS.includes(extension)) {
        return [{kind: 'poster', file, src: `file://${folder}/${encodeURIComponent(file)}`}];
      }
      if (PDF_EXTENSIONS.includes(extension)) {
        return pdfSlides(file);
      }
      return [];
    }));
    return slides.flat();
  } catch {
    return [];
  }
}

async function pdfSlides(file: string): Promise<Slide[]> {
  try {
    const data = await window.electronAPI.readAfficheFile(file);
    const pages = await renderPdfPages(`${file}:${data.byteLength}`, data);
    return pages.map((src, index): Slide => ({
      kind: 'poster',
      file,
      src,
      page: pages.length > 1 ? index + 1 : undefined,
    }));
  } catch (error) {
    console.error(`Affiche PDF illisible : ${file}`, error);
    return [];
  }
}
