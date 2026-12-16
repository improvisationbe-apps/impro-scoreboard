/** Saison écrite sur le contour des tampons d'équipe. */
export const TEAM_PHOTO_SEASON = '2026-2027';

/**
 * Mascottes ajoutées aux photos happy, comme un joueur (ex. pour un joueur sans photo) :
 * exportées en mascotte-<équipe>-happy.png, avec les décors de l'équipe.
 * - fit : 'cover' (rempli et rogné, comme une photo de joueur) ou 'contain' (en entier, centré, pour un logo) ;
 * - removeBackground / protectBottom : retire un fond uni (voir removeFlatBackground).
 */
export const HAPPY_MASCOTS: {
  team: string; photo: string; fit?: 'cover' | 'contain'; removeBackground?: boolean; protectBottom?: number;
}[] = [
  // Logo de l'équipe, horizontal et détouré : en entier sur les décors.
  {team: 'lions', photo: 'assets/equipes/lions.png', fit: 'contain'},
];

/** Texte du bas du contour des tampons. */
export const TEAM_PHOTO_STAMP_SIGNATURE = 'IMPROVISATION.BE';

/**
 * Cadrage de la bannière (ratio = largeur / hauteur) :
 * - fullWidth : la photo occupe toute la largeur, coupée en bas ; les personnes coupées par le cadrage d'origine
 *   tombent sur le bord de l'image. Les décors ne se voient qu'au-dessus des têtes.
 * - centered : la photo, coupée en bas (photoVisibleHeight = part gardée depuis le haut), est centrée sur toute la
 *   hauteur ; les décors remplissent les côtés. edgeFade = fondu des bords de la photo (fraction de sa largeur) ;
 *   layoutsInFront = décors dessinés par-dessus la photo, pour que leurs bandes recouvrent ses bords coupés.
 */
export type TeamPhotoBanner =
  | {mode: 'fullWidth'; ratio: number}
  | {mode: 'centered'; ratio: number; photoVisibleHeight: number; edgeFade: number; layoutsInFront?: boolean};

/** Photo de groupe d'une équipe, exportée avec ses décors (assets/layout) et son tampon encreur. */
export interface TeamPhotoConfig {
  /** Code de l'équipe (equipes.json), qui donne aussi les décors assets/layout/<team>-left|right.svg. */
  team: string;
  /** Photo de groupe détourée (fond transparent). */
  photo: string;
  /** Logo à transformer en tampon : ses couleurs sont ignorées. */
  logo: string;
  /** Encre du tampon : une teinte très claire de la couleur de l'équipe (ressort sur le noir comme sur le décor). */
  ink: string;
  banner: TeamPhotoBanner;
  /** Taille finale de l'image exportée (px), redimensionnée depuis le rendu ; absente = taille du rendu. */
  output?: {width: number; height: number};
  /**
   * Tampon, placé automatiquement dans le plus grand espace sans personne de la photo :
   * - area : moitié de l'image où le chercher ('right', 'left' ou 'any') ;
   * - maxSize : diamètre maximal (fraction de la hauteur) ; il rapetisse si la place manque ;
   * - margin : air minimal autour du tampon (fraction de la hauteur), vis-à-vis des personnes et des bords ;
   * - offset : décalage après le placement automatique (fractions de la hauteur, y positif = vers le bas) ;
   * - rotation du tampon et inclinaison de la mascotte dedans (degrés, positif = vers la droite) ;
   * - logoInkThreshold : seuil d'encrage du logo (235 par défaut) ; plus bas pour un logo aux couleurs moyennes,
   *   qui sinon fait une tache (on ne garde que la silhouette et les traits sombres) ;
   * - logoIgnoreWhiteBorder : la silhouette suit le dessin et non la bordure blanche « autocollant » du logo.
   */
  stamp: {
    area: 'left' | 'right' | 'any'; maxSize: number; margin: number; offset?: {x: number; y: number};
    rotation: number; logoRotation: number; logoInkThreshold?: number; logoIgnoreWhiteBorder?: boolean;
  };
}

/**
 * Photos d'équipe disponibles. Pour une autre équipe : ajouter src/assets/equipes/<code>-players.png (détourée)
 * et une entrée ici, ex. { team: 'lions', photo: 'assets/equipes/lions-players.png', logo: 'assets/equipes/lions.png',
 * ink: '#ffd9d9', banner: {...}, stamp: {...} }.
 */
export const TEAM_PHOTOS: TeamPhotoConfig[] = [
  {
    team: 'aigles',
    photo: 'assets/equipes/aigles-players.png',
    logo: 'assets/equipes/aigles.png',
    ink: '#fff3c4',
    // Les vrais bords de la photo, coupée en bas (2000 × 1067).
    banner: {mode: 'fullWidth', ratio: 1.875},
    // Au-dessus des têtes, dans la zone noire ; un peu plus petit et plus bas que l'emplacement trouvé.
    stamp: {area: 'right', maxSize: 0.27, margin: 0.02, offset: {x: 0, y: 0.04}, rotation: -12, logoRotation: 30},
  },
  {
    team: 'lions',
    photo: 'assets/equipes/lions-players.png',
    logo: 'assets/equipes/lions.png',
    ink: '#ffdcdc',
    banner: {mode: 'fullWidth', ratio: 1.875},
    // Logo horizontal, aux couleurs moyennes : pas d'inclinaison, encrage limité aux traits sombres.
    stamp: {area: 'right', maxSize: 0.27, margin: 0.02, rotation: -12, logoRotation: 0, logoInkThreshold: 150, logoIgnoreWhiteBorder: true},
  },
  {
    team: 'requins',
    photo: 'assets/equipes/requins-players.png',
    logo: 'assets/equipes/requins.png',
    ink: '#d9eeff',
    banner: {mode: 'fullWidth', ratio: 1.875},
    // Logo horizontal aux tons moyens, comme le lion.
    stamp: {area: 'right', maxSize: 0.27, margin: 0.02, rotation: -12, logoRotation: 0, logoInkThreshold: 150, logoIgnoreWhiteBorder: true},
  },
];
