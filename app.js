{
/* ---------- Eckdaten (hier anpassen) ---------- */
const CFG = { essen: '17:30', abfahrt: '19:05', treff: '19:30', film: '20:00', datum: [2026, 11, 22] };

const $ = s => document.querySelector(s);
const h = (tag, attrs = {}, ...kids) => {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k === 'on') for (const [ev, fn] of Object.entries(v)) el.addEventListener(ev, fn);
    else if (k === 'class') el.className = v;
    else if (k === 'text') el.textContent = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const c of kids.flat()) if (c != null && c !== false) el.append(c.nodeType ? c : document.createTextNode(String(c)));
  return el;
};
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
};

document.querySelectorAll('.tE').forEach(e => e.textContent = CFG.essen);
document.querySelectorAll('.tA').forEach(e => e.textContent = CFG.abfahrt);
document.querySelectorAll('.tT').forEach(e => e.textContent = CFG.treff);

/* ---------- Countdown ---------- */
const [hh, mm] = CFG.essen.split(':').map(Number);
const target = new Date(CFG.datum[0], CFG.datum[1], CFG.datum[2], hh, mm);
const pad = n => String(n).padStart(2, '0');
function tick() {
  let d = target - new Date();
  if (d <= 0) { $('#cd').textContent = 'Heute. Jetzt. Hier.'; return; }
  const D = Math.floor(d / 864e5); d -= D * 864e5;
  const H = Math.floor(d / 36e5); d -= H * 36e5;
  const M = Math.floor(d / 6e4); d -= M * 6e4;
  $('#cdD').textContent = D; $('#cdLbl').textContent = D === 1 ? 'Tag' : 'Tage'; $('#cdH').textContent = pad(H); $('#cdM').textContent = pad(M); $('#cdS').textContent = pad(Math.floor(d / 1e3));
}
tick(); setInterval(tick, 1000);

/* ---------- Geschwärzte Stelle ---------- */
$('#redact').addEventListener('click', e => e.currentTarget.classList.toggle('open'));


