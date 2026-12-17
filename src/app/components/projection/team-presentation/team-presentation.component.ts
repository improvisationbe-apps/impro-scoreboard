import {Component, computed, effect, input, InputSignal, Signal} from '@angular/core';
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
import {ProjectionMode} from "@enums/projection-mode.enum";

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
  projectionMode: InputSignal<ProjectionMode> = input<ProjectionMode>(ProjectionMode.NORMAL);
  protected readonly ProjectionMode = ProjectionMode;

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

  /** Joueurs qui jouent leur entrée en scène : seulement celui qu'on vient d'afficher seul (bouton du
   *  joueur dans la régie). « Afficher tous », l'ouverture de l'écran ou un changement d'équipe affichent
   *  les joueurs directement, sans animation. Un joueur garde son entrée tant qu'il reste affiché, pour
   *  qu'elle ne soit pas coupée par l'arrivée du suivant. */
  private _previousTeam?: string;
  private _previousDisplayed: Set<string> | null = null;
  private _animated = new Set<string>();
  animatedKeys: Signal<Set<string>> = computed(() => {
    const teamName = this.team().name;
    const keys = Object.keys(this.displayedPlayers());
    const previous = teamName === this._previousTeam ? this._previousDisplayed : null;
    const next = new Set<string>(previous ? keys.filter(key => this._animated.has(key)) : []);
    const added = previous ? keys.filter(key => !previous.has(key)) : [];
    if (added.length === 1) {
      next.add(added[0]);
    }
    this._previousTeam = teamName;
    this._previousDisplayed = new Set(keys);
    this._animated = next;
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
    // Suit les joueurs affichés dès l'ouverture de l'écran, même sans carte : sinon le premier joueur
    // affiché n'aurait pas d'état précédent pour comparer et apparaîtrait sans animation.
    effect(() => this.animatedKeys());
  }
}
