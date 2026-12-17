import {Component, computed, DestroyRef, effect, inject, input, InputSignal, signal, Signal, untracked} from '@angular/core';
import {NgStyle} from "@angular/common";
import {ImproDataService} from "@services/impro-data.service";
import {ProjectionMode} from "@enums/projection-mode.enum";
import {TeamLayoutComponent} from "@components/projection/team-layout/team-layout.component";
import {whiteLogoForColor} from "@constants/logo.constants";
import {buildSlides, loadPosterSlides, Slide, slideId} from "./screen-saver-slides";

/** Durée d'affichage de chaque diapositive (le logo seul : la plus courte). */
const LOGO_SLIDE_MS = 10000;
const FACEBOOK_SLIDE_MS = 20000;
const INSTAGRAM_SLIDE_MS = 30000;
const WEBSITE_SLIDE_MS = 30000;
const POSTER_SLIDE_MS = 30000;

/** Fondu enchaîné entre deux diapositives (doit couvrir les animations de screen-saver.component.scss). */
const FADE_MS = 1500;

/**
 * Écran de veille en diaporama : les affiches des prochains évènements (images et PDF — une affiche par page — du
 * dossier AFFICHES, dans l'ordre alphabétique : préfixer 01-, 02-… pour choisir l'ordre), puis le site web,
 * « Suivez-nous » sur Facebook puis sur Instagram, le logo seul, et on recommence. Le dossier est relu à chaque tour : une affiche ajoutée ou retirée
 * est prise en compte au tour suivant.
 *
 * La diapositive affichée est publiée dans le localStorage (régie : onglet ÉCRAN DE VEILLE) ; quand la régie en
 * choisit une autre, on y saute et le diaporama reprend de là. Au démarrage, on reprend sur la dernière affichée.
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

  /** Logo mono (blanc), sans la couleur de l'équipe qui mène. */
  readonly logoSrc = whiteLogoForColor();

  /** Affiches du dossier AFFICHES. */
  private _posters = signal<Slide[]>([]);

  slides: Signal<Slide[]> = computed(() => buildSlides(this._posters()));

  /** Position dans le tour (0 = première affiche, ou le site web s'il n'y en a pas). */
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
  private _started = false;

  constructor(
    private _improDataService: ImproDataService
  ) {
    inject(DestroyRef).onDestroy(() => {
      clearTimeout(this._timer);
      clearTimeout(this._fadeTimer);
    });
    this._loadPosters().then(() => {
      this._started = true;
      const resumeAt = this._indexOf(this._improDataService.screenSaverSlide());
      if (resumeAt >= 0) {
        this.step.set(resumeAt);
      }
      this._show(this.current());
      this._scheduleNext();
    });

    // Choix d'une diapositive depuis la régie
    effect(() => {
      const id = this._improDataService.screenSaverSlide();
      untracked(() => this._goTo(id));
    });

    // Verrou de la régie : figé sur la diapositive en cours, le tour reprend au déverrouillage
    effect(() => {
      this._improDataService.screenSaverLocked();
      untracked(() => {
        if (this._started) {
          clearTimeout(this._timer);
          this._scheduleNext();
        }
      });
    });
  }

  private _indexOf(id: string | null): number {
    return id ? this.slides().findIndex(slide => slideId(slide) === id) : -1;
  }

  private async _goTo(id: string | null): Promise<void> {
    if (!this._started || !id || id === slideId(this.current())) {
      return;
    }
    let index = this._indexOf(id);
    if (index < 0) {
      // Affiche ajoutée au dossier depuis le dernier tour : relire le dossier
      await this._loadPosters();
      index = this._indexOf(id);
      if (index < 0) {
        return;
      }
    }
    clearTimeout(this._timer);
    this.step.set(index);
    this._show(this.current());
    this._scheduleNext();
  }

  private _scheduleNext(): void {
    if (this._improDataService.screenSaverLocked()) {
      return;
    }
    const slide = this.current();
    const duration = slide.kind === 'logo' ? LOGO_SLIDE_MS
      : slide.kind === 'poster' ? POSTER_SLIDE_MS
      : slide.kind === 'website' ? WEBSITE_SLIDE_MS
        : slide.network === 'facebook' ? FACEBOOK_SLIDE_MS : INSTAGRAM_SLIDE_MS;
    this._timer = setTimeout(() => this._next(), duration);
  }

  private async _next(): Promise<void> {
    const next = this.step() + 1;
    // Fin du tour : relire le dossier avant de recommencer par les affiches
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
    this._improDataService.saveScreenSaverSlide(slideId(slide));
    clearTimeout(this._fadeTimer);
    this._fadeTimer = setTimeout(() => this.visible.update(list => list.filter(item => !item.leaving)), FADE_MS);
  }

  private async _loadPosters(): Promise<void> {
    this._posters.set(await loadPosterSlides());
  }
}