/* ---------- Ansichten (Hash) ---------- */
const VIEWS = ['start', 'fahrten', 'spiel'];
function route() {
  const hsh = location.hash.slice(1);
  const v = VIEWS.includes(hsh) ? hsh : 'start';
  VIEWS.forEach(n => $('#v-' + n).classList.toggle('on', n === v));
  document.querySelectorAll('.tabs a[data-v]').forEach(a => a.dataset.v === v ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  if (window.Game) v === 'spiel' ? Game.show() : Game.hide();
  const anchor = !VIEWS.includes(hsh) && hsh && document.getElementById(hsh);
  if (anchor) anchor.scrollIntoView(); else window.scrollTo(0, 0);
}
addEventListener('hashchange', route);
route();

/* ---------- Fahrgemeinschaften ---------- */
let db = null, user = null, isOwner = false, readOnly = false;
let rides = [], seats = [], asks = [];
let own = store.get('dd-own', { rides: [], seats: [], asks: [] });
const saveOwn = () => store.set('dd-own', own);
let editing = null, nSeats = 3;
const loaded = { rides: false, seats: false, asks: false };

function status(kind, txt) { const s = $('#dbstat'); s.className = 'dbstat ' + kind; s.lastElementChild.textContent = txt; }

/* Tabs Ich suche / Ich fahre */
function setTab(d) {
  $('#tabD').setAttribute('aria-selected', String(d)); $('#tabS').setAttribute('aria-selected', String(!d));
  $('#fDrive').hidden = !d; $('#fAsk').hidden = d;
}
$('#tabD').onclick = () => setTab(true);
$('#tabS').onclick = () => setTab(false);

/* Fahrer-Formular */
const showSeats = () => $('#sOut').textContent = nSeats;
$('#sMinus').onclick = () => { nSeats = Math.max(1, nSeats - 1); showSeats(); };
$('#sPlus').onclick = () => { nSeats = Math.min(8, nSeats + 1); showSeats(); };
const backVal = () => document.querySelector('input[name=back]:checked').value;
document.querySelectorAll('input[name=back]').forEach(r => r.addEventListener('change', () => {
  $('#wDrop').hidden = backVal() !== 'drop'; $('#wHome').hidden = backVal() !== 'home'; waUpdate();
}));
['#dName', '#dFrom', '#dDrop', '#dMeet', '#dNote', '#aName', '#aTo'].forEach(s => $(s).addEventListener('input', waUpdate));
$('#sMinus').addEventListener('click', waUpdate); $('#sPlus').addEventListener('click', waUpdate);

function waUpdate() {
  const nm = $('#dName').value.trim() || 'Ich';
  let t = `Fahrt zu Moritz' Geburtstag (22.12.)\n${nm} fährt, ${nSeats} freie Plätze.`;
  if ($('#dFrom').value.trim()) t += `\nWohnort: ${$('#dFrom').value.trim()}`;
  t += backVal() === 'drop' ? `\nNach der Hotelbar: Drop-off ${$('#dDrop').value.trim() || 'unterwegs möglich'}` : `\nNach der Hotelbar direkt heim. Treffpunkt vorher: ${$('#dMeet').value.trim() || 'bei mir'}`;
  if ($('#dNote').value.trim()) t += `\n${$('#dNote').value.trim()}`;
  $('#waDrive').href = 'https://wa.me/?text=' + encodeURIComponent(t);
  const an = $('#aName').value.trim() || 'Ich', to = $('#aTo').value.trim();
  $('#waAsk').href = 'https://wa.me/?text=' + encodeURIComponent(`Moritz' Geburtstag (22.12.): ${an} sucht noch einen Platz${to ? ', danach Richtung ' + to : ''}. Wer nimmt mich mit?`);
}
waUpdate();

function failWrite(e, errEl) {
  console.warn(e);
  if (e && e.code === 'invalid_argument') {
    readOnly = true; applyRO();
    errEl.textContent = 'Du kannst die Liste hier nur ansehen. Schick deine Fahrt per WhatsApp.';
  } else if (e && e.code === 'quota_exceeded') errEl.textContent = 'Die Liste ist voll. Sag Moritz Bescheid.';
  else errEl.textContent = 'Hat nicht geklappt. Versuch es gleich nochmal.';
}
function applyRO() {
  ['#dSave', '#aSave'].forEach(s => $(s).disabled = readOnly || !db);
  if (readOnly) status('warn', 'Nur ansehen. Eintragen geht für dich hier nicht, nimm den WhatsApp-Link.');
  render();
}

/* Wer bin ich? Gerätekennung + gemerkter Name (nur in diesem Browser) */
const DEV = (() => { let v = store.get('dd-dev', ''); if (!v) { v = 'd' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36); store.set('dd-dev', v); } return v; })();
const myName = () => store.get('dd-name', '');
const setName = n => { if (n) store.set('dd-name', n); };
const isMine = (kind, e) => !!e && (e.dev === DEV || own[kind].includes(e.id));
const canDel = (kind, e) => isOwner || isMine(kind, e);
const mySeat = () => seats.find(s => isMine('seats', s) && rides.some(r => r.id === s.ride));
const myRide = () => rides.find(r => isMine('rides', r));
const myAsk = () => asks.find(x => isMine('asks', x));
function prefillNames() { const n = myName(); for (const s of ['#dName', '#aName']) if (!$(s).value) $(s).value = n; }

