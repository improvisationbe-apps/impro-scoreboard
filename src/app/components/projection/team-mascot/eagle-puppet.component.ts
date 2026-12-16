import {ChangeDetectionStrategy, Component, input} from '@angular/core';

/** Contour d'une pièce de la marionnette, en coordonnées de l'image (792 × 942). */
const pts = (p: number[][]) => p.map(([x, y]) => `${x} ${y}`).join(' L');

/** Aile (le grand pan brun qui monte vers la droite) : bat autour de l'épaule. */
const WING = pts([[300, 480], [345, 430], [520, 280], [792, 0], [792, 560], [520, 555], [412, 600], [375, 605], [345, 560]]);
/** Trou laissé dans le corps sous l'aile : rentré le long de l'épaule, pour que le corps garde un rebord
 *  de plumes qui comble la jointure quand l'aile bat. */
const WING_HOLE = pts([[318, 480], [360, 428], [520, 280], [792, 0], [792, 560], [520, 545], [420, 575], [380, 580], [355, 548]]);
/** Tête (bec crochu en entier, yeux, plumes du crâne) : pivote sur le cou. */
const HEAD = pts([[60, 500], [90, 460], [140, 430], [200, 420], [250, 412], [300, 428], [320, 470], [300, 520], [275, 560],
  [262, 610], [230, 628], [160, 640], [100, 640], [60, 580]]);
/** Trou laissé dans le corps sous la tête : rentré côté cou, pour la même raison. */
const HEAD_HOLE = pts([[60, 500], [90, 460], [140, 430], [200, 420], [250, 412], [290, 428], [305, 470], [288, 520],
  [265, 558], [250, 600], [230, 628], [160, 640], [100, 640], [60, 580]]);
/** Bas du bec : s'abaisse pour crier. */
const BEAK = pts([[198, 528], [230, 521], [256, 527], [263, 560], [246, 577], [214, 562], [194, 545]]);
/** Fond du bec, visible quand il s'ouvre. */
const MOUTH = pts([[205, 512], [232, 505], [258, 528], [255, 560], [230, 556], [208, 536]]);

let nextId = 0;

/**
 * Mascotte des Aigles en marionnette : l'image est découpée en pièces (corps, aile, tête, bas du bec) qui
 * bougent chacune autour de leur articulation. Au repos, l'image d'origine reste affichée par-dessus
 * (aucune couture visible). Le SVG remplit l'hôte comme l'image (object-fit: cover, centrée) ; le zoom sur la
 * tête et les serres est appliqué sur l'hôte par team-mascot, comme pour l'image.
 * [celebrate] joue une fois le cri (il rejoue quand le composant est recréé).
 */
