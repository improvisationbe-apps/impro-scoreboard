// Résultats des votes : connexion Google (adresses autorisées dans firestore.rules), puis dépouillement par match.
import {initializeApp} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js';
import {getFirestore, collection, getDocs, query, orderBy, limit} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js';
import {getAuth, GoogleAuthProvider, signInWithPopup, signOut, onAuthStateChanged} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js';
import {firebaseConfig} from './firebase-config.js';

const POINTS = [3, 2, 1];
/** Nombre de marches du podium : rangs denses, les ex æquo partagent une marche (1, 1, 2, 3). */
const PODIUM = 3;
const app = initializeApp(firebaseConfig);
const db = getFirestore(app);
const auth = getAuth(app);

const $ = (sel) => document.querySelector(sel);
const signinEl = $('#signin'), signoutEl = $('#signout'), matchEl = $('#match'), refreshEl = $('#refresh'), countEl = $('#count'), statusEl = $('#status'), tableEl = $('#table');
const windowEl = $('#window'), fromEl = $('#from'), toEl = $('#to');
const drawEl = $('#draw'), drawResultEl = $('#draw-result');
const newsletterEl = $('#newsletter'), newsletterTitleEl = $('#newsletter-title'), newsletterListEl = $('#newsletter-list'), copyNewsletterEl = $('#copy-newsletter');

/** Adresses laissées pour le tirage au sort, dédoublonnées, pour le match affiché. */
let emails = [];

let meta = {players: [], teams: {}};
let matches = [];

async function loadData() {
  const [joueurs, equipes] = await Promise.all([
    fetch('data/joueurs.json').then(r => r.json()),
    fetch('data/equipes.json').then(r => r.json()),
  ]);
  meta = {players: joueurs, teams: equipes};
}

/** Nom complet pour le dépouillement : prénom, alias entre guillemets s'il existe, nom. Ex. « Quentin « Q » Gillet ». */
function displayName(code) {
  const p = meta.players.find(p => (p.prenom || '') + (p.nom || '') === code);
  if (!p) return code;
  return [p.prenom, p.alias ? `« ${p.alias} »` : '', p.nom].filter(Boolean).join(' ') || code;
}

/** Préremplit le créneau : de 20 h le jour du match (tiré de l'identifiant "2026-09-17-aigles-requins") à minuit ; vide si absent. */
function resetWindow(matchId) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(matchId || '');
  if (!m) { fromEl.value = toEl.value = ''; return; }
  const next = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]) + 1);
  const pad = (n) => String(n).padStart(2, '0');
  fromEl.value = `${m[1]}-${m[2]}-${m[3]}T20:00`;
  toEl.value = `${next.getFullYear()}-${pad(next.getMonth() + 1)}-${pad(next.getDate())}T00:00`;
}

/** Créneau [début, fin) des votes retenus, d'après les deux bornes saisies (heure locale) ; une borne vide n'est pas limitée. */
function voteWindow() {
  const at = (el) => el.value ? new Date(el.value) : null;
  return {start: at(fromEl), end: at(toEl)};
}

