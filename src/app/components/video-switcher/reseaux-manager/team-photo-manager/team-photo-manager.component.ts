import {ChangeDetectionStrategy, Component, computed, effect, inject, OnDestroy, signal} from '@angular/core';
import {FormsModule} from '@angular/forms';
import {ImproDataService} from '@services/impro-data.service';
import {TEAM_PHOTO_SEASON, TEAM_PHOTO_STAMP_SIGNATURE, TEAM_PHOTOS, TeamPhotoConfig} from '@constants/team-photo.constants';
import {canvasToBlob, createCanvas, downloadBlob, drawLayouts, fadeEdges, findFreeSpot, loadImage, renderInkStamp, resize, withTeamLayouts} from '../canvas-render';

/**
 * Photo de groupe d'une équipe (assets/equipes/<code>-players.png) : décors de l'équipe aux bords gauche et droit,
 * photo par-dessus, et logo en tampon encreur « <ÉQUIPE> <saison> ». L'aperçu est l'image exportée elle-même.
 */
@Component({
  selector: 'app-team-photo-manager',
  imports: [FormsModule],
  template: `
    <div class="d-flex flex-wrap align-items-center gap-3 mb-3">
      @if (configs.length > 1) {
        <select class="form-select form-select-sm w-auto" [ngModel]="team()" (ngModelChange)="team.set($event)"
                [disabled]="rendering()">
          @for (config of configs; track config.team) {
            <option [value]="config.team">{{ teamName(config) }}</option>
          }
        </select>
      }
      <button class="btn btn-primary" (click)="download()" [disabled]="rendering() || !previewUrl()">
        {{ rendering() ? 'Génération…' : 'Télécharger la photo ' + teamName(config()) }}
      </button>
      @if (error()) {
        <span class="text-danger">{{ error() }}</span>
      }
    </div>
    @if (previewUrl()) {
      <img class="preview" [src]="previewUrl()" [alt]="'Photo ' + teamName(config())"/>
    }
  `,
  styles: `
    :host { display: block; margin-bottom: 1.5rem; }
    .preview { display: block; max-width: 100%; border-radius: 8px; box-shadow: 0 4px 14px rgba(0, 0, 0, .6); }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class TeamPhotoManagerComponent implements OnDestroy {
  private _improDataService = inject(ImproDataService);

  readonly configs = TEAM_PHOTOS;
  team = signal(TEAM_PHOTOS[0]?.team);
  config = computed(() => this.configs.find(c => c.team === this.team())!);

  rendering = signal(false);
  error = signal('');
  previewUrl = signal<string | undefined>(undefined);
  private _blob?: Blob;

  constructor() {
    effect(() => {
      const config = this.config();
      if (config) void this._preview(config);
    });
  }

  teamName(config: TeamPhotoConfig): string {
    return this._improDataService.teams.value()?.[config.team]?.shortName || config.team;
  }

  download(): void {
    if (this._blob) downloadBlob(this._blob, `${this.config().team}-players-${TEAM_PHOTO_SEASON}.png`);
  }

  ngOnDestroy(): void {
    this._revoke();
  }

  private async _preview(config: TeamPhotoConfig): Promise<void> {
    this.rendering.set(true);
    this.error.set('');
    try {
      const blob = await this._render(config);
      if (config !== this.config()) return; // une autre équipe a été choisie entre-temps
      this._blob = blob;
      this._revoke();
      this.previewUrl.set(URL.createObjectURL(blob));
    } catch (e) {
      this.error.set((e as Error).message);
    } finally {
      this.rendering.set(false);
    }
  }

  private async _render(config: TeamPhotoConfig): Promise<Blob> {
    const [photo, logo] = await Promise.all([loadImage(config.photo), loadImage(config.logo)]);
    // La police du texte du tampon doit être chargée avant de dessiner.
    await document.fonts?.load('800 40px Poppins').catch((): FontFace[] => []);
    return withTeamLayouts([config.team], async (layouts): Promise<Blob> => {
      const banner = config.banner;
      // fullWidth : la photo occupe toute la largeur, coupée en bas. centered : la photo, coupée en bas, occupe
      // toute la hauteur au centre ; les décors remplissent les côtés.
      const height = banner.mode === 'fullWidth'
        ? Math.round(photo.naturalWidth / banner.ratio)
        : Math.round(photo.naturalHeight * banner.photoVisibleHeight);
      const width = banner.mode === 'fullWidth'
        ? photo.naturalWidth
        : Math.max(photo.naturalWidth, Math.round(height * banner.ratio));
      const photoLayer = createCanvas(width, height);
      photoLayer.ctx.drawImage(banner.mode === 'fullWidth' ? photo : fadeEdges(photo, banner.edgeFade),
        Math.round((width - photo.naturalWidth) / 2), 0);

      const {canvas, ctx} = createCanvas(width, height);
      if (banner.mode === 'centered' && banner.layoutsInFront) {
        // Décors par-dessus la photo : leurs bandes recouvrent les bords coupés de la photo.
        const layoutLayer = createCanvas(width, height);
        await drawLayouts(layoutLayer.ctx, layouts.get(config.team)!, false);
        ctx.fillStyle = '#000';
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(photoLayer.canvas, 0, 0);
        ctx.drawImage(layoutLayer.canvas, 0, 0);
      } else {
        await drawLayouts(ctx, layouts.get(config.team)!);
        ctx.drawImage(photoLayer.canvas, 0, 0);
      }

      // Tampon dans le plus grand espace sans personne, réduit si la place manque.
      const spot = findFreeSpot(photoLayer.canvas, config.stamp.area, Math.round(height * config.stamp.margin));
      const size = Math.round(Math.min(height * config.stamp.maxSize, spot.diameter));
      // Pas assez de place pour un tampon lisible : on exporte sans, plutôt que de le poser sur quelqu'un.
      if (size < height * 0.08) return canvasToBlob(resize(canvas, config.output));
      const stamp = renderInkStamp({
        logo, ink: config.ink, size, logoRotation: config.stamp.logoRotation, logoInkThreshold: config.stamp.logoInkThreshold,
        logoIgnoreWhiteBorder: config.stamp.logoIgnoreWhiteBorder,
        topText: `${this.teamName(config).toUpperCase()} ${TEAM_PHOTO_SEASON}`,
        bottomText: TEAM_PHOTO_STAMP_SIGNATURE,
      });
      ctx.save();
      const offset = config.stamp.offset ?? {x: 0, y: 0};
      ctx.translate(spot.x + offset.x * height, spot.y + offset.y * height);
      ctx.rotate(config.stamp.rotation * Math.PI / 180);
      ctx.globalAlpha = 0.9;
      ctx.drawImage(stamp, -size / 2, -size / 2);
      ctx.restore();
      return canvasToBlob(resize(canvas, config.output));
    });
  }

  private _revoke(): void {
    const url = this.previewUrl();
    if (url) URL.revokeObjectURL(url);
  }
}
