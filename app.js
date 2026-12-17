'use strict';
/* =========================================================
   Routines TDAH : logique de l'application
   Données stockées uniquement sur l'appareil (localStorage).
   ========================================================= */

const KEY = 'routines-tdah:v1';
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
const pad = n => String(n).padStart(2, '0');
const uid = () => Math.random().toString(36).slice(2, 10);
const dayKey = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const hm = d => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const mmss = ms => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(s / 60)}:${pad(s % 60)}`; };
const fmtDur = min => {
  min = Math.max(0, Math.round(min));
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60), m = min % 60;
  return m ? `${h} h ${pad(m)}` : `${h} h`;
};
const sumMin = r => r.steps.reduce((a, s) => a + (+s.min || 0), 0);

/* ---------- Icônes ---------- */
const ICONS = {
  gear: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  x: '<path d="M6 6l12 12M18 6 6 18"/>',
  play: '<path d="M8 5.5v13l10.5-6.5z"/>',
  pause: '<path d="M9 5v14M15 5v14"/>',
  reset: '<path d="M4 12a8 8 0 1 0 2.5-5.8M4 4v4.5h4.5"/>',
  chev: '<path d="m6 9 6 6 6-6"/>',
  up: '<path d="M12 19V5M6 11l6-6 6 6"/>',
  left: '<path d="m15 5-7 7 7 7"/>',
  right: '<path d="m9 5 7 7-7 7"/>',
};
const ic = (name, cls = '') => `<svg viewBox="0 0 24 24" class="${cls}" aria-hidden="true">${ICONS[name]}</svg>`;

/* ---------- État ---------- */
function defaultState() {
  const steps = list => list.map(([text, min]) => ({ id: uid(), text, min }));
  return {
    settings: { wake: 7, sleep: 23, sound: true, reduceMotion: false, palette: 'lavande' },
    energy: { date: null, level: null },
    priorities: { date: dayKey(), items: [] },
    later: [],
    routines: [
      { id: uid(), emoji: '☀️', name: 'Routine du matin', steps: steps([
        ['Boire un grand verre d’eau', 1], ['Prendre mon traitement', 1], ['Douche', 10],
        ['M’habiller', 5], ['Petit-déjeuner', 10], ['Vérifier : clés, téléphone, portefeuille', 2]]) },
      { id: uid(), emoji: '🚪', name: 'Avant de partir', steps: steps([
        ['Regarder la météo', 1], ['Clés, téléphone, portefeuille', 1], ['Chargeur et écouteurs', 1],
        ['Fenêtres fermées, lumières éteintes', 2]]) },
      { id: uid(), emoji: '🌙', name: 'Routine du soir', steps: steps([
        ['Préparer les affaires de demain', 5], ['Ranger 5 objets', 5], ['Se brosser les dents', 3],
        ['Écrans rangés, lumière douce', 1], ['Lire ou respirer', 10]]) },
    ],
    habits: [
      { id: uid(), emoji: '💊', name: 'Prendre mon traitement', mini: 'Le prendre, même en retard', goal: 7, log: {} },
      { id: uid(), emoji: '🚶', name: 'Bouger 20 minutes', mini: 'Marcher 5 minutes', goal: 4, log: {} },
      { id: uid(), emoji: '💧', name: 'Boire 1,5 L d’eau', mini: 'Un grand verre au réveil', goal: 5, log: {} },
      { id: uid(), emoji: '📖', name: 'Lire', mini: 'Une seule page', goal: 3, log: {} },
    ],
    routineLog: [],
    events: sampleEvents(),
    stars: [],
    timer: { duration: 15 * 60000, remaining: 15 * 60000, endAt: null, label: '', done: false },
    run: null,
    tab: 'home',
  };
}

function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    if (saved && typeof saved === 'object') {
      const d = defaultState();
      return { ...d, ...saved, settings: { ...d.settings, ...saved.settings }, timer: { ...d.timer, ...saved.timer } };
    }
  } catch (e) { /* données illisibles : on repart des valeurs par défaut */ }
  return defaultState();
}

let state = load();
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* stockage plein ou bloqué */ } };

/* Changement de jour : les priorités non faites passent dans « Plus tard », sans reproche. */
function rollover() {
  const p = state.priorities;
  if (p.date === dayKey()) return false;
  const undone = p.items.filter(i => !i.done).map(({ id, text }) => ({ id, text }));
  state.later = [...undone, ...state.later];
  p.items = [];
  p.date = dayKey();
  save();
  return true;
}
rollover();

/* Rendez-vous : on garde 60 jours d'historique au plus */
if (!Array.isArray(state.events)) state.events = [];
{ const d = new Date(); d.setDate(d.getDate() - 60); const min = dayKey(d); state.events = state.events.filter(e => e.date >= min); }

function sampleEvents() {
  const k = dayKey();
  return [['💼', 'Réunion d’équipe', '10:00', 60, 5], ['🦷', 'Dentiste', '15:00', 45, 25], ['🛒', 'Courses', '18:30', 40, 10]]
    .map(([emoji, title, start, dur, prep]) => ({ id: uid(), date: k, emoji, title, start, dur, prep, sample: true }));
}

const isLow = () => state.energy.date === dayKey() && state.energy.level === 'low';

/* ---------- Temps de la journée ---------- */
function dayBounds() {
  const n = new Date(), s = state.settings;
  let m = n.getHours() * 60 + n.getMinutes();
  const w = s.wake * 60, sl = s.sleep * 60;
  if (sl > 1440 && m < w) m += 1440;
  return { m, w, sl };
}
function dayFrac() { const { m, w, sl } = dayBounds(); return Math.min(1, Math.max(0, (m - w) / (sl - w))); }
function dayLeftText() {
  const { m, w, sl } = dayBounds(), s = state.settings;
  if (m < w) return `Ta journée commence à ${pad(s.wake)}:00`;
  if (m >= sl) return 'C’est l’heure de ralentir 🌙';
  return `Encore ${fmtDur(sl - m)} avant ${pad(s.sleep % 24)}:00`;
}

/* ---------- Minuteur ---------- */
const T = () => state.timer;
const timerRunning = () => !!T().endAt;
const timerRemaining = () => (T().endAt ? Math.max(0, T().endAt - Date.now()) : T().remaining);
const timerActive = () => timerRunning() || (T().remaining < T().duration && !T().done);

function timerSet(min) { const t = T(); t.duration = t.remaining = min * 60000; t.endAt = null; t.done = false; }
function timerStart() {
  const t = T();
  if (t.remaining <= 0) t.remaining = t.duration;
  t.endAt = Date.now() + t.remaining;
  t.done = false;
  unlockAudio();
}
function timerPause() { const t = T(); t.remaining = timerRemaining(); t.endAt = null; }
function timerReset() { const t = T(); t.endAt = null; t.remaining = t.duration; t.done = false; }
function timerAdd(min) {
  const t = T(), ms = min * 60000;
  if (t.endAt) { t.endAt += ms; t.duration += ms; }
  else { t.remaining += ms; t.duration = Math.max(t.duration, t.remaining); }
}

/* ---------- Son (doux, désactivable) ---------- */
let actx;
function unlockAudio() {
  try {
    actx = actx || new (window.AudioContext || window.webkitAudioContext)();
    if (actx.state === 'suspended') actx.resume();
  } catch (e) { /* pas d'audio disponible */ }
}
function chime(notes = [523.25, 659.25, 783.99]) {
  if (navigator.vibrate && navigator.userActivation?.hasBeenActive !== false) navigator.vibrate(notes.length > 1 ? [180, 90, 180] : 120);
  if (!state.settings.sound) return;
  unlockAudio();
  if (!actx) return;
  notes.forEach((f, i) => {
    const o = actx.createOscillator(), g = actx.createGain();
    const t0 = actx.currentTime + i * 0.22;
    o.type = 'sine'; o.frequency.value = f;
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(0.22, t0 + 0.03);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + 1.2);
    o.connect(g).connect(actx.destination);
    o.start(t0); o.stop(t0 + 1.3);
  });
}

/* ---------- Toast avec annulation ---------- */
let toastTimer, pendingUndo = null;
function toast(msg, undo) {
  const t = $('#toast');
  t.innerHTML = `<span>${esc(msg)}</span>${undo ? '<button data-action="undo">Annuler</button>' : ''}`;
  t.classList.add('show');
  pendingUndo = undo || null;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.classList.remove('show'); pendingUndo = null; }, undo ? 6000 : 3500);
}

/* ---------- Composants partagés ---------- */
function timerPill() {
  if (!timerActive()) return '';
  const t = T(), p = t.duration ? timerRemaining() / t.duration : 0;
  return `<button class="timer-pill" data-action="goto" data-tab="timer" aria-label="Voir le minuteur">
    <span class="pill-pie" data-timer-pie style="--p:${p}"></span>
    <span class="tp-time" data-timer-text>${mmss(timerRemaining())}</span>
    <span class="tp-label">${timerRunning() ? '' : 'En pause · '}${esc(t.label || 'Minuteur')}</span>
  </button>`;
}

function header(eyebrow, title, extra = '') {
  return `<header class="top"><div><p class="eyebrow">${eyebrow}</p><h1>${title}</h1></div>${extra}</header>`;
}

let popKey = null; // déclenche une petite animation sur l'élément qui vient d'être coché
const popCls = key => (popKey === key ? ' pop' : '');

/* ---------- Vue : Aujourd'hui ---------- */
let laterOpen = false;
function viewHome() {
  const now = new Date(), s = state.settings, today = dayKey();
  const h = now.getHours();
  const greet = h < 5 ? 'Bonne nuit' : h < 12 ? 'Bonjour' : h < 18 ? 'Bon après-midi' : 'Bonsoir';
  const date = now.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
  const pr = state.priorities.items, done = pr.filter(i => i.done).length, low = isLow();
  const full = pr.length >= 3;

  const prItem = i => `<li class="check-item${i.done ? ' is-done' : ''}${popCls('p' + i.id)}">
      <button class="check" role="checkbox" aria-checked="${i.done}" data-action="toggle-priority" data-id="${i.id}" aria-label="${esc(i.text)}">${ic('check')}</button>
      <span class="check-text">${esc(i.text)}</span>
      ${i.done ? '' : `<button class="chip-btn" data-action="focus-priority" data-id="${i.id}" aria-label="Commencer 5 minutes : ${esc(i.text)}">${ic('play')} 5 min</button>`}
      <button class="icon-btn sm" data-action="del-priority" data-id="${i.id}" aria-label="Retirer ${esc(i.text)}">${ic('x')}</button>
    </li>`;

  const energies = [['low', '🪫', 'Basse'], ['mid', '🙂', 'Moyenne'], ['high', '⚡', 'Haute']];
  const level = state.energy.date === today ? state.energy.level : null;

  return `
  ${header(date, greet, `<button class="icon-btn" data-action="settings" aria-label="Réglages">${ic('gear')}</button>`)}
  ${timerPill()}

  <section class="card day-card" aria-label="Temps de la journée">
    <div class="day-row"><span class="clock" data-clock>${hm(now)}</span><span class="day-left" data-day-left>${dayLeftText()}</span></div>
    <div class="daybar" aria-hidden="true"><div class="daybar-fill" data-day-fill style="width:${dayFrac() * 100}%"></div></div>
    <div class="daybar-legend" aria-hidden="true"><span>${pad(s.wake)}:00</span><span>${pad(s.sleep % 24)}:00</span></div>
  </section>

  ${nextCard()}

  <section class="card">
    <h2>Mon énergie aujourd’hui</h2>
    <div class="seg" role="radiogroup" aria-label="Niveau d’énergie">
      ${energies.map(([k, e, l]) => `<button role="radio" aria-checked="${level === k}" data-action="energy" data-v="${k}"><span aria-hidden="true">${e}</span>${l}</button>`).join('')}
    </div>
    ${low ? '<p class="hint">Mode doux : les versions mini de tes habitudes comptent pleinement. Une seule priorité, c’est déjà une victoire. 💚</p>' : ''}
  </section>

  <section class="card">
    <div class="card-head"><h2>Mes 3 priorités</h2>${pr.length ? `<span class="count">${done}/${pr.length}</span>` : ''}</div>
    ${pr.length ? `<ul class="checklist">${pr.map(prItem).join('')}</ul>`
      : '<p class="empty">Qu’est-ce qui compterait vraiment aujourd’hui ? Une seule chose, c’est déjà bien.</p>'}
    ${pr.length && done === pr.length ? '<p class="all-done">Tout est fait ✨ Le reste de la journée, c’est du bonus.</p>' : ''}
    <form class="add-row" data-form="priority">
      <input id="add-priority" class="input" name="text" autocomplete="off" enterkeyhint="done"
        placeholder="${full ? 'Noter pour plus tard…' : 'Ajouter une priorité…'}" aria-label="${full ? 'Noter pour plus tard' : 'Ajouter une priorité'}">
      <button class="btn-round" aria-label="Ajouter">${ic('plus')}</button>
    </form>
    ${full ? '<p class="hint">3 priorités, c’est le maximum : le reste attend dans « Plus tard ».</p>' : ''}
  </section>

  ${skyCard()}

  ${state.habits.length ? `<section class="card">
    <div class="card-head"><h2>Habitudes du jour</h2><button class="link" data-action="goto" data-tab="habits">Voir la semaine</button></div>
    <div class="habit-chips">
      ${state.habits.map(h => { const on = !!h.log[today]; return `<button class="habit-chip${on ? ' on' : ''}${popCls('h' + h.id + today)}" aria-pressed="${on}" data-action="toggle-habit" data-id="${h.id}" data-day="${today}"><span aria-hidden="true">${on ? '✅' : h.emoji}</span>${esc(low && h.mini ? h.mini : h.name)}</button>`; }).join('')}
    </div>
  </section>` : ''}

  ${state.routines.length ? `<section class="card">
    <div class="card-head"><h2>Lancer une routine</h2></div>
    <div class="quick-list">
      ${state.routines.map(r => `<button class="quick" data-action="run-routine" data-id="${r.id}">
        <span class="emoji-badge sm" aria-hidden="true">${r.emoji}</span>
        <span class="grow"><strong>${esc(r.name)}</strong><small>≈ ${fmtDur(sumMin(r))} · fini vers ${hm(new Date(Date.now() + sumMin(r) * 60000))}</small></span>
        <span class="play" aria-hidden="true">${ic('play')}</span>
      </button>`).join('')}
    </div>
  </section>` : ''}

  <details class="card later"${laterOpen ? ' open' : ''}>
    <summary><h2>Plus tard</h2><span style="display:flex;gap:8px;align-items:center"><span class="count">${state.later.length}</span>${ic('chev', 'chev')}</span></summary>
    ${state.later.length ? `<ul class="later-list">${state.later.map(i => `<li><span>${esc(i.text)}</span>
        <button class="chip-btn" data-action="promote" data-id="${i.id}" aria-label="Mettre dans les priorités : ${esc(i.text)}">${ic('up')} Aujourd’hui</button>
        <button class="icon-btn sm" data-action="del-later" data-id="${i.id}" aria-label="Retirer ${esc(i.text)}">${ic('x')}</button></li>`).join('')}</ul>`
      : '<p class="hint">Rien pour l’instant. Les idées notées pendant un minuteur et les priorités non faites arrivent ici.</p>'}
    <form class="add-row" data-form="later">
      <input id="add-later-home" class="input" name="text" autocomplete="off" placeholder="Vider ma tête…" aria-label="Noter pour plus tard">
      <button class="btn-round" aria-label="Ajouter">${ic('plus')}</button>
    </form>
  </details>`;
}

/* ---------- Vue : Minuteur ---------- */
function viewTimer() {
  const t = T(), rem = timerRemaining(), run = timerRunning(), p = t.duration ? rem / t.duration : 0;
  const started = rem < t.duration;
  const endTxt = t.done ? 'Temps écoulé' : run ? `Fini à ${hm(new Date(t.endAt))}` : `Finirait à ${hm(new Date(Date.now() + rem))}`;

  const controls = t.done ? `
    <p class="done-msg">🎉 Bravo, tu l’as fait. Et maintenant ?</p>
    <div class="timer-actions wrap">
      <button class="btn ghost" data-action="timer-again" data-v="5">Encore 5 min</button>
      <button class="btn ghost" data-action="timer-break">Pause de 5 min</button>
      <button class="btn primary big" data-action="timer-reset">Terminé</button>
    </div>` : `
    <div class="presets" role="group" aria-label="Durées rapides">
      ${[5, 10, 15, 25, 45].map(m => `<button class="chip${t.duration === m * 60000 && !started ? ' on' : ''}" data-action="preset" data-v="${m}" ${run ? 'disabled' : ''}>${m} min</button>`).join('')}
    </div>
    <div class="timer-actions">
      ${run
        ? `<button class="btn ghost" data-action="timer-add" data-v="5" aria-label="Ajouter 5 minutes">+5</button>
           <button class="btn primary big" data-action="timer-pause">${ic('pause')} Pause</button>`
        : `<button class="btn ghost" data-action="timer-reset" aria-label="Réinitialiser" ${started ? '' : 'disabled'}>${ic('reset')}</button>
           <button class="btn primary big" data-action="timer-start">${ic('play')} ${started ? 'Reprendre' : 'Commencer'}</button>
           <button class="btn ghost" data-action="timer-add" data-v="1" aria-label="Ajouter 1 minute">+1</button>`}
    </div>`;

  return `
  ${header('Rendre le temps visible', 'Minuteur')}
  <section class="card timer-card${t.done ? ' is-done' : ''}">
    <label class="field-label" for="timer-label">Sur quoi je me concentre ?</label>
    <input id="timer-label" class="input" data-bind="timer-label" value="${esc(t.label)}" placeholder="Ex. : répondre aux mails" autocomplete="off">
    <div class="dial" data-timer-pie style="--p:${p}">
      <div class="dial-ring" aria-hidden="true"></div>
      <div class="dial-fill" aria-hidden="true"></div>
      <div class="dial-knob" aria-hidden="true"><span></span></div>
      <div class="dial-center">
        <p class="timer-time" data-timer-text>${mmss(rem)}</p>
        <p class="timer-end" data-timer-end>${endTxt}</p>
      </div>
    </div>
    ${controls}
  </section>
  <section class="card">
    <h2>Une idée parasite ?</h2>
    <p class="hint" style="margin:4px 0 12px">Note-la ici et reviens à ta tâche : elle t’attendra dans « Plus tard ».</p>
    <form class="add-row" data-form="later">
      <input id="add-later" class="input" name="text" autocomplete="off" placeholder="Ex. : appeler le dentiste" aria-label="Noter pour plus tard">
      <button class="btn-round" aria-label="Ajouter">${ic('plus')}</button>
    </form>
  </section>`;
}

/* ---------- Vue : Routines ---------- */
function viewRoutines() {
  return `
  ${header('Une étape à la fois', 'Routines')}
  ${timerPill()}
  <p class="lead">L’appli se souvient de la suite pour toi. Tu n’as qu’à suivre l’étape affichée.</p>
  ${state.routines.map(r => {
    const tot = sumMin(r);
    return `<article class="card">
      <div class="routine-head">
        <span class="emoji-badge" aria-hidden="true">${r.emoji}</span>
        <div class="grow"><h2>${esc(r.name)}</h2><p class="meta">${r.steps.length} étape${r.steps.length > 1 ? 's' : ''} · ≈ ${fmtDur(tot)} · fini vers ${hm(new Date(Date.now() + tot * 60000))}</p></div>
      </div>
      <ol class="step-preview">${r.steps.slice(0, 3).map(s => `<li>${esc(s.text)}</li>`).join('')}${r.steps.length > 3 ? `<li style="list-style:none">… et ${r.steps.length - 3} de plus</li>` : ''}</ol>
      <div class="row">
        <button class="btn ghost" data-action="edit-routine" data-id="${r.id}">Modifier</button>
        <button class="btn primary" data-action="run-routine" data-id="${r.id}">${ic('play')} Lancer</button>
      </div>
    </article>`;
  }).join('')}
  <button class="btn dashed" data-action="new-routine">${ic('plus')} Nouvelle routine</button>`;
}

/* ---------- Vue : Habitudes ---------- */
function weekDays() {
  const d = new Date(); d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return Array.from({ length: 7 }, (_, i) => { const x = new Date(d); x.setDate(d.getDate() + i); return x; });
}

function viewHabits() {
  const week = weekDays(), today = dayKey(), low = isLow();
  const letters = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];
  return `
  ${header('Chaque fois compte', 'Habitudes')}
  ${timerPill()}
  <p class="lead">Pas de série à casser : un objectif par semaine laisse de la marge pour les jours sans.</p>
  ${state.habits.map(h => {
    const n = week.filter(d => h.log[dayKey(d)]).length;
    const total = Object.keys(h.log).length;
    return `<article class="card">
      <div class="habit-head">
        <span class="emoji-badge" aria-hidden="true">${h.emoji}</span>
        <div class="grow"><h2>${esc(h.name)}</h2>${h.mini ? `<p class="meta mini${low ? ' on' : ''}">Version mini : ${esc(h.mini)}</p>` : ''}</div>
        <div class="ring" style="--p:${Math.min(1, n / h.goal)}" role="img" aria-label="${n} sur ${h.goal} cette semaine"><span>${n}/${h.goal}</span></div>
      </div>
      <div class="week">
        ${week.map((d, i) => {
          const k = dayKey(d), on = !!h.log[k], future = k > today;
          return `<button class="day${on ? ' on' : ''}${k === today ? ' today' : ''}${popCls('h' + h.id + k)}" data-action="toggle-habit" data-id="${h.id}" data-day="${k}"
            aria-pressed="${on}" ${future ? 'disabled' : ''} aria-label="${d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric' })}">
            <span class="dname" aria-hidden="true">${letters[i]}</span><span class="dot" aria-hidden="true">${on ? ic('check') : d.getDate()}</span></button>`;
        }).join('')}
      </div>
      <div class="habit-foot">
        <span class="${n >= h.goal ? 'reached' : ''}">${n >= h.goal ? 'Objectif de la semaine atteint 🎉' : `Objectif : ${h.goal} fois cette semaine`}</span>
        <span>Au total : ${total} fois</span>
        <button class="link" data-action="edit-habit" data-id="${h.id}">Modifier</button>
      </div>
    </article>`;
  }).join('')}
  <button class="btn dashed" data-action="new-habit">${ic('plus')} Nouvelle habitude</button>`;
}

/* ---------- Planning ---------- */
const PX = 1.6;     // pixels par minute dans la ligne du temps
const MIN_H = 52;   // hauteur minimale d'un bloc (zone tactile)
let planDate = dayKey();
const toMin = t => { const [h, m] = String(t).split(':').map(Number); return h * 60 + (m || 0); };
const fromMin = m => `${pad(Math.floor(m / 60) % 24)}:${pad(m % 60)}`;
const keyToDate = k => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
const shiftKey = (k, n) => { const d = keyToDate(k); d.setDate(d.getDate() + n); return dayKey(d); };
const nowMin = () => { const n = new Date(); return n.getHours() * 60 + n.getMinutes(); };
const eventsOn = k => state.events.filter(e => e.date === k).sort((a, b) => toMin(a.start) - toMin(b.start));
const evEnd = e => toMin(e.start) + e.dur;
const evDep = e => toMin(e.start) - (e.prep || 0);
const longDate = k => keyToDate(k).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });

function relDay(k) {
  const t = dayKey();
  if (k === t) return 'Aujourd’hui';
  if (k === shiftKey(t, 1)) return 'Demain';
  if (k === shiftKey(t, -1)) return 'Hier';
  return '';
}

/* Répartit en colonnes les blocs qui se chevauchent (préparation comprise). */
function layoutEvents(list) {
  const items = list.map(ev => ({ ev, s: evDep(ev), e: Math.max(evEnd(ev), toMin(ev.start) + Math.ceil(MIN_H / PX)) }))
    .sort((a, b) => a.s - b.s || b.e - a.e);
  let cluster = [], end = -Infinity;
  const flush = () => {
    const cols = [];
    cluster.forEach(it => { let c = cols.findIndex(x => x <= it.s); if (c < 0) { c = cols.length; cols.push(0); } cols[c] = it.e; it.col = c; });
    cluster.forEach(it => { it.ncol = cols.length; });
    cluster = [];
  };
  items.forEach(it => { if (cluster.length && it.s >= end) { flush(); end = -Infinity; } cluster.push(it); end = Math.max(end, it.e); });
  flush();
  return items;
}

/* Carte « prochain rendez-vous » : contre le mode attente */
function nextCard(link = true) {
  const n = nowMin(), evs = eventsOn(dayKey());
  const cur = evs.find(e => toMin(e.start) <= n && n < evEnd(e));
  const nxt = evs.find(e => toMin(e.start) > n);
  if (!cur && !nxt) return '';
  const more = link ? '<button class="link" data-action="goto" data-tab="planning">Voir le planning</button>' : '';
  if (cur) {
    const frac = (n - toMin(cur.start)) / cur.dur;
    return `<section class="card next-card">
      <div class="card-head"><p class="eyebrow">En ce moment</p>${more}</div>
      <p class="next-title">${esc(cur.emoji)} ${esc(cur.title)}</p>
      <p class="meta">Jusqu’à ${fromMin(evEnd(cur))} · encore ${fmtDur(evEnd(cur) - n)}</p>
      <div class="daybar" aria-hidden="true"><div class="daybar-fill" style="width:${frac * 100}%"></div></div>
      ${nxt ? `<p class="hint">Ensuite : ${esc(nxt.title)} à ${nxt.start}</p>` : ''}
    </section>`;
  }
  const dep = evDep(nxt), free = dep - n, verb = nxt.prep ? 'partir' : 'commencer';
  const tmin = Math.min(90, Math.floor((free - 5) / 5) * 5);
  return `<section class="card next-card${free <= 0 ? ' go' : ''}">
    <div class="card-head"><p class="eyebrow">Prochain rendez-vous</p>${more}</div>
    <p class="next-title">${esc(nxt.emoji)} ${esc(nxt.title)}</p>
    <p class="next-big">dans ${fmtDur(toMin(nxt.start) - n)}</p>
    <p class="meta">À ${nxt.start}${nxt.prep ? ` · partir à ${fromMin(dep)}` : ''}</p>
    ${free <= 0
      ? `<p class="go-msg">C’est l’heure de ${nxt.prep ? 'partir' : 'te préparer'} 🚶</p>`
      : `<p class="hint">Tu as ${fmtDur(free)} devant toi avant de ${verb}.${tmin >= 10 ? ' Assez pour avancer sur autre chose, avec 5 min de marge :' : ''}</p>
         ${tmin >= 10 ? `<div class="row"><button class="btn ghost" data-action="timer-until" data-v="${tmin}" data-label="${esc('Avant : ' + nxt.title)}">${ic('play')} Minuteur de ${fmtDur(tmin)}</button></div>` : ''}`}
  </section>`;
}

function viewPlanning() {
  const k = planDate, today = dayKey(), isToday = k === today, isPast = k < today, s = state.settings;
  const evs = eventsOn(k), items = layoutEvents(evs), n = nowMin();
  const startH = Math.max(0, Math.min(s.wake, ...items.map(i => Math.floor(i.s / 60))));
  let endH = Math.min(24, Math.max(s.sleep, ...items.map(i => Math.ceil(i.e / 60))));
  if (endH <= startH) endH = Math.min(24, startH + 1);
  const y = m => (m - startH * 60) * PX;

  const hours = Array.from({ length: endH - startH + 1 }, (_, i) => startH + i)
    .map(h => `<div class="hour" style="top:${y(h * 60)}px"><span>${pad(h % 24)}:00</span></div>`).join('');

  // Temps libre entre les blocs, pour estimer ce qui tient dedans
  const busy = items.map(i => [i.s, evEnd(i.ev)]);
  const gaps = []; let cur = isToday ? Math.max(n, startH * 60) : startH * 60;
  busy.forEach(([a, b]) => { if (a - cur >= 30) gaps.push([cur, a]); cur = Math.max(cur, b); });
  if (endH * 60 - cur >= 30) gaps.push([cur, endH * 60]);
  const gapHtml = isPast ? '' : gaps.map(([a, b]) => `<div class="gap" style="top:${y(a)}px;height:${(b - a) * PX}px"><span>Libre · ${fmtDur(b - a)}</span></div>`).join('');

  const pos = it => `left:calc(${it.col} * 100% / ${it.ncol});width:calc(100% / ${it.ncol} - 6px)`;
  const blocks = items.map(it => {
    const e = it.ev, st = toMin(e.start), en = evEnd(e);
    const past = isPast || (isToday && en <= n), now = isToday && st <= n && n < en;
    const prep = e.prep ? `<div class="prep" style="top:${y(evDep(e))}px;height:${e.prep * PX}px;${pos(it)}" aria-hidden="true">${e.prep * PX >= 26 ? '<span>Préparation et trajet</span>' : ''}</div>` : '';
    return `${prep}<button class="ev${past ? ' past' : ''}${now ? ' now' : ''}" data-action="edit-event" data-id="${e.id}" style="top:${y(st)}px;height:${Math.max(MIN_H, e.dur * PX)}px;${pos(it)}">
      <span class="ev-title">${esc(e.emoji)} ${esc(e.title)}</span>
      <span class="ev-meta">${e.start}–${fromMin(en)}${e.prep ? ` · partir à ${fromMin(evDep(e))}` : ''}</span></button>`;
  }).join('');

  const nowLine = isToday && n >= startH * 60 && n <= endH * 60
    ? `<div class="nowline" data-nowline style="top:${y(n)}px"><span>${hm(new Date())}</span></div>` : '';
  const rel = relDay(k);

  return `
  ${header(rel ? longDate(k) : 'Planning', rel || longDate(k), `<button class="icon-btn" data-action="new-event" aria-label="Ajouter un rendez-vous">${ic('plus')}</button>`)}
  ${timerPill()}
  <div class="daynav">
    <button class="icon-btn" data-action="plan-prev" aria-label="Jour précédent">${ic('left')}</button>
    ${isToday ? '<span class="daynav-mid">Une journée à la fois</span>' : '<button class="btn ghost" data-action="plan-today">Revenir à aujourd’hui</button>'}
    <button class="icon-btn" data-action="plan-next" aria-label="Jour suivant">${ic('right')}</button>
  </div>
  ${isToday ? nextCard(false) : ''}
  ${evs.some(e => e.sample) ? '<p class="lead">Exemples : touche un bloc pour le modifier ou le supprimer, ou un espace vide pour ajouter un rendez-vous.</p>' : ''}
  <section class="card timeline-card">
    ${evs.length ? '' : '<p class="empty">Rien de prévu. Touche un horaire pour ajouter un rendez-vous.</p>'}
    <div class="timeline" style="height:${(endH - startH) * 60 * PX}px">
      ${hours}
      <div class="lane" data-action="lane-add" data-start="${startH}">${gapHtml}${blocks}</div>
      ${nowLine}
    </div>
  </section>`;
}

function defaultStart() {
  if (planDate !== dayKey()) return '09:00';
  return fromMin(Math.min(23 * 60 + 45, Math.ceil((nowMin() + 1) / 15) * 15));
}

function eventEditor(e, preset = {}) {
  const v = e || { emoji: '📌', title: '', date: planDate, start: preset.start || defaultStart(), dur: 30, prep: 0 };
  const chips = (name, vals, cur) => `<div class="presets left" role="group">${vals.map(x =>
    `<button type="button" class="chip${x === cur ? ' on' : ''}" data-action="set-num" data-name="${name}" data-v="${x}">${x ? fmtDur(x) : 'Aucune'}</button>`).join('')}</div>`;
  return `<form data-form="event" data-id="${e ? e.id : ''}">
    <h2 tabindex="-1">${e ? 'Modifier le rendez-vous' : 'Nouveau rendez-vous'}</h2>
    <div class="field-row">
      <input name="emoji" class="input emoji-input" value="${esc(v.emoji)}" aria-label="Icône (emoji)">
      <input name="etitle" class="input" required value="${esc(v.title)}" placeholder="Ex. : dentiste" aria-label="Titre">
    </div>
    <div class="field-row">
      <label class="grow"><span class="field-label">Jour</span><input type="date" name="date" class="input" required value="${v.date}"></label>
      <label class="grow"><span class="field-label">Heure</span><input type="time" name="start" class="input" required value="${v.start}"></label>
    </div>
    <div class="field">
      <label class="field-label" for="ev-dur">Durée (minutes)</label>
      <input id="ev-dur" type="number" name="dur" class="input" min="5" max="720" inputmode="numeric" required value="${v.dur}">
      ${chips('dur', [15, 30, 45, 60, 90, 120], v.dur)}
    </div>
    <div class="field">
      <label class="field-label" for="ev-prep">Préparation et trajet (minutes)</label>
      <input id="ev-prep" type="number" name="prep" class="input" min="0" max="240" inputmode="numeric" value="${v.prep}">
      ${chips('prep', [0, 10, 15, 30, 45], v.prep)}
    </div>
    <p class="hint">Compte large : s’habiller, trouver ses clés, le trajet… Quand l’appli est ouverte, elle te prévient 10, 5 et 1 minute avant le départ.</p>
    <div class="sheet-actions">
      ${e ? `<button type="button" class="btn ghost danger" data-action="del-event" data-id="${e.id}">Supprimer</button>` : ''}
      <button type="button" class="btn ghost" data-action="close-sheet">Annuler</button>
      <button class="btn primary">Enregistrer</button>
    </div>
  </form>`;
}

/* Alertes de transition : 10, 5 et 1 minute avant le départ, puis au départ */
const firedAlerts = new Set();
function checkAlerts() {
  const today = dayKey(), now = Date.now(), base = keyToDate(today).getTime();
  for (const e of eventsOn(today)) {
    const dep = base + evDep(e) * 60000;
    for (const off of [10, 5, 1, 0]) {
      const t = dep - off * 60000, key = `${e.id}|${e.start}|${e.prep}|${off}`;
      if (now >= t && now - t < 60000 && !firedAlerts.has(key)) {
        firedAlerts.add(key);
        const what = e.prep ? `partir pour ${e.title}` : e.title;
        toast(off ? `⏰ Dans ${off} min : ${what}` : (e.prep ? `🚶 C’est l’heure de partir : ${e.title}` : `⏰ C’est l’heure : ${e.title}`));
        chime(off ? [659.25, 783.99] : undefined);
        if (!off) render();
        return;
      }
    }
  }
}

/* ---------- Ciel d'étoiles : micro-récompenses ---------- */
const hash = s => { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
const rnd = (seed, n) => (hash(`${seed}:${n}`) % 10000) / 10000; // aléatoire mais stable : le ciel ne bouge pas
const STAR_KINDS = {
  timer: { color: '#ffffff', label: 'Concentration' },
  routine: { color: '#f8c1d1', label: 'Routine terminée' },
  priority: { color: '#bcd3ff', label: 'Priorité faite' },
};
const STAR_PATHS = {
  timer: 'M12 2.5l2.8 6.1 6.7.7-5 4.5 1.4 6.6L12 17l-5.9 3.4 1.4-6.6-5-4.5 6.7-.7z',
  routine: 'M12 1.5c.8 5.6 4.9 9.7 10.5 10.5-5.6.8-9.7 4.9-10.5 10.5C11.2 16.9 7.1 12.8 1.5 12 7.1 11.2 11.2 7.1 12 1.5z',
  priority: 'M12 5l1.9 5.1L19 12l-5.1 1.9L12 19l-1.9-5.1L5 12l5.1-1.9z',
};
const CHEERS = [
  'Une étoile de plus dans ton ciel ✨', 'Bien joué, tu l’as fait jusqu’au bout.', 'Ton ciel s’illumine.',
  'Chaque étoile compte, même les petites.', 'Tu avances, une étoile à la fois.', 'Joli ! Savoure ce moment.',
  'Encore une de gagnée 🌟', 'Bravo pour cet effort.', 'Ta constellation du jour grandit.', 'Petit pas, grande lumière.',
];
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
const starSvg = (kind, cls = 'star-ic') => `<svg viewBox="0 0 24 24" class="${cls}" aria-hidden="true" style="color:${STAR_KINDS[kind].color}"><path d="${STAR_PATHS[kind]}" fill="currentColor" stroke="none"/></svg>`;
const starText = s => cap(`${longDate(s.date)} · ${STAR_KINDS[s.kind].label}${s.min ? ` (${s.min} min)` : ''}${s.label ? ` : ${s.label}` : ''}`);

function addStar(kind, label, extra = {}) {
  if (!Array.isArray(state.stars)) state.stars = [];
  const star = { id: uid(), kind, label: String(label || '').slice(0, 80), date: dayKey(), ts: Date.now(), ...extra };
  state.stars.push(star);
  save();
  showReward(star);
}
function removeStarByRef(ref) { state.stars = (state.stars || []).filter(s => s.ref !== ref); }

let rewardTimer;
function showReward(star) {
  const el = $('#reward'), color = STAR_KINDS[star.kind].color;
  const today = state.stars.filter(s => s.date === dayKey()).length;
  const burst = Array.from({ length: 10 }, (_, i) => {
    const a = (i / 10) * Math.PI * 2 + Math.random() * 0.5, d = 55 + Math.random() * 45;
    return `<i style="--dx:${Math.round(Math.cos(a) * d)}px;--dy:${Math.round(Math.sin(a) * d)}px"></i>`;
  }).join('');
  el.innerHTML = `<button class="reward-card" data-action="open-sky" style="--c:${color}">
      <span class="reward-burst" aria-hidden="true">${burst}</span>
      ${starSvg(star.kind, 'reward-star')}
      <span class="reward-msg">${esc(CHEERS[Math.floor(Math.random() * CHEERS.length)])}</span>
      <span class="reward-sub">${today} étoile${today > 1 ? 's' : ''} aujourd’hui · ${state.stars.length} au total</span>
    </button>`;
  el.hidden = false;
  el.classList.remove('show'); void el.offsetWidth; el.classList.add('show');
  clearTimeout(rewardTimer);
  rewardTimer = setTimeout(hideReward, 2800);
}
function hideReward() { const el = $('#reward'); el.classList.remove('show'); el.hidden = true; }

/* Dessine le ciel : les étoiles d'une même journée forment une constellation. */
function skySvg(stars, h, pre, interactive = true, scale = 1) {
  const byDay = {};
  stars.forEach(s => (byDay[s.date] = byDay[s.date] || []).push(s));
  const pts = [], lines = [];
  Object.entries(byDay).forEach(([d, list]) => {
    let prev = null;
    list.forEach((s, i) => {
      const a = rnd(s.id, 3) * Math.PI * 2, r = 4 + rnd(s.id, 4) * 8;
      const x = prev ? prev.x + Math.cos(a) * r : 12 + rnd(d, 1) * 76;
      const y = prev ? prev.y + Math.sin(a) * r * 0.8 : 8 + rnd(d, 2) * (h - 16);
      const p = { s, x: Math.max(5, Math.min(95, x)), y: Math.max(5, Math.min(h - 5, y)) };
      if (prev) lines.push(`<line x1="${prev.x.toFixed(1)}" y1="${prev.y.toFixed(1)}" x2="${p.x.toFixed(1)}" y2="${p.y.toFixed(1)}"/>`);
      pts.push(p); prev = p;
    });
  });
  const size = s => (s.kind === 'timer' ? Math.min(5.2, 2.4 + (s.min || 5) / 15) : s.kind === 'routine' ? 4.4 : 3.2);
  const dust = Array.from({ length: Math.round(h * 0.6) }, (_, i) =>
    `<circle cx="${(rnd(pre + 'x', i) * 100).toFixed(1)}" cy="${(rnd(pre + 'y', i) * h).toFixed(1)}" r="${(0.12 + rnd(pre + 'r', i) * 0.22).toFixed(2)}" opacity="${(0.15 + rnd(pre + 'o', i) * 0.45).toFixed(2)}"/>`).join('');
  const marks = pts.map(({ s, x, y }) => {
    const use = `<use href="#${pre}-${s.kind}" transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${(size(s) * scale / 12).toFixed(3)})" fill="${STAR_KINDS[s.kind].color}"/>`;
    return interactive
      ? `<g class="st" data-action="star-info" data-id="${s.id}" tabindex="0" role="button" aria-label="${esc(starText(s))}"><circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="5.5" fill="transparent"/>${use}</g>`
      : use;
  }).join('');
  return `<svg viewBox="0 0 100 ${h}" ${interactive ? '' : 'aria-hidden="true"'}>
    <defs>
      <filter id="${pre}-glow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="0.9" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
      ${Object.entries(STAR_PATHS).map(([k, d]) => `<path id="${pre}-${k}" d="${d}" transform="translate(-12 -12)"/>`).join('')}
    </defs>
    <g fill="#fff">${dust}</g>
    <g stroke="rgba(255,255,255,.35)" stroke-width="0.25">${lines.join('')}</g>
    <g filter="url(#${pre}-glow)">${marks}</g>
  </svg>`;
}