@Component({
  selector: 'app-eagle-puppet',
  template: `
    <svg viewBox="0 0 792 942" preserveAspectRatio="xMidYMid slice" [class.celebrate]="celebrate()">
      <defs>
        <clipPath [attr.id]="id + 'body'"><path clip-rule="evenodd" [attr.d]="bodyClip"/></clipPath>
        <clipPath [attr.id]="id + 'wing'"><path [attr.d]="wingClip"/></clipPath>
        <clipPath [attr.id]="id + 'head'"><path clip-rule="evenodd" [attr.d]="headClip"/></clipPath>
        <clipPath [attr.id]="id + 'beak'"><path [attr.d]="beakClip"/></clipPath>
      </defs>
      <g class="body">
        <image [attr.href]="src()" width="792" height="942" [attr.clip-path]="'url(#' + id + 'body)'"/>
        <g class="wing">
          <image [attr.href]="src()" width="792" height="942" [attr.clip-path]="'url(#' + id + 'wing)'"/>
        </g>
        <g class="head">
          <!-- fond du bec, visible quand il s'ouvre -->
          <path class="mouth" [attr.d]="mouth"/>
          <image [attr.href]="src()" width="792" height="942" [attr.clip-path]="'url(#' + id + 'head)'"/>
          <g class="beak">
            <image [attr.href]="src()" width="792" height="942" [attr.clip-path]="'url(#' + id + 'beak)'"/>
          </g>
        </g>
      </g>
      <!-- image entière par-dessus, masquée pendant l'animation : au repos, aucune couture entre les pièces -->
      <image class="still" [attr.href]="src()" width="792" height="942"/>
    </svg>
  `,
  styles: `
    :host {
      display: block;
    }

    svg {
      display: block;
      width: 100%;
      height: 100%;
    }

    g {
      /* origines de rotation en coordonnées de l'image */
      transform-box: view-box;
      will-change: transform;
    }

    .mouth {
      fill: #a01436;
    }

    .body {
      transform-origin: 300px 850px;
    }

    .wing {
      transform-origin: 345px 560px;
    }

    .head {
      transform-origin: 300px 560px;
    }

    .beak {
      transform-origin: 255px 530px;
    }

    /* Cri (1,6 s) : trois battements d'aile (le corps monte à chaque battement) ; au premier, la tête se
       dresse, le bec s'ouvre grand et la tête tremble en criant. Le moment fort est à ~0,45 s. */
    .celebrate {
      .body {
        animation: eagleBody 1.6s ease-in-out both;
      }

      .wing {
        animation: eagleWing 1.6s ease-in-out both;
      }

      .head {
        animation: eagleHead 1.6s linear both;
      }

      .beak {
        animation: eagleBeak 1.6s linear both;
      }

      .still {
        animation: eagleStill 1.6s linear both;
      }
    }

    @keyframes eagleStill {
      0%, 100% {
        opacity: 1;
      }
      0.5%, 99.5% {
        opacity: 0;
      }
    }

    @keyframes eagleWing {
      0%, 100% {
        transform: none;
      }
      10% {
        transform: rotate(-16deg);
      }
      20% {
        transform: rotate(8deg);
      }
      30% {
        transform: rotate(-16deg);
      }
      40% {
        transform: rotate(8deg);
      }
      50% {
        transform: rotate(-14deg);
      }
      60% {
        transform: rotate(6deg);
      }
      72% {
        transform: rotate(-6deg);
      }
      85% {
        transform: rotate(2deg);
      }
    }

    /* le corps monte quand l'aile s'abaisse */
    @keyframes eagleBody {
      0%, 100% {
        transform: none;
      }
      10%, 30% {
        transform: translateY(4px);
      }
      20%, 40% {
        transform: translateY(-10px);
      }
      50% {
        transform: translateY(3px);
      }
      60% {
        transform: translateY(-7px);
      }
      72% {
        transform: translateY(2px);
      }
    }

    @keyframes eagleHead {
      0% {
        transform: none;
        animation-timing-function: ease-in-out;
      }
      /* rentre la tête */
      18% {
        transform: rotate(-3.2deg);
        animation-timing-function: cubic-bezier(0.2, 0, 0.1, 1);
      }
      /* se dresse et crie en tremblant */
      28% {
        transform: rotate(8.0deg);
      }
      34% {
        transform: rotate(6.4deg);
      }
      40% {
        transform: rotate(8.8deg);
      }
      46% {
        transform: rotate(6.4deg);
      }
      52% {
        transform: rotate(8.4deg);
      }
      58% {
        transform: rotate(6.8deg);
      }
      70% {
        transform: rotate(7.2deg);
        animation-timing-function: cubic-bezier(0.4, 0, 0.2, 1);
      }
      100% {
        transform: none;
      }
    }

    @keyframes eagleBeak {
      0% {
        transform: none;
        animation-timing-function: ease-in-out;
      }
      18% {
        transform: rotate(2deg);
        animation-timing-function: cubic-bezier(0.2, 0, 0.1, 1.3);
      }
      28% {
        transform: rotate(-12deg);
      }
      70% {
        transform: rotate(-11deg);
        animation-timing-function: cubic-bezier(0.4, 0, 0.2, 1);
      }
      100% {
        transform: none;
      }
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class EaglePuppetComponent {
  src = input.required<string>();
  celebrate = input(false);

  /** Préfixe des clipPath, unique par instance (ils sont référencés par url(#…)). */
  readonly id = `eagle-puppet-${nextId++}-`;

  readonly bodyClip = `M0 0 L792 0 L792 942 L0 942 Z M${WING_HOLE} Z M${HEAD_HOLE} Z`;
  readonly wingClip = `M${WING} Z`;
  readonly headClip = `M${HEAD} Z M${BEAK} Z`;
  readonly beakClip = `M${BEAK} Z`;
  readonly mouth = `M${MOUTH} Z`;
}