$('#fDrive').addEventListener('submit', async ev => {
  ev.preventDefault();
  const err = $('#dErr'); err.textContent = '';
  const name = $('#dName').value.trim();
  if (!name) { err.textContent = 'Bitte gib deinen Namen ein.'; $('#dName').focus(); return; }
  if (!db) { err.textContent = 'Die Liste ist gerade nicht erreichbar. Nimm den WhatsApp-Link.'; return; }
  setName(name);
  const back = backVal();
  const data = { name, seats: nSeats, from: $('#dFrom').value.trim(), back, drop: back === 'drop' ? $('#dDrop').value.trim() : '', meet: back === 'home' ? $('#dMeet').value.trim() : '', note: $('#dNote').value.trim(), ts: Date.now(), dev: DEV };
  $('#dSave').disabled = true;
  try {
    if (editing) { await db.doc('rides/' + editing).set(data); }
    else {
      const ref = await db.collection('rides').add(data); own.rides.push(ref.id); saveOwn();
      const s = mySeat(); if (s) await db.doc('seats/' + s.id).delete();   // wer fährt, sitzt nicht woanders
      const x = myAsk(); if (x) await db.doc('asks/' + x.id).delete();
    }
    editing = null; $('#fDrive').reset(); nSeats = 3; showSeats(); $('#wDrop').hidden = false; $('#wHome').hidden = true; prefillNames();
    $('#dSave').textContent = 'Fahrt eintragen'; err.textContent = 'Eingetragen. Deine Fahrt steht jetzt in der Liste.';
  } catch (e) { failWrite(e, err); }
  $('#dSave').disabled = readOnly;
});

$('#fAsk').addEventListener('submit', async ev => {
  ev.preventDefault();
  const err = $('#aErr'); err.textContent = '';
  const name = $('#aName').value.trim();
  if (!name) { err.textContent = 'Bitte gib deinen Namen ein.'; $('#aName').focus(); return; }
  if (!db) { err.textContent = 'Die Liste ist gerade nicht erreichbar. Nimm den WhatsApp-Link.'; return; }
  if (myAsk()) { err.textContent = 'Du suchst schon einen Platz. Dein Gesuch steht unten.'; return; }
  setName(name);
  $('#aSave').disabled = true;
  try {
    const ref = await db.collection('asks').add({ name, to: $('#aTo').value.trim(), ts: Date.now(), dev: DEV });
    own.asks.push(ref.id); saveOwn(); $('#aTo').value = ''; err.textContent = 'Eingetragen. Die Fahrer sehen dich jetzt.';
  } catch (e) { failWrite(e, err); }
  $('#aSave').disabled = readOnly;
});

$('#q').addEventListener('input', render);
$('#onlyFree').addEventListener('change', render);

async function del(path, kind, id) {
  try { await db.doc(path).delete(); own[kind] = own[kind].filter(x => x !== id); saveOwn(); }
  catch (e) { failWrite(e, $('#aErr')); }
}
// Ich fahre mit: alten Platz und eigenes Gesuch automatisch aufräumen
async function join(ride, name, errEl) {
  const taken = seats.filter(s => s.ride === ride.id).length;
  if (taken >= ride.seats) { errEl.textContent = 'Schade, die Fahrt ist schon voll.'; return; }
  try {
    const old = mySeat();
    const ref = await db.collection('seats').add({ ride: ride.id, name, ts: Date.now(), dev: DEV });
    own.seats.push(ref.id); setName(name); saveOwn();
    if (old) await db.doc('seats/' + old.id).delete();
    const x = myAsk(); if (x) await db.doc('asks/' + x.id).delete();
  } catch (e) { failWrite(e, errEl); }
}
// Fahrer nimmt jemanden aus den Gesuchen mit: der Platz gehört dann dem Suchenden
async function take(ride, ask, errEl) {
  if (seats.filter(s => s.ride === ride.id).length >= ride.seats) { errEl.textContent = 'Deine Fahrt ist schon voll.'; return; }
  try { await db.collection('seats').add({ ride: ride.id, name: ask.name, ts: Date.now(), dev: ask.dev || '' }); await db.doc('asks/' + ask.id).delete(); }
  catch (e) { failWrite(e, errEl); }
}
function startEdit(r) {
  editing = r.id; setTab(true);
  $('#dName').value = r.name || ''; nSeats = r.seats || 3; showSeats(); $('#dFrom').value = r.from || '';
  document.querySelector(`input[name=back][value=${r.back === 'home' ? 'home' : 'drop'}]`).checked = true;
  $('#wDrop').hidden = r.back === 'home'; $('#wHome').hidden = r.back !== 'home';
  $('#dDrop').value = r.drop || ''; $('#dMeet').value = r.meet || ''; $('#dNote').value = r.note || '';
  $('#dSave').textContent = 'Änderung speichern'; $('#fDrive').scrollIntoView({ behavior: 'smooth', block: 'start' }); waUpdate();
}