function skyCard() {
  const st = state.stars || [], recent = st.filter(s => s.date >= shiftKey(dayKey(), -13));
  const today = st.filter(s => s.date === dayKey()).length;
  return `<section class="card">
    <div class="card-head"><h2>Mon ciel</h2><button class="link" data-action="open-sky">Voir tout</button></div>
    <button class="sky small" data-action="open-sky" aria-label="Ouvrir mon ciel : ${st.length} étoiles">
      ${recent.length ? skySvg(recent, 42, 'h', false, 0.6) : '<span class="sky-empty">Termine un minuteur, une routine ou une priorité pour allumer ta première étoile.</span>'}
    </button>
    <p class="meta">${today ? `${today} étoile${today > 1 ? 's' : ''} aujourd’hui · ` : ''}${st.length} au total</p>
  </section>`;
}

function skySheet() {
  const st = state.stars || [], week = weekDays().map(d => dayKey(d));
  const stat = (n, l) => `<div><strong>${n}</strong><span>${l}</span></div>`;
  return `<h2 tabindex="-1">Mon ciel</h2>
    <div class="sky">${st.length ? skySvg(st, 150, 'f') : '<span class="sky-empty">Ton ciel attend sa première étoile. Termine un minuteur, une routine ou une priorité pour l’allumer.</span>'}</div>
    <p class="sky-info" id="sky-info" aria-live="polite">${st.length ? 'Touche une étoile pour revoir ce que tu as accompli.' : ''}</p>
    <div class="sky-stats">
      ${stat(st.filter(s => s.date === dayKey()).length, 'aujourd’hui')}
      ${stat(st.filter(s => week.includes(s.date)).length, 'cette semaine')}
      ${stat(st.length, 'au total')}
    </div>
    <ul class="sky-legend">
      <li>${starSvg('timer')} Concentration : plus elle est longue, plus l’étoile est grande</li>
      <li>${starSvg('routine')} Routine terminée</li>
      <li>${starSvg('priority')} Priorité faite</li>
    </ul>
    <p class="hint">Les étoiles d’une même journée forment une constellation. Ton ciel ne s’efface jamais, même après une pause.</p>
    <div class="sheet-actions"><button type="button" class="btn primary" data-action="close-sheet">Fermer</button></div>`;
}

