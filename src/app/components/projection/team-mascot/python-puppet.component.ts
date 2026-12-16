import {ChangeDetectionStrategy, Component, input} from '@angular/core';

/** Contour d'une pièce de la marionnette, en coordonnées de l'image (563 × 733). */
const pts = (p: number[][]) => p.map(([x, y]) => `${x} ${y}`).join(' L');

/** Cou et tête (tout ce qui dépasse des anneaux) : ondule autour de la base du cou, dans les anneaux.
 *  La découpe passe sous le bas du cadre : la jointure ne se voit pas. */
const NECK = pts([[230, -10], [600, -10], [600, 240], [400, 240], [372, 420], [296, 420], [286, 300], [230, 300]]);
/** Trou laissé dans le corps sous le cou : un peu plus court, pour que le corps garde un bout de cou
 *  qui comble la jointure quand le cou ondule. */
const NECK_HOLE = pts([[230, -10], [600, -10], [600, 240], [400, 240], [372, 400], [296, 400], [286, 300], [230, 300]]);
/** Tête (des yeux au museau ; le repli du cou reste avec le cou) : pivote au sommet du cou. */
const HEAD = pts([[335, 85], [360, 62], [420, 58], [470, 92], [518, 118], [528, 160], [508, 198], [440, 202], [400, 192],
  [372, 160], [350, 140], [338, 118]]);

let nextId = 0;

/**
 * Mascotte des Pythons en marionnette : l'image est découpée en pièces (anneaux, cou, tête) qui bougent
 * chacune autour de leur articulation, et une langue fourchue sort de sous le museau. Au repos, l'image
 * d'origine reste affichée par-dessus (aucune couture visible). Le SVG remplit l'hôte comme l'image
 * (object-fit: cover, calée en haut) ; le zoom de l'écran de match est appliqué sur l'hôte par team-mascot.
 * [celebrate] joue une fois l'attaque (elle rejoue quand le composant est recréé).
 */
@Component({
  selector: 'app-python-puppet',
  template: `
    <svg viewBox="0 0 563 733" preserveAspectRatio="xMidYMin slice" [class.celebrate]="celebrate()">
      <defs>
        <clipPath [attr.id]="id + 'body'"><path clip-rule="evenodd" [attr.d]="bodyClip"/></clipPath>
        <clipPath [attr.id]="id + 'neck'"><path clip-rule="evenodd" [attr.d]="neckClip"/></clipPath>
        <clipPath [attr.id]="id + 'head'"><path [attr.d]="headClip"/></clipPath>
      </defs>
      <g class="body">
        <image [attr.href]="src()" width="563" height="733" [attr.clip-path]="'url(#' + id + 'body)'"/>
        <g class="neck">
          <image [attr.href]="src()" width="563" height="733" [attr.clip-path]="'url(#' + id + 'neck)'"/>
          <g class="head">
            <!-- langue fourchue, qui sort de la bouche entre les deux crocs (cachée derrière le museau au repos) -->
            <g class="tongue">
              <path class="tongue-outline" d="M440 165 C443 182 452 196 466 205 M466 205 L481 202 M466 205 L475 219"/>
              <path class="tongue-fill" d="M440 165 C443 182 452 196 466 205 M466 205 L481 202 M466 205 L475 219"/>
            </g>
            <image [attr.href]="src()" width="563" height="733" [attr.clip-path]="'url(#' + id + 'head)'"/>
          </g>
        </g>
      </g>
      <!-- image entière par-dessus, masquée pendant l'animation : au repos, aucune couture entre les pièces -->
      <image class="still" [attr.href]="src()" width="563" height="733"/>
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

    .neck {
      transform-origin: 333px 440px;
    }

    .head {
      transform-origin: 345px 105px;
    }

    .tongue {
      transform-origin: 440px 165px;
      transform: scale(0);

      path {
        fill: none;
        stroke-linecap: round;
        stroke-linejoin: round;
      }
    }

    .tongue-outline {
      stroke: #1d2a12;
      stroke-width: 9;
    }

    .tongue-fill {
      stroke: #d0263a;
      stroke-width: 5;
    }

    /* Attaque (1,8 s) : le cou ondule en S (la tête compense), se ramasse en arrière, puis frappe vers
       l'avant pendant que la langue sort trois fois. La frappe est à ~1,08 s. */
    .celebrate {
      .neck {
        animation: pythonNeck 1.8s ease-in-out both;
      }

      .head {
        animation: pythonHead 1.8s ease-in-out both;
      }

      .tongue {
        animation: pythonTongue 1.8s linear both;
      }

      .still {
        animation: pythonStill 1.8s linear both;
      }
    }

    @keyframes pythonStill {
      0%, 100% {
        opacity: 1;
      }
      0.5%, 99.5% {
        opacity: 0;
      }
    }

    @keyframes pythonNeck {
      0%, 100% {
        transform: none;
      }
      10% {
        transform: rotate(-5deg);
      }
      22% {
        transform: rotate(5deg);
      }
      34% {
        transform: rotate(-5deg);
      }
      46% {
        transform: rotate(3deg);
      }
      /* se ramasse en arrière */
      54% {
        transform: rotate(-9deg);
        animation-timing-function: cubic-bezier(0.5, 0, 0.9, 0.5);
      }
      /* frappe */
      60% {
        transform: rotate(10deg);
        animation-timing-function: ease-out;
      }
      66% {
        transform: rotate(7deg);
      }
      82% {
        transform: rotate(7deg);
      }
    }

    @keyframes pythonHead {
      0%, 100% {
        transform: none;
      }
      10% {
        transform: rotate(7deg);
      }
      22% {
        transform: rotate(-7deg);
      }
      34% {
        transform: rotate(7deg);
      }
      46% {
        transform: rotate(-4deg);
      }
      54% {
        transform: rotate(-12deg);
        animation-timing-function: cubic-bezier(0.5, 0, 0.9, 0.5);
      }
      60% {
        transform: rotate(6deg) scale(1.12);
        animation-timing-function: ease-out;
      }
      66% {
        transform: rotate(3deg) scale(1.07);
      }
      82% {
        transform: rotate(3deg) scale(1.07);
      }
    }

    @keyframes pythonTongue {
      0%, 58%, 80%, 100% {
        transform: scale(0);
      }
      62%, 69%, 76% {
        transform: none;
      }
      65%, 72% {
        transform: scale(0.25);
      }
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class PythonPuppetComponent {
  src = input.required<string>();
  celebrate = input(false);

  /** Préfixe des clipPath, unique par instance (ils sont référencés par url(#…)). */
  readonly id = `python-puppet-${nextId++}-`;

  readonly bodyClip = `M0 0 L563 0 L563 733 L0 733 Z M${NECK_HOLE} Z`;
  readonly neckClip = `M${NECK} Z M${HEAD} Z`;
  readonly headClip = `M${HEAD} Z`;
}
