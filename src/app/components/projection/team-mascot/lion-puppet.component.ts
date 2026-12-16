import {ChangeDetectionStrategy, Component, input} from '@angular/core';

/** Contour d'une pièce de la marionnette, en coordonnées de l'image (753 × 470). */
const pts = (p: number[][]) => p.map(([x, y]) => `${x} ${y}`).join(' L');

/** Tête entière (crinière + museau + mâchoire) : pivote autour du cou. Le bord gauche passe dans la
 *  crinière (pas dans le dos), pour que la tête qui bouge ne recouvre que du pelage orange. */
const HEAD = pts([[392, 8], [665, 5], [748, 140], [748, 305], [640, 322], [575, 334], [505, 334], [480, 318], [470, 305],
  // la patte avant, dessinée devant la crinière, reste avec le corps
  [415, 300], [410, 258], [385, 258], [385, 120]]);
/** Trou laissé dans le corps sous la tête : un peu plus petit que la tête à gauche et en bas (là où elle
 *  touche le corps), pour que le corps garde un rebord de crinière qui comble la jointure quand elle bouge.
 *  Sous le menton, rien à combler (fond transparent) : même bord que la tête. */
const HEAD_HOLE = pts([[408, 8], [665, 5], [748, 140], [748, 305], [640, 322], [575, 334], [505, 334], [500, 300],
  // le cou sous le menton reste dans le corps : visible quand la tête se relève
  [492, 262], [470, 258], [425, 283], [420, 240], [400, 240], [400, 120]]);
/** Haut du museau (œil, nez, dents du haut) : se lève pour ouvrir la gueule. Le haut suit le front,
 *  sous la mèche de crinière, qui reste avec la tête. */
const MUZZLE = pts([[545, 118], [580, 110], [615, 125], [650, 105], [748, 130], [748, 300], [615, 292], [600, 262], [596, 248],
  [598, 232], [593, 215], [580, 203], [562, 197], [543, 196]]);
/** Mâchoire du bas (menton et langue entière : la limite avec le museau contourne la langue) : s'abaisse. */
const JAW = pts([[488, 235], [543, 196], [562, 197], [580, 203], [593, 215], [598, 232], [596, 248], [600, 262], [615, 292], [575, 334], [505, 334], [480, 290]]);
/** Fond de la gueule, visible quand elle s'ouvre : uniquement sous des pixels opaques de l'image
 *  (l'intérieur de la bouche), sinon il se verrait au repos à travers le fond transparent. */
const THROAT = pts([[545, 190], [572, 178], [598, 205], [606, 250], [598, 272], [582, 262], [592, 236], [580, 206], [560, 199]]);


let nextId = 0;

/**
 * Mascotte des Lions en marionnette : l'image est découpée en pièces (corps, crinière, museau, mâchoire)
 * qui bougent chacune autour de leur articulation. Au repos, elle est identique à l'image d'origine
 * cadrée comme sur l'écran de match (object-fit: cover, calée à droite).
 * [celebrate] joue une fois le rugissement (il rejoue quand le composant est recréé).
 */
