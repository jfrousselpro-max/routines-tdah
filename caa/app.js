'use strict';
/* =========================================================
   Mes pictos : tableaux de communication (CAA)
   - Tableaux de pictogrammes avec barre de phrase et synthèse vocale
   - Séquences de pictogrammes (pas à pas), enregistrées en base
   - Boutons programmables : jouer un son (mp3 importé ou voix enregistrée),
     dire une phrase, lancer une séquence, ouvrir un tableau
   Base de données : IndexedDB, sur l'appareil (images et sons compris).
   Réglages : localStorage.
   ========================================================= */

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad2 = n => String(n).padStart(2, '0');
const mmss = s => `${Math.floor(s / 60)}:${pad2(Math.floor(s % 60))}`;

/* ---------- Catégories : code couleur de Fitzgerald (adapté) ---------- */
const CATS = {
  personnes: { label: 'Personnes', color: '#f2c200' },
  actions: { label: 'Actions', color: '#4caf50' },
  descriptions: { label: 'Ressentis', color: '#3b8ede' },
  objets: { label: 'Objets', color: '#f08a24' },
  lieux: { label: 'Lieux', color: '#9a6b47' },
  social: { label: 'Politesse', color: '#e5609b' },
  questions: { label: 'Questions', color: '#8e5bd6' },
  autre: { label: 'Autre', color: '#9aa4b0' },
};
const catColor = c => (CATS[c] || CATS.autre).color;

const PAD_COLORS = ['#2f6f9f', '#3c9a5f', '#d9822b', '#c2413b', '#8e5bd6', '#d6488e', '#1f8a8a', '#5d6b7a'];
const ACTION_TYPES = {
  sound: { label: 'Jouer un son', icon: '🎵' },
  speak: { label: 'Dire une phrase', icon: '🗣️' },
  sequence: { label: 'Lancer une séquence', icon: '📋' },
  board: { label: 'Ouvrir un tableau', icon: '🔲' },
};

/* ---------- Réglages ---------- */
const SETTINGS_KEY = 'caa:settings:v1';
const DEFAULT_SETTINGS = {
  parent: true,          // au premier lancement : mode parent, pour tout préparer
  pin: '',               // code à 4 chiffres pour revenir en mode parent (facultatif)
  rate: 0.9,
  pitch: 1,
  voiceURI: '',
  speakOnTap: true,      // lire chaque pictogramme dès l'appui
  sentenceBar: true,     // barre de phrase au-dessus du tableau
  labels: true,          // mots sous les pictogrammes
  autoSpeakSteps: true,  // lire chaque étape d'une séquence
};
let settings = { ...DEFAULT_SETTINGS };
try { Object.assign(settings, JSON.parse(localStorage.getItem(SETTINGS_KEY)) || {}); } catch (e) { /* réglages illisibles */ }
const saveSettings = () => { try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)); } catch (e) { /* stockage bloqué */ } };

/* =========================================================
   Base de données (IndexedDB)
   ========================================================= */
const STORES = ['pictos', 'boards', 'sequences', 'buttons', 'sounds'];
const db = {
  conn: null,
  open() {
    return new Promise((resolve, reject) => {
      const req = indexedDB.open('caa-mes-pictos', 1);
      req.onupgradeneeded = () => {
        const d = req.result;
        for (const s of STORES) if (!d.objectStoreNames.contains(s)) d.createObjectStore(s, { keyPath: 'id' });
      };
      req.onsuccess = () => { this.conn = req.result; resolve(); };
      req.onerror = () => reject(req.error);
    });
  },
  run(store, mode, fn) {
    return new Promise((resolve, reject) => {
      const tx = this.conn.transaction(store, mode);
      const req = fn(tx.objectStore(store));
      tx.oncomplete = () => resolve(req && req.result);
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
  },
  all: store => db.run(store, 'readonly', s => s.getAll()),
  put: (store, obj) => db.run(store, 'readwrite', s => s.put(obj)),
  del: (store, id) => db.run(store, 'readwrite', s => s.delete(id)),
  clear: store => db.run(store, 'readwrite', s => s.clear()),
};

/* Copie en mémoire de toute la base, pour un affichage instantané. */
const data = { pictos: [], boards: [], sequences: [], buttons: [], sounds: [] };
const get = (store, id) => data[store].find(x => x.id === id);
let createdSeq = 0;
async function put(store, obj) {
  obj.updated = Date.now();
  if (!obj.created) obj.created = Date.now() + (createdSeq++ % 1000) / 1000; // garde l'ordre de création
  const list = data[store], i = list.findIndex(x => x.id === obj.id);
  if (i < 0) list.push(obj); else list[i] = obj;
  await db.put(store, obj);
  return obj;
}
async function del(store, id) {
  data[store] = data[store].filter(x => x.id !== id);
  await db.del(store, id);
}
const byName = (a, b) => (a.label || a.name || '').localeCompare(b.label || b.name || '', 'fr');

/* ---------- Données de départ ---------- */
/* Pictogrammes ARASAAC choisis et vérifiés à la main pour les mots de départ (numéro ARASAAC). */
const ARASAAC_IDS = {
  'moi': 6632, 'toi': 6625, 'maman': 2458, 'papa': 31146, 'ami': 25790, 'vouloir': 5441, 'manger': 6456, 'boire': 6061,
  'dormir': 6479, 'jouer': 23392, 'aller': 8142, 'regarder': 6564, 'écouter': 6572, 'aider': 32648, 'faire pipi': 5921,
  'content': 35547, 'triste': 35545, 'en colère': 35539, 'peur': 10261, 'fatigué': 35537, 'mal': 2367, 'chaud': 2300,
  'froid': 4652, 'encore': 37163, 'fini': 5358, 'eau': 32464, 'pain': 2494, 'pomme': 2462, 'gâteau': 2502,
  'ballon': 3241, 'livre': 25191, 'tablette': 28099, 'doudou': 4945, 'maison': 6964, 'école': 32446, 'parc': 2859,
  'voiture': 2339, 'bonjour': 6009, 'merci': 8129, 'oui': 5584, 'non': 5526, 'stop': 8289, 'câlin': 4550,
  'quoi ?': 38229, 'où ?': 7764, 'quand ?': 32874, 'qui ?': 9853, 'prendre la brosse': 2694,
  'mettre le dentifrice': 2858, 'brosser les dents': 2326, 'cracher et rincer': 8560, "s'essuyer": 17271,
  "ouvrir l'eau": 2414, 'mettre du savon': 8094, 'frotter les mains': 8977, 'rincer les mains': 34824,
  "s'essuyer les mains": 2566, 'culotte': 2289, 'chaussettes': 2298, 'pantalon': 2565, 't-shirt': 2309,
  'chaussures': 36679
};
function seedData() {
  const P = (cat, list) => list.map(([label, emoji, say]) => ({ id: uid(), label, emoji, say: say || '', cat, seed: true }));
  const pictos = [
    ...P('personnes', [['moi', '🙋', 'je'], ['toi', '👉', 'tu'], ['maman', '👩'], ['papa', '👨'], ['ami', '🧒', 'mon copain']]),
    ...P('actions', [['vouloir', '🤲', 'je veux'], ['manger', '🍽️'], ['boire', '🥤'], ['dormir', '😴'], ['jouer', '🧸'],
      ['aller', '🚶'], ['regarder', '👀'], ['écouter', '👂'], ['aider', '🆘', 'aide-moi'], ['faire pipi', '🚽', 'je veux aller aux toilettes']]),
    ...P('descriptions', [['content', '😊', 'je suis content'], ['triste', '😢', 'je suis triste'], ['en colère', '😠', 'je suis en colère'],
      ['peur', '😨', "j'ai peur"], ['fatigué', '🥱', 'je suis fatigué'], ['mal', '🤕', "j'ai mal"], ['chaud', '🥵', "j'ai chaud"],
      ['froid', '🥶', "j'ai froid"], ['encore', '➕'], ['fini', '✋', "c'est fini"]]),
    ...P('objets', [['eau', '💧', "de l'eau"], ['pain', '🍞', 'du pain'], ['pomme', '🍎', 'une pomme'], ['gâteau', '🍰', 'un gâteau'],
      ['ballon', '⚽', 'le ballon'], ['livre', '📖', 'un livre'], ['tablette', '📱', 'la tablette'], ['doudou', '🧸', 'mon doudou']]),
    ...P('lieux', [['maison', '🏠', 'à la maison'], ['école', '🏫', "à l'école"], ['parc', '🌳', 'au parc'], ['voiture', '🚗', 'en voiture']]),
    ...P('social', [['bonjour', '👋', 'bonjour !'], ['merci', '🙏'], ['oui', '👍'], ['non', '👎'], ['stop', '🛑', 'stop !'], ['câlin', '🤗', 'un câlin']]),
    ...P('questions', [['quoi ?', '❓', "qu'est-ce que c'est ?"], ['où ?', '📍', 'où ?'], ['quand ?', '🕒', 'quand ?'], ['qui ?', '👤', 'qui ?']]),
  ];
  const teeth = P('actions', [['prendre la brosse', '🪥', 'je prends ma brosse à dents'], ['mettre le dentifrice', '🧴', 'je mets le dentifrice'],
    ['brosser les dents', '🦷', 'je brosse mes dents'], ['cracher et rincer', '🚰', 'je crache et je rince'], ["s'essuyer", '🧻', "je m'essuie la bouche"]]);
  const hands = P('actions', [["ouvrir l'eau", '🚰', "j'ouvre l'eau"], ['mettre du savon', '🧼', 'je mets du savon'],
    ['frotter les mains', '👐', 'je frotte mes mains'], ['rincer les mains', '💦', 'je rince mes mains'], ["s'essuyer les mains", '🧺', "je m'essuie les mains"]]);
  const dress = P('objets', [['culotte', '🩲', 'je mets ma culotte'], ['chaussettes', '🧦', 'je mets mes chaussettes'],
    ['pantalon', '👖', 'je mets mon pantalon'], ['t-shirt', '👕', 'je mets mon t-shirt'], ['chaussures', '👟', 'je mets mes chaussures']]);
  pictos.push(...teeth, ...hands, ...dress);

  const find = label => pictos.find(p => p.label === label).id;
  const core = ['moi', 'vouloir', 'encore', 'fini', 'manger', 'boire', 'jouer', 'aider', 'eau', 'pain', 'pomme', 'gâteau',
    'oui', 'non', 'stop', 'faire pipi', 'maman', 'papa', 'dormir', 'câlin'];
  const feelings = ['content', 'triste', 'en colère', 'peur', 'fatigué', 'mal', 'chaud', 'froid', 'câlin'];
  const boards = [
    { id: uid(), name: 'Mes besoins', cols: 4, cells: core.map(find) },
    { id: uid(), name: 'Émotions', cols: 3, cells: feelings.map(find) },
    { id: uid(), name: 'Sortir', cols: 4, cells: ['vouloir', 'aller', 'maison', 'école', 'parc', 'voiture', 'ami', 'ballon', 'où ?', 'quand ?', 'qui ?', 'quoi ?'].map(find) },
  ];
  const sequences = [
    { id: uid(), name: 'Se brosser les dents', steps: teeth.map(p => p.id) },
    { id: uid(), name: 'Se laver les mains', steps: hands.map(p => p.id) },
    { id: uid(), name: "S'habiller", steps: dress.map(p => p.id) },
  ];
  const buttons = [
    { id: uid(), label: 'Bonjour !', emoji: '👋', color: PAD_COLORS[0], action: { type: 'speak', text: 'Bonjour !' } },
    { id: uid(), label: "J'ai besoin d'aide", emoji: '🆘', color: PAD_COLORS[3], action: { type: 'speak', text: "J'ai besoin d'aide, s'il te plaît." } },
    { id: uid(), label: 'Pause', emoji: '⏸️', color: PAD_COLORS[6], action: { type: 'speak', text: "J'ai besoin d'une pause." } },
    { id: uid(), label: 'Brossage des dents', pictoId: teeth[2].id, color: PAD_COLORS[1], action: { type: 'sequence', sequenceId: sequences[0].id } },
    { id: uid(), label: 'Mes émotions', emoji: '😊', color: PAD_COLORS[4], action: { type: 'board', boardId: boards[1].id } },
  ];
  return { pictos, boards, sequences, buttons, sounds: [] };
}

async function loadAll() {
  for (const s of STORES) data[s] = (await db.all(s)).sort((a, b) => (a.created || 0) - (b.created || 0));
  if (!data.pictos.length && !data.boards.length && !localStorage.getItem('caa:seeded')) {
    const seed = seedData();
    for (const s of STORES) for (const obj of seed[s]) await put(s, obj);
    localStorage.setItem('caa:seeded', '1');
  }
}

/* =========================================================
   Images et sons
   ========================================================= */
const blobUrls = new WeakMap();
function urlFor(blob) {
  if (!(blob instanceof Blob)) return '';
  let u = blobUrls.get(blob);
  if (!u) { u = URL.createObjectURL(blob); blobUrls.set(blob, u); }
  return u;
}
function picHTML(p, extra = '') {
  if (!p) return `<span class="pic" ${extra}><span class="emo">❔</span></span>`;
  if (p.image instanceof Blob) return `<span class="pic" ${extra}><img src="${urlFor(p.image)}" alt="" draggable="false"></span>`;
  if (p.imageUrl) return `<span class="pic" ${extra}><img src="${esc(p.imageUrl)}" alt="" draggable="false"></span>`;
  return `<span class="pic" ${extra}><span class="emo">${esc(p.emoji || '❔')}</span></span>`;
}

/* Redimensionne une photo pour ne pas alourdir la base (512 px max). */
async function resizeImage(file, max = 512) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
    const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement('canvas');
    c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height);
    ctx.drawImage(img, 0, 0, c.width, c.height);
    return await new Promise(res => c.toBlob(res, 'image/jpeg', 0.85));
  } finally { URL.revokeObjectURL(url); }
}