/* ---------- Couleurs du thème ---------- */
const PALETTES = [['lavande', 'Lavande'], ['ocean', 'Océan'], ['aube', 'Aube'], ['foret', 'Forêt'], ['nuit', 'Nuit']];
function applyPalette() {
  const root = document.documentElement;
  root.dataset.palette = state.settings.palette || 'lavande';
  const base = getComputedStyle(root).getPropertyValue('--base').trim();
  if (base) document.querySelector('meta[name="theme-color"]')?.setAttribute('content', base);
}

const VIEWS = { home: viewHome, planning: viewPlanning, timer: viewTimer, routines: viewRoutines, habits: viewHabits };

/* ---------- Déroulé d'une routine (plein écran) ---------- */
function currentRoutine() { return state.run && state.routines.find(r => r.id === state.run.routineId); }

function renderRunner() {
  const el = $('#runner'), r = currentRoutine();
  if (!r) { el.hidden = true; el.innerHTML = ''; return; }
  el.hidden = false;
  const run = state.run;

  if (run.finished) {
    const est = sumMin(r), real = (run.end - run.start) / 60000;
    const slow = real > est * 1.2 && real - est >= 2;
    el.innerHTML = `<div class="runner-inner">
      <div class="runner-top"><span style="width:44px"></span><p class="runner-title">${r.emoji} ${esc(r.name)}</p><button class="icon-btn" data-action="run-close" aria-label="Fermer">${ic('x')}</button></div>
      <div class="segments">${r.steps.map(() => '<span class="done"></span>').join('')}</div>
      <div class="runner-body center">
        <div class="big-emoji" aria-hidden="true">🎉</div>
        <h2 class="runner-step" style="margin-bottom:0" tabindex="-1">Routine terminée !</h2>
        <div class="compare"><div><strong>${fmtDur(est)}</strong><span>prévu</span></div><div><strong>${fmtDur(Math.max(1, real))}</strong><span>réel</span></div></div>
        <p class="hint" style="max-width:300px">${slow
          ? 'Ça a pris un peu plus longtemps que prévu. C’est une info utile, pas un échec : ajuster les durées rendra la routine plus réaliste.'
          : 'Bien joué. Une chose de faite, tu peux passer à la suite l’esprit plus léger.'}</p>
      </div>
      <div class="runner-actions" style="margin-top:16px">
        ${slow ? `<button class="btn ghost" data-action="run-adjust">Ajuster les durées</button>` : ''}
        <button class="btn primary big" data-action="run-close">Fermer</button>
      </div></div>`;
    return;
  }

  const step = r.steps[run.idx], next = r.steps[run.idx + 1];
  el.innerHTML = `<div class="runner-inner">
    <div class="runner-top">
      <button class="icon-btn" data-action="run-close" aria-label="Quitter la routine">${ic('x')}</button>
      <p class="runner-title">${r.emoji} ${esc(r.name)}</p>
      <span class="count">${run.idx + 1}/${r.steps.length}</span>
    </div>
    <div class="segments" aria-hidden="true">${r.steps.map((s, i) => `<span class="${i < run.idx ? 'done' : i === run.idx ? 'cur' : ''}"></span>`).join('')}</div>
    <div class="runner-body">
      <p class="eyebrow">Étape ${run.idx + 1} sur ${r.steps.length} · ${step.min} min</p>
      <h2 class="runner-step" tabindex="-1">${esc(step.text)}</h2>
      <div class="step-bar" aria-hidden="true"><div class="step-fill" data-step-fill></div></div>
      <p class="step-time" data-step-time></p>
    </div>
    <p class="runner-next">${next ? `Ensuite : ${esc(next.text)}` : 'Dernière étape 💪'}</p>
    <div class="runner-actions">
      <button class="btn ghost" data-action="run-prev" ${run.idx === 0 ? 'disabled' : ''}>Retour</button>
      <button class="btn ghost" data-action="run-skip">Passer</button>
      <button class="btn primary big" data-action="run-done">${ic('check')} Fait</button>
    </div></div>`;
}