let nameEdit = false;
function render() {
  prefillNames();
  const live = rides.slice().sort((a, b) => (a.ts || 0) - (b.ts || 0));
  const seatsOf = id => seats.filter(s => s.ride === id);
  const free = live.reduce((a, r) => a + Math.max(0, (r.seats || 0) - seatsOf(r.id).length), 0);
  $('#stD').textContent = live.length; $('#stF').textContent = free; $('#stA').textContent = asks.length;
  const write = db && !readOnly, seat = mySeat(), mine = myRide(), ask = myAsk();

  // Wo stehe ich gerade?
  const me = $('#meBox'); me.textContent = '';
  if (write && (seat || mine || ask)) {
    const r = seat && live.find(x => x.id === seat.ride);
    me.hidden = false;
    me.append(h('b', { text: mine ? 'Du fährst selbst.' : seat ? `Du fährst bei ${r ? r.name : '…'} mit.` : 'Du suchst noch einen Platz.' }),
      h('span', { text: mine ? `${seatsOf(mine.id).length} von ${mine.seats} Plätzen belegt.` : seat ? 'Andere Fahrt? Einfach dort auf „Hierher wechseln“ tippen.' : 'Sobald du irgendwo mitfährst, verschwindet dein Gesuch von selbst.' }));
  } else me.hidden = true;

  const q = $('#q').value.trim().toLowerCase(), only = $('#onlyFree').checked;
  const list = live.filter(r => {
    if (only && seatsOf(r.id).length >= r.seats && !(seat && seat.ride === r.id) && !isMine('rides', r)) return false;
    return !q || [r.name, r.from, r.drop, r.meet, r.note].join(' ').toLowerCase().includes(q);
  });
  const box = $('#rides'); box.textContent = '';
  if (!loaded.rides) { box.append(h('p', { class: 'empty' }, db ? 'Lade Fahrten …' : 'Die Fahrten-Liste ist hier gerade nicht erreichbar.')); }
  else if (!list.length) {
    box.append(h('p', { class: 'empty' }, live.length ? 'Keine passende Fahrt. Filter lockern oder ein Gesuch eintragen.' : 'Noch keine Fahrten eingetragen. Wer fährt, tippt oben auf „Ich fahre“.'));
  }
  for (const r of list) {
    const pax = seatsOf(r.id), left = Math.max(0, r.seats - pax.length), ownRide = isMine('rides', r), here = seat && seat.ride === r.id;
    const seatIcons = h('div', { class: 'seats', 'aria-label': `${left} von ${r.seats} Plätzen frei` });
    for (let i = 0; i < r.seats; i++) seatIcons.append(h('i', { class: i < pax.length ? 'f' : 'o' }));
    const card = h('article', { class: 'ride' + (ownRide || here ? ' me' : '') },
      h('div', { class: 'top' },
        h('div', {}, h('h3', { text: (r.name || 'Fahrer') }), ownRide ? h('div', { class: 'tag', text: 'Deine Fahrt' }) : here ? h('div', { class: 'tag', text: 'Hier fährst du mit' }) : null,
          r.from ? h('div', { class: 'from', text: 'Wohnt in ' + r.from }) : null,
          h('div', { class: 'from', text: left ? `${left} ${left === 1 ? 'Platz' : 'Plätze'} frei` : 'Voll' })),
        seatIcons),
      r.back === 'home'
        ? h('p', { class: 'badge home' }, h('b', { text: 'Direkt heim' }), 'Vorher treffen: ', h('span', { text: r.meet || r.from || 'bei ' + (r.name || 'Fahrer') }))
        : h('p', { class: 'badge' }, h('b', { text: 'Drop-off' }), h('span', { text: r.drop || 'unterwegs nach Absprache' })),
      r.note ? h('p', { class: 'note', text: r.note }) : null);
    if (pax.length) {
      const ul = h('ul', { class: 'pax', 'aria-label': 'Fährt mit' });
      for (const p of pax) {
        const mineP = isMine('seats', p);
        ul.append(h('li', { class: mineP ? 'me' : null }, h('span', { text: p.name + (mineP ? ' (du)' : '') }),
          write && !mineP && (ownRide || isOwner) ? h('button', { type: 'button', 'aria-label': p.name + ' aus deiner Fahrt entfernen', on: { click: () => del('seats/' + p.id, 'seats', p.id) } }, '×') : null));
      }
      card.append(ul);
    }
    const err = h('p', { class: 'err' });
    if (write && here) {
      card.append(h('div', { class: 'own' }, h('button', { class: 'btn alt', type: 'button', on: { click: () => del('seats/' + seat.id, 'seats', seat.id) } }, 'Austragen')));
    } else if (write && !mine && !ownRide && left > 0) {
      const n = myName();
      if (n && !nameEdit) {
        card.append(h('div', { class: 'join one' },
          h('button', { class: 'btn', type: 'button', on: { click: () => join(r, n, err) } }, seat ? 'Hierher wechseln' : `Mitfahren als ${n}`),
          h('button', { class: 'linkish', type: 'button', on: { click: () => { nameEdit = true; render(); } } }, 'anderer Name?')), err);
      } else {
        const inp = h('input', { placeholder: 'Dein Name', maxlength: '40', 'aria-label': 'Dein Name zum Mitfahren' }); inp.value = n;
        const b = h('button', { class: 'btn', type: 'button', on: { click: () => { const v = inp.value.trim(); if (!v) { err.textContent = 'Name fehlt.'; inp.focus(); return; } nameEdit = false; join(r, v, err); } } }, 'Mitfahren');
        card.append(h('div', { class: 'join' }, inp, b), err);
      }
    }
    if (write && (ownRide || isOwner)) {
      card.append(h('div', { class: 'own' },
        ownRide ? h('button', { class: 'btn alt', type: 'button', on: { click: () => startEdit(r) } }, 'Bearbeiten') : null,
        h('button', { class: 'btn alt', type: 'button', on: { click: async () => { for (const p of pax) { try { await db.doc('seats/' + p.id).delete(); } catch (e) {} } del('rides/' + r.id, 'rides', r.id); } } }, 'Fahrt löschen')));
    }
    box.append(card);
  }

  const ab = $('#asks'); ab.textContent = '';
  if (asks.length) ab.append(h('h3', { text: 'Suchen noch einen Platz' }));
  for (const x of asks.slice().sort((p, q2) => (p.ts || 0) - (q2.ts || 0))) {
    const mineA = isMine('asks', x), canTake = write && mine && seatsOf(mine.id).length < mine.seats && !mineA;
    const err = h('p', { class: 'err' });
    ab.append(h('div', { class: 'ask' + (mineA ? ' me' : '') },
      h('div', {}, h('b', { text: x.name + (mineA ? ' (du)' : '') }), h('span', { text: x.to ? 'danach Richtung ' + x.to : 'Ziel offen' }), err),
      h('div', { style: 'display:flex;gap:6px' },
        canTake ? h('button', { class: 'btn alt', type: 'button', on: { click: () => take(mine, x, err) } }, 'Mitnehmen') : null,
        write && canDel('asks', x) ? h('button', { class: 'x', type: 'button', 'aria-label': 'Gesuch löschen', on: { click: () => del('asks/' + x.id, 'asks', x.id) } }, '×') : null)));
  }
}

