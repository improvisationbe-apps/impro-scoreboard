import {Component, computed, input, InputSignal, Signal} from '@angular/core';
import {Team} from "@models/team";
import {TeamMetadata} from "@models/team-metadata";
import {find, keyBy} from "lodash-es";
import {ImproDataService} from "@services/impro-data.service";
import {NgIf, NgStyle, UpperCasePipe} from "@angular/common";
import {PlayerMetadata} from "@models/player-metadata";
import {KeyValueNoSortPipe} from "@pipes/key-value-no-sort.pipe";
import {RoleNamePipe} from "@pipes/role-name.pipe";
import {Player} from "@models/player";
import {whiteLogoForTeam} from "@constants/logo.constants";
import {TeamLayoutComponent} from "@components/projection/team-layout/team-layout.component";
import {TeamMascotComponent} from "@components/projection/team-mascot/team-mascot.component";

/** Équipes qui ont leur propre animation d'entrée (fx/_<code>.scss). */
const FX_THEMES = ['requins', 'lions', 'pythons', 'aigles'];

@Component({
  selector: 'app-team-presentation',
  imports: [
    NgIf,
    KeyValueNoSortPipe,
    UpperCasePipe,
    RoleNamePipe,
    NgStyle,
    TeamLayoutComponent,
    TeamMascotComponent
  ],
  templateUrl: './team-presentation.component.html',
  styleUrl: './team-presentation.component.scss'
})
export class TeamPresentationComponent {
  screenStyle = this._improDataService.screenStyle;
  containerStyle = this._improDataService.containerStyle;

  team: InputSignal<Team> = input.required();

  teamMetadata: Signal<TeamMetadata> = computed(() => {
    return find(this._improDataService.teams.value(), (team: TeamMetadata) => {
      return team.name === this.team().name;
    });
  })

  /** Logo improvisation.be à la couleur de l'équipe, affiché à droite de la mascotte. */
  logoSrc: Signal<string> = computed(() => whiteLogoForTeam(this.teamMetadata()));

  displayedPlayers: Signal<Record<string, Player>> = computed(() => {
    const players = this.team().players;
    return Object.fromEntries(
      Object.entries(players).filter(([key, player]) => player.displayed)
    );
  });

  /** Animation d'entrée des joueurs : une par équipe animale, sinon l'entrée générique. */
  fxTheme: Signal<string> = computed(() => {
    const code = this.teamMetadata()?.code;
    return FX_THEMES.includes(code) ? code : 'default';
  });

  /** Bulles, gouttes, plumes… : 12 éléments animés par carte (positions dans fx/*.scss). */
  readonly fxParticles = Array.from({length: 12});

  /** Rang d'apparition de chaque joueur affiché, figé tant qu'il reste affiché : seuls les joueurs
   *  révélés ensemble sont décalés entre eux (un joueur révélé seul apparaît sans attendre). */
  private _staggerByKey: Record<string, number> = {};
  staggerByKey: Signal<Record<string, number>> = computed(() => {
    const next: Record<string, number> = {};
    let rank = 0;
    for (const key of Object.keys(this.displayedPlayers())) {
      next[key] = key in this._staggerByKey ? this._staggerByKey[key] : rank++;
    }
    this._staggerByKey = next;
    return next;
  });

  hiddenPlayers: Signal<Record<string, Player>> = computed(() => {
    const players = this.team().players;
    return Object.fromEntries(
      Object.entries(players).filter(([key, player]) => !player.displayed)
    );
  });


  playersByCode: Signal<{ [name: string]: PlayerMetadata }> = computed(() => {
    const players: PlayerMetadata[] = this.players.value();
    // Crée un objet indexé par player.name, avec la valeur = player
    return keyBy(players, 'code');
  });


  players = this._improDataService.players;


  constructor(private _improDataService: ImproDataService) {
  }
}
