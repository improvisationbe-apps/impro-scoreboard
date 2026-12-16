import {Component, computed, DestroyRef, inject, input, InputSignal, signal, Signal} from '@angular/core';
import {NgStyle} from "@angular/common";
import {ImproDataService} from "@services/impro-data.service";
import {ProjectionMode} from "@enums/projection-mode.enum";
import {TeamLayoutComponent} from "@components/projection/team-layout/team-layout.component";
import {IMG_EXTENSIONS} from "@constants/media-extentions.constants";

/** Une diapositive de l'écran de veille. */
type Slide =
  | { kind: 'social'; network: 'facebook' | 'instagram' }
  | { kind: 'website' }
  | { kind: 'poster'; src: string };

/** Durée d'affichage de chaque diapositive. */
const FACEBOOK_SLIDE_MS = 20000;
const INSTAGRAM_SLIDE_MS = 30000;
const WEBSITE_SLIDE_MS = 30000;
const POSTER_SLIDE_MS = 30000;

/** Fondu enchaîné entre deux diapositives (doit couvrir les animations de screen-saver.component.scss). */
const FADE_MS = 1500;

const SOCIAL_SLIDES: Slide[] = [
  {kind: 'social', network: 'facebook'},
  {kind: 'social', network: 'instagram'},
  {kind: 'website'},
];

/**
 * Écran de veille en diaporama : « Suivez-nous » sur Facebook, puis sur Instagram, puis le site web, puis les affiches des
 * prochains évènements (images du dossier AFFICHES, dans l'ordre alphabétique : préfixer 01-, 02-… pour
 * choisir l'ordre), et on recommence. Le dossier est relu à chaque tour : une affiche ajoutée ou retirée
 * est prise en compte au tour suivant.
 */
@Component({
  selector: 'app-screen-saver',
  imports: [
    NgStyle,
    TeamLayoutComponent
  ],
  templateUrl: './screen-saver.component.html',
  styleUrl: './screen-saver.component.scss'
})
export class ScreenSaverComponent {
  readonly ProjectionMode = ProjectionMode;

  screenStyle = this._improDataService.screenStyle;
  containerStyle = this._improDataService.containerStyle;
  gameData = this._improDataService.gameData;
  projectionMode: InputSignal<ProjectionMode> = input<ProjectionMode>(ProjectionMode.NORMAL);

  /** Logo à la couleur de l'équipe qui mène, mono à égalité. */
  logoSrc: Signal<string> = this._improDataService.leaderLogo;

  /** Affiches du dossier AFFICHES (chemins file://). */
  private _posters = signal<string[]>([]);

  slides: Signal<Slide[]> = computed(() => [
    ...SOCIAL_SLIDES,
    ...this._posters().map((src): Slide => ({kind: 'poster', src})),
  ]);

  /** Position dans le tour (0 = Facebook). */
  step = signal(0);

  current: Signal<Slide> = computed(() => {
    const slides = this.slides();
    return slides[this.step() % slides.length];
  });

  /** Diapositives affichées : la nouvelle, et pendant le fondu enchaîné l'ancienne qui s'efface. */
  visible = signal<{ key: number; slide: Slide; leaving: boolean }[]>([]);
  private _key = 0;

  private _timer?: ReturnType<typeof setTimeout>;
  private _fadeTimer?: ReturnType<typeof setTimeout>;

  constructor(
    private _improDataService: ImproDataService
  ) {
    inject(DestroyRef).onDestroy(() => {
      clearTimeout(this._timer);
      clearTimeout(this._fadeTimer);
    });
    this._loadPosters().then(() => {
      this._show(this.current());
      this._scheduleNext();
    });
  }

  private _scheduleNext(): void {
    const slide = this.current();
    const duration = slide.kind === 'poster' ? POSTER_SLIDE_MS
      : slide.kind === 'website' ? WEBSITE_SLIDE_MS
        : slide.network === 'facebook' ? FACEBOOK_SLIDE_MS : INSTAGRAM_SLIDE_MS;
    this._timer = setTimeout(() => this._next(), duration);
  }

  private async _next(): Promise<void> {
    const next = this.step() + 1;
    // Fin du tour : relire le dossier avant de recommencer par Facebook
    if (next % this.slides().length === 0) {
      await this._loadPosters();
      this.step.set(0);
    } else {
      this.step.set(next);
    }
    this._show(this.current());
    this._scheduleNext();
  }

  /** Fondu enchaîné : la nouvelle diapositive apparaît pendant que l'ancienne s'efface, puis on retire l'ancienne. */
  private _show(slide: Slide): void {
    const key = ++this._key;
    this.visible.update(list => [
      ...list.filter(item => !item.leaving).map(item => ({...item, leaving: true})),
      {key, slide, leaving: false},
    ]);
    clearTimeout(this._fadeTimer);
    this._fadeTimer = setTimeout(() => this.visible.update(list => list.filter(item => !item.leaving)), FADE_MS);
  }

  private async _loadPosters(): Promise<void> {
    const api = window.electronAPI;
    if (!api?.getAffichesFolder) {
      return; // hors Electron (navigateur) : pas d'accès au dossier
    }
    try {
      const [folder, files] = await Promise.all([api.getAffichesFolder(), api.listAffichesFiles()]);
      const posters = files
        .filter(file => IMG_EXTENSIONS.includes(file.split('.').pop()?.toLowerCase() ?? ''))
        .sort((a, b) => a.localeCompare(b, 'fr', {numeric: true}))
        .map(file => `file://${folder}/${encodeURIComponent(file)}`);
      this._posters.set(posters);
    } catch {
      this._posters.set([]);
    }
  }
}
