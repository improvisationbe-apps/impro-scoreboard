import {ChangeDetectionStrategy, Component, input} from '@angular/core';

/** Contour d'une pièce de la marionnette, en coordonnées de l'image (767 × 433). */
const pts = (p: number[][]) => p.map(([x, y]) => `${x} ${y}`).join(' L');

/** Museau (mâchoire du haut, avec les yeux et les dents du haut) : pivote au coin de la gueule.
 *  Le bord droit suit les dents, à gauche de l'intérieur noir de la gueule, qui reste avec le corps. */
/* le bas suit le vide entre les dents (fond transparent) pour emporter tout le liseré blanc des dents */
const SNOUT = pts([[0, 230], [60, 170], [100, 145], [150, 130], [200, 135], [245, 128], [258, 135], [258, 180],
  [256, 200], [255, 215], [250, 232], [262, 250], [240, 262], [215, 280], [205, 310], [200, 350], [175, 372], [140, 365], [0, 305]]);
/** Trou laissé dans le corps sous le museau : sans le haut du front (près du pivot), que le corps garde
 *  pour boucher la jointure quand le museau pique vers le bas. */
const SNOUT_HOLE = pts([[0, 230], [60, 170], [100, 145], [150, 130], [200, 135], [228, 132], [240, 152], [246, 182],
  [256, 200], [255, 215], [250, 232], [262, 250], [240, 262], [215, 280], [205, 310], [200, 350], [175, 372], [140, 365], [0, 305]]);
/** Mâchoire du bas (menton, dents du bas) : pivote autour de son articulation (à droite) pour mordre. */
const JAW = pts([[245, 330], [260, 312], [285, 318], [300, 322], [318, 340], [340, 352], [345, 372], [300, 378], [250, 352]]);
/** Fond de la gueule, visible quand le museau s'écarte du corps. */
const THROAT = pts([[246, 188], [258, 178], [264, 215], [258, 252], [240, 262], [228, 252], [242, 225]]);

let nextId = 0;

/**
 * Mascotte des Requins en marionnette : l'image est découpée en pièces (corps, museau, mâchoire, yeux)
 * qui bougent chacune autour de leur articulation. Au repos, l'image d'origine reste affichée par-dessus
 * (aucune couture visible) ; elle est cadrée comme sur l'écran de match (object-fit: cover, calée à 4 % à gauche).
 * [celebrate] joue une fois les coups de mâchoire (ils rejouent quand le composant est recréé).
 */