function runAdvance() {
  const run = state.run, r = currentRoutine();
  if (run.idx < r.steps.length - 1) { run.idx++; run.stepStart = Date.now(); }
  else {
    run.finished = true; run.end = Date.now();
    state.routineLog.push({ routineId: r.id, date: dayKey(), estimated: sumMin(r), actual: Math.round((run.end - run.start) / 60000) });
    state.routineLog = state.routineLog.slice(-200);
    chime();
    addStar('routine', r.name);
  }
}

/* ---------- Feuilles (formulaires) ---------- */
function openSheet(html) {
  const s = $('#sheet');
  $('.sheet', s).innerHTML = html;
  s.hidden = false;
  document.body.classList.add('locked');
  setTimeout(() => $('.sheet h2', s)?.focus(), 30);
}
function closeSheet() {
  $('#sheet').hidden = true;
  if (!state.run) document.body.classList.remove('locked');
}

const stepRow = s => `<li class="step-row">
  <input name="stext" class="input" value="${esc(s.text)}" placeholder="Étape" aria-label="Étape">
  <input name="smin" type="number" min="1" max="240" inputmode="numeric" class="input min-input" value="${s.min}" aria-label="Durée en minutes">
  <span class="unit">min</span>
  <button type="button" class="icon-btn sm" data-action="del-step-row" aria-label="Retirer l’étape">${ic('x')}</button>
</li>`;