/* Firebase Realtime Database (für GitHub Pages): gleiche Schnittstelle wie die Claude-Datenbank */
async function firebaseDb(cfg) {
  const V = '10.12.2', base = `https://www.gstatic.com/firebasejs/${V}/`;
  const app = await import(base + 'firebase-app.js');
  const rd = await import(base + 'firebase-database.js');
  const fa = app.initializeApp(cfg);
  if (cfg.recaptchaSiteKey) {
    try { const ac = await import(base + 'firebase-app-check.js'); ac.initializeAppCheck(fa, { provider: new ac.ReCaptchaV3Provider(cfg.recaptchaSiteKey), isTokenAutoRefreshEnabled: true }); }
    catch (e) { console.warn('App Check', e); }
  }
  const d = rd.getDatabase(fa), root = cfg.dbKey ? cfg.dbKey + '/' : '';
  const wrap = snap => { const docs = []; snap.forEach(ch => { const v = ch.val(); docs.push({ id: ch.key, data: () => v }); }); return { docs, metadata: { fromCache: false } }; };
  return {
    collection: n => ({
      onSnapshot: (cb, err) => rd.onValue(rd.ref(d, root + n), s => cb(wrap(s)), err),
      add: async data => { const r = rd.push(rd.ref(d, root + n)); await rd.set(r, data); return { id: r.key }; }
    }),
    doc: p => { const r = rd.ref(d, root + p); return { set: data => rd.set(r, data), delete: () => rd.remove(r) }; }
  };
}
/* ---------- Bestenliste ---------- */
let scores = [], boardShared = false, pending = null;
const myScores = () => store.get('dd-myscores', []);
const fmtT = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
function renderBoard() {
  const list = (boardShared ? scores : store.get('dd-localscores', []))
    .filter(e => typeof e.score === 'number' && e.name)
    .sort((x, y) => (y.score - x.score) || ((x.time || 999) - (y.time || 999))).slice(0, 15);
  const ol = $('#ranks'); ol.textContent = '';
  if (!list.length) { ol.append(h('li', { class: 'none', text: 'Noch niemand im Ziel. Doom wartet.' })); return; }
  const mine = myScores();
  for (const e of list) ol.append(h('li', { class: mine.includes(e.id) || e.local ? 'me' : null },
    h('span', { class: 'nm', text: e.name }), h('span', { class: 'sc', text: String(e.score) }),
    h('span', { class: 'dt', text: `${e.coins ?? 0} Münzen · ${e.pop ?? 0} Popcorn · ${e.hits ?? 0} Treffer · ${fmtT(e.time || 0)}` })));
  $('#boardNote').textContent = boardShared ? '' : 'Diese Liste ist nur auf deinem Gerät gespeichert.';
}
const ov = $('#gOver');
addEventListener('dd-win', e => {
  pending = e.detail;
  $('#sfScore').textContent = `${pending.score} / ${pending.max}`;
  $('#sfErr').textContent = ''; $('#sfName').value = store.get('dd-name', '');
  $('#scoreForm').hidden = false; $('#sfDone').hidden = true; ov.hidden = false;
});
addEventListener('dd-dead', e => {
  pending = null; $('#scoreForm').hidden = true;
  $('#sfDone').hidden = false; $('#sfDone').textContent = `Game over · ${e.detail.pct} % geschafft`;
  ov.hidden = false;
});
addEventListener('dd-reset', () => { pending = null; ov.hidden = true; });
$('#ovRestart').addEventListener('click', () => { ov.hidden = true; if (window.Game) Game.restart(); });
$('#scoreForm').addEventListener('submit', async ev => {
  ev.preventDefault();
  const err = $('#sfErr'), name = $('#sfName').value.trim().slice(0, 16);
  if (!pending) return;
  if (!name) { err.textContent = 'Doom will deinen Namen wissen.'; $('#sfName').focus(); return; }
  store.set('dd-name', name);
  const entry = { name, score: pending.score, coins: pending.coins, pop: pending.pop, hits: pending.hits, time: pending.time, ts: Date.now() };
  $('#sfSave').disabled = true;
  let saved = false, id = null;
  if (db && boardShared) {
    try { const ref = await db.collection('scores').add(entry); id = ref.id; store.set('dd-myscores', [...myScores(), ref.id]); saved = true; }
    catch (e) { console.warn(e); }
  }
  if (!saved) { const loc = store.get('dd-localscores', []); loc.push({ ...entry, local: true }); store.set('dd-localscores', loc); }
  $('#sfSave').disabled = false; pending = null; $('#scoreForm').hidden = true;
  const all = (saved ? [...scores.filter(x => x.id !== id), { ...entry, id }] : store.get('dd-localscores', [])).sort((x, y) => (y.score - x.score) || ((x.time || 999) - (y.time || 999)));
  const rank = all.findIndex(x => x.score === entry.score && x.name === entry.name && x.ts === entry.ts) + 1;
  $('#sfDone').hidden = false; $('#sfDone').textContent = rank ? `Eingetragen: Platz ${rank}!` : 'Eingetragen!';
  renderBoard();
});
renderBoard();

