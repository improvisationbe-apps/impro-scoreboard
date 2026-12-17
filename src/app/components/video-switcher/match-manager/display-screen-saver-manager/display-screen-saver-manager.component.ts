import {Component, computed, inject, signal, Signal} from '@angular/core';
import {ImproDataService} from "@services/impro-data.service";
import {whiteLogoForColor} from "@constants/logo.constants";
import {
  buildSlides,
  loadPosterSlides,
  Slide,
  slideId,
  slideLabel
} from "@components/projection/screen-saver/screen-saver-slides";

/**
 * Régie de l'écran de veille : montre la diapositive en cours sur la projection et permet d'en choisir une autre ;
 * le diaporama reprend ensuite son tour à partir de celle-ci.
 */
@Component({
  selector: 'app-display-screen-saver-manager',
  templateUrl: './display-screen-saver-manager.component.html',
  styleUrl: './display-screen-saver-manager.component.scss'
})
export class DisplayScreenSaverManagerComponent {
  readonly slideId = slideId;
  readonly slideLabel = slideLabel;

  private _improDataService = inject(ImproDataService);
  private _posters = signal<Slide[]>([]);

  slides: Signal<Slide[]> = computed(() => buildSlides(this._posters()));
  current: Signal<string | null> = this._improDataService.screenSaverSlide;
  locked: Signal<boolean> = this._improDataService.screenSaverLocked;
  /** Logo mono, comme sur l'écran de veille. */
  readonly logoSrc = whiteLogoForColor();

  constructor() {
    this.reload();
  }

  /** Relit le dossier AFFICHES (après y avoir ajouté ou retiré une affiche). */
  async reload(): Promise<void> {
    this._posters.set(await loadPosterSlides());
  }

  select(slide: Slide): void {
    this._improDataService.saveScreenSaverSlide(slideId(slide));
  }

  /** Verrouille / déverrouille : la diapositive en cours reste affichée (on peut toujours en choisir une autre). */
  toggleLock(): void {
    this._improDataService.saveScreenSaverLocked(!this.locked());
  }

  previous(): void {
    this._step(-1);
  }

  next(): void {
    this._step(1);
  }

  private _step(delta: number): void {
    const slides = this.slides();
    const index = slides.findIndex(slide => slideId(slide) === this.current());
    this.select(slides[(Math.max(index, 0) + delta + slides.length) % slides.length]);
  }
}
