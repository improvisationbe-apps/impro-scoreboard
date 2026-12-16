import {Component, computed, DestroyRef, effect, inject, input, InputSignal, Signal, signal, untracked} from '@angular/core';
import {ScoreboardTeamComponent} from "./scoreboard-team/scoreboard-team.component";
import {TeamNumber} from "@enums/team-number.enum";
import {GameData} from "@models/game-data";
import {ImproData} from "@models/impro-data";
import {FormatImproHeaderPipe} from "@pipes/format-impro-header.pipe";
import {NgStyle, TitleCasePipe} from "@angular/common";
import {FormatTimePipe} from "@pipes/format-time.pipe";
import {JoinNonEmptyPipe} from "@pipes/join-non-empty.pipe";
import {ProjectionMode} from "@enums/projection-mode.enum";
import {ImproDataService} from "@services/impro-data.service";
import {TeamLayoutComponent} from "@components/projection/team-layout/team-layout.component";
import {TeamMetadata} from "@models/team-metadata";
import {mascotHitSeconds, mascotLogoBites} from "@constants/mascot.constants";
import {SHOW_IMPRO_TIMER} from "@constants/timer.constants";
import {find} from "lodash-es";

/** Changement de couleur du logo en cours (voir logoChange). */
interface LogoChange {
  id: number;
  /** Logo d'avant, laissé dessous pendant que le nouveau le balaie. */
  previous: string;
  /** D'où part le balayage : côté de l'équipe qui passe en tête. */
  from: 'left' | 'right';
  /** Départ du balayage (CSS) : au moment fort de la célébration de la mascotte qui passe en tête
   *  (rugissement, claquement…). */
  delay: string;
  /** Prise de couleur en trois morceaux, un à chaque claquement de mâchoire (requin). */
  bites: boolean;
}

/** Durée du balayage du logo, hors délai de départ (doit couvrir l'animation de scoreboard.component.scss). */
const LOGO_CHANGE_MS = 1200;

@Component({
  selector: 'app-scoreboard',
  imports: [
    ScoreboardTeamComponent,
    FormatImproHeaderPipe,
    TitleCasePipe,
    FormatTimePipe,
    JoinNonEmptyPipe,
    NgStyle,
    TeamLayoutComponent
  ],
  templateUrl: './scoreboard.component.html',
  styleUrl: './scoreboard.component.scss'
})
export class ScoreboardComponent {
  readonly Team = TeamNumber;
  readonly ProjectionMode = ProjectionMode;
  readonly showImproTimer = SHOW_IMPRO_TIMER;


  screenStyle = this._improDataService.screenStyle;
  containerStyle = this._improDataService.containerStyle;

  gameData: InputSignal<GameData> = input.required();
  improData: InputSignal<ImproData> = input.required();
  roundTimer: InputSignal<number> = input(2700); // 45 minutes in seconds
  improTimer: InputSignal<number> = input(180);
  projectionMode: InputSignal<ProjectionMode> = input.required();

  /** Logo affiché à la place du thème quand aucune impro n'est en cours. */
  logoSrc = this._improDataService.leaderLogo;

  /** Équipe qui mène strictement, null en cas d'égalité. */
  leader: Signal<TeamNumber | null> = computed(() => {
    const {teamA, teamB} = this.gameData();
    if (teamA.score === teamB.score) {
      return null;
    }
    return teamA.score > teamB.score ? TeamNumber.TEAM_A : TeamNumber.TEAM_B;
  });

  /** Changement de couleur du logo en cours, null le reste du temps (logo affiché seul). */
  logoChange = signal<LogoChange | null>(null);
  private _lastLogo?: string;
  private _logoChangeId = 0;
  private _logoChangeTimer?: ReturnType<typeof setTimeout>;

  constructor(private _improDataService: ImproDataService) {
    // Le logo change de couleur quand une équipe passe en tête : on anime le passage (pas au premier
    // affichage). Le retour au blanc (égalité) se fait sans animation.
    effect(() => {
      const src = this.logoSrc();
      const leader = this.leader();
      untracked(() => {
        if (this._lastLogo !== undefined && src !== this._lastLogo) {
          this._startLogoChange(this._lastLogo, leader);
        }
        this._lastLogo = src;
      });
    });
    inject(DestroyRef).onDestroy(() => clearTimeout(this._logoChangeTimer));
  }

  private _startLogoChange(previous: string, leader: TeamNumber | null): void {
    clearTimeout(this._logoChangeTimer);
    if (!leader) {
      this.logoChange.set(null);
      return;
    }
    const team = leader === TeamNumber.TEAM_A ? this.gameData().teamA : this.gameData().teamB;
    const code = find(this._improDataService.teams.value(), (t: TeamMetadata) => t.name === team.name)?.code;
    const delaySeconds = mascotHitSeconds(code);
    this.logoChange.set({
      id: ++this._logoChangeId,
      previous,
      from: leader === TeamNumber.TEAM_A ? 'left' : 'right',
      delay: `${delaySeconds}s`,
      bites: mascotLogoBites(code),
    });
    this._logoChangeTimer = setTimeout(() => this.logoChange.set(null), delaySeconds * 1000 + LOGO_CHANGE_MS);
  }
}
