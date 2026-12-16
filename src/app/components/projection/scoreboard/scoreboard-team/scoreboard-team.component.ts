import {Component, computed, effect, inject, input, Signal, signal, untracked} from '@angular/core';
import {JsonPipe, NgClass, NgStyle, NgTemplateOutlet} from "@angular/common";
import { TeamNumber } from '@enums/team-number.enum'
import { Team } from '@models/team';
import {ImproDataService} from "@services/impro-data.service";
import { find } from 'lodash-es';
import {TeamMetadata} from "@models/team-metadata";
import {TeamMascotComponent} from "@components/projection/team-mascot/team-mascot.component";
import {mascotHitSeconds} from "@constants/mascot.constants";

/** Équipes dont la mascotte a sa propre célébration quand elle passe en tête (marionnettes de team-mascot). */
const FX_THEMES = ['requins', 'lions', 'pythons', 'aigles'];

@Component({
  selector: 'app-scoreboard-team',
  imports: [
    NgTemplateOutlet,
    NgClass,
    NgStyle,
    JsonPipe,
    TeamMascotComponent
  ],
  templateUrl: './scoreboard-team.component.html',
  styleUrl: './scoreboard-team.component.scss'
})
export class ScoreboardTeamComponent {
  readonly Team = TeamNumber;

  private _improDataService = inject(ImproDataService);

  maxFouls = Array(3);

  teamNumber = input<TeamNumber>(TeamNumber.TEAM_A);
  team = input.required<Team>();
  /** L'équipe mène (strictement) : sa mascotte célèbre quand elle passe en tête. */
  leading = input(false);

  teamMetadata: Signal<TeamMetadata> = computed(() => {
    return find(this._improDataService.teams.value(), (team: TeamMetadata) => {
      return team.name === this.team().name;
    });
  })

  /** Célébration de la mascotte : une par équipe animale, sinon un saut générique. */
  fxTheme: Signal<string> = computed(() => {
    const code = this.teamMetadata()?.code;
    return FX_THEMES.includes(code) ? code : 'default';
  });

  /** Moment fort de la célébration (CSS --hit) : le cadre de la mascotte s'illumine à ce moment-là. */
  hitDelay: Signal<string> = computed(() => `${mascotHitSeconds(this.teamMetadata()?.code)}s`);

  /** Incrémenté chaque fois que l'équipe passe en tête : la mascotte, rendue dans un @for qui suit
   *  cette clé, est recréée et rejoue donc sa célébration.
   *  0 = rien à célébrer (premier affichage). */
  celebrationKey = signal(0);
  private _lastTeamName?: string;
  private _wasLeading?: boolean;

  constructor() {
    // Célèbre uniquement le passage en tête de la même équipe : pas au premier affichage (une équipe
    // qui mène déjà ne célèbre pas), ni sur un point qui ne change pas le meneur, ni quand on change d'équipe.
    effect(() => {
      const name = this.team().name;
      const leading = this.leading();
      untracked(() => {
        if (name === this._lastTeamName && this._wasLeading === false && leading) {
          this.celebrationKey.update(k => k + 1);
        }
        this._lastTeamName = name;
        this._wasLeading = leading;
      });
    });
  }

  scoreStyle: Signal<Record<string, string>> = computed(() => {
    if (!this.teamMetadata()) {
      return {};
    }
    const color = this.teamMetadata().color ?? '#ff3333';

    const bgColor = this._hexToRgba(color, 0.15);
    const textShadow = `0 0 8px ${this._hexToRgba(color, 0.7)}`;

    return {
      color: color,
      'background-color': bgColor,
      'box-shadow': textShadow,
      'border-color': color,
    };
    });

  private _hexToRgba(hex: string, alpha: number): string {
    const match = hex.replace('#', '').match(/.{1,2}/g);
    if (!match) return hex;
    const [r, g, b] = match.map(x => parseInt(x, 16));
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }

}