function routineEditor(r) {
  const steps = r ? r.steps : [{ text: '', min: 5 }];
  return `<form data-form="routine" data-id="${r ? r.id : ''}">
    <h2 tabindex="-1">${r ? 'Modifier la routine' : 'Nouvelle routine'}</h2>
    <div class="field-row">
      <input name="emoji" class="input emoji-input" value="${esc(r ? r.emoji : '✨')}" aria-label="Icône (emoji)">
      <input name="name" class="input" required value="${esc(r ? r.name : '')}" placeholder="Nom de la routine" aria-label="Nom de la routine">
    </div>
    <p class="field-label">Étapes et durée estimée</p>
    <ol class="step-edit" id="step-edit">${steps.map(stepRow).join('')}</ol>
    <button type="button" class="btn dashed" data-action="add-step-row">${ic('plus')} Ajouter une étape</button>
    <p class="hint">Astuce : des étapes très petites et concrètes (« poser le pied par terre ») sont plus faciles à démarrer.</p>
    <div class="sheet-actions">
      ${r ? `<button type="button" class="btn ghost danger" data-action="del-routine" data-id="${r.id}">Supprimer</button>` : ''}
      <button type="button" class="btn ghost" data-action="close-sheet">Annuler</button>
      <button class="btn primary">Enregistrer</button>
    </div>
  </form>`;
}

