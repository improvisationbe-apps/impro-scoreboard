import {ChangeDetectionStrategy, Component, computed, inject, Signal, signal} from '@angular/core';
import JSZip from 'jszip';
import {ImproDataService} from '@services/impro-data.service';
import {HAPPY_MASCOTS} from '@constants/team-photo.constants';
import {canvasToBlob, createCanvas, downloadBlob, drawContain, drawCover, drawLayouts, loadImage, removeFlatBackground, TeamLayouts, withTeamLayouts} from '../canvas-render';

/** Photos « happy » des équipes de la ligue, ex. "valentine-aigles-happy" ; le groupe capturé est le code d'équipe. */
const HAPPY_SUFFIX = /^-(aigles|lions|requins|pythons)-happy$/;

/**
 * Carte de la présentation des équipes (team-presentation) : hauteur 550 px, largeur max 550 × 0,66, coins de 12 px.
 * On garde ces proportions à 1080 px de large.
 */
const CARD_RATIO = 0.66;
const EXPORT_WIDTH = 1080;
const EXPORT_HEIGHT = Math.round(EXPORT_WIDTH / CARD_RATIO);
const EXPORT_RADIUS = Math.round(12 * EXPORT_WIDTH / (550 * CARD_RATIO));

interface HappyPhoto {
  /** Nom de la photo sans extension, ex. "valentine-aigles-happy". */
  stem: string;
  src: string;
  /** Code de l'équipe, qui donne le décor (assets/layout/<team>-left|right.svg). */
  team: string;
  /** Vrai : l'image a un fond uni à retirer (mascotte illustrée). */
  removeBackground?: boolean;
  /** Part du bas protégée lors du retrait du fond (voir removeFlatBackground). */
  protectBottom?: number;
  /** 'contain' : image en entier, centrée (logo) ; 'cover' par défaut, comme une photo de joueur. */
  fit?: 'cover' | 'contain';
}

/**
 * Export en ZIP des photos « -<équipe>-happy » des joueurs, encadrées comme sur la présentation des équipes :
 * décors de l'équipe collés aux bords gauche et droit, photo par-dessus, coins arrondis.
 * Visible uniquement hors production (npm run start).
 */
@Component({
  selector: 'app-happy-photos-manager',
  template: `
    <button class="btn btn-primary mb-4" (click)="downloadAll()" [disabled]="generating() || !photos().length">
      {{ generating() ? 'Génération ' + progress() + '…' : 'Télécharger les photos happy (' + photos().length + ')' }}
    </button>
  `,
  styles: `:host { display: block; }`,
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class HappyPhotosManagerComponent {
  private _improDataService = inject(ImproDataService);

  generating = signal(false);
  progress = signal('');

  photos: Signal<HappyPhoto[]> = computed(() => [
    ...(this._improDataService.players.value() || [])
      .flatMap(player => player.photosMatching(HAPPY_SUFFIX))
      .map(({stem, suffix, src}) => ({stem, src, team: HAPPY_SUFFIX.exec(suffix)![1]})),
    // Mascottes, traitées comme un joueur.
    ...HAPPY_MASCOTS.map(({team, photo, fit, removeBackground, protectBottom}) =>
      ({stem: `mascotte-${team}-happy`, src: photo, team, fit, removeBackground, protectBottom})),
  ].sort((a, b) => a.stem.localeCompare(b.stem)));

  async downloadAll(): Promise<void> {
    const photos = this.photos();
    if (!photos.length) return;
    this.generating.set(true);
    try {
      await withTeamLayouts(photos.map(p => p.team), async layouts => {
        const zip = new JSZip();
        for (const [i, photo] of photos.entries()) {
          this.progress.set(`${i + 1}/${photos.length}`);
          zip.file(`${photo.stem}.png`, await this._render(photo, layouts.get(photo.team)!));
        }
        downloadBlob(await zip.generateAsync({type: 'blob'}), 'photos-happy.zip');
      });
    } finally {
      this.generating.set(false);
      this.progress.set('');
    }
  }

  /** Carte : décors pleine hauteur, photo en « cover » centrée, coins arrondis. */
  private async _render(photo: HappyPhoto, layouts: TeamLayouts): Promise<Blob> {
    const loaded = await loadImage(photo.src);
    const img = photo.removeBackground ? removeFlatBackground(loaded, 24, photo.protectBottom) : loaded;
    const {canvas, ctx} = createCanvas(EXPORT_WIDTH, EXPORT_HEIGHT);
    ctx.beginPath();
    ctx.roundRect(0, 0, EXPORT_WIDTH, EXPORT_HEIGHT, EXPORT_RADIUS);
    ctx.clip();
    await drawLayouts(ctx, layouts);
    if (photo.fit === 'contain') drawContain(ctx, img);
    else drawCover(ctx, img);
    return canvasToBlob(canvas);
  }
}