/* ---------- ARASAAC : banque de pictogrammes libre (CC BY-NC-SA) ---------- */
const ARASAAC_API = ['https://api.arasaac.org/v1/pictograms/fr/search/', 'https://api.arasaac.org/api/pictograms/fr/search/'];
const arasaacImg = id => `https://static.arasaac.org/pictograms/${id}/${id}_300.png`;
async function arasaacSearch(q) {
  let lastErr;
  for (const base of ARASAAC_API) {
    try {
      const r = await fetch(base + encodeURIComponent(q.trim().toLowerCase()));
      if (r.status === 404) return [];
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const list = await r.json();
      return list.slice(0, 40).map(p => {
        const keywords = (p.keywords || []).map(k => k.keyword).filter(Boolean);
        return { id: p._id, label: keywords[0] || q, keywords };
      });
    } catch (e) { lastErr = e; }
  }
  throw lastErr;
}
/* Meilleur résultat : un mot-clé identique au mot cherché, sinon le premier. */
function arasaacBest(results, q) {
  const nq = norm(q);
  return results.find(r => r.keywords.some(k => norm(k) === nq)) || results[0] || null;
}
/* On garde une copie de l'image dans la base pour l'usage hors connexion. */
async function arasaacFetch(id) {
  try {
    const r = await fetch(arasaacImg(id));
    if (!r.ok) throw new Error();
    return { image: await r.blob(), imageUrl: '' };
  } catch (e) {
    return { image: null, imageUrl: arasaacImg(id) };
  }
}

/* Texte du retour : le message et le contexte utile pour reproduire un problème. */
function feedbackText(f) {
  const ua = navigator.userAgent;
  const device = /iPad|Macintosh.*Mobile|Macintosh.*Touch/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1) ? 'iPad'
    : /iPhone/.test(ua) ? 'iPhone' : /Android/.test(ua) ? (/Mobile/.test(ua) ? 'Téléphone Android' : 'Tablette Android')
    : /Windows/.test(ua) ? 'Ordinateur Windows' : /Macintosh/.test(ua) ? 'Mac' : 'Autre appareil';
  const browser = /Edg\//.test(ua) ? 'Edge' : /Firefox\//.test(ua) ? 'Firefox' : /CriOS|Chrome\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : 'autre navigateur';
  return [
    `Type : ${f.type ? FB_TYPES[f.type].replace(/^\S+ /, '') : 'non précisé'}`,
    `Personne : ${f.role ? FB_ROLES[f.role] : 'non précisé'}`,
    `Écran : ${f.screen}`,
    '',
    f.text.trim(),
    '',
    '—',
    `Mes pictos ${APP_VERSION} · ${device}, ${browser} · écran ${window.innerWidth}×${window.innerHeight}`,
    `${data.boards.length} tableaux, ${data.sequences.length} séquences, ${data.buttons.length} boutons, ${data.pictos.length} pictogrammes, ${data.sounds.length} sons`,
  ].join('\n');
}

/* Remplace les émojis par des pictogrammes ARASAAC.
   all = false : seulement les pictogrammes de départ jamais essayés (au lancement, en arrière-plan).
   all = true  : tous les pictogrammes qui n'ont qu'un émoji (bouton dans les réglages).
   L'émoji est gardé : « Revenir aux émojis » peut annuler. */
async function arasaacConvert(all = false) {
  if (ui.conv) return;
  const todo = data.pictos.filter(p => p.emoji && !p.image && !p.imageUrl && (all || (p.seed && !p.arasaacTried)));
  if (!todo.length) { if (all) toast('Tous les pictogrammes ont déjà une image'); return; }
  ui.conv = { done: 0, total: todo.length, found: 0 };
  render();
  let offline = false, last = 0;
  const queue = [...todo];
  const worker = async () => {
    while (queue.length && !offline) {
      const p = queue.shift();
      try {
        // mot de départ : image vérifiée ; sinon : recherche du mot dans ARASAAC
        let id = ARASAAC_IDS[p.label];
        if (!id) { const best = arasaacBest(await arasaacSearch(p.aq || p.label), p.aq || p.label); id = best && best.id; }
        if (id) {
          const img = await arasaacFetch(id);
          if (!img.image) throw new Error('image non téléchargée'); // pas d'Internet : on réessaiera au prochain lancement
          Object.assign(p, img, { arasaacId: id, auto: true });
          ui.conv.found++;
        }
        p.arasaacTried = true;
        await put('pictos', p);
      } catch (e) { offline = true; }
      ui.conv.done++;
      if (Date.now() - last > 400) { last = Date.now(); render(); }
    }
  };
  await Promise.all([worker(), worker(), worker(), worker()]);
  const { found, total } = ui.conv;
  ui.conv = null;
  render();
  if (offline && !found) { if (all) toast('ARASAAC ne répond pas : vérifie la connexion Internet'); }
  else toast(`${found} pictogramme${found > 1 ? 's' : ''} ARASAAC ajouté${found > 1 ? 's' : ''}${found < total && !offline ? ` (${total - found} sans résultat, émoji gardé)` : ''}`);
}
const convBanner = () => ui.conv
  ? `<div class="card" style="margin-bottom:12px;display:flex;gap:12px;align-items:center" role="status">
      <span aria-hidden="true">⏳</span><span class="grow">Téléchargement des pictogrammes ARASAAC… ${ui.conv.done} / ${ui.conv.total}</span></div>` : '';

/* ---------- Lecture : voix de synthèse et sons enregistrés ---------- */
let currentAudio = null;
let playToken = 0;
function stopAll() {
  playToken++;
  if (currentAudio) { currentAudio.pause(); currentAudio = null; }
  if ('speechSynthesis' in window) speechSynthesis.cancel();
  $$('.pad.playing').forEach(el => el.classList.remove('playing'));
}
function frVoice() {
  if (!('speechSynthesis' in window)) return null;
  const voices = speechSynthesis.getVoices();
  return voices.find(v => v.voiceURI === settings.voiceURI) || voices.find(v => /^fr[-_]FR/i.test(v.lang)) || voices.find(v => /^fr/i.test(v.lang)) || null;
}
function speak(text) {
  return new Promise(resolve => {
    if (!text || !('speechSynthesis' in window)) return resolve();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'fr-FR'; u.rate = settings.rate; u.pitch = settings.pitch;
    const v = frVoice(); if (v) u.voice = v;
    let done = false;
    const end = () => { if (!done) { done = true; resolve(); } };
    u.onend = end; u.onerror = end;
    setTimeout(end, 1500 + text.length * 140 / settings.rate); // certains navigateurs n'envoient pas « onend »
    speechSynthesis.speak(u);
  });
}
function playBlob(blob) {
  return new Promise(resolve => {
    if (!(blob instanceof Blob)) return resolve();
    const a = new Audio(urlFor(blob));
    currentAudio = a;
    a.onended = a.onerror = () => { if (currentAudio === a) currentAudio = null; resolve(); };
    a.play().catch(() => resolve());
  });
}
function playSound(id) { const s = get('sounds', id); return s ? playBlob(s.blob) : Promise.resolve(); }
const sayText = p => (p.say || p.label || '').trim();
function voicePicto(p) { return p.soundId && get('sounds', p.soundId) ? playSound(p.soundId) : speak(sayText(p)); }
async function playPictos(list) {
  stopAll();
  const token = playToken;
  for (const p of list) {
    if (token !== playToken) return;
    await voicePicto(p);
  }
}
const playOne = p => { stopAll(); return voicePicto(p); };

/* =========================================================
   État de l'interface
   ========================================================= */
const ui = {
  fb: null,        // brouillon du formulaire « Donner mon avis »
  conv: null,      // conversion ARASAAC en cours : { done, total, found }
  tab: 'parler',
  boardId: null,
  editBoard: false,
  editPads: false,
  sentence: [],
  libTab: 'pictos',
  libQuery: '',
  libCat: '',
  layers: [],      // feuilles empilées : ['picto-edit', 'picker', ...]
  pictoDraft: null,
  picker: null,
  boardDraft: null,
  cellMenu: null,
  seqDraft: null,
  btnDraft: null,
  soundPick: null,
  rec: null,
  pin: null,
  confirm: null,
  run: null,
};

/* ---------- Version bêta et retours des testeurs ---------- */
const APP_VERSION = '0.3 bêta';
/* Adresse e-mail qui reçoit les retours (laisser vide : on partage ou on copie le message). */
const FEEDBACK_EMAIL = '';
/* Nouveautés, la plus récente en premier. Ajouter une ligne à chaque mise en ligne. */
const CHANGELOG = [
  { v: '0.3 bêta', date: '18/12/2026', items: ['Mention « bêta » et formulaire « Donner mon avis »', 'Liste des nouveautés'] },
  { v: '0.2 bêta', date: '17/12/2026', items: ['Pictogrammes ARASAAC pour les tableaux de départ', 'Le dernier tableau utilisé est rouvert', 'Les mots ne sont plus coupés sous les images'] },
  { v: '0.1 bêta', date: '17/12/2026', items: ['Tableaux, barre de phrase, séquences, boutons programmables, sons enregistrés, mode enfant, sauvegarde'] },
];
const FB_TYPES = { bug: '🐞 Un problème', idee: '💡 Une idée', bravo: '👍 Ce qui marche bien' };
const FB_ROLES = { parent: 'Parent', pro: 'Professionnel', autre: 'Autre' };

const TABS = [
  { id: 'parler', label: 'Parler', icon: '💬' },
  { id: 'sequences', label: 'Séquences', icon: '📋' },
  { id: 'boutons', label: 'Boutons', icon: '🔘' },
  { id: 'biblio', label: 'Bibliothèque', icon: '🗂️', parent: true },
  { id: 'reglages', label: 'Réglages', icon: '⚙️', parent: true },
];