const fmtDateTime = (d) => d.toLocaleString('fr-BE', {day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit'});

async function loadMatches() {
  const snap = await getDocs(query(collection(db, 'matches'), orderBy('updatedAt', 'desc'), limit(30)));
  matches = snap.docs.map(d => ({id: d.id, ...d.data()}));
  matchEl.innerHTML = matches.map(m => `<option value="${m.id}">${m.id}</option>`).join('');
  matchEl.hidden = refreshEl.hidden = windowEl.hidden = !matches.length;
  if (!matches.length) statusEl.textContent = 'Aucun vote enregistré pour le moment.';
  else { resetWindow(matchEl.value); await tally(); }
}

async function tally() {
  const match = matches.find(m => m.id === matchEl.value);
  if (!match) return;
  statusEl.textContent = 'Dépouillement…';
  const snap = await getDocs(collection(db, 'matches', match.id, 'ballots'));
  // Créneau horaire : les bulletins hors créneau (tests, retardataires) sont ignorés.
  const {start, end} = voteWindow();
  const inWindow = (d) => {
    if (!start && !end) return true;
    const t = d.data().createdAt?.toDate?.();
    return !!t && (!start || t >= start) && (!end || t < end);
  };
  const inTime = snap.docs.filter(inWindow);
  const ignored = snap.size - inTime.length;
  const ballots = inTime;
  statusEl.textContent = '';
  statusEl.classList.remove('error');
  const scores = new Map();
  for (const d of ballots) {
    const b = d.data();
    [b.first, b.second, b.third].forEach((key, i) => {
      if (!key) return;
      const s = scores.get(key) || {key, points: 0, stars: [0, 0, 0]};
      s.points += POINTS[i];
      s.stars[i] += 1;
      scores.set(key, s);
    });
  }
  // Tri par points, puis nombre de 1res, 2es, 3es étoiles ; seuls les joueurs égaux sur tout sont ex æquo.
  const compare = (x, y) => y.points - x.points || y.stars[0] - x.stars[0] || y.stars[1] - x.stars[1] || y.stars[2] - x.stars[2];
  const rows = [];
  for (const s of [...scores.values()].sort(compare)) {
    const prev = rows[rows.length - 1];
    const rank = !prev ? 1 : compare(prev, s) === 0 ? prev.rank : prev.rank + 1;
    if (rank > PODIUM) break;
    rows.push({...s, rank});
  }
  emails = [...new Set(ballots.map(d => d.data().email).filter(Boolean))];
  const n = ballots.length;
  countEl.textContent = `${n} vote${n > 1 ? 's' : ''} capturé${n > 1 ? 's' : ''} sur ${snap.size} reçu${snap.size > 1 ? 's' : ''}`
    + (start || end ? ` (créneau ${start ? fmtDateTime(start) : '…'} – ${end ? fmtDateTime(end) : '…'})` : '')
    + ` · ${emails.length} adresse${emails.length > 1 ? 's' : ''}`;
  if (!snap.size) {
    statusEl.textContent = 'Aucun vote reçu pour ce match.';
  } else if (!n && !inTime.length) {
    statusEl.textContent = `Aucun vote dans le créneau, ${ignored} reçu${ignored > 1 ? 's' : ''} en dehors. `
      + 'Vérifiez l\'heure du match : le créneau sert à écarter les votes faits hors du match.';
  }
  drawEl.hidden = !emails.length;
  // Toutes les adresses laissées, une par ligne, prêtes à copier
  newsletterEl.hidden = !emails.length;
  newsletterTitleEl.textContent = `Adresses e-mail (${emails.length})`;
  newsletterListEl.value = emails.join('\n');
  newsletterListEl.rows = Math.min(20, Math.max(6, emails.length + 1));
  drawResultEl.textContent = '';
  tableEl.innerHTML = `
    <table>
      <thead><tr><th>#</th><th>Joueur</th><th>Équipe</th></tr></thead>
      <tbody>${rows.map((r) => {
        const [side, code] = [r.key.slice(0, 1), r.key.slice(2)];
        const teamCode = side === 'a' ? match.teamA : match.teamB;
        const team = meta.teams[teamCode];
        return `<tr class="top">
          <td class="rank">${r.rank}</td>
          <td>${displayName(code)}</td>
          <td><span class="team-tag" style="background:${team?.couleur || '#888'}"></span>${team?.nom || teamCode || ''}</td>
        </tr>`;
      }).join('')}</tbody>
    </table>`;
}

signinEl.addEventListener('click', async () => {
  try {
    await signInWithPopup(auth, new GoogleAuthProvider());
  } catch (e) {
    statusEl.textContent = `Connexion refusée : ${e.message}`;
    statusEl.classList.add('error');
  }
});
signoutEl.addEventListener('click', async () => {
  await signOut(auth);
  // Retour à l'état initial : plus de match, plus de tableau, plus d'adresses en mémoire.
  matches = []; emails = [];
  matchEl.innerHTML = ''; tableEl.innerHTML = ''; countEl.textContent = ''; drawResultEl.textContent = '';
  matchEl.hidden = refreshEl.hidden = windowEl.hidden = newsletterEl.hidden = drawEl.hidden = true;
  newsletterListEl.value = '';
  statusEl.textContent = 'Déconnecté.';
  statusEl.classList.remove('error');
});
matchEl.addEventListener('change', () => { resetWindow(matchEl.value); tally().catch(showError); });
fromEl.addEventListener('change', () => tally().catch(showError));
toEl.addEventListener('change', () => tally().catch(showError));
copyNewsletterEl.addEventListener('click', async () => {
  newsletterListEl.select();
  await navigator.clipboard.writeText(newsletterListEl.value);
  copyNewsletterEl.textContent = 'Copié !';
  setTimeout(() => { copyNewsletterEl.textContent = 'Copier'; }, 1500);
});
// Tirage au sort parmi toutes les adresses laissées, une chance par adresse.
drawEl.addEventListener('click', () => {
  const winner = emails[Math.floor(Math.random() * emails.length)];
  drawResultEl.textContent = winner ? `Gagnant : ${winner}` : '';
});
refreshEl.addEventListener('click', () => loadMatches().catch(showError));

function showError(e) {
  console.error(e);
  statusEl.textContent = e.code === 'permission-denied'
    ? 'Accès refusé : cette adresse Google n\'est pas dans la liste des organisateurs (firestore.rules).'
    : `Erreur : ${e.message}`;
  statusEl.classList.add('error');
}

onAuthStateChanged(auth, async (user) => {
  signinEl.hidden = !!user;
  signoutEl.hidden = !user;
  if (!user) return;
  statusEl.textContent = `Connecté : ${user.email}`;
  statusEl.classList.remove('error');
  try {
    await loadData();
    await loadMatches();
  } catch (e) {
    showError(e);
  }
});