@Component({
  selector: 'app-lion-puppet',
  template: `
    <svg viewBox="0 0 753 470" preserveAspectRatio="xMaxYMid slice" [class.celebrate]="celebrate()">
      <defs>
        <clipPath [attr.id]="id + 'body'"><path clip-rule="evenodd" [attr.d]="bodyClip"/></clipPath>
        <clipPath [attr.id]="id + 'mane'"><path clip-rule="evenodd" [attr.d]="maneClip"/></clipPath>
        <clipPath [attr.id]="id + 'muzzle'"><path [attr.d]="muzzleClip"/></clipPath>
        <clipPath [attr.id]="id + 'jaw'"><path [attr.d]="jawClip"/></clipPath>
      </defs>
      <g class="body">
        <image [attr.href]="src()" width="753" height="470" [attr.clip-path]="'url(#' + id + 'body)'"/>
        <g class="head">
          <!-- fond de la gueule, visible quand elle s'ouvre -->
          <path class="throat" [attr.d]="throat"/>
          <image [attr.href]="src()" width="753" height="470" [attr.clip-path]="'url(#' + id + 'mane)'"/>
          <g class="jaw">
            <image [attr.href]="src()" width="753" height="470" [attr.clip-path]="'url(#' + id + 'jaw)'"/>
          </g>
          <g class="muzzle">
            <image [attr.href]="src()" width="753" height="470" [attr.clip-path]="'url(#' + id + 'muzzle)'"/>
          </g>
        </g>
      </g>
      <!-- image entière par-dessus, masquée pendant l'animation : au repos, aucune couture entre les pièces -->
      <image class="still" [attr.href]="src()" width="753" height="470"/>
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
      fill: #3b0a0a;
    }

    .body {
      transform-origin: 420px 440px;
    }

    /* pivot à l'arrière de la crinière : la découpe derrière la tête bouge peu, le museau beaucoup */
    .head {
      transform-origin: 400px 200px;
    }

    .muzzle {
      transform-origin: 550px 175px;
    }

    .jaw {
      transform-origin: 500px 240px;
    }

    /* Rugissement (1,8 s) : se ramasse, rejette la tête en arrière en ouvrant grand la gueule,
       tremble en rugissant, puis revient au repos. Le moment fort est à ~0,55 s. */
    .celebrate {
      .body {
        animation: lionBody 1.8s ease-in-out both;
      }

      .head {
        animation: lionHead 1.8s linear both;
      }

      .muzzle {
        animation: lionMuzzle 1.8s linear both;
      }

      .jaw {
        animation: lionJaw 1.8s linear both;
      }

      .still {
        animation: lionStill 1.8s linear both;
      }
    }

    @keyframes lionStill {
      0%, 100% {
        opacity: 1;
      }
      0.5%, 99.5% {
        opacity: 0;
      }
    }

    @keyframes lionBody {
      0%, 100% {
        transform: none;
      }
      18% {
        transform: scale(1.02, 0.95);
      }
      32% {
        transform: scale(0.99, 1.03);
      }
      78% {
        transform: scale(0.99, 1.03);
      }
    }

    @keyframes lionHead {
      0% {
        transform: none;
        animation-timing-function: ease-in-out;
      }
      /* se ramasse : tête rentrée */
      18% {
        transform: translate(-2px, 2px) rotate(3.5deg);
        animation-timing-function: cubic-bezier(0.2, 0, 0.1, 1);
      }
      /* rugit : tête relevée vers l'avant, puis tremble */
      32% {
        transform: translate(3px, -2px) rotate(-6.3deg);
      }
      38% {
        transform: translate(4px, -3px) rotate(-7.3deg);
      }
      44% {
        transform: translate(3px, -2px) rotate(-5.9deg);
      }
      50% {
        transform: translate(4px, -3px) rotate(-7.3deg);
      }
      56% {
        transform: translate(3px, -2px) rotate(-5.9deg);
      }
      62% {
        transform: translate(3px, -3px) rotate(-7.0deg);
      }
      68% {
        transform: translate(3px, -2px) rotate(-6.3deg);
      }
      78% {
        transform: translate(3px, -2px) rotate(-6.3deg);
        animation-timing-function: cubic-bezier(0.4, 0, 0.2, 1);
      }
      100% {
        transform: none;
      }
    }

    @keyframes lionMuzzle {
      0% {
        transform: none;
        animation-timing-function: ease-in-out;
      }
      18% {
        transform: rotate(3deg);
        animation-timing-function: cubic-bezier(0.2, 0, 0.1, 1.3);
      }
      32% {
        transform: rotate(-17deg);
      }
      50% {
        transform: rotate(-15deg);
      }
      78% {
        transform: rotate(-16deg);
        animation-timing-function: cubic-bezier(0.4, 0, 0.2, 1);
      }
      100% {
        transform: none;
      }
    }

    @keyframes lionJaw {
      0% {
        transform: none;
        animation-timing-function: ease-in-out;
      }
      18% {
        transform: rotate(-3deg);
        animation-timing-function: cubic-bezier(0.2, 0, 0.1, 1.3);
      }
      32% {
        transform: rotate(13deg);
      }
      50% {
        transform: rotate(11deg);
      }
      78% {
        transform: rotate(12deg);
        animation-timing-function: cubic-bezier(0.4, 0, 0.2, 1);
      }
      100% {
        transform: none;
      }
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class LionPuppetComponent {
  src = input.required<string>();
  celebrate = input(false);

  /** Préfixe des clipPath, unique par instance (ils sont référencés par url(#…)). */
  readonly id = `lion-puppet-${nextId++}-`;

  readonly bodyClip = `M0 0 L753 0 L753 470 L0 470 Z M${HEAD_HOLE} Z`;
  readonly maneClip = `M${HEAD} Z M${MUZZLE} Z M${JAW} Z`;
  readonly throat = `M${THROAT} Z`;
  readonly muzzleClip = `M${MUZZLE} Z`;
  readonly jawClip = `M${JAW} Z`;
}