function toast(msg) {
  const t = $('#toast');
  t.textContent = msg; t.classList.add('show');
  clearTimeout(toast.timer); toast.timer = setTimeout(() => t.classList.remove('show'), 2600);
}

const currentBoard = () => get('boards', ui.boardId) || get('boards', settings.lastBoard) || data.boards[0] || null;
function selectBoard(id) { ui.boardId = id; settings.lastBoard = id; saveSettings(); }

/* =========================================================
   Affichage
   ========================================================= */
function render() {
  const tabDef = TABS.find(t => t.id === ui.tab);
  if (!settings.parent && tabDef && tabDef.parent) ui.tab = 'parler';
  if (!settings.parent) { ui.editBoard = false; ui.editPads = false; }
  document.body.classList.toggle('no-labels', !settings.labels);
  $('#top').innerHTML = renderTop();
  $('#view').innerHTML = VIEWS[ui.tab]();
  $('#tabbar').innerHTML = TABS.filter(t => settings.parent || !t.parent).map(t => `
    <button class="tab" data-action="goto" data-tab="${t.id}" ${ui.tab === t.id ? 'aria-current="page"' : ''}>
      <span class="ti" aria-hidden="true">${t.icon}</span>${t.label}
    </button>`).join('');
}

function renderTop() {
  const title = { parler: 'Parler', sequences: 'Séquences', boutons: 'Mes boutons', biblio: 'Bibliothèque', reglages: 'Réglages' }[ui.tab];
  const lock = settings.parent
    ? `<span class="mode-pill">Mode parent</span>
       <button class="lock-btn" data-action="lock" title="Passer en mode enfant : rien ne peut être modifié">🔒 Mode enfant</button>`
    : `<button class="lock-btn" data-hold="unlock" aria-label="Mode parent : maintenir appuyé 2 secondes"><span class="ring"></span>🔓<span class="muted" style="font-size:12px">Maintenir</span></button>`;
  const beta = settings.parent ? `<button class="beta-pill" data-action="about" title="Nouveautés et avis">Bêta ${APP_VERSION.split(' ')[0]}</button>` : '';
  return `<h1>${title}</h1>${beta}${lock}`;
}

const VIEWS = {
  /* ---------- Parler : tableau + barre de phrase ---------- */
  parler() {
    const board = currentBoard();
    let html = settings.parent ? convBanner() : '';
    if (data.boards.length > 1 || settings.parent) {
      html += `<div class="chips" role="tablist">${data.boards.map(b => `
        <button class="chip" data-action="board" data-id="${b.id}" aria-pressed="${board && b.id === board.id}">${esc(b.name)}</button>`).join('')}
        ${settings.parent ? `<button class="chip" data-action="board-new">＋ Nouveau tableau</button>` : ''}</div>`;
    }
    if (settings.sentenceBar && !ui.editBoard) {
      const items = ui.sentence.map(id => get('pictos', id)).filter(Boolean);
      html += `<div class="sentence" aria-label="Ma phrase">
        <div class="sentence-items">${items.length ? items.map((p, i) => `
          <button class="s-item" data-action="sentence-replay" data-i="${i}">${picHTML(p)}${esc(p.label)}</button>`).join('')
          : '<span class="muted">Touche les images pour faire une phrase</span>'}</div>
        <button class="icon-btn" data-action="sentence-play" aria-label="Lire la phrase" ${items.length ? '' : 'disabled'}>🔊</button>
        <button class="icon-btn" data-action="sentence-back" aria-label="Effacer le dernier" ${items.length ? '' : 'disabled'}>⌫</button>
        <button class="icon-btn" data-action="sentence-clear" aria-label="Tout effacer" ${items.length ? '' : 'disabled'}>✕</button>
      </div>`;
    }
    if (!board) {
      return html + `<div class="empty"><div class="big">🔲</div><p>Aucun tableau pour l'instant.</p>
        ${settings.parent ? '<button class="btn primary" data-action="board-new">Créer un tableau</button>' : ''}</div>`;
    }
    const cells = board.cells.map((id, i) => ({ p: get('pictos', id), i })).filter(c => c.p);
    html += `<div class="board" style="--cols:${board.cols || 4}">${cells.map(({ p, i }) => `
      <button class="cell ${ui.editBoard ? 'editing' : ''}" style="--cat:${catColor(p.cat)}"
        data-action="${ui.editBoard ? 'cell-menu' : 'tap-picto'}" data-id="${p.id}" data-i="${i}">
        ${picHTML(p)}<span class="lbl">${esc(p.label)}</span>${p.soundId ? '<span class="tag" aria-hidden="true">🎙️</span>' : ''}
      </button>`).join('')}
      ${ui.editBoard ? `<button class="cell add" data-action="cell-add"><span class="plus">＋</span>Ajouter</button>` : ''}
    </div>`;
    if (!cells.length && !ui.editBoard) html += `<div class="empty"><p>Ce tableau est vide.</p></div>`;
    if (settings.parent) {
      html += `<div class="toolbar">
        <button class="btn ${ui.editBoard ? 'primary' : ''}" data-action="board-edit">${ui.editBoard ? '✓ Terminer' : '✏️ Modifier ce tableau'}</button>
        <button class="btn" data-action="board-settings">⚙️ Nom et colonnes</button>
      </div>`;
      if (ui.editBoard) html += `<p class="muted">Touche une case pour la déplacer, la modifier ou la retirer.</p>`;
    }
    return html;
  },

  /* ---------- Séquences ---------- */
  sequences() {
    let html = '';
    if (settings.parent) html += `<div class="row end" style="margin-bottom:12px"><button class="btn primary" data-action="seq-new">＋ Nouvelle séquence</button></div>`;
    if (!data.sequences.length) return html + `<div class="empty"><div class="big">📋</div><p>Aucune séquence. Une séquence montre les étapes d'une activité, une image à la fois.</p></div>`;
    html += `<div class="seq-list">${[...data.sequences].sort(byName).map(s => {
      const steps = s.steps.map(id => get('pictos', id)).filter(Boolean);
      return `<div class="card seq-card">
        <h3>${esc(s.name)}</h3>
        <div class="strip">${steps.slice(0, 5).map(p => picHTML(p)).join('')}${steps.length > 5 ? `<span class="more">+${steps.length - 5}</span>` : ''}</div>
        <div class="row">
          <button class="btn primary grow" data-action="seq-run" data-id="${s.id}" ${steps.length ? '' : 'disabled'}>▶ Commencer</button>
          <button class="icon-btn" data-action="seq-read" data-id="${s.id}" aria-label="Tout écouter">🔊</button>
          ${settings.parent ? `<button class="icon-btn" data-action="seq-edit" data-id="${s.id}" aria-label="Modifier">✏️</button>` : ''}
        </div>
        <p class="muted" style="margin:8px 0 0">${steps.length} étape${steps.length > 1 ? 's' : ''}</p>
      </div>`;
    }).join('')}</div>`;
    return html;
  },

  /* ---------- Boutons programmables ---------- */
  boutons() {
    let html = '';
    if (settings.parent) {
      html += `<div class="row end" style="margin-bottom:12px">
        <button class="btn ${ui.editPads ? 'primary' : ''}" data-action="pads-edit">${ui.editPads ? '✓ Terminer' : '✏️ Modifier les boutons'}</button>
      </div>`;
      if (ui.editPads) html += `<p class="muted">Touche un bouton pour changer son image, sa couleur ou son action.</p>`;
    }
    if (!data.buttons.length && !ui.editPads) return html + `<div class="empty"><div class="big">🔘</div><p>Aucun bouton.${settings.parent ? ' Touche « Modifier les boutons » pour en créer.' : ''}</p></div>`;
    html += `<div class="pads">${data.buttons.map(b => {
      const p = b.pictoId && get('pictos', b.pictoId);
      const visual = p ? picHTML(p) : b.emoji ? `<span class="pic"><span class="emo">${esc(b.emoji)}</span></span>` : '';
      const kind = (ACTION_TYPES[b.action && b.action.type] || {}).icon || '';
      return `<button class="pad" style="--pad:${esc(b.color || PAD_COLORS[0])}" data-action="${ui.editPads ? 'pad-edit' : 'pad'}" data-id="${b.id}">
        ${visual}<span>${esc(b.label)}</span><span class="kind" aria-hidden="true">${ui.editPads ? '✏️' : kind}</span></button>`;
    }).join('')}
    ${ui.editPads ? `<button class="pad add" data-action="pad-new"><span style="font-size:40px">＋</span>Nouveau bouton</button>` : ''}</div>`;
    return html;
  },

  /* ---------- Bibliothèque : pictogrammes et sons ---------- */
  biblio() {
    let html = `<div class="segmented" role="tablist">
      <button data-action="lib-tab" data-v="pictos" aria-pressed="${ui.libTab === 'pictos'}">Pictogrammes (${data.pictos.length})</button>
      <button data-action="lib-tab" data-v="sons" aria-pressed="${ui.libTab === 'sons'}">Sons (${data.sounds.length})</button>
    </div>`;
    html += convBanner();
    if (ui.libTab === 'sons') {
      html += `<div class="row" style="margin-bottom:12px">
        <button class="btn primary" data-action="rec-open">🎙️ Enregistrer</button>
        <label class="btn">📁 Importer un mp3<input type="file" accept="audio/*,.mp3,.m4a,.wav,.ogg" data-file="sound-import" hidden multiple></label>
      </div>`;
      if (!data.sounds.length) return html + `<div class="empty"><div class="big">🎵</div><p>Enregistre ta voix ou importe des fichiers mp3. Tu pourras ensuite les mettre sur un pictogramme ou un bouton.</p></div>`;
      html += `<div class="card">${[...data.sounds].sort(byName).map(s => `
        <div class="sound-row">
          <button class="icon-btn small" data-action="sound-play" data-id="${s.id}" aria-label="Écouter">▶</button>
          <span class="name">${esc(s.name)}</span>
          <span class="muted">${s.duration ? mmss(s.duration) : ''}</span>
          <button class="icon-btn small" data-action="sound-rename" data-id="${s.id}" aria-label="Renommer">✏️</button>
          <button class="icon-btn small" data-action="sound-delete" data-id="${s.id}" aria-label="Supprimer">🗑️</button>
        </div>`).join('')}</div>`;
      return html;
    }
    html += `<div class="row" style="margin-bottom:10px">
      <input class="search grow" type="search" placeholder="Chercher un pictogramme…" value="${esc(ui.libQuery)}" data-input="lib-query" aria-label="Chercher">
      <button class="btn primary" data-action="picto-new">＋ Nouveau</button>
    </div>
    ${catChips(ui.libCat, 'lib-cat')}
    <div class="lib-grid" id="lib-results">${libResults()}</div>`;
    return html;
  },

  /* ---------- Réglages ---------- */
  reglages() {
    const voices = 'speechSynthesis' in window ? speechSynthesis.getVoices().filter(v => /^fr/i.test(v.lang)) : [];
    const sw = (key, label, hint = '') => `<label class="switch"><span>${label}${hint ? `<br><span class="muted">${hint}</span>` : ''}</span>
      <input type="checkbox" data-setting="${key}" ${settings[key] ? 'checked' : ''}></label>`;
    return `
    <h2 class="section-title">Voix</h2>
    <div class="card">
      <label class="field"><span>Voix française</span>
        <select class="input" data-setting="voiceURI">
          <option value="">Automatique</option>
          ${voices.map(v => `<option value="${esc(v.voiceURI)}" ${v.voiceURI === settings.voiceURI ? 'selected' : ''}>${esc(v.name)}</option>`).join('')}
        </select>
        ${voices.length ? '' : '<span class="muted">Aucune voix française trouvée sur cet appareil. Les sons enregistrés fonctionnent toujours.</span>'}
      </label>
      <label class="field"><span>Vitesse : <b id="rate-val">${settings.rate.toFixed(1)}</b></span>
        <input type="range" min="0.5" max="1.5" step="0.1" value="${settings.rate}" data-setting="rate"></label>
      <label class="field"><span>Hauteur : <b id="pitch-val">${settings.pitch.toFixed(1)}</b></span>
        <input type="range" min="0.5" max="1.8" step="0.1" value="${settings.pitch}" data-setting="pitch"></label>
      <button class="btn" data-action="voice-test">🔊 Essayer la voix</button>
    </div>

    <h2 class="section-title">Affichage</h2>
    <div class="card">
      ${sw('speakOnTap', 'Lire le mot à chaque appui')}
      ${sw('sentenceBar', 'Barre de phrase', 'Les images touchées s’ajoutent pour former une phrase.')}
      ${sw('labels', 'Mots sous les images')}
      ${sw('autoSpeakSteps', 'Lire chaque étape des séquences')}
    </div>

    <h2 class="section-title">Pictogrammes ARASAAC</h2>
    <div class="card">
      <p class="muted" style="margin-top:0">Cherche sur ARASAAC une image pour chaque pictogramme qui n'a qu'un émoji (Internet nécessaire). Les images sont gardées sur l'appareil. Vérifie ensuite le résultat : touche une image dans la Bibliothèque pour la changer.</p>
      <div class="row">
        <button class="btn" data-action="arasaac-all" ${ui.conv ? 'disabled' : ''}>🔎 Remplacer les émojis par ARASAAC</button>
        ${data.pictos.some(p => p.auto && p.emoji) ? '<button class="btn" data-action="arasaac-undo">Revenir aux émojis</button>' : ''}
      </div>
    </div>

    <h2 class="section-title">Mode enfant</h2>
    <div class="card">
      <p class="muted" style="margin-top:0">En mode enfant, rien ne peut être modifié ni supprimé. Pour revenir en mode parent, il faut maintenir le cadenas appuyé 2 secondes${settings.pin ? ', puis taper le code' : ''}.</p>
      <div class="row">
        <button class="btn" data-action="pin-set">${settings.pin ? '🔢 Changer le code' : '🔢 Ajouter un code parent'}</button>
        ${settings.pin ? '<button class="btn danger" data-action="pin-clear">Retirer le code</button>' : ''}
      </div>
    </div>

    <h2 class="section-title">Sauvegarde</h2>
    <div class="card">
      <p class="muted" style="margin-top:0">Tout est enregistré sur cet appareil seulement. Exporte une sauvegarde pour la garder ou l'ouvrir sur une autre tablette (images et sons compris).</p>
      <div class="row">
        <button class="btn" data-action="export">⬇️ Exporter</button>
        <label class="btn">⬆️ Importer<input type="file" accept="application/json,.json" data-file="backup-import" hidden></label>
        <button class="btn danger" data-action="reset">Tout effacer</button>
      </div>
    </div>

    <h2 class="section-title">Version bêta</h2>
    <div class="card">
      <p class="muted" style="margin-top:0">Version ${esc(APP_VERSION)}. L'application est en test : vos retours servent à l'améliorer.</p>
      <div class="row">
        <button class="btn primary" data-action="feedback">💬 Donner mon avis</button>
        <button class="btn" data-action="about">📰 Nouveautés</button>
      </div>
    </div>

    <h2 class="section-title">À propos</h2>
    <div class="card credits">
      <p style="margin-top:0">Images de départ : émojis du système. Les pictogrammes ARASAAC importés sont l'œuvre de Sergio Palao, origine <a href="https://arasaac.org" target="_blank" rel="noopener">ARASAAC</a>, licence CC BY-NC-SA, propriété du Gouvernement d'Aragon (Espagne). Usage non commercial.</p>
      <p style="margin-bottom:0">Couleurs des cases : code de Fitzgerald adapté. ${Object.values(CATS).map(c => `<span style="color:${c.color}">●</span> ${c.label}`).join(' · ')}</p>
    </div>`;
  },
};

