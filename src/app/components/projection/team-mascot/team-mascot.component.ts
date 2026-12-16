import {ChangeDetectionStrategy, Component, computed, inject, input, InputSignal, Signal} from '@angular/core';
import {find} from "lodash-es";
import {ImproDataService} from "@services/impro-data.service";
import {Team} from "@models/team";
import {TeamMetadata} from "@models/team-metadata";
import {TeamNumber} from "@enums/team-number.enum";
import {LionPuppetComponent} from "./lion-puppet.component";
import {SharkPuppetComponent} from "./shark-puppet.component";
import {PythonPuppetComponent} from "./python-puppet.component";
import {EaglePuppetComponent} from "./eagle-puppet.component";

/** Équipes dont la mascotte est une marionnette animée. */
const PUPPETS = ['lions', 'requins', 'pythons', 'aigles'];

/**
 * Mascotte d'une équipe, cadrée comme sur l'écran de match : l'image remplit l'hôte (object-fit: cover)
 * et son cadrage dépend de l'équipe et du côté (équipe A ou B, l'une étant le miroir de l'autre).
 * Le parent donne la taille de l'hôte et, s'il le veut, un cadre autour.
 */
@Component({
  selector: 'app-team-mascot',
  imports: [LionPuppetComponent, SharkPuppetComponent, PythonPuppetComponent, EaglePuppetComponent],
  template: `
    <!-- Mascottes animées (découpées en pièces) : même classe de cadrage que l'image, donc même zoom et même
         sens quel que soit le format du cadre (le SVG reproduit object-fit / object-position) -->
    @switch (puppet()) {
      @case ('lions') {
        <app-lion-puppet [src]="src()!" [celebrate]="celebrate()" [class]="photoClass()"/>
      }
      @case ('requins') {
        <app-shark-puppet [src]="src()!" [celebrate]="celebrate()" [class]="photoClass()"/>
      }
      @case ('pythons') {
        <app-python-puppet [src]="src()!" [celebrate]="celebrate()" [class]="photoClass()"/>
      }
      @case ('aigles') {
        <app-eagle-puppet [src]="src()!" [celebrate]="celebrate()" [class]="photoClass()"/>
      }
    }
    @if (!puppet() && src()) {
      <img [src]="src()" [class]="photoClass()" alt="Mascotte équipe" draggable="false"/>
    }
  `,
  styles: `
    :host {
      display: block;
      overflow: hidden;
    }

    app-lion-puppet,
    app-shark-puppet,
    app-python-puppet,
    app-eagle-puppet {
      display: block;
      width: 100%;
      height: 100%;
    }

    img {
      display: block;
      width: 100%;
      height: 100%;
      object-fit: cover;
    }

    /* Cadrages par équipe et par côté (repris de l'écran de match) */
    .photo-teamA-aigles {
      transform-origin: center;
      transform: scaleX(-1) scale(1.65) translateX(20.2%) translateY(-17.5%);
      image-rendering: crisp-edges;
    }

    .photo-teamB-aigles {
      transform-origin: center;
      transform: scale(1.65) translateX(20.2%) translateY(-17.5%);
      image-rendering: crisp-edges;
    }

    .photo-teamA-pythons {
      object-position: top;
      image-rendering: crisp-edges;
      transform: scale(1.40) translateY(15%) translateX(-15%);
    }

    .photo-teamB-pythons {
      object-position: top;
      image-rendering: crisp-edges;
      transform: scaleX(-1) scale(1.40) translateY(15%) translateX(-15%);
    }

    .photo-teamA-lions {
      object-position: 100% center;
    }

    .photo-teamB-lions {
      object-position: 100% center;
      transform: scaleX(-1);
    }

    .photo-teamA-requins {
      object-position: 4% center;
      transform: scaleX(-1);
    }

    .photo-teamB-requins {
      object-position: 4% center;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class TeamMascotComponent {
  team: InputSignal<Team> = input.required();
  side: InputSignal<TeamNumber> = input<TeamNumber>(TeamNumber.TEAM_A);
  /** Joue une fois la célébration de la mascotte (les équipes animales ont chacune la leur). */
  celebrate: InputSignal<boolean> = input(false);

  private _improDataService = inject(ImproDataService);

  teamMetadata: Signal<TeamMetadata | undefined> = computed(() =>
    find(this._improDataService.teams.value(), (t: TeamMetadata) => t.name === this.team().name)
  );

  /** Image propre au match si elle existe, sinon celle de l'équipe. */
  src: Signal<string | undefined> = computed(() => this.team().img || this.teamMetadata()?.img);

  /** Mascotte animée en marionnette, si l'équipe en a une et qu'aucune image propre au match ne la remplace. */
  puppet: Signal<string | undefined> = computed(() => {
    const code = this.teamMetadata()?.code;
    return PUPPETS.includes(code) && !this.team().img ? code : undefined;
  });

  photoClass: Signal<string> = computed(() => {
    const code = this.teamMetadata()?.code;
    return code ? `photo-${this.side()}-${code}` : '';
  });
}