@Component({
  selector: 'app-shark-puppet',
  template: `
    <svg viewBox="13 0 754 433" preserveAspectRatio="xMinYMid slice" [class.celebrate]="celebrate()">
      <defs>
        <clipPath [attr.id]="id + 'body'"><path clip-rule="evenodd" [attr.d]="bodyClip"/></clipPath>
        <clipPath [attr.id]="id + 'snout'"><path [attr.d]="snoutClip"/></clipPath>
        <clipPath [attr.id]="id + 'jaw'"><path [attr.d]="jawClip"/></clipPath>
        <clipPath [attr.id]="id + 'eye1'"><circle cx="110" cy="188" r="26"/></clipPath>
        <clipPath [attr.id]="id + 'eye2'"><circle cx="167" cy="195" r="39"/></clipPath>
      </defs>
      <g class="body">
        <!-- fond de la gueule, visible quand elle s'ouvre plus grand -->
        <path class="throat" [attr.d]="throat"/>
        <image [attr.href]="src()" width="767" height="433" [attr.clip-path]="'url(#' + id + 'body)'"/>
        <g class="jaw">
          <image [attr.href]="src()" width="767" height="433" [attr.clip-path]="'url(#' + id + 'jaw)'"/>
        </g>
        <g class="snout">
          <image [attr.href]="src()" width="767" height="433" [attr.clip-path]="'url(#' + id + 'snout)'"/>
          <!-- les yeux sortent de la tête à chaque coup de mâchoire -->
          <g class="eye eye1">
            <image [attr.href]="src()" width="767" height="433" [attr.clip-path]="'url(#' + id + 'eye1)'"/>
          </g>
          <g class="eye eye2">
            <image [attr.href]="src()" width="767" height="433" [attr.clip-path]="'url(#' + id + 'eye2)'"/>
          </g>
        </g>
      </g>
      <!-- image entière par-dessus, masquée pendant l'animation : au repos, aucune couture entre les pièces -->
      <image class="still" [attr.href]="src()" width="767" height="433"/>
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

    .throat {
      fill: #13201c;
    }

    .body {
      transform-origin: 330px 260px;
    }

    .snout {
      transform-origin: 255px 178px;
    }

    .jaw {
      transform-origin: 338px 360px;
    }

    .eye1 {
      transform-origin: 110px 188px;
    }

    .eye2 {
      transform-origin: 167px 195px;
    }

    /* Coups de mâchoire (1,6 s) : ouvre grand, CLAC, trois fois en se jetant en avant, puis secoue la tête
       comme pour arracher un morceau et revient au repos. Premier claquement à ~0,35 s. */
    .celebrate {
      .body {
        animation: sharkBody 1.6s linear both;
      }

      .snout {
        animation: sharkSnout 1.6s linear both;
      }

      .jaw {
        animation: sharkJaw 1.6s linear both;
      }

      .eye {
        animation: sharkEyes 1.6s linear both;
      }

      .still {
        animation: sharkStill 1.6s linear both;
      }
    }

    @keyframes sharkStill {
      0%, 100% {
        opacity: 1;
      }
      0.5%, 99.5% {
        opacity: 0;
      }
    }

    /* ouvre : ease-out ; claque : ease-in (coup sec) */
    @keyframes sharkSnout {
      0% {
        transform: none;
        animation-timing-function: ease-out;
      }
      13% {
        transform: rotate(10deg);
        animation-timing-function: cubic-bezier(0.6, 0, 1, 0.6);
      }
      22% {
        transform: rotate(-25deg);
        animation-timing-function: ease-out;
      }
      31% {
        transform: rotate(8deg);
        animation-timing-function: cubic-bezier(0.6, 0, 1, 0.6);
      }
      40% {
        transform: rotate(-25deg);
        animation-timing-function: ease-out;
      }
      48% {
        transform: rotate(6deg);
        animation-timing-function: cubic-bezier(0.6, 0, 1, 0.6);
      }
      56% {
        transform: rotate(-25deg);
      }
      82% {
        transform: rotate(-23deg);
        animation-timing-function: cubic-bezier(0.4, 0, 0.2, 1);
      }
      100% {
        transform: none;
      }
    }

    @keyframes sharkJaw {
      0% {
        transform: none;
        animation-timing-function: ease-out;
      }
      13% {
        transform: rotate(-4deg);
        animation-timing-function: cubic-bezier(0.6, 0, 1, 0.6);
      }
      22% {
        transform: rotate(14deg);
        animation-timing-function: ease-out;
      }
      31% {
        transform: rotate(-3deg);
        animation-timing-function: cubic-bezier(0.6, 0, 1, 0.6);
      }
      40% {
        transform: rotate(14deg);
        animation-timing-function: ease-out;
      }
      48% {
        transform: rotate(-2deg);
        animation-timing-function: cubic-bezier(0.6, 0, 1, 0.6);
      }
      56% {
        transform: rotate(14deg);
      }
      82% {
        transform: rotate(13deg);
        animation-timing-function: cubic-bezier(0.4, 0, 0.2, 1);
      }
      100% {
        transform: none;
      }
    }

    /* se jette en avant à chaque coup, puis secoue la tête */
    @keyframes sharkBody {
      0% {
        transform: none;
        animation-timing-function: ease-out;
      }
      13% {
        transform: translateX(10px);
        animation-timing-function: cubic-bezier(0.6, 0, 1, 0.6);
      }
      22% {
        transform: translateX(-14px);
        animation-timing-function: ease-out;
      }
      31% {
        transform: translateX(6px);
        animation-timing-function: cubic-bezier(0.6, 0, 1, 0.6);
      }
      40% {
        transform: translateX(-14px);
        animation-timing-function: ease-out;
      }
      48% {
        transform: translateX(4px);
        animation-timing-function: cubic-bezier(0.6, 0, 1, 0.6);
      }
      56% {
        transform: translateX(-14px);
      }
      62% {
        transform: translateX(-12px) rotate(-4deg);
      }
      68% {
        transform: translateX(-14px) rotate(4deg);
      }
      74% {
        transform: translateX(-12px) rotate(-3deg);
      }
      82% {
        transform: translateX(-12px) rotate(0);
        animation-timing-function: cubic-bezier(0.4, 0, 0.2, 1);
      }
      100% {
        transform: none;
      }
    }

    @keyframes sharkEyes {
      0%, 13%, 31%, 48%, 100% {
        transform: none;
      }
      22%, 40% {
        transform: scale(1.25);
      }
      56% {
        transform: scale(1.3);
      }
      82% {
        transform: scale(1.1);
      }
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class SharkPuppetComponent {
  src = input.required<string>();
  celebrate = input(false);

  /** Préfixe des clipPath, unique par instance (ils sont référencés par url(#…)). */
  readonly id = `shark-puppet-${nextId++}-`;

  readonly bodyClip = `M0 0 L767 0 L767 433 L0 433 Z M${SNOUT_HOLE} Z M${JAW} Z`;
  readonly snoutClip = `M${SNOUT} Z`;
  readonly jawClip = `M${JAW} Z`;
  readonly throat = `M${THROAT} Z`;
}