function catChips(active, action) {
  return `<div class="chips">
    <button class="chip" data-action="${action}" data-v="" aria-pressed="${!active}">Toutes</button>
    ${Object.entries(CATS).map(([k, c]) => `<button class="chip" style="--c:${c.color}" data-action="${action}" data-v="${k}" aria-pressed="${active === k}"><span class="dot"></span>${c.label}</button>`).join('')}
  </div>`;
}
const norm = s => (s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
function filterPictos(q, cat) {
  const nq = norm(q);
  return [...data.pictos].sort(byName).filter(p => (!cat || p.cat === cat) && (!nq || norm(p.label).includes(nq) || norm(p.say).includes(nq)));
}
function libResults() {
  const list = filterPictos(ui.libQuery, ui.libCat);
  if (!list.length) return `<p class="muted">Aucun pictogramme.</p>`;
  return list.map(p => `<button class="cell" style="--cat:${catColor(p.cat)}" data-action="picto-edit" data-id="${p.id}">
    ${picHTML(p)}<span class="lbl">${esc(p.label)}</span>${p.soundId ? '<span class="tag">🎙️</span>' : ''}</button>`).join('');
}

/* =========================================================
   Feuilles empilées (éditeurs, sélecteurs)
   ========================================================= */
function pushLayer(kind) { ui.layers.push(kind); renderLayers(); }
function popLayer() {
  const kind = ui.layers.pop();
  if (kind === 'sound-rec') stopRecording(true);
  renderLayers();
}
function closeLayer(kind) { const i = ui.layers.lastIndexOf(kind); if (i >= 0) { ui.layers.splice(i, 1); renderLayers(); } }
function renderLayers() {
  $('#layers').innerHTML = ui.layers.map((k, i) => `
    <div class="layer" data-layer="${i}" ${i < ui.layers.length - 1 ? 'aria-hidden="true"' : ''}>
      <div class="sheet" role="dialog" aria-modal="true">${LAYERS[k]()}</div>
    </div>`).join('');
  const top = $('#layers .layer:last-child .sheet');
  if (top) { const f = top.querySelector('[autofocus]'); if (f) f.focus({ preventScroll: true }); }
}
function refreshTopLayer() {
  const top = $('#layers .layer:last-child .sheet');
  if (top) { const st = top.scrollTop; top.innerHTML = LAYERS[ui.layers[ui.layers.length - 1]](); top.scrollTop = st; }
}
const head = title => `<div class="sheet-head"><h2>${title}</h2><button class="icon-btn small" data-action="layer-close" aria-label="Fermer">✕</button></div>`;

function soundField(soundId, target) {
  const s = soundId && get('sounds', soundId);
  return `<div class="sound-field">
    ${s ? `<button class="icon-btn small" data-action="sound-play" data-id="${s.id}" aria-label="Écouter">▶</button>` : '<span aria-hidden="true">🔇</span>'}
    <span class="name">${s ? esc(s.name) : '<span class="muted">Aucun son</span>'}</span>
    <button class="btn small" data-action="sound-pick" data-target="${target}">${s ? 'Changer' : 'Choisir ou enregistrer'}</button>
    ${s ? `<button class="icon-btn small" data-action="sound-unset" data-target="${target}" aria-label="Retirer le son">✕</button>` : ''}
  </div>`;
}

const LAYERS = {
  /* ---------- Créer / modifier un pictogramme ---------- */
  'picto-edit'() {
    const d = ui.pictoDraft;
    return `${head(d.isNew ? 'Nouveau pictogramme' : 'Modifier le pictogramme')}
    <div class="preview" style="--cat:${catColor(d.cat)}">${picHTML(d)}</div>
    <div class="row" style="justify-content:center;margin-bottom:16px">
      <label class="btn small">📷 Photo<input type="file" accept="image/*" data-file="picto-photo" hidden></label>
      <button class="btn small" data-action="picto-src" data-v="arasaac" aria-pressed="${d.src === 'arasaac'}">🔎 ARASAAC</button>
      <button class="btn small" data-action="picto-src" data-v="emoji" aria-pressed="${d.src === 'emoji'}">😊 Émoji</button>
    </div>
    ${d.src === 'emoji' ? `<label class="field"><span>Émoji</span>
      <input class="input" data-bind="pictoDraft.emoji" data-live="preview" value="${esc(d.emoji || '')}" placeholder="Ex. 🍎" maxlength="12"></label>` : ''}
    ${d.src === 'arasaac' ? `<div class="field"><span>Chercher dans la banque ARASAAC (Internet)</span>
      <div class="row"><input class="input grow" type="search" data-bind="pictoDraft.aq" value="${esc(d.aq || d.label || '')}" placeholder="Ex. manger" data-enter="arasaac-search">
      <button class="btn" data-action="arasaac-search">Chercher</button></div>
      <div class="results" id="arasaac-results">${d.aStatus || ''}</div></div>` : ''}
    <label class="field"><span>Mot affiché</span>
      <input class="input" data-bind="pictoDraft.label" value="${esc(d.label)}" placeholder="Ex. manger" ${d.isNew && d.src !== 'arasaac' ? 'autofocus' : ''}></label>
    <label class="field"><span>Ce que dit la voix <span class="muted">(si différent)</span></span>
      <input class="input" data-bind="pictoDraft.say" value="${esc(d.say || '')}" placeholder="Ex. je veux manger"></label>
    <div class="field"><span>Catégorie (couleur de la case)</span>
      <div class="chips" style="flex-wrap:wrap">${Object.entries(CATS).map(([k, c]) => `
        <button class="chip" style="--c:${c.color}" data-action="picto-cat" data-v="${k}" aria-pressed="${d.cat === k}"><span class="dot"></span>${c.label}</button>`).join('')}</div></div>
    <div class="field"><span>Son enregistré <span class="muted">(remplace la voix de synthèse)</span></span>${soundField(d.soundId, 'picto')}</div>
    <div class="sheet-foot">
      ${d.isNew ? '' : '<button class="btn danger" data-action="picto-delete">Supprimer</button>'}
      <button class="btn" data-action="picto-test">🔊 Écouter</button>
      <button class="btn primary" data-action="picto-save">Enregistrer</button>
    </div>`;
  },

  /* ---------- Choisir un pictogramme dans la bibliothèque ---------- */
  picker() {
    const pk = ui.picker;
    return `${head(pk.title || 'Choisir un pictogramme')}
    <div class="row" style="margin-bottom:10px">
      <input class="search grow" type="search" placeholder="Chercher…" value="${esc(pk.q)}" data-input="picker-q" autofocus>
      <button class="btn primary" data-action="picker-new">＋ Créer</button>
    </div>
    ${catChips(pk.cat, 'picker-cat')}
    <div class="lib-grid" id="picker-results">${pickerResults()}</div>`;
  },

  /* ---------- Menu d'une case de tableau ---------- */
  'cell-menu'() {
    const { boardId, i } = ui.cellMenu;
    const b = get('boards', boardId), p = get('pictos', b.cells[i]);
    return `${head(esc(p ? p.label : 'Case'))}
    <div class="preview" style="--cat:${catColor(p && p.cat)}">${picHTML(p)}</div>
    <div class="row" style="justify-content:center;margin-bottom:10px">
      <button class="btn" data-action="cell-move" data-v="-1" ${i === 0 ? 'disabled' : ''}>← Avant</button>
      <button class="btn" data-action="cell-move" data-v="1" ${i === b.cells.length - 1 ? 'disabled' : ''}>Après →</button>
    </div>
    <div style="display:grid;gap:10px">
      <button class="btn block" data-action="cell-replace">🔁 Remplacer par un autre</button>
      <button class="btn block" data-action="cell-edit-picto">✏️ Modifier le pictogramme (image, son…)</button>
      <button class="btn block danger" data-action="cell-remove">Retirer de ce tableau</button>
    </div>`;
  },

  /* ---------- Réglages d'un tableau ---------- */
  'board-settings'() {
    const d = ui.boardDraft;
    return `${head(d.isNew ? 'Nouveau tableau' : 'Réglages du tableau')}
    <label class="field"><span>Nom</span><input class="input" data-bind="boardDraft.name" value="${esc(d.name)}" placeholder="Ex. Le goûter" autofocus></label>
    <label class="field"><span>Colonnes : <b id="cols-val">${d.cols}</b> <span class="muted">(moins de colonnes = images plus grandes)</span></span>
      <input type="range" min="1" max="8" step="1" value="${d.cols}" data-bind="boardDraft.cols" data-num="1" data-live="cols"></label>
    <div class="sheet-foot">
      ${d.isNew ? '' : '<button class="btn danger" data-action="board-delete">Supprimer</button>'}
      <button class="btn primary" data-action="board-save">Enregistrer</button>
    </div>`;
  },

  /* ---------- Créer / modifier une séquence ---------- */
  'seq-edit'() {
    const d = ui.seqDraft;
    return `${head(d.isNew ? 'Nouvelle séquence' : 'Modifier la séquence')}
    <label class="field"><span>Nom</span><input class="input" data-bind="seqDraft.name" value="${esc(d.name)}" placeholder="Ex. Aller au bain" ${d.isNew ? 'autofocus' : ''}></label>
    <div class="field"><span>Étapes, dans l'ordre</span>
      <div class="card" style="padding:4px 12px">${d.steps.length ? d.steps.map((id, i) => {
        const p = get('pictos', id);
        return `<div class="step-row"><span class="num">${i + 1}</span>${picHTML(p)}<span class="name">${esc(p ? p.label : '?')}</span>
          <button class="icon-btn small" data-action="step-move" data-i="${i}" data-v="-1" aria-label="Monter" ${i === 0 ? 'disabled' : ''}>↑</button>
          <button class="icon-btn small" data-action="step-move" data-i="${i}" data-v="1" aria-label="Descendre" ${i === d.steps.length - 1 ? 'disabled' : ''}>↓</button>
          <button class="icon-btn small" data-action="step-remove" data-i="${i}" aria-label="Retirer">✕</button></div>`;
      }).join('') : '<p class="muted">Aucune étape pour l’instant.</p>'}</div>
      <button class="btn block" data-action="step-add">＋ Ajouter une étape</button>
    </div>
    <div class="sheet-foot">
      ${d.isNew ? '' : '<button class="btn danger" data-action="seq-delete">Supprimer</button>'}
      <button class="btn primary" data-action="seq-save">Enregistrer</button>
    </div>`;
  },

  /* ---------- Créer / modifier un bouton programmable ---------- */
  'btn-edit'() {
    const d = ui.btnDraft, a = d.action;
    const p = d.pictoId && get('pictos', d.pictoId);
    const visual = p ? picHTML(p) : `<span class="pic"><span class="emo">${esc(d.emoji || '🔘')}</span></span>`;
    let cfg = '';
    if (a.type === 'sound') cfg = `<div class="field"><span>Son à jouer</span>${soundField(a.soundId, 'button')}</div>`;
    if (a.type === 'speak') cfg = `<label class="field"><span>Phrase à dire</span><textarea class="input" data-bind="btnDraft.action.text" placeholder="Ex. Je voudrais aller jouer dehors">${esc(a.text || '')}</textarea></label>`;
    if (a.type === 'sequence') cfg = `<label class="field"><span>Séquence</span><select class="input" data-bind="btnDraft.action.sequenceId">
      <option value="">Choisir…</option>${data.sequences.map(s => `<option value="${s.id}" ${s.id === a.sequenceId ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}</select></label>`;
    if (a.type === 'board') cfg = `<label class="field"><span>Tableau</span><select class="input" data-bind="btnDraft.action.boardId">
      <option value="">Choisir…</option>${data.boards.map(b => `<option value="${b.id}" ${b.id === a.boardId ? 'selected' : ''}>${esc(b.name)}</option>`).join('')}</select></label>`;
    return `${head(d.isNew ? 'Nouveau bouton' : 'Modifier le bouton')}
    <div class="pads" style="grid-template-columns:180px;justify-content:center;margin-bottom:16px">
      <div class="pad" style="--pad:${esc(d.color)}">${visual}<span>${esc(d.label || 'Mon bouton')}</span></div></div>
    <label class="field"><span>Texte du bouton</span><input class="input" data-bind="btnDraft.label" data-live="btn" value="${esc(d.label)}" placeholder="Ex. Chanson du bain" ${d.isNew ? 'autofocus' : ''}></label>
    <div class="field"><span>Image</span><div class="row">
      <button class="btn small" data-action="btn-picto">🖼️ ${p ? 'Changer le pictogramme' : 'Choisir un pictogramme'}</button>
      <input class="input" style="width:110px" data-bind="btnDraft.emoji" data-live="btn-emoji" value="${esc(d.emoji || '')}" placeholder="ou émoji" maxlength="12" aria-label="Émoji">
    </div></div>
    <div class="field"><span>Couleur</span><div class="swatches">${PAD_COLORS.map(c => `
      <button class="swatch" style="--c:${c}" data-action="btn-color" data-v="${c}" aria-pressed="${d.color === c}" aria-label="Couleur ${c}"></button>`).join('')}</div></div>
    <div class="field"><span>Quand on appuie</span><div class="chips" style="flex-wrap:wrap">${Object.entries(ACTION_TYPES).map(([k, t]) => `
      <button class="chip" data-action="btn-type" data-v="${k}" aria-pressed="${a.type === k}">${t.icon} ${t.label}</button>`).join('')}</div></div>
    ${cfg}
    <div class="sheet-foot">
      ${d.isNew ? '' : '<button class="btn danger" data-action="pad-delete">Supprimer</button>'}
      <button class="btn" data-action="btn-test">▶ Essayer</button>
      <button class="btn primary" data-action="pad-save">Enregistrer</button>
    </div>`;
  },

  /* ---------- Choisir un son ---------- */
  'sound-pick'() {
    return `${head('Choisir un son')}
    <div class="row" style="margin-bottom:12px">
      <button class="btn primary" data-action="rec-open">🎙️ Enregistrer ma voix</button>
      <label class="btn">📁 Importer un mp3<input type="file" accept="audio/*,.mp3,.m4a,.wav,.ogg" data-file="sound-import"  hidden></label>
    </div>
    ${data.sounds.length ? `<div class="card">${[...data.sounds].sort(byName).map(s => `
      <div class="sound-row">
        <button class="icon-btn small" data-action="sound-play" data-id="${s.id}" aria-label="Écouter">▶</button>
        <span class="name">${esc(s.name)}</span>
        <button class="btn small primary" data-action="sound-choose" data-id="${s.id}">Choisir</button>
      </div>`).join('')}</div>` : '<p class="muted">Aucun son pour l’instant : enregistre ta voix ou importe un fichier.</p>'}`;
  },

  /* ---------- Enregistreur ---------- */
  'sound-rec'() {
    const r = ui.rec;
    const t = r.state === 'recording' ? (Date.now() - r.startedAt) / 1000 : (r.duration || 0);
    return `${head('Enregistrer un son')}
    <div class="recorder">
      <button class="rec-btn ${r.state === 'recording' ? 'on' : ''}" data-action="${r.state === 'recording' ? 'rec-stop' : 'rec-start'}">
        ${r.state === 'recording' ? '■ Stop' : r.blob ? '● Refaire' : '● Enregistrer'}</button>
      <div class="rec-time" id="rec-time">${mmss(t)}</div>
      ${r.error ? `<p style="color:var(--danger)">${esc(r.error)}</p>` : `<p class="muted">${r.state === 'recording' ? 'Parle près du micro…' : r.blob ? 'Écoute, puis enregistre.' : 'Appuie, parle, puis appuie sur Stop.'}</p>`}
      ${r.blob ? `<audio controls src="${urlFor(r.blob)}"></audio>` : ''}
    </div>
    <label class="field"><span>Nom du son</span><input class="input" data-bind="rec.name" value="${esc(r.name)}" placeholder="Ex. Comptine du bain"></label>
    <div class="sheet-foot"><button class="btn primary" data-action="rec-save" ${r.blob ? '' : 'disabled'}>Enregistrer le son</button></div>`;
  },

  /* ---------- Code parent ---------- */
  pin() {
    const pn = ui.pin;
    return `${head(pn.mode === 'set' ? (pn.first ? 'Confirme le code' : 'Choisis un code à 4 chiffres') : 'Code parent')}
    <div class="pin-dots">${[0, 1, 2, 3].map(i => `<i class="${i < pn.value.length ? 'on' : ''}"></i>`).join('')}</div>
    ${pn.error ? `<p style="text-align:center;color:var(--danger);margin-top:0">${esc(pn.error)}</p>` : ''}
    <div class="pin-pad">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => `<button data-action="pin-key" data-v="${n}">${n}</button>`).join('')}
      <span></span><button data-action="pin-key" data-v="0">0</button><button data-action="pin-key" data-v="back" aria-label="Effacer">⌫</button></div>`;
  },

  /* ---------- Nouveautés ---------- */
  about() {
    return `${head(`Mes pictos · ${esc(APP_VERSION)}`)}
    <p class="muted" style="margin-top:0">Version de test. Les données restent sur cet appareil ; pensez à exporter une sauvegarde de temps en temps (Réglages).</p>
    ${CHANGELOG.map(c => `<div class="card" style="margin-bottom:10px"><b>${esc(c.v)}</b> <span class="muted">· ${esc(c.date)}</span>
      <ul style="margin:6px 0 0;padding-left:20px">${c.items.map(i => `<li>${esc(i)}</li>`).join('')}</ul></div>`).join('')}
    <div class="sheet-foot"><button class="btn primary" data-action="feedback">💬 Donner mon avis</button></div>`;
  },

  /* ---------- Donner mon avis ---------- */
  feedback() {
    const f = ui.fb;
    const tabs = TABS.map(t => `<option value="${t.label}" ${f.screen === t.label ? 'selected' : ''}>${t.label}</option>`).join('');
    return `${head('Donner mon avis')}
    <div class="field"><span>Vous êtes</span><div class="chips" style="flex-wrap:wrap">${Object.entries(FB_ROLES).map(([k, l]) => `
      <button class="chip" data-action="fb-set" data-k="role" data-v="${k}" aria-pressed="${f.role === k}">${l}</button>`).join('')}</div></div>
    <div class="field"><span>Vous voulez partager</span><div class="chips" style="flex-wrap:wrap">${Object.entries(FB_TYPES).map(([k, l]) => `
      <button class="chip" data-action="fb-set" data-k="type" data-v="${k}" aria-pressed="${f.type === k}">${l}</button>`).join('')}</div></div>
    <label class="field"><span>Écran concerné</span><select class="input" data-bind="fb.screen"><option value="Général">Général</option>${tabs}</select></label>
    <label class="field"><span>Votre message</span>
      <textarea class="input" data-bind="fb.text" style="min-height:130px" placeholder="Ce que vous avez fait, ce qui s'est passé, ce que vous auriez aimé…" autofocus>${esc(f.text)}</textarea>
      <span class="muted">Merci de ne pas écrire le nom de l'enfant ni d'information de santé.</span></label>
    <div class="sheet-foot" style="flex-wrap:wrap">
      ${FEEDBACK_EMAIL ? '<button class="btn primary" data-action="fb-send" data-v="mail">✉️ Envoyer par e-mail</button>' : ''}
      ${navigator.share ? `<button class="btn ${FEEDBACK_EMAIL ? '' : 'primary'}" data-action="fb-send" data-v="share">📤 Partager</button>` : ''}
      <button class="btn ${FEEDBACK_EMAIL || navigator.share ? '' : 'primary'}" data-action="fb-send" data-v="copy">📋 Copier</button>
    </div>`;
  },

  /* ---------- Confirmation ---------- */
  confirm() {
    const c = ui.confirm;
    return `${head(esc(c.title))}<p>${esc(c.text)}</p>
    <div class="sheet-foot"><button class="btn" data-action="layer-close">Annuler</button>
    <button class="btn primary ${c.danger ? 'danger' : ''}" style="${c.danger ? 'background:var(--danger);color:#fff' : ''}" data-action="confirm-yes">${esc(c.yes || 'Confirmer')}</button></div>`;
  },
};

function pickerResults() {
  const list = filterPictos(ui.picker.q, ui.picker.cat);
  if (!list.length) return `<p class="muted">Rien trouvé. Touche « Créer » pour ajouter ce pictogramme${ui.picker.q ? ` (« ${esc(ui.picker.q)} »)` : ''}.</p>`;
  return list.map(p => `<button class="cell" style="--cat:${catColor(p.cat)}" data-action="picker-choose" data-id="${p.id}">
    ${picHTML(p)}<span class="lbl">${esc(p.label)}</span></button>`).join('');
}

function askConfirm(title, text, onYes, { yes, danger } = {}) {
  ui.confirm = { title, text, onYes, yes, danger };
  pushLayer('confirm');
}
function openPicker(title, onPick) {
  ui.picker = { title, q: '', cat: '', onPick };
  pushLayer('picker');
}
function openPictoEditor(p, { onSaved } = {}) {
  ui.pictoDraft = p
    ? { ...p, isNew: false, src: p.image || p.imageUrl ? '' : 'emoji', onSaved }
    : { id: uid(), label: '', say: '', emoji: '', cat: 'autre', isNew: true, src: 'arasaac', onSaved };
  pushLayer('picto-edit');
}

/* ---------- Déroulé d'une séquence ---------- */
function startSequence(id) {
  const s = get('sequences', id);
  if (!s || !s.steps.some(x => get('pictos', x))) return;
  stopAll();
  ui.run = { id, i: 0 };
  $('#runner').hidden = false;
  renderRunner(true);
}
function runSteps() { const s = get('sequences', ui.run.id); return s ? s.steps.map(x => get('pictos', x)).filter(Boolean) : []; }
function renderRunner(speakNow) {
  const r = ui.run, s = get('sequences', r.id), steps = runSteps();
  const el = $('#runner');
  const strip = `<div class="run-strip">${steps.map((p, k) => `
    <button class="step ${k < r.i ? 'done' : ''} ${k === r.i ? 'current' : ''}" data-action="run-goto" data-i="${k}" aria-label="Étape ${k + 1}">${picHTML(p)}</button>`).join('')}</div>`;
  const headHTML = `<div class="run-head"><h2>${esc(s.name)}</h2><button class="icon-btn" data-action="run-close" aria-label="Fermer">✕</button></div>`;
  if (r.i >= steps.length) {
    el.innerHTML = `${headHTML}${strip}<div class="run-main"><div class="bravo">🎉</div><div class="label">Bravo, c'est fini !</div></div>
      <div class="run-ctrl"><button class="btn" data-action="run-restart">↺ Recommencer</button><button class="btn primary" data-action="run-close">Fermer</button></div>`;
    if (speakNow) { stopAll(); speak("Bravo, c'est fini !"); }
    return;
  }
  const p = steps[r.i];
  el.innerHTML = `${headHTML}${strip}
    <div class="run-main"><button data-action="run-listen" aria-label="Écouter">${picHTML(p)}</button><div class="label">${esc(p.label)}</div>
      <div class="count">Étape ${r.i + 1} sur ${steps.length}</div></div>
    <div class="run-ctrl">
      <button class="btn" data-action="run-prev" ${r.i === 0 ? 'disabled' : ''} aria-label="Étape précédente">←</button>
      <button class="btn" data-action="run-listen" aria-label="Écouter">🔊</button>
      <button class="btn primary" data-action="run-next">✓ C'est fait</button>
    </div>`;
  const cur = el.querySelector('.run-strip .current'); if (cur) cur.scrollIntoView({ inline: 'center', block: 'nearest' });
  if (speakNow && settings.autoSpeakSteps) playOne(p);
}
function closeRunner() { stopAll(); ui.run = null; $('#runner').hidden = true; $('#runner').innerHTML = ''; }

/* ---------- Boutons programmables : exécuter l'action ---------- */
async function runButton(b, el) {
  const a = b.action || {};
  if (a.type === 'sequence') { if (get('sequences', a.sequenceId)) startSequence(a.sequenceId); else toast('Séquence introuvable'); return; }
  if (a.type === 'board') {
    if (!get('boards', a.boardId)) { toast('Tableau introuvable'); return; }
    selectBoard(a.boardId); ui.tab = 'parler'; ui.sentence = []; render(); return;
  }
  stopAll();
  const token = playToken;
  if (el) el.classList.add('playing');
  if (a.type === 'sound') { if (get('sounds', a.soundId)) await playSound(a.soundId); else toast('Aucun son choisi pour ce bouton'); }
  else if (a.type === 'speak') await speak(a.text || b.label);
  if (el && token === playToken) el.classList.remove('playing');
}

/* ---------- Enregistrement audio (micro) ---------- */
function openRecorder() {
  ui.rec = { state: 'idle', name: `Enregistrement ${data.sounds.length + 1}`, blob: null, duration: 0, error: '' };
  pushLayer('sound-rec');
}
async function startRecording() {
  const r = ui.rec;
  if (!navigator.mediaDevices || !window.MediaRecorder) { r.error = 'Cet appareil ne permet pas l’enregistrement ici. Importe plutôt un fichier mp3.'; refreshTopLayer(); return; }
  try {
    stopAll();
    r.stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    r.chunks = [];
    r.recorder = new MediaRecorder(r.stream);
    r.recorder.ondataavailable = e => { if (e.data && e.data.size) r.chunks.push(e.data); };
    r.recorder.onstop = () => {
      r.stream.getTracks().forEach(t => t.stop());
      if (r.discard) return;
      r.blob = new Blob(r.chunks, { type: r.recorder.mimeType || 'audio/webm' });
      r.duration = (Date.now() - r.startedAt) / 1000;
      r.state = 'idle';
      if (ui.layers[ui.layers.length - 1] === 'sound-rec') refreshTopLayer();
    };
    r.recorder.start();
    r.state = 'recording'; r.startedAt = Date.now(); r.error = ''; r.blob = null; r.discard = false;
    refreshTopLayer();
    clearInterval(r.tick);
    r.tick = setInterval(() => {
      const t = $('#rec-time');
      if (r.state !== 'recording') { clearInterval(r.tick); return; }
      if (t) t.textContent = mmss((Date.now() - r.startedAt) / 1000);
      if (Date.now() - r.startedAt > 5 * 60000) stopRecording(); // 5 minutes au plus
    }, 250);
  } catch (e) {
    r.error = 'Le micro n’est pas accessible. Autorise-le dans les réglages du navigateur, ou importe un fichier.';
    refreshTopLayer();
  }
}
function stopRecording(discard = false) {
  const r = ui.rec;
  if (!r) return;
  clearInterval(r.tick);
  if (r.recorder && r.recorder.state !== 'inactive') { r.discard = discard; r.recorder.stop(); }
  else if (r.stream) r.stream.getTracks().forEach(t => t.stop());
}
async function audioDuration(blob) {
  return new Promise(res => {
    const a = new Audio(); a.preload = 'metadata';
    a.onloadedmetadata = () => res(isFinite(a.duration) ? a.duration : 0);
    a.onerror = () => res(0);
    a.src = urlFor(blob);
    setTimeout(() => res(0), 3000);
  });
}

/* Le son créé ou choisi va là où on l'a demandé (pictogramme ou bouton). */
function assignSound(id) {
  const target = ui.soundPick && ui.soundPick.target;
  if (target === 'picto' && ui.pictoDraft) ui.pictoDraft.soundId = id;
  if (target === 'button' && ui.btnDraft) ui.btnDraft.action.soundId = id;
  ui.soundPick = null;
}

/* ---------- Sauvegarde : export / import ---------- */
const blobToDataURL = blob => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(blob); });
const dataURLToBlob = async url => (await fetch(url)).blob();
async function exportAll() {
  const out = { app: 'mes-pictos-caa', version: 1, date: new Date().toISOString(), settings: { ...settings, parent: true } };
  for (const s of STORES) {
    out[s] = await Promise.all(data[s].map(async o => {
      const c = { ...o };
      if (c.image instanceof Blob) c.image = await blobToDataURL(c.image);
      if (c.blob instanceof Blob) c.blob = await blobToDataURL(c.blob);
      return c;
    }));
  }
  const file = new Blob([JSON.stringify(out)], { type: 'application/json' });
  const a = document.createElement('a');
  const d = new Date();
  a.href = URL.createObjectURL(file);
  a.download = `mes-pictos-sauvegarde-${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}.json`;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  toast('Sauvegarde exportée');
}
async function importAll(file) {
  let json;
  try { json = JSON.parse(await file.text()); } catch (e) { toast('Ce fichier n’est pas une sauvegarde valide'); return; }
  if (!json || json.app !== 'mes-pictos-caa') { toast('Ce fichier n’est pas une sauvegarde de Mes pictos'); return; }
  askConfirm('Importer la sauvegarde ?', 'Les tableaux, séquences, boutons, pictogrammes et sons actuels seront remplacés par ceux du fichier.', async () => {
    for (const s of STORES) {
      await db.clear(s); data[s] = [];
      for (const o of json[s] || []) {
        if (typeof o.image === 'string' && o.image.startsWith('data:')) o.image = await dataURLToBlob(o.image);
        if (typeof o.blob === 'string' && o.blob.startsWith('data:')) o.blob = await dataURLToBlob(o.blob);
        await put(s, o);
      }
    }
    if (json.settings) { settings = { ...DEFAULT_SETTINGS, ...json.settings, parent: true }; saveSettings(); }
    localStorage.setItem('caa:seeded', '1');
    ui.boardId = null; ui.sentence = [];
    render(); toast('Sauvegarde importée');
  }, { yes: 'Importer' });
}

/* =========================================================
   Actions (délégation des clics)
   ========================================================= */
const A = {
  goto(el) { stopAll(); ui.tab = el.dataset.tab; ui.editBoard = ui.editPads = false; render(); window.scrollTo(0, 0); },
  lock() { settings.parent = false; saveSettings(); render(); toast('Mode enfant : maintenir le cadenas 2 s pour revenir'); },
  'layer-close'() { popLayer(); },

  /* Parler */
  board(el) { selectBoard(el.dataset.id); ui.sentence = []; render(); },
  'tap-picto'(el) {
    const p = get('pictos', el.dataset.id); if (!p) return;
    if (settings.sentenceBar) { ui.sentence.push(p.id); render(); const s = $('.sentence-items'); if (s) s.scrollLeft = s.scrollWidth; }
    if (settings.speakOnTap) playOne(p);
  },
  'sentence-play'() { playPictos(ui.sentence.map(id => get('pictos', id)).filter(Boolean)); },
  'sentence-replay'(el) { const p = get('pictos', ui.sentence[+el.dataset.i]); if (p) playOne(p); },
  'sentence-back'() { ui.sentence.pop(); render(); },
  'sentence-clear'() { stopAll(); ui.sentence = []; render(); },
  'board-edit'() { ui.editBoard = !ui.editBoard; render(); },
  'board-new'() { ui.boardDraft = { id: uid(), name: '', cols: 4, cells: [], isNew: true }; pushLayer('board-settings'); },
  'board-settings'() { const b = currentBoard(); if (!b) return; ui.boardDraft = { ...b, cells: [...b.cells], isNew: false }; pushLayer('board-settings'); },
  async 'board-save'() {
    const d = ui.boardDraft;
    const b = { id: d.id, created: d.created, name: d.name.trim() || 'Mon tableau', cols: Math.max(1, Math.min(8, +d.cols || 4)), cells: d.cells };
    await put('boards', b);
    selectBoard(b.id); if (d.isNew) ui.editBoard = true;
    popLayer(); render();
  },
  'board-delete'() {
    const d = ui.boardDraft;
    askConfirm('Supprimer ce tableau ?', `« ${d.name} » sera supprimé. Les pictogrammes restent dans la bibliothèque.`, async () => {
      await del('boards', d.id);
      ui.boardId = null; ui.editBoard = false;
      closeLayer('board-settings'); render();
    }, { yes: 'Supprimer', danger: true });
  },
  'cell-add'() {
    const b = currentBoard();
    openPicker(`Ajouter à « ${b.name} »`, async p => { b.cells.push(p.id); await put('boards', b); render(); });
  },
  'cell-menu'(el) { ui.cellMenu = { boardId: currentBoard().id, i: +el.dataset.i }; pushLayer('cell-menu'); },
  async 'cell-move'(el) {
    const { boardId, i } = ui.cellMenu, b = get('boards', boardId), j = i + +el.dataset.v;
    if (j < 0 || j >= b.cells.length) return;
    [b.cells[i], b.cells[j]] = [b.cells[j], b.cells[i]];
    ui.cellMenu.i = j;
    await put('boards', b); render(); refreshTopLayer();
  },
  'cell-replace'() {
    const { boardId, i } = ui.cellMenu, b = get('boards', boardId);
    openPicker('Remplacer par…', async p => { b.cells[i] = p.id; await put('boards', b); closeLayer('cell-menu'); render(); });
  },
  'cell-edit-picto'() {
    const { boardId, i } = ui.cellMenu, p = get('pictos', get('boards', boardId).cells[i]);
    closeLayer('cell-menu'); if (p) openPictoEditor(p);
  },
  async 'cell-remove'() {
    const { boardId, i } = ui.cellMenu, b = get('boards', boardId);
    b.cells.splice(i, 1); await put('boards', b);
    closeLayer('cell-menu'); render();
  },

  /* Séquences */
  'seq-run'(el) { startSequence(el.dataset.id); },
  'seq-read'(el) { const s = get('sequences', el.dataset.id); if (s) playPictos(s.steps.map(id => get('pictos', id)).filter(Boolean)); },
  'seq-new'() { ui.seqDraft = { id: uid(), name: '', steps: [], isNew: true }; pushLayer('seq-edit'); },
  'seq-edit'(el) { const s = get('sequences', el.dataset.id); ui.seqDraft = { ...s, steps: [...s.steps], isNew: false }; pushLayer('seq-edit'); },
  'step-add'() { openPicker('Ajouter une étape', p => { ui.seqDraft.steps.push(p.id); }); },
  'step-move'(el) {
    const st = ui.seqDraft.steps, i = +el.dataset.i, j = i + +el.dataset.v;
    if (j < 0 || j >= st.length) return;
    [st[i], st[j]] = [st[j], st[i]]; refreshTopLayer();
  },
  'step-remove'(el) { ui.seqDraft.steps.splice(+el.dataset.i, 1); refreshTopLayer(); },
  async 'seq-save'() {
    const d = ui.seqDraft;
    if (!d.steps.length) { toast('Ajoute au moins une étape'); return; }
    await put('sequences', { id: d.id, created: d.created, name: d.name.trim() || 'Ma séquence', steps: d.steps });
    popLayer(); render(); toast('Séquence enregistrée');
  },
  'seq-delete'() {
    const d = ui.seqDraft;
    askConfirm('Supprimer cette séquence ?', `« ${d.name} » sera supprimée.`, async () => {
      await del('sequences', d.id); closeLayer('seq-edit'); render();
    }, { yes: 'Supprimer', danger: true });
  },
  'run-next'() { ui.run.i++; renderRunner(true); },
  'run-prev'() { ui.run.i = Math.max(0, ui.run.i - 1); renderRunner(true); },
  'run-goto'(el) { ui.run.i = +el.dataset.i; renderRunner(true); },
  'run-listen'() { const p = runSteps()[ui.run.i]; if (p) playOne(p); },
  'run-restart'() { ui.run.i = 0; renderRunner(true); },
  'run-close'() { closeRunner(); },

  /* Boutons programmables */
  pad(el) { const b = get('buttons', el.dataset.id); if (b) runButton(b, el); },
  'pads-edit'() { stopAll(); ui.editPads = !ui.editPads; render(); },
  'pad-new'() {
    ui.btnDraft = { id: uid(), label: '', emoji: '', pictoId: '', color: PAD_COLORS[data.buttons.length % PAD_COLORS.length], action: { type: 'sound' }, isNew: true };
    pushLayer('btn-edit');
  },
  'pad-edit'(el) { const b = get('buttons', el.dataset.id); ui.btnDraft = { ...b, action: { ...b.action }, isNew: false }; pushLayer('btn-edit'); },
  'btn-color'(el) { ui.btnDraft.color = el.dataset.v; refreshTopLayer(); },
  'btn-type'(el) { ui.btnDraft.action.type = el.dataset.v; refreshTopLayer(); },
  'btn-picto'() { openPicker('Image du bouton', p => { ui.btnDraft.pictoId = p.id; ui.btnDraft.emoji = ''; if (!ui.btnDraft.label) ui.btnDraft.label = p.label; }); },
  'btn-test'() { runButton({ ...ui.btnDraft }, null); },
  async 'pad-save'() {
    const d = ui.btnDraft, a = d.action;
    if (a.type === 'sound' && !a.soundId) { toast('Choisis ou enregistre un son'); return; }
    if (a.type === 'sequence' && !a.sequenceId) { toast('Choisis une séquence'); return; }
    if (a.type === 'board' && !a.boardId) { toast('Choisis un tableau'); return; }
    const p = d.pictoId && get('pictos', d.pictoId);
    const action = { type: a.type, soundId: a.soundId, text: a.text, sequenceId: a.sequenceId, boardId: a.boardId };
    Object.keys(action).forEach(k => action[k] === undefined && delete action[k]);
    await put('buttons', { id: d.id, created: d.created, label: d.label.trim() || (p ? p.label : 'Bouton'), emoji: d.emoji || '', pictoId: d.pictoId || '', color: d.color, action });
    popLayer(); render(); toast('Bouton enregistré');
  },
  'pad-delete'() {
    const d = ui.btnDraft;
    askConfirm('Supprimer ce bouton ?', `« ${d.label} » sera supprimé. Le son reste dans la bibliothèque.`, async () => {
      await del('buttons', d.id); closeLayer('btn-edit'); render();
    }, { yes: 'Supprimer', danger: true });
  },

  /* Bibliothèque */
  'lib-tab'(el) { ui.libTab = el.dataset.v; render(); },
  'lib-cat'(el) { ui.libCat = el.dataset.v; render(); },
  'picto-new'() { openPictoEditor(null, { onSaved: () => render() }); if (ui.libQuery) { ui.pictoDraft.label = ui.libQuery; ui.pictoDraft.aq = ui.libQuery; refreshTopLayer(); } },
  'picto-edit'(el) { openPictoEditor(get('pictos', el.dataset.id)); },
  'picto-src'(el) { ui.pictoDraft.src = ui.pictoDraft.src === el.dataset.v ? '' : el.dataset.v; refreshTopLayer(); },
  'picto-cat'(el) { ui.pictoDraft.cat = el.dataset.v; refreshTopLayer(); },
  'picto-test'() { const d = ui.pictoDraft; playOne({ ...d, label: d.label || d.aq }); },
  async 'arasaac-search'() {
    const d = ui.pictoDraft, q = (d.aq ?? d.label ?? '').trim();
    if (!q) { toast('Écris un mot à chercher'); return; }
    d.aq = q;
    const box = $('#arasaac-results');
    if (box) box.innerHTML = '<p class="muted">Recherche…</p>';
    try {
      const res = await arasaacSearch(q);
      d.aStatus = res.length ? res.map(r => `<button data-action="arasaac-pick" data-id="${r.id}" data-label="${esc(r.label)}">
        <img src="${arasaacImg(r.id)}" alt="" loading="lazy">${esc(r.label)}</button>`).join('') : '<p class="muted">Aucun résultat. Essaie un autre mot.</p>';
    } catch (e) {
      d.aStatus = '<p class="muted">ARASAAC ne répond pas (pas d’Internet ?). Tu peux prendre une photo ou mettre un émoji.</p>';
    }
    const b = $('#arasaac-results'); if (b) b.innerHTML = d.aStatus;
  },
  async 'arasaac-pick'(el) {
    const d = ui.pictoDraft;
    el.disabled = true;
    const img = await arasaacFetch(el.dataset.id);
    Object.assign(d, img, { emoji: '', arasaacId: +el.dataset.id });
    if (!d.label) d.label = el.dataset.label;
    d.src = '';
    refreshTopLayer();
  },
  async 'picto-save'() {
    const d = ui.pictoDraft;
    const label = (d.label || '').trim();
    if (!label) { toast('Écris le mot affiché'); return; }
    if (!d.image && !d.imageUrl && !d.emoji) { toast('Ajoute une image : photo, ARASAAC ou émoji'); return; }
    const p = { id: d.id, created: d.created, label, say: (d.say || '').trim(), cat: d.cat || 'autre', emoji: d.emoji || '', seed: !!d.seed, aq: d.aq || '', arasaacTried: true, auto: false,
      image: d.image || null, imageUrl: d.image ? '' : (d.imageUrl || ''), soundId: d.soundId || '', arasaacId: d.arasaacId || null };
    await put('pictos', p);
    const onSaved = d.onSaved;
    closeLayer('picto-edit');
    if (onSaved) onSaved(p);
    if (ui.layers.includes('picker')) refreshPicker();
    render(); toast('Pictogramme enregistré');
  },
  'picto-delete'() {
    const d = ui.pictoDraft;
    const uses = data.boards.filter(b => b.cells.includes(d.id)).length + data.sequences.filter(s => s.steps.includes(d.id)).length;
    askConfirm('Supprimer ce pictogramme ?', uses ? `« ${d.label} » sera aussi retiré de ${uses} tableau(x) ou séquence(s).` : `« ${d.label} » sera supprimé.`, async () => {
      for (const b of data.boards) if (b.cells.includes(d.id)) { b.cells = b.cells.filter(x => x !== d.id); await put('boards', b); }
      for (const s of data.sequences) if (s.steps.includes(d.id)) { s.steps = s.steps.filter(x => x !== d.id); await put('sequences', s); }
      for (const b of data.buttons) if (b.pictoId === d.id) { b.pictoId = ''; if (!b.emoji) b.emoji = '🔘'; await put('buttons', b); }
      await del('pictos', d.id);
      ui.sentence = ui.sentence.filter(x => x !== d.id);
      closeLayer('picto-edit'); render();
    }, { yes: 'Supprimer', danger: true });
  },

  /* Sélecteur de pictogrammes */
  'picker-cat'(el) { ui.picker.cat = el.dataset.v; refreshTopLayer(); },
  'picker-choose'(el) {
    const p = get('pictos', el.dataset.id), pk = ui.picker;
    closeLayer('picker');
    if (p && pk.onPick) pk.onPick(p);
    refreshTopLayer();
  },
  'picker-new'() {
    const pk = ui.picker;
    openPictoEditor(null, {
      onSaved: p => { closeLayer('picker'); if (pk.onPick) pk.onPick(p); refreshTopLayer(); },
    });
    if (pk.q) { ui.pictoDraft.label = pk.q; ui.pictoDraft.aq = pk.q; }
    if (pk.cat) ui.pictoDraft.cat = pk.cat;
    refreshTopLayer();
  },

  /* Sons */
  'sound-play'(el) { stopAll(); playSound(el.dataset.id); },
  'sound-pick'(el) { ui.soundPick = { target: el.dataset.target }; pushLayer('sound-pick'); },
  'sound-unset'(el) {
    if (el.dataset.target === 'picto') ui.pictoDraft.soundId = '';
    else ui.btnDraft.action.soundId = '';
    refreshTopLayer();
  },
  'sound-choose'(el) { assignSound(el.dataset.id); closeLayer('sound-pick'); refreshTopLayer(); },
  'rec-open'() { openRecorder(); },
  'rec-start'() { startRecording(); },
  'rec-stop'() { stopRecording(); },
  async 'rec-save'() {
    const r = ui.rec;
    if (!r.blob) return;
    const s = await put('sounds', { id: uid(), name: (r.name || '').trim() || 'Enregistrement', blob: r.blob, mime: r.blob.type, duration: r.duration });
    ui.rec = null;
    closeLayer('sound-rec');
    if (ui.layers.includes('sound-pick')) { assignSound(s.id); closeLayer('sound-pick'); }
    refreshTopLayer(); render(); toast('Son enregistré');
  },
  'sound-rename'(el) {
    const s = get('sounds', el.dataset.id);
    const name = prompt('Nouveau nom du son', s.name);
    if (name && name.trim()) { s.name = name.trim(); put('sounds', s).then(render); }
  },
  'sound-delete'(el) {
    const s = get('sounds', el.dataset.id);
    askConfirm('Supprimer ce son ?', `« ${s.name} » sera supprimé et retiré des pictogrammes et boutons qui l’utilisent.`, async () => {
      for (const p of data.pictos) if (p.soundId === s.id) { p.soundId = ''; await put('pictos', p); }
      for (const b of data.buttons) if (b.action && b.action.soundId === s.id) { b.action = { type: 'speak', text: b.label }; await put('buttons', b); }
      await del('sounds', s.id); render();
    }, { yes: 'Supprimer', danger: true });
  },

  /* Réglages */
  'arasaac-all'() { arasaacConvert(true); },
  'arasaac-undo'() {
    askConfirm('Revenir aux émojis ?', 'Les images ARASAAC ajoutées automatiquement seront remplacées par les émojis de départ. Les photos et les images choisies à la main ne changent pas.', async () => {
      for (const p of data.pictos) if (p.auto && p.emoji) { Object.assign(p, { image: null, imageUrl: '', arasaacId: null, auto: false }); await put('pictos', p); }
      render(); toast('Émojis remis');
    }, { yes: 'Revenir aux émojis' });
  },
  about() { pushLayer('about'); },
  feedback() {
    const t = TABS.find(x => x.id === ui.tab);
    ui.fb = ui.fb || { role: '', type: '', text: '' };
    ui.fb.screen = t ? t.label : 'Général';
    closeLayer('about'); pushLayer('feedback');
  },
  'fb-set'(el) { ui.fb[el.dataset.k] = el.dataset.v; refreshTopLayer(); },
  async 'fb-send'(el) {
    const f = ui.fb;
    if (!f.text.trim()) { toast('Écrivez votre message'); return; }
    const body = feedbackText(f);
    const subject = `Mes pictos ${APP_VERSION} · ${f.type ? FB_TYPES[f.type].replace(/^\S+ /, '') : 'Avis'}`;
    const how = el.dataset.v;
    if (how === 'mail') { location.href = `mailto:${FEEDBACK_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`; }
    else if (how === 'share') { try { await navigator.share({ title: subject, text: body }); } catch (e) { return; } }
    else {
      try { await navigator.clipboard.writeText(body); toast('Message copié : collez-le dans un e-mail ou un SMS'); }
      catch (e) { prompt('Copiez ce message :', body); }
      return;
    }
    ui.fb = null; closeLayer('feedback'); toast('Merci pour votre retour !');
  },
  'voice-test'() { stopAll(); speak('Bonjour ! Je veux jouer au ballon.'); },
  'pin-set'() { ui.pin = { mode: 'set', value: '', first: '' }; pushLayer('pin'); },
  'pin-clear'() { settings.pin = ''; saveSettings(); render(); toast('Code retiré'); },
  'pin-key'(el) {
    const pn = ui.pin, v = el.dataset.v;
    pn.error = '';
    if (v === 'back') pn.value = pn.value.slice(0, -1);
    else if (pn.value.length < 4) pn.value += v;
    if (pn.value.length === 4) {
      if (pn.mode === 'unlock') {
        if (pn.value === settings.pin) { closeLayer('pin'); unlockParent(); return; }
        pn.value = ''; pn.error = 'Ce n’est pas le bon code';
      } else if (!pn.first) { pn.first = pn.value; pn.value = ''; }
      else if (pn.first === pn.value) { settings.pin = pn.value; saveSettings(); closeLayer('pin'); render(); toast('Code parent enregistré'); return; }
      else { pn.first = ''; pn.value = ''; pn.error = 'Les deux codes sont différents, recommence'; }
    }
    refreshTopLayer();
  },
  export() { exportAll().catch(() => toast('Export impossible')); },
  reset() {
    askConfirm('Tout effacer ?', 'Tous les tableaux, séquences, boutons, pictogrammes et sons seront supprimés de cet appareil. Pense à exporter une sauvegarde avant.', async () => {
      for (const s of STORES) { await db.clear(s); data[s] = []; }
      localStorage.removeItem('caa:seeded');
      await loadAll();
      ui.boardId = null; ui.sentence = [];
      render(); toast('Tout a été remis à zéro');
    }, { yes: 'Tout effacer', danger: true });
  },
  async 'confirm-yes'() {
    const c = ui.confirm; closeLayer('confirm');
    if (c && c.onYes) await c.onYes();
  },
};

function refreshPicker() {
  const box = $('#picker-results'); if (box) box.innerHTML = pickerResults();
}
function unlockParent() { settings.parent = true; saveSettings(); render(); toast('Mode parent'); }

/* ---------- Écouteurs ---------- */
document.addEventListener('click', e => {
  const layer = e.target.classList && e.target.classList.contains('layer') ? e.target : null;
  if (layer && +layer.dataset.layer === ui.layers.length - 1) { popLayer(); return; }
  const el = e.target.closest('[data-action]');
  if (!el || el.disabled) return;
  const fn = A[el.dataset.action];
  if (fn) { e.preventDefault(); Promise.resolve(fn(el, e)).catch(err => { console.error(err); toast('Oups, une erreur est survenue'); }); }
});

/* Saisie : on met à jour le brouillon sans tout redessiner (le clavier reste ouvert). */
function setPath(path, value) {
  const keys = path.split('.'); let o = ui;
  for (let i = 0; i < keys.length - 1; i++) o = o[keys[i]];
  o[keys[keys.length - 1]] = value;
}
document.addEventListener('input', e => {
  const el = e.target;
  if (el.dataset.bind) {
    setPath(el.dataset.bind, el.dataset.num ? +el.value : el.value);
    const live = el.dataset.live;
    if (live === 'cols') $('#cols-val').textContent = el.value;
    if (live === 'preview') { Object.assign(ui.pictoDraft, { image: null, imageUrl: '', arasaacId: null }); }
    if (live === 'preview') { const pv = $('#layers .layer:last-child .preview'); if (pv) pv.innerHTML = picHTML(ui.pictoDraft); }
    if (live === 'btn' || live === 'btn-emoji') {
      const d = ui.btnDraft, pad = $('#layers .layer:last-child .pad');
      if (live === 'btn-emoji' && el.value) d.pictoId = '';
      if (pad) pad.querySelector('span:last-child').textContent = d.label || 'Mon bouton';
      if (pad && live === 'btn-emoji') pad.querySelector('.pic').outerHTML = `<span class="pic"><span class="emo">${esc(d.emoji || '🔘')}</span></span>`;
    }
  }
  if (el.dataset.input === 'lib-query') { ui.libQuery = el.value; $('#lib-results').innerHTML = libResults(); }
  if (el.dataset.input === 'picker-q') { ui.picker.q = el.value; refreshPicker(); }
  if (el.dataset.setting && el.type === 'range') {
    settings[el.dataset.setting] = +el.value; saveSettings();
    const out = $(`#${el.dataset.setting}-val`); if (out) out.textContent = (+el.value).toFixed(1);
  }
});
document.addEventListener('change', async e => {
  const el = e.target;
  if (el.dataset.setting && el.type !== 'range') {
    settings[el.dataset.setting] = el.type === 'checkbox' ? el.checked : el.value;
    saveSettings(); render();
  }
  if (el.tagName === 'SELECT' && el.dataset.bind) setPath(el.dataset.bind, el.value);
  if (!el.dataset.file || !el.files || !el.files.length) return;
  const files = [...el.files]; el.value = '';
  try {
    if (el.dataset.file === 'picto-photo') {
      const d = ui.pictoDraft;
      d.image = await resizeImage(files[0]); d.imageUrl = ''; d.emoji = ''; d.src = ''; d.arasaacId = null;
      refreshTopLayer();
    }
    if (el.dataset.file === 'sound-import') {
      let last;
      for (const f of files) {
        if (f.size > 15 * 1024 * 1024) { toast(`« ${f.name} » est trop lourd (15 Mo max)`); continue; }
        const blob = new Blob([await f.arrayBuffer()], { type: f.type || 'audio/mpeg' });
        last = await put('sounds', { id: uid(), name: f.name.replace(/\.[^.]+$/, ''), blob, mime: blob.type, duration: await audioDuration(blob) });
      }
      if (last && ui.layers.includes('sound-pick')) { assignSound(last.id); closeLayer('sound-pick'); refreshTopLayer(); }
      render(); if (last) toast(files.length > 1 ? 'Sons importés' : 'Son importé');
    }
    if (el.dataset.file === 'backup-import') await importAll(files[0]);
  } catch (err) { console.error(err); toast('Fichier illisible'); }
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') { if (ui.layers.length) popLayer(); else if (ui.run) closeRunner(); }
  if (e.key === 'Enter' && e.target.dataset && e.target.dataset.enter) { e.preventDefault(); A[e.target.dataset.enter](e.target); }
});