function habitEditor(h) {
  const goal = h ? h.goal : 3;
  return `<form data-form="habit" data-id="${h ? h.id : ''}">
    <h2 tabindex="-1">${h ? 'Modifier l’habitude' : 'Nouvelle habitude'}</h2>
    <div class="field-row">
      <input name="emoji" class="input emoji-input" value="${esc(h ? h.emoji : '🌱')}" aria-label="Icône (emoji)">
      <input name="name" class="input" required value="${esc(h ? h.name : '')}" placeholder="Ex. : marcher 20 minutes" aria-label="Nom de l’habitude">
    </div>
    <label class="field"><span class="field-label">Version mini, pour les jours difficiles</span>
      <input name="mini" class="input" value="${esc(h ? h.mini : '')}" placeholder="Ex. : marcher 5 minutes"></label>
    <fieldset class="field"><legend class="field-label">Combien de fois par semaine ?</legend>
      <div class="goal-pick">${[1, 2, 3, 4, 5, 6, 7].map(n => `<label><input type="radio" name="goal" value="${n}" ${n === goal ? 'checked' : ''}><span>${n}</span></label>`).join('')}</div>
    </fieldset>
    <p class="hint">Vise un peu moins que ce qui te semble possible : dépasser son objectif fait plus de bien que le rater.</p>
    <div class="sheet-actions">
      ${h ? `<button type="button" class="btn ghost danger" data-action="del-habit" data-id="${h.id}">Supprimer</button>` : ''}
      <button type="button" class="btn ghost" data-action="close-sheet">Annuler</button>
      <button class="btn primary">Enregistrer</button>
    </div>
  </form>`;
}

