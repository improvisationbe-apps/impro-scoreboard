import {Component, input, InputSignal} from '@angular/core';
import {NgStyle} from "@angular/common";
import {GameData} from "@models/game-data";
import {
  TeamBlockPresentationComponent
} from "@components/projection/both-teams-presentation/team-block-presentation/team-block-presentation.component";
import {ImproDataService} from "@services/impro-data.service";
import {ProjectionMode} from "@enums/projection-mode.enum";

@Component({
  selector: 'app-both-teams-presentation',
  imports: [
    TeamBlockPresentationComponent,
    NgStyle
  ],
  templateUrl: './both-teams-presentation.component.html',
  styleUrl: './both-teams-presentation.component.scss'
})
/** Présente les joueurs des deux équipes à la fois, une rangée par équipe. */
export class BothTeamsPresentationComponent {
  gameData: InputSignal<GameData> = input.required();
  projectionMode: InputSignal<ProjectionMode> = input.required();


  players = this._improDataService.players;

  screenStyle = this._improDataService.screenStyle;
  containerStyle = this._improDataService.containerStyle;

  constructor(private _improDataService: ImproDataService) {
  }

  protected readonly ProjectionMode = ProjectionMode;
}