/* Appui long sur le cadenas pour revenir en mode parent (un enfant n'y arrive pas par hasard). */
let holdTimer = null;
document.addEventListener('pointerdown', e => {
  const el = e.target.closest('[data-hold="unlock"]'); if (!el) return;
  el.classList.add('holding');
  holdTimer = setTimeout(() => {
    el.classList.remove('holding'); holdTimer = null;
    if (navigator.vibrate) navigator.vibrate(30);
    if (settings.pin) { ui.pin = { mode: 'unlock', value: '' }; pushLayer('pin'); } else unlockParent();
  }, 2000);
});
const cancelHold = () => { if (holdTimer) { clearTimeout(holdTimer); holdTimer = null; } $$('.holding').forEach(x => x.classList.remove('holding')); };
['pointerup', 'pointercancel', 'pointerleave'].forEach(t => document.addEventListener(t, cancelHold, true));
document.addEventListener('contextmenu', e => { if (e.target.closest('[data-hold], .cell, .pad')) e.preventDefault(); });

if ('speechSynthesis' in window) speechSynthesis.onvoiceschanged = () => { if (ui.tab === 'reglages') render(); };

/* ---------- Démarrage ---------- */
(async function start() {
  try {
    await db.open();
    await loadAll();
  } catch (e) {
    console.error(e);
    $('#view').innerHTML = `<div class="empty"><div class="big">⚠️</div><p>La base de données n'est pas disponible dans ce navigateur (navigation privée ?).</p></div>`;
    return;
  }
  render();
  if (navigator.onLine !== false) arasaacConvert(false);
})();