function settingsSheet() {
  const s = state.settings;
  const opts = (from, to, cur) => Array.from({ length: to - from + 1 }, (_, i) => from + i)
    .map(h => `<option value="${h}" ${h === cur ? 'selected' : ''}>${pad(h % 24)}:00</option>`).join('');
  return `<form data-form="settings">
    <h2 tabindex="-1">Réglages</h2>
    <fieldset class="field"><legend class="field-label">Couleurs</legend>
      <div class="palettes">${PALETTES.map(([k, n]) => `<label class="pal"><input type="radio" name="palette" value="${k}" ${(s.palette || 'lavande') === k ? 'checked' : ''}><span class="pal-dot" data-p="${k}"></span><span class="pal-name">${n}</span></label>`).join('')}</div>
    </fieldset>
    <div class="field-row">
      <label class="grow"><span class="field-label">Je me lève vers</span><select name="wake" class="input">${opts(4, 12, s.wake)}</select></label>
      <label class="grow"><span class="field-label">Je me couche vers</span><select name="sleep" class="input">${opts(19, 26, s.sleep)}</select></label>
    </div>
    <label class="switch-row"><span>Sons</span><input type="checkbox" name="sound" ${s.sound ? 'checked' : ''}></label>
    <label class="switch-row"><span>Réduire les animations</span><input type="checkbox" name="reduceMotion" ${s.reduceMotion ? 'checked' : ''}></label>
    <p class="hint">Tes données restent uniquement sur cet appareil.</p>
    <div class="sheet-actions">
      <button type="button" class="btn ghost danger" data-action="reset-all">Tout effacer</button>
      <button class="btn primary">Enregistrer</button>
    </div>
  </form>`;
}

/* ---------- Rendu ---------- */
function render() {
  document.documentElement.classList.toggle('reduce-motion', !!state.settings.reduceMotion);
  applyPalette();
  const active = document.activeElement, fid = active && active.id;
  $('#view').innerHTML = VIEWS[state.tab]();
  $$('.tab').forEach(b => b.setAttribute('aria-current', b.dataset.tab === state.tab ? 'page' : 'false'));
  renderRunner();
  document.body.classList.toggle('locked', !!state.run || !$('#sheet').hidden);
  if (fid && !state.run) document.getElementById(fid)?.focus();
  popKey = null;
  updateLive();
}

/* Mises à jour légères, sans redessiner la page */
function updateLive() {
  const now = new Date();
  $$('[data-clock]').forEach(e => { e.textContent = hm(now); });
  const left = $('[data-day-left]'); if (left) left.textContent = dayLeftText();
  const fill = $('[data-day-fill]'); if (fill) fill.style.width = `${dayFrac() * 100}%`;

  const t = T(), rem = timerRemaining(), p = t.duration ? rem / t.duration : 0;
  $$('[data-timer-text]').forEach(e => { e.textContent = mmss(rem); });
  $$('[data-timer-pie]').forEach(e => e.style.setProperty('--p', p));
  const end = $('[data-timer-end]');
  if (end && !t.done) end.textContent = timerRunning() ? `Fini à ${hm(new Date(t.endAt))}` : `Finirait à ${hm(new Date(now.getTime() + rem))}`;
  document.title = timerRunning() ? `${mmss(rem)} · ${t.label || 'Minuteur'}` : 'Routines TDAH';

  const run = state.run, r = currentRoutine();
  if (r && !run.finished) {
    const planned = r.steps[run.idx].min * 60000, elapsed = Date.now() - run.stepStart;
    const f = $('[data-step-fill]'), txt = $('[data-step-time]');
    if (f) f.style.width = `${Math.max(0, 1 - elapsed / planned) * 100}%`;
    if (txt) {
      const over = elapsed > planned;
      txt.classList.toggle('over', over);
      txt.textContent = over ? `+${mmss(elapsed - planned)} · pas grave, prends ton temps` : `${mmss(planned - elapsed)} restantes`;
      if (over && run.chimed !== run.idx) { run.chimed = run.idx; save(); chime([659.25]); }
    }
  }
}

/* ---------- Actions ---------- */
function goto(tab) {
  state.tab = tab; save(); render();
  const nl = tab === 'planning' && $('[data-nowline]');
  window.scrollTo(0, nl ? Math.max(0, nl.getBoundingClientRect().top + window.scrollY - window.innerHeight * 0.4) : 0);
  $('#view').focus({ preventScroll: true });
}

function removeWithUndo(arr, id, msg) {
  const idx = arr.findIndex(x => x.id === id);
  if (idx < 0) return;
  const [item] = arr.splice(idx, 1);
  toast(msg, () => arr.splice(idx, 0, item));
}

