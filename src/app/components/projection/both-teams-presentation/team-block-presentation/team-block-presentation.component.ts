import { Component, InputSignal, Signal, computed, input } from '@angular/core';
import { Team } from '@models/team';
import { TeamMetadata } from '@models/team-metadata';
import { PlayerMetadata } from '@models/player-metadata';
import { find, keyBy } from 'lodash-es';
import { Role } from '@enums/role.enum';
import { Player } from '@models/player';
import {NgIf} from "@angular/common";
import {ImproDataService} from "@services/impro-data.service";
import {TeamLayoutComponent} from "@components/projection/team-layout/team-layout.component";

@Component({
  selector: 'app-team-block-presentation',
  imports: [
    NgIf,
    TeamLayoutComponent
  ],
  templateUrl: './team-block-presentation.component.html',
  styleUrl: './team-block-presentation.component.scss'
})
export class TeamBlockPresentationComponent {
  team: InputSignal<Team> = input.required();
  players: InputSignal<PlayerMetadata[]> = input.required();

  teamMetadata: Signal<TeamMetadata> = computed(() => {
    return find(this._improDataService.teams.value(), (team: TeamMetadata) => {
      return team.name === this.team().name;
    });
  })


  /** Le coach en tête de rangée (à gauche), puis les joueurs dans l'ordre de la feuille de match. */
  orderedPlayers: Signal<{ key: string, value: Player }[]> = computed(() => {
    const entries = Object.entries(this.team().players).map(([key, value]) => ({key, value}));
    return [
      ...entries.filter(entry => entry.key === Role.COACH),
      ...entries.filter(entry => entry.key !== Role.COACH),
    ];
  });

  protected readonly Role = Role;


  /** Indexation des joueurs par code */
  playersByCode: Signal<{ [name: string]: PlayerMetadata }> = computed(() => {
    const players: PlayerMetadata[] = this.players();
    // Crée un objet indexé par player.name, avec la valeur = player
    return keyBy(players, 'code');
  });

  playersCount: Signal<number> = computed(() => {
    return Object.values(this.team().players).length;
  });

  constructor(private _improDataService: ImproDataService) {
  }
}
