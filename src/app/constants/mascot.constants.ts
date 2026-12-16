/**
 * Moment fort de la célébration de chaque mascotte (en secondes depuis son début), quand une équipe passe
 * en tête : rugissement du lion, premier claquement du requin, frappe du python, cri de l'aigle.
 * Le cadre de la mascotte s'illumine et le logo change de couleur à ce moment-là.
 * À garder en phase avec les animations des marionnettes (team-mascot/*-puppet.component.ts).
 */
const MASCOT_HIT_SECONDS: Record<string, number> = {
  lions: 0.55,
  requins: 0.35,
  pythons: 1.08,
  aigles: 0.45,
};

/** Équipes sans marionnette : leur mascotte fait un bond, dont le sommet est à ~0,45 s. */
const DEFAULT_HIT_SECONDS = 0.45;

export function mascotHitSeconds(teamCode?: string): number {
  return MASCOT_HIT_SECONDS[teamCode ?? ''] ?? DEFAULT_HIT_SECONDS;
}

/**
 * Le logo prend la couleur de l'équipe en trois morceaux, un à chaque claquement de mâchoire du requin
 * (0,35 s, 0,64 s et 0,90 s : voir sharkSnout dans shark-puppet et logoWipe…Bites dans scoreboard),
 * au lieu d'un seul balayage.
 */
export function mascotLogoBites(teamCode?: string): boolean {
  return teamCode === 'requins';
}