const ACTIONS = {
  goto: b => goto(b.dataset.tab),
  settings: () => openSheet(settingsSheet()),
  'close-sheet': closeSheet,
  undo: () => { pendingUndo?.(); pendingUndo = null; $('#toast').classList.remove('show'); },

  energy: b => {
    const v = b.dataset.v, today = dayKey();
    const same = state.energy.date === today && state.energy.level === v;
    state.energy = { date: today, level: same ? null : v };
  },

  'toggle-priority': (b, id) => {
    const i = state.priorities.items.find(x => x.id === id);
    if (!i) return;
    i.done = !i.done;
    if (i.done) { popKey = 'p' + id; chime([783.99]); addStar('priority', i.text, { ref: id }); }
    else removeStarByRef(id);
  },
  'del-priority': (b, id) => removeWithUndo(state.priorities.items, id, 'Priorité retirée'),
  'focus-priority': (b, id) => {
    const i = state.priorities.items.find(x => x.id === id);
    if (!i) return;
    T().label = i.text; timerSet(5); timerStart();
    state.tab = 'timer';
    toast('Juste 5 minutes. Tu pourras continuer si ça roule.');
  },
  promote: (b, id) => {
    if (state.priorities.items.length >= 3) return toast('Tes 3 priorités sont déjà là. Termine ou retire-en une d’abord.');
    const idx = state.later.findIndex(x => x.id === id);
    if (idx < 0) return;
    const [item] = state.later.splice(idx, 1);
    state.priorities.items.push({ id: item.id, text: item.text, done: false });
  },
  'del-later': (b, id) => removeWithUndo(state.later, id, 'Note retirée'),

  'toggle-habit': (b, id) => {
    const h = state.habits.find(x => x.id === id), day = b.dataset.day;
    if (!h || day > dayKey()) return;
    if (h.log[day]) delete h.log[day];
    else { h.log[day] = true; popKey = 'h' + id + day; chime([783.99]); }
  },
  'new-habit': () => openSheet(habitEditor(null)),
  'edit-habit': (b, id) => openSheet(habitEditor(state.habits.find(x => x.id === id))),
  'del-habit': (b, id) => { closeSheet(); removeWithUndo(state.habits, id, 'Habitude supprimée'); },

  preset: b => timerSet(+b.dataset.v),
  'timer-start': () => timerStart(),
  'timer-pause': () => timerPause(),
  'timer-reset': () => timerReset(),
  'timer-add': b => timerAdd(+b.dataset.v),
  'timer-again': b => { timerSet(+b.dataset.v); timerStart(); },
  'timer-break': () => { T().label = 'Pause'; timerSet(5); timerStart(); },

  'new-routine': () => openSheet(routineEditor(null)),
  'edit-routine': (b, id) => openSheet(routineEditor(state.routines.find(x => x.id === id))),
  'del-routine': (b, id) => { closeSheet(); removeWithUndo(state.routines, id, 'Routine supprimée'); },
  'add-step-row': () => {
    const list = $('#step-edit');
    list.insertAdjacentHTML('beforeend', stepRow({ text: '', min: 5 }));
    list.lastElementChild.querySelector('input').focus();
  },
  'del-step-row': b => b.closest('li').remove(),
  'run-routine': (b, id) => {
    const r = state.routines.find(x => x.id === id);
    if (!r || !r.steps.length) return toast('Ajoute au moins une étape à cette routine.');
    unlockAudio();
    state.run = { routineId: id, idx: 0, start: Date.now(), stepStart: Date.now(), finished: false, chimed: -1 };
  },
  'run-done': () => runAdvance(),
  'run-skip': () => runAdvance(),
  'run-prev': () => { const run = state.run; if (run.idx > 0) { run.idx--; run.stepStart = Date.now(); } },
  'run-close': () => { state.run = null; },
  'run-adjust': () => { const r = currentRoutine(); state.run = null; render(); openSheet(routineEditor(r)); },

  'plan-prev': () => { planDate = shiftKey(planDate, -1); },
  'plan-next': () => { planDate = shiftKey(planDate, 1); },
  'plan-today': () => { planDate = dayKey(); },
  'new-event': () => openSheet(eventEditor(null)),
  'edit-event': (b, id) => openSheet(eventEditor(state.events.find(x => x.id === id))),
  'del-event': (b, id) => { closeSheet(); removeWithUndo(state.events, id, 'Rendez-vous supprimé'); },
  'lane-add': (b, id, e) => {
    const r = b.getBoundingClientRect();
    const m = Math.round(((e.clientY - r.top) / PX + (+b.dataset.start) * 60) / 15) * 15;
    openSheet(eventEditor(null, { start: fromMin(Math.max(0, Math.min(23 * 60 + 45, m))) }));
  },
  'set-num': b => {
    const f = b.closest('form');
    f.elements[b.dataset.name].value = b.dataset.v;
    $$(`[data-name="${b.dataset.name}"]`, f).forEach(c => c.classList.toggle('on', c === b));
  },
  'timer-until': b => {
    T().label = b.dataset.label; timerSet(+b.dataset.v); timerStart();
    state.tab = 'timer';
    toast('Le minuteur te rappellera de te préparer à temps.');
  },
  'open-sky': () => { hideReward(); openSheet(skySheet()); },
  'star-info': (b, id) => {
    const st = (state.stars || []).find(x => x.id === id), info = $('#sky-info');
    if (st && info) info.textContent = starText(st);
    $$('.sky .st').forEach(g => g.classList.toggle('sel', g === b));
  },
  'reset-all': b => {
    if (!b.dataset.armed) {
      b.dataset.armed = '1';
      b.textContent = 'Toucher encore pour tout effacer';
      setTimeout(() => { if (b.isConnected) { delete b.dataset.armed; b.textContent = 'Tout effacer'; } }, 4000);
      return;
    }
    try { localStorage.removeItem(KEY); } catch (e) { /* stockage indisponible */ }
    state = defaultState();
    closeSheet();
    render();
  },
};

const NO_RENDER = new Set(['open-sky', 'star-info', 'new-event', 'edit-event', 'lane-add', 'set-num', 'reset-all', 'add-step-row', 'del-step-row', 'close-sheet', 'settings', 'new-routine', 'edit-routine', 'new-habit', 'edit-habit']);

document.addEventListener('click', e => {
  if (e.target.id === 'sheet') { closeSheet(); return; }
  const b = e.target.closest('[data-action]');
  if (!b || b.disabled) return;
  const a = b.dataset.action, fn = ACTIONS[a];
  if (!fn) return;
  e.preventDefault();
  fn(b, b.dataset.id, e);
  if (a === 'goto' || a === 'run-adjust') return;
  save();
  if (!NO_RENDER.has(a)) render();
  if (a.startsWith('run-') && state.run) setTimeout(() => $('#runner .runner-step')?.focus(), 0);
});

/* ---------- Formulaires ---------- */
const FORMS = {
  priority: f => {
    const text = f.text.value.trim();
    if (!text) return;
    if (state.priorities.items.length < 3) state.priorities.items.push({ id: uid(), text, done: false });
    else { state.later.unshift({ id: uid(), text }); toast('Ajouté à « Plus tard »'); }
  },
  later: f => {
    const text = f.text.value.trim();
    if (!text) return;
    state.later.unshift({ id: uid(), text });
    toast('Noté. Retour à ce que tu faisais 👍');
  },
  routine: f => {
    const texts = $$('[name=stext]', f), mins = $$('[name=smin]', f);
    const steps = texts.map((t, i) => ({ id: uid(), text: t.value.trim(), min: Math.min(240, Math.max(1, Math.round(+mins[i].value) || 1)) })).filter(s => s.text);
    if (!steps.length) return toast('Ajoute au moins une étape.');
    const data = { emoji: f.emoji.value.trim() || '✨', name: f.name.value.trim(), steps };
    const r = state.routines.find(x => x.id === f.dataset.id);
    if (r) Object.assign(r, data); else state.routines.push({ id: uid(), ...data });
    closeSheet();
  },
  habit: f => {
    const data = { emoji: f.emoji.value.trim() || '🌱', name: f.name.value.trim(), mini: f.mini.value.trim(), goal: +f.goal.value || 3 };
    const h = state.habits.find(x => x.id === f.dataset.id);
    if (h) Object.assign(h, data); else state.habits.push({ id: uid(), log: {}, ...data });
    closeSheet();
  },
  event: f => {
    const title = f.etitle.value.trim();
    if (!title) return;
    const data = {
      emoji: f.emoji.value.trim() || '📌', title, date: f.date.value || planDate, start: f.start.value || '09:00',
      dur: Math.min(720, Math.max(5, Math.round(+f.dur.value) || 30)),
      prep: Math.min(240, Math.max(0, Math.round(+f.prep.value) || 0)),
    };
    const ev = state.events.find(x => x.id === f.dataset.id);
    if (ev) { Object.assign(ev, data); delete ev.sample; } else state.events.push({ id: uid(), ...data });
    planDate = data.date;
    closeSheet();
  },
  settings: f => {
    state.settings = { ...state.settings, palette: f.palette.value || 'lavande', wake: +f.wake.value, sleep: +f.sleep.value, sound: f.sound.checked, reduceMotion: f.reduceMotion.checked };
    closeSheet();
  },
};

document.addEventListener('submit', e => {
  const f = e.target.closest('[data-form]');
  if (!f) return;
  e.preventDefault();
  FORMS[f.dataset.form]?.(f);
  save(); render();
});

document.addEventListener('input', e => {
  if (e.target.dataset.bind === 'timer-label') { T().label = e.target.value; save(); }
});
document.addEventListener('toggle', e => { if (e.target.classList?.contains('later')) laterOpen = e.target.open; }, true);
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && !$('#sheet').hidden) closeSheet();
  if ((e.key === 'Enter' || e.key === ' ') && e.target.matches?.('g[data-action]')) { e.preventDefault(); e.target.dispatchEvent(new MouseEvent('click', { bubbles: true })); }
});
// Aperçu immédiat de la couleur choisie
document.addEventListener('change', e => {
  if (e.target.name === 'palette') { state.settings.palette = e.target.value; save(); applyPalette(); }
});

/* ---------- Horloge ---------- */
let lastMinute = new Date().getMinutes();
setInterval(() => {
  const t = T();
  if (timerRunning() && timerRemaining() <= 0) {
    t.endAt = null; t.remaining = 0; t.done = true; save();
    chime();
    if (t.label !== 'Pause') addStar('timer', t.label || 'Concentration', { min: Math.round(t.duration / 60000) });
    if (state.tab !== 'timer') toast(`⏰ Minuteur terminé${t.label ? ' : ' + t.label : ''}`);
    render();
    return;
  }
  checkAlerts();
  const min = new Date().getMinutes();
  if (min !== lastMinute) {
    lastMinute = min;
    const typing = document.activeElement && /INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName);
    if (rollover() || (!typing && $('#sheet').hidden)) { render(); return; }
  }
  updateLive();
}, 250);

render();