async function initDb() {
  const fb = window.FB_CONFIG;
  if (fb && fb.apiKey && fb.databaseURL) {
    try { db = await firebaseDb(fb); } catch (e) { console.warn(e); db = null; }
    if (!db) { status('warn', 'Die Fahrtenliste ist gerade nicht erreichbar. Der WhatsApp-Link geht immer.'); applyRO(); return; }
    isOwner = false; applyRO(); return subscribeAll();
  }
  const c = window.claude;
  if (!c || typeof c.use !== 'function') { status('warn', 'Die Fahrtenliste ist hier nicht erreichbar. Der WhatsApp-Link geht immer.'); applyRO(); return; }
  try { db = await c.use('db'); } catch (e) { db = null; }
  try { user = await c.use('user'); } catch (e) { user = null; }
  if (!db) { status('warn', 'Melde dich bei Claude an, um die Fahrten zu sehen. Oder nimm den WhatsApp-Link.'); applyRO(); return; }
  try { isOwner = user ? !!(await user.isOwner()) : false; } catch (e) {}
  try { const cw = user ? await user.can('data.write') : null; if (cw === false) readOnly = true; } catch (e) {}
  applyRO();
  subscribeAll();
}
function subscribeAll() {
  const timer = setTimeout(() => { if (!loaded.rides) status('warn', 'Die Liste antwortet gerade nicht. Gleich nochmal reinschauen.'); }, 10000);
  const sub = (col, set) => db.collection(col).onSnapshot(snap => {
    set(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    if (!snap.metadata.fromCache) { loaded[col] = true; if (col === 'rides') { clearTimeout(timer); if (!readOnly) status('live', 'Live. Änderungen sehen alle sofort.'); } }
    else if (col === 'rides') loaded.rides = true;
    render();
  }, e => { console.warn(e); clearTimeout(timer); status('warn', 'Die Fahrten-Liste ist gerade nicht erreichbar.'); loaded[col] = true; render(); });
  sub('rides', v => rides = v.filter(r => r.seats > 0));
  sub('seats', v => seats = v);
  sub('asks', v => asks = v);
  boardShared = true;
  db.collection('scores').onSnapshot(snap => { scores = snap.docs.map(d => ({ id: d.id, ...d.data() })); renderBoard(); }, e => { console.warn(e); boardShared = false; renderBoard(); });
}
render();
initDb();
}
