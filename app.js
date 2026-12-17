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
};
const ic = (name, cls = '') => `<svg viewBox="0 0 24 24" class="${cls}" aria-hidden="true">${ICONS[name]}</svg>`;

/* ---------- État ---------- */
function defaultState() {
  const steps = list => list.map(([text, min]) => ({ id: uid(), text, min }));
  return {
    settings: { wake: 7, sleep: 23, sound: true, reduceMotion: false },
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
  if (navigator.vibrate) navigator.vibrate(notes.length > 1 ? [180, 90, 180] : 120);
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

const VIEWS = { home: viewHome, timer: viewTimer, routines: viewRoutines, habits: viewHabits };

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
  window.scrollTo(0, 0);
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
    if (i.done) { popKey = 'p' + id; chime([783.99]); }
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

const NO_RENDER = new Set(['reset-all', 'add-step-row', 'del-step-row', 'close-sheet', 'settings', 'new-routine', 'edit-routine', 'new-habit', 'edit-habit']);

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
  settings: f => {
    state.settings = { ...state.settings, wake: +f.wake.value, sleep: +f.sleep.value, sound: f.sound.checked, reduceMotion: f.reduceMotion.checked };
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
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('#sheet').hidden) closeSheet(); });

/* ---------- Horloge ---------- */
let lastMinute = new Date().getMinutes();
setInterval(() => {
  const t = T();
  if (timerRunning() && timerRemaining() <= 0) {
    t.endAt = null; t.remaining = 0; t.done = true; save();
    chime();
    if (state.tab !== 'timer') toast(`⏰ Minuteur terminé${t.label ? ' : ' + t.label : ''}`);
    render();
    return;
  }
  const min = new Date().getMinutes();
  if (min !== lastMinute) {
    lastMinute = min;
    const typing = document.activeElement && /INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName);
    if (rollover() || (!typing && $('#sheet').hidden)) { render(); return; }
  }
  updateLive();
}, 250);

render();
