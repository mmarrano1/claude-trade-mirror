/* SRM Finance on the phone (2.6): one Overview page and Settings, read-only.
   data.json is locked on the owner's Mac (signal_lab/mirror.py): PBKDF2-SHA256 makes two keys from the code,
   AES-256-CBC locks the snapshot, HMAC-SHA256 seals it. This page checks the seal, unlocks it and draws two places:
   - Overview: the account, what needs the owner, "Is it paying for itself?", what they own, the Firm in a few lines,
     what's coming up, and one field to ask the Firm.
   - Settings (the gear): check how the Mac is doing, tweak what this phone can change, and About.
   ct.js (= signal_lab/web/app.js) lends the order box (CT.place), the sign-in warning, the freshness line, the meter
   and What's new. Nothing here can change the account; there are no buttons that act on it. */
(() => {
'use strict';
const LS_KEY = 'ctm.key', LS_ENV = 'ctm.env', LS_Q = 'ctm.q';
const REFRESH_MS = 5 * 60 * 1000;
// which version of the screens this page is (signal_lab/mirror.py stamps it); data.json says which one is newest
const BUILD = (document.querySelector('meta[name="ct-build"]') || {}).content || '';
// SRM Finance's version, shown by the name (one number for the Mac and the phone: ct.js = signal_lab/web/app.js holds it)
const VER = window.CT_VERSION ? 'v' + window.CT_VERSION : '';
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// The small Santa hat on the wordmark: December 1 to 31 by this device's own date (CT.xmas from the shared screens if it exists)
function xmas() { try { if (window.CT && typeof CT.xmas === 'function') return !!CT.xmas(); } catch (e) { /* use the date */ } return new Date().getMonth() === 11; }
const HAT = '<svg class="hat" aria-hidden="true" focusable="false" viewBox="0 0 20 16"><path d="M2.5 12C3 6 8 1.5 14.5 3.2 12.6 5.4 12.7 8.6 13.6 12Z" fill="#C8453F"/><rect x="1" y="10.8" width="14.5" height="3.6" rx="1.8" fill="#E7E9EC"/><circle cx="16" cy="3.6" r="2.1" fill="#E7E9EC"/></svg>';
const hatHTML = () => xmas() ? HAT : '';
const verTag = () => VER ? `<sup class="w-ver">${esc(VER)}</sup>` : '';
const MINUS = '−';
const isNum = v => typeof v === 'number' && isFinite(v);
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
function D(s) { const [y, m, d] = String(s).slice(0, 10).split('-').map(Number); return new Date(y, (m || 1) - 1, d || 1); }
const ET = (() => { try { return new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit',
  day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }); } catch (e) { return null; } })();
function etNow(t) {
  if (!ET) return null;
  const p = {};
  for (const x of ET.formatToParts(new Date(t == null ? Date.now() : t))) p[x.type] = x.value;
  return { day: `${p.year}-${p.month}-${p.day}`, min: (+p.hour % 24) * 60 + +p.minute };
}
// 2.8: every time on the phone is Eastern, the market's clock (the Mac's pages moved to Eastern in 2.6). A phone set to
// another zone sees " ET" after each time, so "9:45 AM" is never read as its own 9:45.
const devDay = t => { const d = new Date(t); return { day: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`, min: d.getHours() * 60 + d.getMinutes() }; };
const etOf = t => etNow(t) || devDay(t);
const away = () => { const e = etNow(); return !!e && e.min !== devDay(Date.now()).min; };
const tzTag = () => away() ? ' ET' : '';
function clock(t) { return clockMin(etOf(t).min) + tzTag(); }
const daysAgo = t => Math.round((Date.parse(etOf(Date.now()).day + 'T12:00:00Z') - Date.parse(etOf(t).day + 'T12:00:00Z')) / 864e5);
function dayName(t, n) {  // "yesterday ", "Mon ", "Dec 4 " (nothing for today)
  const iso = etOf(t).day;
  return n === 0 ? '' : n === 1 ? 'yesterday ' : n > 0 && n < 6 ? DOW[isoDow(iso)] + ' ' : fmtD(iso, 'md') + ' ';
}
function when(t) {
  if (!isFinite(t)) return '';
  const n = daysAgo(t);
  return (n === 0 ? 'today' : n === -1 ? 'tomorrow' : dayName(t, n).trim()) + ' at ' + clock(t);
}
// A time from the Mac: with its zone ("…-05:00"), or without one ("2026-12-11T02:00:00", the Mac's own clock). Those
// are read on the Mac's clock (the zone its copy was made in), not this phone's.
function tp(s) {
  if (typeof s === 'number') return s;
  const x = String(s || '');
  if (!x) return NaN;
  if (/^\d{4}-\d\d-\d\dT\d\d:\d\d(:\d\d(\.\d+)?)?$/.test(x)) {
    const z = /([+-]\d\d:\d\d|Z)$/.exec(String((state.snap || {}).made || ''));
    if (z) return Date.parse(x + z[1]);
  }
  return Date.parse(x);
}
const isoAdd = (iso, n) => { const d = new Date(iso + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const isoDow = iso => new Date(iso + 'T12:00:00Z').getUTCDay();
const weekday = iso => isoDow(iso) % 6 !== 0;
const hm = s => { const [h, m] = String(s).split(':').map(Number); return h * 60 + (m || 0); };
const clockMin = m => `${(Math.floor(m / 60) % 12) || 12}:${String(m % 60).padStart(2, '0')} ${m < 720 ? 'AM' : 'PM'}`;
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
function dayWord(iso, today) {
  const n = Math.round((Date.parse(iso + 'T12:00:00Z') - Date.parse(today + 'T12:00:00Z')) / 864e5);
  return n === 0 ? 'today' : n === 1 ? 'tomorrow' : n > 1 && n < 7 ? DAYS[isoDow(iso)] : fmtD(iso);
}
function marketNow(t) {
  const cal = (state.snap || {}).cal, e = etNow(t);
  if (!cal || !e) return null;
  const hol = cal.holidays || {}, early = new Set(cal.early || []);
  const trading = iso => weekday(iso) && !hol[iso], closes = iso => early.has(iso) ? 780 : 960;
  if (trading(e.day) && e.min >= 570 && e.min < closes(e.day))
    return { open: true, text: `Market open · closes at ${clockMin(closes(e.day))}${tzTag()}${early.has(e.day) ? ' (early close)' : ''}` };
  const why = hol[e.day] ? `closed for ${hol[e.day]}` : !weekday(e.day) ? 'closed for the weekend' : e.min < 570 ? 'not open yet' : 'closed for the day';
  let d = e.day;
  if (!(trading(d) && e.min < 570)) { do d = isoAdd(d, 1); while (!trading(d)); }
  return { open: false, text: `Market ${why} · opens ${dayWord(d, e.day)} at 9:30 AM${tzTag()}${early.has(d) ? ' (closes 1 PM)' : ''}` };
}
// the Mac's automatic scans run on weekdays (holidays too); the copy reaches phones a minute or two later
function scanSlot(t, dir) {
  const cal = (state.snap || {}).cal, e = etNow(t);
  if (!cal || !e || !(cal.scans || []).length) return null;
  const times = cal.scans.map(hm).sort((a, b) => dir * (a - b)), grace = dir > 0 ? 0 : 25;
  for (let k = 0, d = e.day; k < 9; k++, d = isoAdd(d, dir)) {
    if (!weekday(d)) continue;
    const m = times.find(x => k > 0 || (dir > 0 ? x > e.min : x + grace <= e.min));
    if (m != null) return { day: d, min: m, today: e.day };
  }
  return null;
}
function nextScanText(t) {
  const n = scanSlot(t, 1);
  return n ? `${dayWord(n.day, n.today)} around ${clockMin(n.min)}${tzTag()}` : '';
}
function readJSON(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }
function writeJSON(k, v) { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* private mode */ } }
const te = new TextEncoder(), td = new TextDecoder();
const b64d = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
function b64e(u) { let s = ''; for (let i = 0; i < u.length; i++) s += String.fromCharCode(u[i]); return btoa(s); }
const norm = c => String(c || '').toLowerCase().replace(/[^a-z0-9]/g, '');
function cat(...parts) {
  const out = new Uint8Array(parts.reduce((a, p) => a + p.length, 0));
  let o = 0; for (const p of parts) { out.set(p, o); o += p.length; }
  return out;
}
/* Audit fix F (PHONE-1, CMP-7): the keys made from the code are Web Crypto keys that can't be read back out
   ("non-extractable"), not bytes. They live in this page's memory. Only when the owner ticks "Remember on this device"
   (off by default) are they kept, in this device's IndexedDB (never in localStorage), for KEEP_DAYS; then the code is
   asked for again. A reload for newer screens hands them over through IndexedDB for a moment ('hand') and takes them
   straight back. Before this, the key itself sat in localStorage (ctm.key), which any page on the same github.io
   address could read; a phone that still has it moves it to IndexedDB once (migrateKey) and the old copy is deleted.
   The site still shares its github.io address with the owner's other GitHub Pages sites: a separate address is the
   full fix (a decision for the owner). */
const KEEP_DAYS = 30;
const IDB = { p: null };
function idb() {
  if (IDB.p) return IDB.p;
  IDB.p = new Promise((res, no) => {
    try {
      const rq = indexedDB.open('ctm', 1);
      rq.onupgradeneeded = () => rq.result.createObjectStore('k');
      rq.onsuccess = () => res(rq.result);
      rq.onerror = () => no(rq.error || new Error('idb'));
      rq.onblocked = () => no(new Error('idb blocked'));
    } catch (e) { no(e); }
  });
  IDB.p.catch(() => { IDB.p = null; });
  return IDB.p;
}
async function idbDo(mode, fn) {
  const db = await Promise.race([idb(), wait(3e3).then(() => { throw new Error('timeout'); })]);
  return new Promise((res, no) => {
    const tx = db.transaction('k', mode), rq = fn(tx.objectStore('k'));
    tx.oncomplete = () => res(rq ? rq.result : undefined);
    tx.onerror = tx.onabort = () => no(tx.error || new Error('idb'));
  });
}
const idbGet = k => idbDo('readonly', s => s.get(k)).catch(() => null);
const idbPut = (k, v) => idbDo('readwrite', s => s.put(v, k)).then(() => true, () => false);
const idbDel = k => idbDo('readwrite', s => s.delete(k)).then(() => true, () => false);
const fits = (k, env) => !!(k && env && k.ek && k.mk && k.salt === env.salt && k.rounds === env.rounds);
async function keysFrom(bits, env) {
  const a = bits.slice(0, 32), b = bits.slice(32);
  try {
    const ek = await crypto.subtle.importKey('raw', a, { name: 'AES-CBC' }, false, ['encrypt', 'decrypt']);
    const mk = await crypto.subtle.importKey('raw', b, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
    return { salt: env.salt, rounds: env.rounds, ek, mk };
  } finally { bits.fill(0); a.fill(0); b.fill(0); }  // the bytes aren't kept anywhere
}
async function derive(code, env) {
  const base = await crypto.subtle.importKey('raw', te.encode(norm(code)), 'PBKDF2', false, ['deriveBits']);
  return keysFrom(new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: b64d(env.salt), iterations: env.rounds }, base, 512)), env);
}
async function unlock(env, keys) {
  if (!fits(keys, env)) throw new Error('code');
  const salt = b64d(env.salt), iv = b64d(env.iv), ct = b64d(env.ct);
  if (!await crypto.subtle.verify('HMAC', keys.mk, b64d(env.mac), cat(te.encode(`ctm1:${env.rounds}:`), salt, iv, ct))) throw new Error('code');
  const buf = await crypto.subtle.decrypt({ name: 'AES-CBC', iv }, keys.ek, ct);
  if (env.z === 'gzip') return JSON.parse(await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).text());
  return JSON.parse(td.decode(buf));
}
async function migrateKey() {  // a phone from before the fix kept the key's bytes in localStorage: move them out once
  const old = readJSON(LS_KEY); if (!old) return;
  try { if (old.bits && old.salt && old.rounds) await idbPut('key', Object.assign(await keysFrom(b64d(old.bits), old), { at: Date.now() })); } catch (e) { /* asks for the code */ }
  writeJSON(LS_KEY, null);
}
async function takeHand() {  // keys handed over across a reload for newer screens (used once, for two minutes at most)
  const h = await idbGet('hand'); if (!h) return null;
  await idbDel('hand');
  return h.until > Date.now() && h.env && fits(h, h.env) ? h : null;
}
async function savedKeys(env) {  // the keys this device remembers (the owner ticked Remember), while they last
  const k = await idbGet('key');
  if (!k) { state.remembered = false; return null; }
  if (!(Date.now() - (k.at || 0) < KEEP_DAYS * 864e5)) { await idbDel('key'); writeJSON(LS_ENV, null); state.remembered = false; ui.expired = true; return null; }
  state.remembered = true; state.keptAt = k.at;
  return fits(k, env) ? k : null;
}
async function forgetKeys() { await idbDel('key'); await idbDel('hand'); writeJSON(LS_KEY, null); writeJSON(LS_ENV, null); state.remembered = false; }
// the question this phone is waiting on: in memory, and on the device only locked with the same keys (it was plain text)
async function keepQ(w) {
  state.wq = w || null;
  if (!w) { writeJSON(LS_Q, null); return; }
  try { writeJSON(LS_Q, await seal({ local: 'q', q: w.q, at: w.at })); } catch (e) { writeJSON(LS_Q, null); }
}
async function loadQ() {
  const s = readJSON(LS_Q); if (!s || state.wq || !state.keys) return;
  if (typeof s.q === 'string') { await keepQ({ q: s.q, at: s.at }); return; }  // an older phone's plain note: lock it
  try { const o = await unlock(s, state.keys); state.wq = o && o.local === 'q' ? { q: o.q, at: o.at } : null; } catch (e) { writeJSON(LS_Q, null); }
}
// 2.6.2: every network call gives up after a while (a captive portal or one bar of signal left "Updating",
// "Unlocking" and "Sending" waiting forever). The timer runs until the body is read; `as` = 'json' reads it here.
async function tfetch(u, o = {}, ms = 15e3, as) {
  const c = window.AbortController ? new AbortController() : null;
  let t = 0;
  const late = new Promise((_, no) => { t = setTimeout(() => { if (c) c.abort(); no(new Error('timeout')); }, ms); });
  late.catch(() => {});  // only the race below listens to it
  try {
    const r = await Promise.race([fetch(u, c ? Object.assign({}, o, { signal: c.signal }) : o), late]);
    if (as && r.ok) r.data = await Promise.race([r[as](), late]);
    return r;
  } catch (e) {
    throw e && (e.name === 'AbortError' || e.message === 'timeout') ? new Error('timeout') : e;
  } finally { clearTimeout(t); }
}
const netErr = e => e && e.message === 'timeout' ? 'The connection is too slow right now' : 'Couldn’t reach the inbox';
async function fetchEnv() {
  // data.z.json is the same locked copy squeezed with gzip (a third of the download); older Safari reads data.json
  const z = 'DecompressionStream' in window;
  let r = await tfetch((z ? 'data.z.json' : 'data.json') + '?t=' + Date.now(), { cache: 'no-store' }, 15e3, 'json');
  if (!r.ok && z) r = await tfetch('data.json?t=' + Date.now(), { cache: 'no-store' }, 15e3, 'json');
  if (!r.ok) throw new Error('HTTP ' + r.status);
  const env = r.data;
  if (env.app !== 'claude-trade-mirror') throw new Error('not a mirror file');
  return env;
}
function lockMsg(text, ok) { const m = $('#lock-msg'); m.textContent = text || ''; m.classList.toggle('ok', !!ok); }
/* ---------- the one full-screen moment: big words and a blinking cursor (#pv in index.html) ----------
   Up while the page opens slowly, while the owner asks for a newer copy, and while newer screens load. The words
   change ("Almost done"), then it lifts away and the page underneath is already drawn: nothing snaps, and nothing
   under it can be tapped. With "reduce motion" on, the same words appear and go without moving. */
const calm = () => !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
const wait = ms => new Promise(res => setTimeout(res, ms));
const PV = { tm: 0, t0: 0 };
const veilUp = () => { const el = $('#pv'); return !!el && !el.hidden; };
function held(on) { ['#app', '#lock'].forEach(s => { const el = $(s); if (el) el.inert = !!on; }); }
function veilShow(head, line, instant) {
  const el = $('#pv'); if (!el) return;
  clearTimeout(PV.tm);
  const late = $('.pv-late', el); if (late) late.remove();
  el.classList.remove('boot', 'out');
  $('#pv-w').textContent = head; $('#pv-line').textContent = line || '';
  if (el.hidden) { el.classList.remove('in'); el.hidden = false; if (!instant && !calm()) void el.offsetWidth; }
  el.classList.add('in');
  PV.t0 = Date.now();
  // 2.6.2: the page under it goes inert, so focus comes up here (and goes back after); a wait that runs long
  // offers a way out onto the last copy instead of only "close the app"
  const a = document.activeElement;
  if (a && a !== document.body && !el.contains(a)) PV.back = a;
  held(true);
  try { el.focus({ preventScroll: true }); } catch (e) { /* older Safari */ }
  PV.left = false; veilEsc(false); clearTimeout(PV.esc);
  PV.esc = setTimeout(() => veilEsc(true), 6e3);
}
function veilEsc(on) {  // "Show the last copy": only when there is a copy under the big words to go back to
  const b = $('#pv-out'); if (!b) return;
  b.hidden = !(on && state.snap && !state.reloading && $('#lock').hidden);
}
function veilSay(head, line) {
  const el = $('#pv'); if (!el || el.hidden) return;
  const w = $('#pv-w'), l = $('#pv-line'), late = $('.pv-late', el); if (late) late.remove();
  const set = () => { w.textContent = head; l.textContent = line || ''; w.classList.remove('sw'); l.classList.remove('sw'); };
  if (calm() || el.classList.contains('boot')) set(); else { w.classList.add('sw'); l.classList.add('sw'); setTimeout(set, 130); }
  el.classList.remove('boot');
  PV.t0 = Date.now();
}
function veilOut() {
  const el = $('#pv');
  held(false);
  clearTimeout(PV.esc); veilEsc(false);
  if (!el || el.hidden) return Promise.resolve();
  return new Promise(res => {
    const end = () => {
      const had = el.contains(document.activeElement);
      el.hidden = true; el.classList.remove('out', 'in', 'boot');
      const b = PV.back; PV.back = null;  // 2.6.2: focus goes back where it was, if that is still on the page
      if (had && b && b.isConnected && !b.closest('[hidden]')) { try { b.focus({ preventScroll: true }); } catch (e) { /* gone */ } }
      res();
    };
    clearTimeout(PV.tm);
    if (calm() || document.hidden) { end(); return; }
    el.classList.add('out'); PV.tm = setTimeout(end, 440);
  });
}
function enter(el) { if (!el || calm()) return; el.classList.remove('enter'); void el.offsetWidth; el.classList.add('enter'); }
const NO_NET = 'Can’t reach the mirror right now. Check the connection and try again.';
function showLock(msg, ok) {
  if (window.CT && CT.whatsNew && CT.whatsNew.hide) CT.whatsNew.hide();  // never the What's new screen over the lock
  const lock = $('#lock'), was = lock.hidden;
  $('#app').hidden = true; lock.hidden = false;
  if (was) enter(lock);
  lockMsg(msg || '', ok);
  veilOut();
  setTimeout(() => { const c = $('#code'); if (c && !('ontouchstart' in window)) c.focus(); }, 50);
}
async function boot() {
  $('#lock-hat').outerHTML = hatHTML();
  $('#lock h1').insertAdjacentHTML('beforeend', verTag());
  wire();
  if (!window.crypto || !crypto.subtle) { showLock('This browser can’t unlock the mirror. Open the link in Safari.'); return; }
  let resumed = false;  // this page was just reloaded for newer screens: the same big words carry on, then lift
  try { resumed = sessionStorage.getItem('ctm.veil') === '1'; sessionStorage.removeItem('ctm.veil'); } catch (e) { /* private mode */ }
  if (resumed) { veilShow('Almost done', 'Finishing up', true); state.holdUntil = Date.now() + 900; }
  await migrateKey();
  const hand = await takeHand(), cached = hand ? hand.env : readJSON(LS_ENV), keys = hand || await savedKeys(cached);
  if (hand) await savedKeys(null);  // only to learn whether this device remembers the code (for Settings)
  if (cached && keys) {
    try { const snap = await unlock(cached, keys); state.env = cached; state.keys = keys; await loadQ(); show(snap); } catch (e) { /* fall through to fetch */ }
  }
  if (!state.snap && !state.remembered && !hand) showLock(ui.expired ? `It’s been ${KEEP_DAYS} days, so this device asks for the code again.` : '');  // nothing remembered on this device: straight to the code
  else if (!state.snap && hand) state.keys = keys;  // the copy is fetched below and opened with these
  // lets the Home Screen app open without a connection (the page and the locked copy, network first; see sw.js)
  if ('serviceWorker' in navigator && window.isSecureContext) navigator.serviceWorker.register('sw.js').catch(() => {});
  await refresh(false, true);  // just opened: newer screens on the site are loaded right away
  if (!state.snap && !state.reloading && $('#lock').hidden) showLock(state.offline ? NO_NET : '');
  setInterval(() => { if (!document.hidden) refresh(); }, REFRESH_MS);
  setInterval(ageTick, 30e3);
  // 2.8: a tap on a notification while the page already shows that address: the service worker says so (sw.js)
  if ('serviceWorker' in navigator) navigator.serviceWorker.addEventListener('message', ev => {
    const d = ev.data || {}; if (d.type !== 'route' || !state.snap || !$('#w')) return;
    const h = String(d.hash || ''); if (h && h !== location.hash) location.hash = h; else route(false);
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) return;
    if (state.newBuild && reloadFor(state.newBuild)) return;  // new screens arrived while it was in the background
    if (Date.now() - state.lastCheck > 60e3) refresh(false, true);
  });
}
// A Home Screen app keeps running the screens it opened with until iOS closes it. When the site has newer ones,
// load them: once per version (a cached page can't loop), and not while the code is half typed. The big "Updating"
// words cover the reload, and the page that comes back finishes the sentence ("Almost done") before it shows.
function reloadFor(b, again) {
  const c = $('#code');
  if (!b || b === BUILD || state.reloading || (c && c.value && !$('#lock').hidden)) return false;
  try {
    if (!again && sessionStorage.getItem('ctm.reload') === b) return false;
    sessionStorage.setItem('ctm.reload', b);
    if (state.snap) sessionStorage.setItem('ctm.veil', '1');
  } catch (e) { return false; }
  state.reloading = true;
  if (state.snap) veilShow('Updating', 'Getting the newest screens');
  // a device that doesn't remember the code hands its keys to the reloaded page for a moment (takeHand), so newer
  // screens don't ask for the code again
  const hand = state.keys && !state.remembered && state.env ? idbPut('hand', Object.assign({}, state.keys, { env: state.env, until: Date.now() + 120e3 })) : null;
  setTimeout(() => Promise.race([hand, wait(1500)]).then(() => location.reload()), state.snap && !calm() ? 520 : 0);
  return true;
}
function refresh(manual, opening) {
  if (state.job) return state.job;
  state.job = refresh1(manual, opening).finally(() => { state.job = null; });
  return state.job;
}
async function refresh1(manual, opening) {
  try {
    const env = await fetchEnv();
    if (env.build && BUILD && env.build !== BUILD) {
      if ((opening || manual || !state.snap) && reloadFor(env.build)) return;
      state.newBuild = env.build;  // while someone is reading, wait until the app is opened again
    }
    state.lastCheck = Date.now(); state.offline = false;
    if (state.snap && state.env && env.iv === state.env.iv) return;
    const keys = fits(state.keys, env) ? state.keys : await savedKeys(env);
    state.env = env;
    if (!keys) state.keys = null;  // made for an older code
    if (keys) {
      try { const snap = await unlock(env, keys); state.keys = keys; if (state.remembered) writeJSON(LS_ENV, env); await loadQ(); show(snap); return; }
      catch (e) { if (e && e.message === 'code') { await forgetKeys(); state.keys = null; } }
    }
    if (state.snap) { state.snap = null; showLock('The code changed. The new one is on the Mac: Settings → This Mac → Your phone → Show the code.'); }
  } catch (e) {
    state.offline = true;
    if (!state.snap && !$('#lock').hidden) lockMsg(NO_NET);
  } finally {
    if (state.snap) ageTick();
  }
}
// the header's age, and (2.8) the Overview's "these numbers are old" line once the Mac misses a scan or the phone goes offline
function ageTick() {
  renderTop();
  const k = staleKey(); if (!state.snap || k === ui.staleK) return;
  ui.staleK = k; if (ui.page === 'home' && $('#w') && !veilUp()) paint('soft');
}
async function onUnlock(ev) {
  ev.preventDefault();
  const code = $('#code').value;
  if (norm(code).length < 4) { lockMsg('Type the code for this copy.'); return; }
  const go = $('#go');
  if (go.disabled) return;  // 2.6.2: one unlock at a time
  go.disabled = true; go.setAttribute('aria-busy', 'true'); go.innerHTML = 'Unlocking<i class="cur" aria-hidden="true"></i>'; lockMsg('');
  try {
    let env = state.env;
    if (!env) {  // 2.6.2: "can't reach it" is only for the download; a copy that won't open says so on its own
      try { env = await fetchEnv(); } catch (e) { lockMsg(e && e.message === 'timeout' ? 'The connection is too slow right now. Try again in a moment.' : NO_NET); return; }
    }
    state.env = env;
    const keys = await derive(code, env);
    let snap;
    try { snap = await unlock(env, keys); } catch (e) {
      if (!e || e.message !== 'code') {  // the seal matched, so the code is right: the copy itself didn't open here
        lockMsg(`The code is right, but this copy couldn’t be opened on this device. It tries again with ${MAC()}’s next copy.`);
        state.env = null; return;
      }
      const card = $('#lock-form'); card.classList.remove('bad'); void card.offsetWidth; card.classList.add('bad');
      lockMsg('That code didn’t work. Check it on the Mac: Settings → This Mac → Your phone → Show the code (capitals and spaces don’t matter).');
      return;
    }
    state.keys = keys; ui.expired = false;
    if ($('#remember').checked) {  // opt-in: the keys (never the code) stay on this device for KEEP_DAYS
      state.remembered = await idbPut('key', Object.assign({}, keys, { at: Date.now() }));
      state.keptAt = Date.now();
      if (state.remembered) writeJSON(LS_ENV, env);
      else toast('This device couldn’t keep the code, so it asks again next time.', 4200);
    } else await forgetKeys();  // asked each time: nothing of the code stays on this device
    await loadQ();
    $('#code').value = '';
    $('#code').blur();  // close the iPhone keyboard first: hiding a focused field left the header unpainted until the next scroll
    show(snap);
    window.scrollTo(0, 0);
  } catch (e) {
    lockMsg('This device couldn’t unlock it. Try again, or open the link in Safari.');  // 2.6.2: not a connection problem
  } finally { go.disabled = false; go.removeAttribute('aria-busy'); go.textContent = 'Unlock'; }
}
function freshness(made) {
  const t = tp(made), now = new Date(), hours = (now - t) / 36e5;
  if (!isFinite(t)) return { cls: 'old', text: 'Unknown age', short: 'Unknown age' };
  const short = dayName(t, daysAgo(t)) + clock(t);
  // behind = a scheduled scan came and went without a newer copy (the Mac was asleep, off or away)
  const exp = scanSlot(now, -1), got = etNow(t);
  let behind;
  if (exp && got) behind = got.day < exp.day || (got.day === exp.day && got.min < exp.min - 10);
  else { const d = now.getDay(); behind = hours > (d === 0 || d === 6 || (d === 1 && now.getHours() < 11) ? 72 : 26); }
  if (behind) return { cls: hours > 72 ? 'old' : 'stale', text: 'From ' + short, short, behind: true };
  return { cls: '', text: 'Updated ' + short, short };
}
// The owner asked for a newer copy (the pill in the header, or Settings → Check now). The whole screen says so in
// big letters, says what it found, and lifts away onto a page that is already up to date.
async function checkNow() {
  if (state.checking || state.reloading || !state.snap) return;
  state.checking = true;
  try {
    const before = state.env && state.env.iv, t0 = Date.now();
    veilShow('Updating', `Looking for a newer copy from ${MAC()}`);
    if (state.job) await state.job;
    await refresh(true);
    await wait(Math.max(0, 750 - (Date.now() - t0)));
    if (state.reloading) return;      // newer screens: the page is loading them under the same words
    if (!state.snap) return;          // the code changed: the lock screen took over
    if (PV.left) {                    // 2.6.2: the owner went back to the last copy while it looked: say how it ended
      if (state.offline) toast('Still no connection. This is the last copy.', 4200, true);
      else if (state.env && state.env.iv !== before) toast('A newer copy came in.');
      return;
    }
    if (state.offline) { veilSay('No connection', 'Showing the last copy'); await wait(1300); }
    else if (state.env && state.env.iv !== before) { veilSay('Almost done', 'Finishing up'); await wait(800); }
    else {
      const f = freshness(state.snap.scanned_at || state.snap.made), next = nextScanText();
      veilSay('Up to date', f.behind ? `Nothing newer yet: ${MAC()} missed its last check` : next ? `Next update ${next}` : 'Nothing newer yet');
      await wait(1150);
    }
    await veilOut();
    whatsNew();
  } finally { state.checking = false; if (ui.page === 'settings') paint('quick'); }
}

/* ---------- notifications (signal_lab/push.py on the Mac sends them; this device only subscribes) ---------- */
const LS_PUSH = 'ctm.push';
const push = { st: 'checking', id: null, err: '', busy: false, sending: false };  // 2.6.2: busy = turning on/off, sending = a test
const withTimeout = (p, ms) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error('timeout')), ms))]);
const b64u = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - s.length % 4) % 4)), c => c.charCodeAt(0));
async function subId(ep) { const h = new Uint8Array(await crypto.subtle.digest('SHA-256', te.encode(ep))); return Array.from(h.slice(0, 6), b => b.toString(16).padStart(2, '0')).join(''); }
async function seal(obj) {
  const k = state.keys; if (!k) throw new Error('locked');
  const salt = b64d(k.salt), iv = crypto.getRandomValues(new Uint8Array(16));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-CBC', iv }, k.ek, te.encode(JSON.stringify(obj))));
  const mac = new Uint8Array(await crypto.subtle.sign('HMAC', k.mk, cat(te.encode(`ctm1:${k.rounds}:`), salt, iv, ct)));
  return { app: 'claude-trade-push', v: 1, rounds: k.rounds, salt: k.salt, iv: b64e(iv), ct: b64e(ct), mac: b64e(mac) };
}
const devName = () => /iPad/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1) ? 'iPad' : /iPhone/.test(navigator.userAgent) ? 'iPhone' : 'Browser';
async function tellMac(sub, on) {
  const p = (state.snap || {}).push;
  if (!p || !state.keys) throw new Error('locked');
  const j = sub.toJSON ? sub.toJSON() : sub;
  const r = await tfetch('https://ntfy.sh/' + encodeURIComponent(p.inbox), { method: 'POST', body: JSON.stringify(await seal({ sub: j, on, name: devName(), at: Date.now() })) });
  if (!r.ok) throw new Error('inbox ' + r.status);
  writeJSON(LS_PUSH, { id: await subId(j.endpoint), sent: Date.now(), on });
}
function pushDraw() { if (ui.page === 'settings' && $('#w') && state.snap) paint('quick'); }
async function pushCheck(mine) {
  if (push.busy && !mine) return;  // 2.6.2: a new copy landing mid-tap doesn't redraw "Waiting" away
  const p = (state.snap || {}).push, app = navigator.standalone || (window.matchMedia && matchMedia('(display-mode: standalone)').matches);
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (!p || !p.key) push.st = 'none';
  else if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) push.st = ios && !app ? 'need-home' : 'unsupported';
  else if (Notification.permission === 'denied') push.st = 'blocked';
  else {
    try {
      const reg = await withTimeout(navigator.serviceWorker.ready, 10e3);
      const sub = await withTimeout(reg.pushManager.getSubscription(), 10e3);
      if (!sub || Notification.permission !== 'granted') push.st = 'off';
      else {
        push.id = await subId(sub.endpoint);
        if ((p.on || []).includes(push.id)) push.st = 'on';
        else {
          push.st = 'pending';
          const last = readJSON(LS_PUSH) || {};
          if (last.id !== push.id || Date.now() - (last.sent || 0) > 3600e3) await tellMac(sub, true).catch(() => {});
        }
      }
    } catch (e) { push.st = 'error'; push.err = 'This device didn’t answer. Close the app and open it again.'; }
  }
  pushDraw();
}
async function pushOn() {
  if (push.busy) return;  // 2.6.2: a second tap waits for the first
  push.busy = true; push.st = 'working'; push.err = ''; pushDraw();
  try {
    if (await withTimeout(Notification.requestPermission(), 60e3) !== 'granted') { await pushCheck(true); return; }
    const reg = await withTimeout(navigator.serviceWorker.ready, 10e3);
    const sub = (await withTimeout(reg.pushManager.getSubscription(), 10e3))
      || await withTimeout(reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64u(state.snap.push.key) }), 20e3);
    await tellMac(sub, true);
    await pushCheck(true);
  } catch (e) {
    push.st = 'error'; push.err = 'Couldn’t turn them on: ' + (e && e.message === 'timeout' ? 'this device or the connection didn’t answer' : (e && e.message) || 'unknown problem') + '. Try again.';
    pushDraw();
  } finally { push.busy = false; }
}
// 2.6.2: one tap at a time, a "Turning off" state while it works, and "off" only when this device says it is
// True once this device has no subscription left: the Mac is told (sealed, while the keys are still here) and the
// device's own subscription is ended, so nothing more can arrive even if the Mac never hears
async function pushStop(ms = 10e3) {
  if (!('serviceWorker' in navigator) || !('PushManager' in window)) return true;
  const reg = await withTimeout(navigator.serviceWorker.getRegistration(), ms);
  const sub = reg && reg.pushManager ? await withTimeout(reg.pushManager.getSubscription(), ms) : null;
  if (!sub) return true;
  await withTimeout(tellMac(sub, false), ms).catch(() => {});
  return await withTimeout(sub.unsubscribe(), ms) !== false;
}
async function pushOff() {
  if (push.busy) return;
  push.busy = true; push.st = 'stopping'; push.err = ''; pushDraw();
  let ok = false;
  try { ok = await pushStop(); } catch (e) { ok = false; }
  push.busy = false;
  if (ok) writeJSON(LS_PUSH, null);
  await pushCheck();
  if (ok) toast('Notifications are off on this device');
  else toast('Couldn’t turn them off on this device. Try again.', 5200, true);
}
// Audit fix F (PHONE-4): "Lock this device" closes everything this device has: notifications first (they carry
// tickers and prices to the lock screen), then the remembered keys, the locked copy kept for offline use, and the
// question it was waiting on. If the notifications can't be ended here, the lock still happens and says what to do.
async function lockDevice() {
  if (ui.locking) return;
  clearTimeout(ui.lockTm); ui.lockArm = 0; ui.locking = true; paint('quick');
  let still = false;
  if (state.snap && !['none', 'need-home', 'unsupported', 'blocked'].includes(push.st)) {
    try { still = !(await pushStop(6e3)); } catch (e) { still = true; }
  }
  await forgetKeys();
  writeJSON(LS_Q, null); writeJSON(LS_PUSH, null);
  state.keys = null; state.wq = null; state.snap = null; state.fastUntil = 0; state.askTry = null;
  push.st = 'checking'; push.id = null; push.err = '';
  ui.locking = false; ui.page = 'home'; ui.pushed = false; ui.homeY = 0; ui.q = ''; ui.place = {};
  try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { /* file pages */ }
  showLock(still ? 'Locked. This device may still get notifications: turn them off in the iPhone’s Settings → Notifications → SRM Finance.'
    : 'Locked. The code is needed again on this device, and notifications are off here.', !still);
  window.scrollTo(0, 0);
}
// "Send a test": a sealed note to the Mac's inbox; the Mac answers with one notification to this device only
// 2.6.2: the in-flight state lives in push.sending and Settings draws the button from it (a redraw mid-send used
// to leave a stale node disabled, or put a fresh enabled one on screen)
async function pushTest() {
  const p = (state.snap || {}).push;
  if (push.sending) return;
  if (!p || !p.inbox || !state.keys || !push.id) { toast('Turn notifications on first.'); return; }
  if (Date.now() - (push.tested || 0) < 60e3) { toast('A test is already on its way. Give it a minute.'); return; }
  push.sending = true; pushDraw();
  try {
    const r = await tfetch('https://ntfy.sh/' + encodeURIComponent(p.inbox), { method: 'POST', body: JSON.stringify(await seal({ test: push.id, at: Date.now(), name: devName() })) });
    if (!r.ok) throw new Error('inbox ' + r.status);
    push.tested = Date.now();
    toast(`Sent. ${MAC(1)} sends the test within a minute while SRM Finance is open there.`, 5200);
  } catch (e) { toast(netErr(e) + '. Check the connection and try again.', 5200, true); }
  finally { push.sending = false; pushDraw(); }
}

const state = { snap: null, env: null, keys: null, remembered: false, keptAt: 0, wq: null, lastCheck: 0, job: null, offline: false, checking: false, reloading: false, holdUntil: 0, newBuild: '', fastUntil: 0, asking: false, askTry: null };
// what the owner has open on the page: it survives every redraw (a new copy never folds a row or closes an order box)
const ui = { page: 'home', open: {}, place: {}, folds: {}, q: '', html: '', bl: {}, stale: false, homeY: 0, pushed: false };
const MAKER = 'Sam Marrano';  // who made the app: shown in About on every copy (the same name the Mac's About shows)
const TONE = { ok: 't-ok', watch: 't-watch', act: 't-act' };

/* ---------- formatting ---------- */
function money(v, cents) {
  if (!isNum(v)) return '—';
  const a = Math.abs(v), c = cents === undefined ? a < 100 : cents;
  return (v < 0 ? MINUS : '') + '$' + a.toLocaleString('en-US', { minimumFractionDigits: c ? 2 : 0, maximumFractionDigits: c ? 2 : 0 });
}
const signed = (v, cents) => isNum(v) ? (v >= 0 ? '+' : MINUS) + money(Math.abs(v), cents) : '—';
function pct(v, d = 1, plus = true) {
  if (!isNum(v)) return '—';
  const s = (Math.abs(v) * 100).toFixed(d);
  return (v < 0 && +s !== 0 ? MINUS : v > 0 && plus && +s !== 0 ? '+' : '') + s + '%';
}
const price = v => isNum(v) ? '$' + v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '—';
const tone = v => isNum(v) ? (v > 0 ? 'pos' : v < 0 ? 'neg' : '') : '';
function fmtD(s, style) {
  if (!s) return '';
  const d = D(s);
  if (style === 'md') return `${MON[d.getMonth()]} ${d.getDate()}`;
  return `${DOW[d.getDay()]} ${MON[d.getMonth()]} ${d.getDate()}`;
}
const ago = t => { const m = Math.round((Date.now() - t) / 60e3); return m < 1 ? 'just now' : m < 60 ? `${m} min ago` : when(t); };

/* ---------- small pieces ---------- */
function toast(text, ms = 3400, alert) {  // 2.6.2: alert = a failure, read out at once
  const el = $('#wtoast'); if (!el) return;
  el.setAttribute('role', alert ? 'alert' : 'status'); el.setAttribute('aria-live', alert ? 'assertive' : 'polite');
  el.textContent = ''; el.classList.add('on'); clearTimeout(toast.s); toast.s = setTimeout(() => { el.textContent = text; }, 50);  // shown first, then filled, so VoiceOver reads it
  clearTimeout(toast.t); toast.t = setTimeout(() => { el.classList.remove('on'); }, ms);
}
const V2 = () => (state.snap && state.snap.v2) || {};
const positions = () => (V2().positions || []).filter(p => !p.error);
const posOf = t => positions().find(p => p.ticker === t);
const orderOf = id => (id && (V2().orders || []).find(o => o && o.id === id)) || null;  // 2.6.2's rule on the phone: an order by its id
const splitSentences = t => {  // ends a sentence only at . ! ? followed by a space and a capital, digit or quote ("$14.21" and "U.S. stocks" stay whole)
  const s = String(t || '').trim(), out = []; let start = 0;
  for (let i = 0; i < s.length; i++) {
    if (!'.!?'.includes(s[i]) || (i + 1 < s.length && !/\s/.test(s[i + 1]))) continue;
    let j = i + 1; while (j < s.length && /\s/.test(s[j])) j++;
    if (j < s.length && !/[A-Z0-9"“'(\$]/.test(s[j])) continue;
    if (/\b(?:vs|e\.g|i\.e|Mr|Mrs|Dr|St|Inc|Co|U\.S)\.$/.test(s.slice(Math.max(0, i - 5), i + 1))) continue;
    out.push(s.slice(start, i + 1).trim()); start = j; i = j - 1;
  }
  if (start < s.length) out.push(s.slice(start).trim());
  return out.filter(Boolean);
};
const sh = v => isNum(+v) ? (+(+v).toFixed(4)).toLocaleString('en-US') : '—';
const OWNER = () => String((state.snap && state.snap.owner) || '').slice(0, 40);
const MAC = cap => OWNER() ? `${OWNER()}’s Mac` : cap ? 'The Mac' : 'the Mac';
const BROKER = () => { try { return window.CT && CT.place && CT.place.name ? CT.place.name(V2()) : 'your broker'; } catch (e) { return 'your broker'; } };
// audit wave 3 (PHONE-R1): where the Mac's numbers come from: the Mac's own broker, never the one picked in this phone's order box
const HOME = () => { try { return window.CT && CT.place && CT.place.home ? CT.place.home(V2()) : BROKER(); } catch (e) { return BROKER(); } };
// the last day the numbers are from: "today" while that is true, otherwise the day's name ("Fri", then "Dec 4")
function dataDay(long) {
  const dd = (state.snap || {}).data_day, e = etNow();
  if (!dd || !/^\d{4}-\d\d-\d\d$/.test(dd) || !e || dd >= e.day) return 'today';
  const d = D(dd), n = Math.round((Date.parse(e.day + 'T12:00:00Z') - Date.parse(dd + 'T12:00:00Z')) / 864e5);
  return (long ? 'on ' : '') + (n < 7 ? (long ? DAYS : DOW)[d.getDay()] : `${MON[d.getMonth()]} ${d.getDate()}`);
}

/* ---------- a chart you can read and zoom: drag to read a day, pinch to zoom, double-tap to see it all ---------- */
function wchart(el, cfg) {
  const n = cfg.v.length, minSpan = Math.min(n - 1, 4), st = { a: 0, b: n - 1, i: null, ptr: new Map(), pinch: null, down: null, tap: 0 };
  el.innerHTML = '<svg></svg><div class="tip" aria-hidden="true" hidden></div><button class="zoom" type="button" data-act="w-zoomreset" hidden></button>';
  const svg = $('svg', el), tip = $('.tip', el), zb = $('.zoom', el), id = 'g' + Math.random().toString(36).slice(2, 7);
  svg.setAttribute('role', 'img'); svg.setAttribute('aria-label', cfg.label || 'Chart');  // 2.6.2: one picture with a sentence, not stray "↑ Stop" text
  let geo = null;
  const zoomed = () => st.a > 0.01 || st.b < n - 1.01;
  function paint() {
    const W = Math.max(120, el.clientWidth), H = cfg.h || 120, T = 8, B = 6, a = st.a, b = st.b;
    const i0 = Math.max(0, Math.floor(a)), i1 = Math.min(n - 1, Math.ceil(b)), X = i => (i - a) / (b - a || 1) * W;
    const all = [cfg.v].concat(cfg.v2 ? [cfg.v2] : []);
    let lo = Infinity, hi = -Infinity;
    all.forEach(s => { for (let i = i0; i <= i1; i++) if (isNum(s[i])) { lo = Math.min(lo, s[i]); hi = Math.max(hi, s[i]); } });
    if (!isFinite(lo)) return;
    const s0 = hi - lo || Math.abs(hi) * 0.02 || 1, near = l => !zoomed() || (l.v >= lo - s0 * 0.35 && l.v <= hi + s0 * 0.35);
    const lv = (cfg.lines || []).filter(l => isNum(l.v));
    lv.filter(near).forEach(l => { lo = Math.min(lo, l.v); hi = Math.max(hi, l.v); });
    const pad = (hi - lo) * 0.07 || 1, L0 = lo - pad, H0 = hi + pad, Y = v => T + (1 - (v - L0) / (H0 - L0)) * (H - T - B);
    const line = s => { let d = '', pen = false; for (let i = i0; i <= i1; i++) { if (isNum(s[i])) { d += (pen ? 'L' : 'M') + X(i).toFixed(1) + ',' + Y(s[i]).toFixed(1); pen = true; } else pen = false; } return d; };
    const up = cfg.v[n - 1] >= (isNum(cfg.base) ? cfg.base : cfg.v[0]), c = cfg.c || (up ? 'var(--go)' : 'var(--stop)'), d = line(cfg.v);
    let o = `<defs><clipPath id="${id}c"><rect x="0" y="0" width="${W}" height="${H}"/></clipPath></defs><g clip-path="url(#${id}c)">`;
    if (cfg.zero && L0 <= 0 && H0 >= 0) o += `<line x1="0" x2="${W}" y1="${Y(0).toFixed(1)}" y2="${Y(0).toFixed(1)}" stroke="var(--line2)" stroke-width="1"/>`;  // 2.8: where it started
    if (cfg.v2) o += `<path d="${line(cfg.v2)}" fill="none" stroke="var(--dim)" stroke-width="1.3"/>`;
    lv.filter(near).forEach(l => { o += `<line x1="0" x2="${W}" y1="${Y(l.v).toFixed(1)}" y2="${Y(l.v).toFixed(1)}" stroke="${l.c}" stroke-dasharray="3 4" opacity=".8"/>`
      + `<text class="lt" x="${W - 4}" y="${(Y(l.v) - 4).toFixed(1)}" text-anchor="end" fill="${l.c}">${esc(l.t)}</text>`; });
    o += `<path${geo ? '' : ' class="draw" pathLength="1"'} d="${d}" fill="none" stroke="${c}" stroke-width="1.8" stroke-linejoin="round"/></g>`;
    lv.filter(l => !near(l)).forEach((l, k) => { const above = l.v > hi; o += `<text class="lt" x="4" y="${above ? 12 + k * 12 : H - 6 - k * 12}" fill="${l.c}">${above ? '↑' : '↓'} ${esc(l.t)}</text>`; });
    o += `<g class="xh" style="display:none"><line y1="0" y2="${H}"/><circle r="4" fill="${c}"/>${cfg.v2 ? '<circle r="3.5" fill="var(--dim)"/>' : ''}</g>`;
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.setAttribute('height', H); svg.innerHTML = o;
    geo = { W, X, Y };
    zb.hidden = !zoomed();
    if (zoomed()) zb.innerHTML = `<span>${cfg.range ? cfg.range(Math.round(st.a), Math.round(st.b)) : 'Zoomed in'}</span><b>Show all</b>`;
    if (st.i != null) show(st.i);
  }
  function show(f) {
    if (!geo || !isFinite(f)) return;
    const i = Math.max(Math.ceil(st.a - 0.001), Math.min(Math.floor(st.b + 0.001), Math.round(f))), g = $('.xh', svg), x = geo.X(i);
    st.i = i; g.style.display = '';
    const ln = $('line', g); ln.setAttribute('x1', x); ln.setAttribute('x2', x);
    const cs = $$('circle', g), vals = [cfg.v[i], cfg.v2 ? cfg.v2[i] : null];
    cs.forEach((cn, k) => { const v = vals[k]; cn.style.display = isNum(v) ? '' : 'none'; if (isNum(v)) { cn.setAttribute('cx', x); cn.setAttribute('cy', geo.Y(v)); } });
    tip.innerHTML = cfg.tip(i, Math.round(st.a)); tip.hidden = false;
    const tw = tip.offsetWidth;
    tip.style.left = Math.max(0, Math.min(geo.W - tw, x < geo.W / 2 ? x + 14 : x - tw - 14)) + 'px';
  }
  function hide() { st.i = null; const g = $('.xh', svg); if (g) g.style.display = 'none'; tip.hidden = true; }
  function setWin(a, span) { span = Math.max(minSpan, Math.min(n - 1, span)); st.a = Math.max(0, Math.min(n - 1 - span, a)); st.b = st.a + span; paint(); }
  el._reset = () => { st.a = 0; st.b = n - 1; paint(); };
  const at = x => { const r = el.getBoundingClientRect(); return r.width ? st.a + Math.min(1, Math.max(0, (x - r.left) / r.width)) * (st.b - st.a) : NaN; };
  const two = () => { const [p, q] = [...st.ptr.values()]; return { d: Math.max(24, Math.hypot(p.x - q.x, p.y - q.y)), cx: (p.x + q.x) / 2 }; };
  el.addEventListener('pointerdown', e => {
    if (e.target.closest('.zoom')) return;
    st.ptr.set(e.pointerId, { x: e.clientX, y: e.clientY });
    try { el.setPointerCapture(e.pointerId); } catch (err) { /* older Safari */ }
    if (st.ptr.size === 2) { const t = two(), r = el.getBoundingClientRect(); st.pinch = r.width ? { d: t.d, span: st.b - st.a, c: at(t.cx), w: r.width, left: r.left } : null; hide(); }
    else if (st.ptr.size === 1) { st.down = { x: e.clientX, y: e.clientY, t: Date.now(), moved: false }; show(at(e.clientX)); }
  });
  el.addEventListener('pointermove', e => {
    if (!st.ptr.has(e.pointerId)) { if (e.pointerType === 'mouse' && !st.ptr.size) show(at(e.clientX)); return; }
    st.ptr.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (st.ptr.size >= 2 && st.pinch) { const P = st.pinch, t = two(), span = Math.max(minSpan, Math.min(n - 1, P.span * P.d / t.d)); setWin(P.c - ((t.cx - P.left) / P.w) * span, span); }
    else if (st.ptr.size === 1) { if (st.down && Math.hypot(e.clientX - st.down.x, e.clientY - st.down.y) > 6) st.down.moved = true; show(at(e.clientX)); }
  });
  const end = e => {
    const had = st.ptr.delete(e.pointerId);
    if (st.ptr.size < 2) st.pinch = null;
    if (e.type === 'pointercancel') { hide(); return; }
    if (!had || st.ptr.size || e.pointerType === 'mouse') return;
    const now = Date.now(), tapped = st.down && !st.down.moved && now - st.down.t < 300;
    if (tapped && now - st.tap < 350) { st.tap = 0; el._reset(); } else if (tapped) st.tap = now;
    hide();
  };
  el.addEventListener('pointerup', end);
  el.addEventListener('pointercancel', end);
  el.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse' && !st.ptr.size) hide(); });
  el.addEventListener('dblclick', e => { e.preventDefault(); el._reset(); });
  ['gesturestart', 'gesturechange'].forEach(t => el.addEventListener(t, e => e.preventDefault()));
  if (window.ResizeObserver) { let w = 0; const ro = new ResizeObserver(() => { if (!el.isConnected) { ro.disconnect(); return; } if (el.clientWidth !== w) { w = el.clientWidth; paint(); } }); ro.observe(el); }
  paint();
}
const charts = [];
const chartBox = (cfg, h) => { charts.push(cfg); return `<div class="wch" data-ch="${charts.length - 1}" style="min-height:${h || cfg.h || 120}px"></div>`; };
function mountCharts(root) { $$('.wch[data-ch]', root).forEach(el => { const cfg = charts[+el.dataset.ch]; if (cfg && !el._done) { el._done = 1; wchart(el, cfg); } }); }
const span2 = (d1, d2) => { const a = D(d1), b = D(d2);
  return a.getMonth() === b.getMonth() ? `${MON[a.getMonth()]} ${a.getDate()}–${b.getDate()}` : `${MON[a.getMonth()]} ${a.getDate()} – ${MON[b.getMonth()]} ${b.getDate()}`; };

/* ======================= the page: Overview and Settings =======================
   Every part of a page is a block (data-b). When a new copy lands, only the blocks whose words or numbers changed
   are swapped, each with a short fade; the rest of the page, the scroll position, an unfolded row, an open order box
   and anything being typed stay exactly where they are. */
const GEAR = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="3.1"/><path d="M19.3 13.6a7.4 7.4 0 0 0 0-3.2l2-1.5-2-3.4-2.3 1a7.4 7.4 0 0 0-2.7-1.6L14 2.5h-4l-.3 2.4A7.4 7.4 0 0 0 7 6.5l-2.3-1-2 3.4 2 1.5a7.4 7.4 0 0 0 0 3.2l-2 1.5 2 3.4 2.3-1a7.4 7.4 0 0 0 2.7 1.6l.3 2.4h4l.3-2.4a7.4 7.4 0 0 0 2.7-1.6l2.3 1 2-3.4z"/></svg>';
const BACK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>';
const DOWN = '<svg class="chev" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>';
const NEXT = '<svg class="chev" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>';
function shell() {
  return `<div class="w" id="w"><header class="w-top">
      <div class="w-row" id="top-home"><h1 class="w-brand"><span class="w-mark">SRM Finance${hatHTML()}</span>${verTag()}</h1>
        <button class="w-fresh" id="fresh" data-act="check"></button>
        <button class="w-ib" id="gear" data-act="settings" aria-label="Settings">${GEAR}</button></div>
      <div class="w-row" id="top-set" hidden><button class="w-back" id="back" data-act="home" aria-label="Back to the Overview">${BACK}<span>Overview</span></button><h1 class="w-title">Settings</h1><span class="w-pad" aria-hidden="true"></span></div>
    </header><main class="w-view" id="wv"></main></div>`;
}
function build() { charts.length = 0; return ui.page === 'settings' ? viewSettings() : viewHome(); }
function parse(html) { const t = document.createElement('template'); t.innerHTML = html; return t.content; }
function fill(wv, html, how) {
  const frag = parse(html);
  ui.bl = {}; $$('[data-b]', frag).forEach(n => { ui.bl[n.dataset.b] = n.outerHTML; });
  wv.replaceChildren(frag); ui.html = html; ui.stale = false; ui.staleK = staleKey();
  drawn(wv);
  if (!ui.metered && !calm()) { const m = $$('.ck-meter', wv); if (m.length) { ui.metered = true; m.forEach(x => x.classList.add('ck-in')); } }  // the meter fills once, the first time it is seen
  if (how === 'page') enter(wv); else if (how === 'fade' && !calm()) { wv.classList.remove('fin'); void wv.offsetWidth; wv.classList.add('fin'); }
}
function grow(ta) { ta.style.height = ''; if (ta.value) ta.style.height = Math.min(ta.scrollHeight + 2, 132) + 'px'; }
function drawn(root) {  // after any part of the page is put in: its chart, and the question being typed
  mountCharts(root);
  const ta = $('#cq'); if (ta && ta.value !== ui.q) { ta.value = ui.q; grow(ta); }
}
// mode: 'page' = another page (it rises in), 'full' = everything at once (under the big words, or just unlocked),
// 'soft' = a new copy landed (changed blocks fade), 'quick' = the owner did something (changed blocks swap at once)
function paint(mode) {
  const wv = $('#wv'); if (!wv || !state.snap) return;
  const html = build();
  renderTop();
  if (mode === 'page' || mode === 'full' || !wv.firstElementChild) { fill(wv, html, mode); return; }
  if (html === ui.html) return;
  const frag = parse(html), neu = $$('[data-b]', frag), old = $$('[data-b]', wv), soft = mode === 'soft' && !calm() && !document.hidden;
  const typing = el => { const a = document.activeElement; return !!a && /^(TEXTAREA|INPUT)$/.test(a.tagName) && el.contains(a); };
  if (neu.length !== old.length || !neu.every((n, i) => n.dataset.b === old[i].dataset.b)) {  // a part came or went: the page changes as one
    if (typing(wv)) { ui.stale = true; return; }
    if (!soft) { fill(wv, html, 'full'); return; }
    wv.classList.add('sw');
    setTimeout(() => { wv.classList.remove('sw'); fill(wv, build(), 'fade'); }, 130);
    return;
  }
  let waiting = false;
  neu.forEach((n, i) => {
    const key = n.dataset.b, h = n.outerHTML, o = old[i];
    if (ui.bl[key] === h) return;
    if (typing(o) || o._drag) { waiting = true; return; }  // not under a finger or a keyboard: it catches up when they let go
    ui.bl[key] = h;
    const was = key === 'acct' ? num($('#tot', o)) : null;
    const put = () => {
      const live = $(`[data-b="${key}"]`, wv); if (!live) return;
      const fa = document.activeElement, fact = fa && live.contains(fa) && fa.dataset ? fa.dataset.act : '';
      live.replaceWith(n); drawn(n);
      if (fact) { const f = $(`[data-act="${fact}"]`, n); if (f) f.focus({ preventScroll: true }); }  // 2.6.2: focus isn't dropped to the page
      if (soft) n.classList.add('fin');
      if (key === 'acct') countTo($('#tot', n), was, num($('#tot', n)));
    };
    if (soft) { o.classList.add('sw'); setTimeout(put, 130); } else put();
  });
  ui.html = waiting ? '' : html; ui.stale = waiting;
}
// the owner folded or unfolded something by hand: remember the page as it now reads, so the next copy doesn't fade it for nothing.
// 2.8: only when the page on screen is the newest copy. While a newer copy waits (ui.stale: it landed while the owner
// typed), the page's memory must stay "behind", or the next paint finds nothing to do and the old numbers stay up.
const typingNow = () => { const a = document.activeElement; return !!a && /^(TEXTAREA|INPUT)$/.test(a.tagName) && !!a.closest('#wv'); };
function resync() {
  if (ui.stale) { if (!typingNow()) paint('quick'); return; }
  const html = build(), frag = parse(html); $$('[data-b]', frag).forEach(n => { ui.bl[n.dataset.b] = n.outerHTML; }); ui.html = html;
}
const num = el => el ? parseFloat(el.dataset.v) : NaN;
function countTo(el, from, to) {  // a figure that changed moves to its new value instead of jumping
  if (!el || calm() || !isNum(from) || !isNum(to) || from === to) return;
  const t0 = performance.now(), step = now => {
    const k = Math.min(1, (now - t0) / 420), e = 1 - Math.pow(1 - k, 3);
    if (!el.isConnected) return;
    el.textContent = money(from + (to - from) * e, true);
    if (k < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}
function go(page) {
  if (page === ui.page || !$('#wv')) return;
  if (ui.page === 'home') ui.homeY = window.scrollY;
  ui.page = page;
  paint('page');
  window.scrollTo(0, page === 'home' ? ui.homeY || 0 : 0);
  if (page === 'settings') pushCheck();
  const f = $(page === 'settings' ? '#back' : '#gear'); if (f && !('ontouchstart' in window)) f.focus({ preventScroll: true });
}
/* Every link into the page, a notification's included (signal_lab/push.py, mirror.py): the place it lands on. The
   2.6 phone is two places, so the old screens' names point at the section that took their place (#today was the
   order list, #horizons the holdings by horizon, #positions What you own). `mirror test` checks every link the Mac
   sends against this list. "top" = the top of the Overview; a holding's ticker after a slash opens its row. */
const ROUTES = { home: 'top', today: 'needs', needs: 'needs', bot: 'needs', horizons: 'own', positions: 'own', portfolio: 'own', pos: 'own',
  own: 'own', firm: 'firm', soon: 'soon', ask: 'ask', check: 'ask', answers: 'ask', settings: 'settings', more: 'settings' };
function hashRoute() {
  let raw = ''; try { raw = decodeURIComponent(location.hash.replace(/^#/, '')); } catch (e) { raw = ''; }  // a broken %-escape isn't a crash
  const [v0, t] = raw.split('/'), v = (v0 || '').toLowerCase(), T = (t || '').toUpperCase().replace(/[^A-Z0-9.\-]/g, '');
  const to = ROUTES[v] || 'top';
  if (to === 'settings') return { page: 'settings' };
  if (T && (to === 'top' || to === 'own' || to === 'needs')) return { page: 'home', row: T };
  return { page: 'home', to: to === 'top' ? '' : to };
}
function route(first) {
  const h = hashRoute();
  if (h.row && posOf(h.row)) ui.open[h.row] = true;
  if (first) { ui.page = h.page; paint('full'); } else if (h.page !== ui.page) go(h.page); else if (h.row || h.to) paint('quick');
  if (h.page === 'settings') { if (first) pushCheck(); return; }
  ui.pushed = false;
  // a ticker that isn't owned any more (sold since the alert) lands on What you own; a section this copy has no
  // block for (nothing coming up) lands on the top
  const el = h.row ? $$('.hrow').find(r => r.dataset.t === h.row) || $('#own') : h.to ? $('#' + h.to) : null;
  const go2 = () => { if (el) el.scrollIntoView({ block: h.row && el.classList.contains('hrow') ? 'center' : 'start', behavior: first || calm() ? 'auto' : 'smooth' }); else if (!first) window.scrollTo({ top: 0, behavior: calm() ? 'auto' : 'smooth' }); };
  requestAnimationFrame(go2);
}

/* ---------- Overview ---------- */
function viewHome() {
  if (!state.snap.v2) return bOld() + bFoot();
  const v = V2();
  return bStale() + bAcct(v) + bSign(v) + bNeeds(v) + bPay(v) + bOwn(v) + bFirm(v) + bSoon(v) + bAsk(v) + bAnswers() + bFoot();
}
// 2.8: a copy with no account in it says why and what happens next, inside the page (the gear and Lock this device
// stay in reach): the Mac is on a version from before 2.0, or its account part broke while it packed this copy
function bOld() {
  const s = state.snap, f = freshness(s.scanned_at || s.made), next = nextScanText(), broke = (s.problems || []).includes('The account and the Firm');
  return `<section class="card note" data-b="old" role="status"><h2>${broke ? 'This copy came without the account' : 'This copy is from an older version'}</h2>
    <p>${esc(broke ? `${MAC(1)} couldn’t pack the account into this copy. It tries again at its next scan${next ? ` (${next})` : ''}.`
      : `${MAC(1)} is on an older version of SRM Finance. The account shows here again after it updates and runs its next scan${next ? ` (${next})` : ''}.`)}</p>
    <p class="src">This copy: ${esc(f.text.replace(/^Updated /, 'made '))}</p>
    <div class="acts"><button class="btn small" data-act="check">Check again</button></div></section>`;
}
// 2.8: the Mac missed a scan (asleep, off, away), or this phone is offline: one line at the top says how old these
// numbers are and offers a look for a newer copy. The header's pill says it too, but only in a few words.
const staleKey = () => { const s = state.snap; if (!s) return ''; const f = freshness(s.scanned_at || s.made); return (f.behind ? f.cls : '') + '|' + (state.offline ? 1 : 0); };
function bStale() {
  const s = state.snap, f = freshness(s.scanned_at || s.made);
  if (!f.behind && !state.offline) return '';
  const say = f.behind ? `These numbers are from ${f.short}. ${MAC(1)} missed ${f.cls === 'old' ? 'its last few checks' : 'its last check'}: it may be asleep, off or away.`
    : `No connection. This is the copy from ${f.short}.`;
  return `<div class="note-strip${f.cls === 'old' ? ' old' : ''}" data-b="stale" role="status"><p>${esc(say)}</p><button class="btn small" data-act="check">Check now</button></div>`;
}
function bSign(v) {  // Claude's sign-in on the Mac ran out, or ends soon
  let h = ''; try { h = window.CT && CT.signin ? CT.signin(v, { phone: true, cls: 'sgn-ph' }) : ''; } catch (e) { h = ''; }
  return h ? `<div data-b="sgn">${h}</div>` : '';
}
// Where the holdings and cash come from, in one line under the account (2.8: the time only when it isn't the header's;
// a broken link or an old match is a warning with the fix, in plain words: mirror.py rewrites the Mac's reason)
function freshNote(v) {
  const sy = v.sync || {}, bn = HOME(), s = state.snap, last = tp(sy.last), made = tp(s.made), hdr = tp(s.scanned_at || s.made);
  if (!sy.connected) return `<p class="fnote">Holdings and cash are what’s been logged in the Mac app (${esc(bn)} isn’t linked).</p>`;
  if (sy.error) return `<p class="fnote warn"><b>The link to ${esc(bn)} isn’t working.</b> ${esc(String(sy.error).replace(/\.?$/, '.'))} Holdings and cash are from ${esc(isFinite(last) ? when(last) : 'the last time it worked')}. ${esc(sy.fix || 'Open the app on the Mac to fix it.')}</p>`;
  if (isFinite(last) && isFinite(made) && made - last > 26 * 36e5) return `<p class="fnote warn"><b>Holdings and cash haven’t been checked against ${esc(bn)} since ${esc(when(last))}.</b> The Mac app does that while it’s open.</p>`;
  const t = isFinite(last) && isFinite(hdr) && Math.abs(last - hdr) > 30 * 60e3 ? `, as of ${when(last)}` : '';
  return `<p class="fnote">${sy.source === 'schwab' ? `Holdings and cash straight from ${esc(bn)}` : `Holdings and cash match ${esc(bn)}`}${esc(t)}.</p>`;
}
function bAcct(v) {
  const a = v.account || {}, pts = (a.points || []).filter(p => Array.isArray(p) && isNum(p[1])), me = [], spy = [];
  let dep = 0;
  pts.forEach((p, i) => { if (i) dep += p[3] || 0; me.push(p[1] - (pts[0][1] || 0) - dep); spy.push(isNum(p[2]) ? p[2] - (pts[0][2] || pts[0][1] || 0) - dep : null); });
  const hasSpy = spy.some(isNum), first = pts.length ? pts[0][0] : '', lastD = pts.length ? pts[pts.length - 1][0] : '';
  // 2.8: the chart says what period it shows (first and last day under it) and where the start was (a faint line at $0)
  const chart = me.length > 1 ? chartBox({ v: me, v2: hasSpy ? spy : null, h: 92, base: 0, c: 'var(--accent)', zero: true,
    label: `Account against the same money in the S&P 500 from ${fmtD(first, 'md')} to ${fmtD(lastD, 'md')}: you ${pct(a.ret)}, S&P 500 ${pct(a.spy_ret)}.`,
    tip: i => `<div class="d">${esc(fmtD(pts[i][0]))}</div><b>${money(pts[i][1], true)}</b><div class="s"><span class="${tone(me[i])}">You ${signed(me[i], true)}</span>${isNum(spy[i]) ? ` · S&amp;P ${signed(spy[i], true)}` : ''}</div>`,
    range: (x, y) => `${span2(pts[x][0], pts[y][0])} · <span class="${tone(me[y] - me[x])}">you ${signed(me[y] - me[x])}</span>${isNum(spy[y]) && isNum(spy[x]) ? ` · S&amp;P ${signed(spy[y] - spy[x])}` : ''}` })
    + `<p class="axis" aria-hidden="true"><span>${esc(fmtD(first, 'md'))}</span><span>${esc(lastD >= etOf(Date.now()).day ? 'Today' : fmtD(lastD, 'md'))}</span></p>`
    + `<p class="leg"><span><i></i>You <b class="${tone(a.ret)}">${pct(a.ret)}</b></span>${hasSpy ? `<span class="sp500"><i></i>Same money in the S&amp;P 500 <b>${pct(a.spy_ret)}</b></span>` : ''}</p>`
    : `<p class="src chart-none">${pts.length ? 'The chart starts after a second day of account values.' : 'The chart starts once the account has a few days of values.'}</p>`;
  return `<section class="card acct" data-b="acct" aria-label="Account"><div class="hd"><h2>Account</h2>${a.since ? `<span>Since ${esc(fmtD(a.since, 'md'))}</span>` : ''}</div>
    <p class="lead" id="tot" data-v="${isNum(a.total) ? a.total : ''}">${money(a.total, true)}</p>
    ${isNum(a.day) ? `<p class="day ${tone(a.day)}">${signed(a.day, true)} (${pct(a.day_pct, 2)}) ${esc(dataDay(true))}</p>` : ''}${chart}
    <dl class="pair"><div><dt>Cash</dt><dd>${money(a.cash, true)}</dd></div><div><dt>Invested</dt><dd>${money(a.invested, true)}</dd></div></dl>${freshNote(v)}</section>`;
}
const foldAttr = k => `data-fold="${esc(k)}"${ui.folds[k] ? ' open' : ''}`;
function bNeeds(v) {
  const orders = v.orders || [], b = v.bot || {}, P = window.CT && CT.place;
  // audit wave 3 (flow NEW-3): what only the Mac can settle (an order that needs a look, a fill email that isn't in
  // the books, an orders file that can't be read) counts here too, so the phone never says "Nothing needs you" over it;
  // a closed row (a stop replaced or ended, flow NEW-4) is history, not on the way
  // audit wave 4: the Mac's own split of In motion (CT.moSplit), so both count alike: "6 on the way" was said of any
  // longer list, and the stops that just stand at the broker are a line of their own (W3P-1). A fill email that only
  // waits for the orders file (held) isn't a thing to do
  const M = window.CT && CT.moSplit ? CT.moSplit(v.motion) : { att: (v.motion || []).filter(m => m && m.attention && !m.done), open: (v.motion || []).filter(m => m && !m.done && !m.closed && !m.attention), stand: [] };
  const att = M.att, lk = (v.looks || []).filter(x => x && x.id && !x.held), bn = HOME();
  const way = (k, rows, what) => rows.length ? `<details class="fold way" ${foldAttr(k)}><summary><span>${what}</span>${DOWN}</summary><ul>${rows.map(m =>
    `<li><b>${esc(m.title)}</b><span>${esc(m.now || '')}</span></li>`).join('')}</ul></details>` : '';
  // F4S-4: a row that asks something, or a fill the app only worked out, is never behind a closed "N on the way"
  const asks = window.CT && CT.moAsks ? M.open.filter(CT.moAsks) : [], plain = M.open.filter(m => !asks.includes(m));
  const askCard = asks.length ? `<div class="card calm way nask"><b>${asks.length === 1 ? 'One to check' : asks.length + ' to check'} when you’re at the Mac</b>
    <ul>${asks.map(m => `<li><b>${esc(m.title)}</b><span>${esc(m.now || '')}</span></li>`).join('')}</ul></div>` : '';
  const motion = askCard + way('way', plain, `${plain.length}${asks.length ? ' more' : ''} on the way`) + way('stand', M.stand, `${M.stand.length} ${M.stand.length === 1 ? 'stop stands' : 'stops stand'} at ${esc(bn)}`);
  const lkLine = x => `${String(x.side || '').toLowerCase() === 'sell' ? 'Sold' : 'Bought'} ${+x.shares || 0} ${String(x.ticker || '').toUpperCase()}${isNum(+x.price) && +x.price > 0 ? ` at ${money(+x.price, true)}` : ''}`;
  const looks = [...att.map(m => [m.title, m.now || '']), ...lk.map(x => [lkLine(x), `An email from ${bn} said it filled, but it isn’t in your books yet`]),
    ...(v.orders_problem ? [['Your list of orders can’t be read', 'Start a new list in the Mac app; the old file is kept aside']] : [])];
  const look = looks.length ? `<div class="card calm way nlook" role="status"><b>${looks.length === 1 ? 'One thing needs' : looks.length + ' things need'} a look in the Mac app</b>
    <ul>${looks.map(([h, s]) => `<li><b>${esc(h)}</b><span>${esc(s)}</span></li>`).join('')}</ul><span>Open SRM Finance on the Mac: each one says what to do. This phone can’t answer them.</span></div>` : '';
  if (!orders.length && looks.length) return `<section data-b="needs" id="needs" aria-label="Needs you"><div class="w-h"><h2>Needs you</h2><span>${looks.length === 1 ? '1 thing needs' : looks.length + ' things need'} a look</span></div>${look}${motion}</section>`;
  if (!orders.length) {
    const next = nextScanText();
    return `<section data-b="needs" id="needs" aria-label="Needs you"><div class="w-h"><h2>Needs you</h2></div>
      <div class="card calm"><b>Nothing needs you right now.</b><span>${esc(b.next_line || (next ? `The Firm looks again ${next}.` : 'The Firm looks again at the next scan.'))}</span></div>${motion}</section>`;
  }
  const cards = orders.map((o, k) => {
    let pl = ''; try { pl = P ? P.label(o, v) : ''; } catch (e) { pl = ''; }  // the order box: step-by-step directions for the owner's broker
    const m = splitSentences(o.why), w1 = m.slice(0, 1).join(' '), w2 = m.slice(1).join(' '), open = !!ui.place[o.id];  // 2.6 fix: a compact card, one line of why; the rest and the risk fold
    let box = ''; if (pl && open) { try { box = P.box(o, k, v); } catch (e) { box = ''; } }
    return `<article class="card todo" data-aid="${esc(o.id)}" aria-label="Order ${k + 1} of ${orders.length}"><div class="top"><h3>${esc(o.title)}</h3>${o.when ? `<span class="when">${esc(o.when)}</span>` : ''}</div>
      ${w1 ? `<p class="why">${esc(w1)}</p>` : ''}${w2 || o.risk ? `<details class="fold more" ${foldAttr('why:' + o.id)}><summary><span>${w2 && o.risk ? 'Why, and the risk' : o.risk ? 'The risk' : 'Why, in full'}</span>${DOWN}</summary>${w2 ? `<p>${esc(w2)}</p>` : ''}${o.risk ? `<p class="risk"><b>Risk</b>${esc(o.risk)}</p>` : ''}</details>` : ''}
      ${pl ? `<button class="btn${k ? '' : ' go'} w-place" data-act="place" data-aid="${esc(o.id)}" aria-expanded="${open}" aria-controls="pb-${k}">${esc(pl)}: show me how</button><div class="placebox" id="pb-${k}" data-aid="${esc(o.id)}" data-i="${k}" tabindex="-1">${box}</div>` : ''}</article>`;
  }).join('');
  return `<section data-b="needs" id="needs" aria-label="Needs you"><div class="w-h"><h2>Needs you</h2><span>${orders.length === 1 ? '1 order waits' : orders.length + ' orders wait'} for your OK</span></div>${look}${cards}${motion}</section>`;
}
function bPay(v) {  // "Is it paying for itself?" in one compact meter (a Mac on 2.5 sends none: then the block isn't there)
  const P = v.payback; if (!P || typeof P !== 'object') return '';
  const m = P.month, y = P.year, head = `<div class="hd"><h2>Is it paying for itself?</h2>${m && m.label ? `<span>${esc(m.label)}</span>` : ''}</div>`;
  if (P.state !== 'ok' || !m) {
    const say = P.state === 'no_plan' ? 'Pick your Claude plan in the Mac app’s Settings, and this shows whether the app has paid for it.' : (P.line || 'Not enough days of account value yet.');
    return `<section class="card pay" data-b="pay" aria-label="Is it paying for itself?">${head}<p class="sub">${esc(say)}</p>${P.state === 'no_plan' && m && isNum(m.made) ? `<p class="sub">${esc(m.label || 'This month')} so far: <b class="${tone(m.made)}">${signed(m.made)}</b>.</p>` : ''}</section>`;
  }
  let meter = '';
  try { meter = window.CT && CT.chart && CT.chart.meter ? String(CT.chart.meter({ value: m.made, goal: m.cost, goalLabel: 'plan', id: 'ph-pay' })).replace(' ck-in', '') : ''; } catch (e) { meter = ''; }
  if (!meter && isNum(m.pct)) meter = `<div class="pbar" role="img" aria-label="${esc(m.sub || m.text || '')}"><i style="width:${(Math.max(0, Math.min(1, m.pct)) * 100).toFixed(1)}%"></i></div>`;
  return `<section class="card pay" data-b="pay" aria-label="Is it paying for itself?">${head}
    <p class="say s-${esc(m.state || '')}">${esc(m.text || '')}</p>${meter}
    ${m.sub && m.state !== 'loss' ? `<p class="sub">${esc(m.sub)}</p>` : ''}${m.vs_text ? `<p class="sub vs">${esc(m.vs_text)}.</p>` : ''}
    ${y && y.text ? `<p class="sub yr"><span>${esc(y.label || 'This year')}</span><b class="${tone(y.made)}">${esc(String(y.text).replace(/\.$/, ''))}.</b></p>` : ''}</section>`;
}
function bOwn(v) {
  const a = v.account || {}, ps = positions().slice(), order = { act: 0, watch: 1, ok: 2 }, dl = dataDay();
  ps.sort((x, y) => (order[x.tone] ?? 3) - (order[y.tone] ?? 3) || (y.value || 0) - (x.value || 0));
  const P = window.CT && CT.place;
  const rows = ps.map(p => {
    const t = p.ticker, open = !!ui.open[t], why = splitSentences(p.call || p.why).slice(0, 2).join(' '), nx = (p.ifs || [])[0], id = 'h-' + t.replace(/[^A-Za-z0-9]/g, '_');
    let ns = null; try { ns = P && P.stop ? P.stop(t, v) : null; } catch (e) { ns = null; }
    const lo = (p.range || {}).lo;  // a new stop that isn't at the owner's broker yet, only when it differs from the one working now
    const pend = isNum(ns) && isNum(lo) && Math.abs(ns - lo) > 0.01 ? `<p class="pend">New stop ${price(ns)} isn’t at ${esc(BROKER())} yet: it waits in Needs you.</p>` : '';
    const say = `${t}, ${p.name || ''}, worth ${money(p.value)}, ${pct(p.day, 2)} ${dl}, ${pct(p.gain)} in all. The Firm says ${p.state || 'keep'}.`;
    return `<div class="hrow${open ? ' open' : ''}" data-t="${esc(t)}"><button class="hbtn" data-act="row" data-t="${esc(t)}" aria-expanded="${open}" aria-controls="${id}" aria-label="${esc(say)}">
        <span class="l"><b>${esc(t)}${p.tone === 'act' || p.tone === 'watch' ? ` <span class="tag hcall ${TONE[p.tone]}">${esc(p.state || (p.tone === 'act' ? 'Act' : 'Watch'))}</span>` : ''}</b><small>${esc(p.name || '')}</small></span>
        ${spark(p)}<span class="r"><b>${money(p.value)}</b><small><span class="${tone(p.day)}">${pct(p.day, 2)} ${esc(dl)}</span><span class="${tone(p.gain)}">${pct(p.gain)} in all</span></small></span>${DOWN}</button>
      <div class="hmore" id="${id}"><div><div class="in">
        <p class="call"><span class="tag ${TONE[p.tone] || 't-mut'}">${esc(p.state || 'On plan')}</span>${esc(why)}</p>
        ${rangeBar(p)}${nx && nx[0] ? `<p class="nx"><b>${esc(nx[0])}</b> ${esc(nx[1] || '')}</p>` : ''}${pend}
        <p class="facts"><span>${sh(p.shares)} ${+p.shares === 1 ? 'share' : 'shares'}</span><span>paid ${price(p.buy_price)}</span>${p.price_estimated ? `<span title="${esc(p.price_note || '')}">last known price ${price(p.price)}</span>` : `<span>now ${price(p.price)}</span>`}<span class="${tone(p.gain_usd)}">${signed(p.gain_usd)}</span></p>
      </div></div></div></div>`;
  }).join('');
  const cash = isNum(a.cash) ? `<div class="hrow cash"><div class="hbtn"><span class="l"><b>Cash</b><small>Not invested</small></span><span class="r"><b>${money(a.cash)}</b></span></div></div>` : '';
  return `<section data-b="own" id="own" aria-label="What you own"><div class="w-h"><h2>What you own</h2><span>${ps.length ? `${ps.length} ${ps.length === 1 ? 'holding' : 'holdings'} · the Firm’s call on each` : ''}</span></div>
    ${ps.length ? `<div class="card rows">${rows}${cash}</div>` : `<div class="card calm"><b>Nothing owned yet.</b>${isNum(a.cash) ? `<span>${money(a.cash, true)} in cash.</span>` : ''}</div>`}</section>`;
}
// 2.8: each row carries its last three months as a small line (mirror.py sends `sp`), coloured by where it ended
function spark(p) {
  const v = (p.sp || []).filter(isNum);
  if (v.length < 5) return '<span class="spk" aria-hidden="true"></span>';
  const W = 56, H = 20, lo = Math.min(...v), hi = Math.max(...v), r = hi - lo || 1, up = v[v.length - 1] >= v[0];
  const d = v.map((x, i) => (i ? 'L' : 'M') + (i / (v.length - 1) * W).toFixed(1) + ',' + (1.5 + (1 - (x - lo) / r) * (H - 3)).toFixed(1)).join('');
  return `<span class="spk" aria-hidden="true"><svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}"><path d="${d}" fill="none" stroke="var(${up ? '--go' : '--stop'})" stroke-width="1.3" stroke-linejoin="round" stroke-linecap="round"/></svg></span>`;
}
// 2.8: inside an unfolded row, where the price sits between the stop (the broker sells by itself) and the target
function rangeBar(p) {
  const g = p.range || {}, lo = g.lo, hi = g.hi, px = p.price;
  if (!isNum(lo) || !isNum(hi) || !isNum(px) || hi <= lo) return '';
  const at = Math.max(0, Math.min(1, (px - lo) / (hi - lo))), buy = isNum(p.buy_price) ? (p.buy_price - lo) / (hi - lo) : null;
  const L = `${g.lo_label || 'Low'} ${price(lo)}`, R = g.hi_label && g.has_target !== false ? `${g.hi_label} ${price(hi)}` : 'No target';
  return `<div class="rng" role="img" aria-label="${esc(`Now ${price(px)}, paid ${price(p.buy_price)}. ${L}; ${R}.`)}"><div class="rt">${isNum(buy) && buy >= 0 && buy <= 1 ? `<i class="rb" style="left:${(buy * 100).toFixed(1)}%"></i>` : ''}<i class="rn" style="left:${(at * 100).toFixed(1)}%"></i></div>
    <p class="rl"><span>${esc(L)}</span><span>${esc(R)}</span></p></div>`;
}
/* 2.8: the Firm resting so it stays inside the owner's Claude plan (signal_lab/budget.py: `holding` = {until, why}).
   Said in words on the Overview and in Settings, with the time in Eastern; once `until` has passed it's over. */
function planHold(v) {
  const bu = (v || {}).budget || {}, h = bu.holding, until = h ? tp(h.until) : NaN;
  if (!h || !isFinite(until) || until <= Date.now()) return null;
  const us = bu.usage || {}, wk = us.week || {}, fv = us.five || {};
  const week = wk.known && isNum(wk.used) && isNum(bu.week_share) && wk.used >= bu.week_share;
  const u = week ? wk : fv, share = week ? bu.week_share : bu.share, span = week ? 'this week' : 'this 5-hour stretch';
  const why = u && u.known && isNum(u.used) && isNum(share) ? `Your Claude plan is ${Math.round(u.used)}% used ${span}, and the Firm stops at ${share}% to leave the rest for you.` : 'It stops before your Claude plan’s limit, to leave the rest for you.';
  return { until, short: `Resting until ${when(until)}`, why, line: `The Firm is resting until ${when(until)}. ${why} Prices, your account and the stop checks keep working.` };
}
function bFirm(v) {  // the Firm in two or three lines: the gist of its latest meeting, and when it looks next
  const F = v.firm || {}, g = F.gist || {}, B = v.analyst || {}, next = nextScanText(), hold = planHold(v), out = (v.signin || {}).out;
  const paused = F.paused_until && tp(F.paused_until) > Date.now();
  const text = g.summary || B.headline || '', at = g.summary ? g.at : B.at;
  // what happens next, in the one state that is true now: signed out, paused at a usage limit, resting inside the plan, or the next look
  const state2 = out ? ['warn', 'Stopped until Claude is signed in again on the Mac.']
    : paused ? ['warn', `Paused until ${when(tp(F.paused_until))}: your Claude plan reached its usage limit. It starts again by itself.`]
      : hold ? ['warn', `${hold.short}. ${hold.why}`]
        : next ? ['', `Next look ${next}.`] : null;
  if (!text && !state2) return '';
  return `<section class="card firm" data-b="firm" id="firm" aria-label="The Firm"><div class="hd"><h2>The Firm</h2>${at ? `<span>${esc((g.summary && g.label ? g.label + ' · ' : '') + when(tp(at)))}</span>` : ''}</div>
    ${text ? (() => { const ss = splitSentences(text), h = ss[0] || text, rest = ss.slice(1).join(' '); return `<p class="gh">${esc(h)}</p>${rest ? `<p class="gist">${esc(rest)}</p>` : ''}`; })() : '<p class="sub">No meeting notes yet. The Firm’s first notes show here after its next meeting.</p>'}${state2 ? `<p class="sub next${state2[0] ? ' ' + state2[0] : ''}">${state2[0] ? '<i aria-hidden="true"></i>' : ''}${esc(state2[1])}</p>` : ''}</section>`;
}
function bSoon(v) {  // the next few dated things: sell windows, earnings on what's owned, market closures, the big calendar days
  const e = etNow(); if (!e) return '';
  const end = isoAdd(e.day, 22), out = [], ok = d => typeof d === 'string' && d.slice(0, 10) >= e.day && d.slice(0, 10) <= end;
  (v.schedule || []).forEach(x => { if (ok(x.date)) out.push({ date: x.date.slice(0, 10), what: x.what, then: '' }); });
  positions().forEach(p => { if (ok(p.earnings)) out.push({ date: p.earnings.slice(0, 10), what: `${p.ticker} reports its results`, then: '' }); });
  ((v.firm || {}).calendar || []).forEach(x => { if (ok(x.date) && x.importance > 1) out.push({ date: x.date.slice(0, 10), what: String(x.what || '').replace(/\s*\((?:[^)]*verify[^)]*)\)/i, ''), then: '' }); });
  closures().forEach(x => { if (ok(x.date)) out.push(x); });
  const seen = new Set(), list = out.filter(x => x.what && !seen.has(x.date + x.what) && seen.add(x.date + x.what)).sort((x, y) => x.date.localeCompare(y.date)).slice(0, 4);
  if (!list.length) return '';
  return `<section data-b="soon" id="soon" aria-label="Coming up"><div class="w-h"><h2>Coming up</h2></div><ol class="card sched">${list.map((x, i) => {
    const same = i > 0 && list[i - 1].date === x.date, day = x.date === e.day ? 'Today' : fmtD(x.date);
    return `<li${same ? ' class="same"' : ''}><time datetime="${esc(x.date)}">${same ? `<span class="sr">${esc(day)}</span>` : esc(day)}</time><div><b>${esc(x.what)}</b>${x.then ? `<span>${esc(x.then)}</span>` : ''}</div></li>`; }).join('')}</ol></section>`;
}
function closures() {
  const cal = (state.snap || {}).cal, e = etNow(); if (!cal || !e) return [];
  const end = isoAdd(e.day, 28), out = [];
  Object.entries(cal.holidays || {}).forEach(([d, n]) => { if (d >= e.day && d <= end) out.push({ date: d, what: `Market closed (${String(n).replace(/\s*\(observed\)/i, '')})`, then: '', ev: 'closed' }); });
  (cal.early || []).forEach(d => { if (d >= e.day && d <= end) out.push({ date: d, what: 'Market closes early at 1:00 PM', then: '', ev: 'early' }); });
  return out;
}
const canAsk = () => { const p = (state.snap || {}).push; return !!(p && p.inbox && state.keys); };
function bAsk(v) {
  // one blue button on the page: the first order's, or this one when nothing waits. 2.8: when asking can't work here
  // (the Mac never set up the phone's inbox), the field and the button are off and the line under them says why.
  const can = canAsk(), first = !(v.orders || []).length && can;
  return `<section class="card askc${can ? '' : ' off'}" data-b="ask" id="ask" aria-label="Ask the Firm"><label class="hd" for="cq"><h2>Ask the Firm</h2><span>the PM knows the whole account</span></label>
    <div class="askrow"><textarea id="cq" rows="1" maxlength="800" placeholder="${can ? 'Should I sell anything?' : 'Not set up yet'}"${can ? '' : ' disabled aria-describedby="cq-why"'}></textarea><button class="btn${first ? ' go' : ''}" data-act="q"${!can ? ' disabled>Ask' : state.asking ? ' disabled aria-busy="true">Sending' : '>Ask'}</button></div>
    ${can ? '' : '<p class="sub" id="cq-why">Asking from the phone needs it set up once in the Mac app: Settings → This Mac → Your phone.</p>'}</section>`;
}
function bAnswers() {
  const QA = (state.snap.claude_answers || []).filter(x => x && x.answer && !(Date.now() - tp(x.at) > 7 * 864e5)).slice(0, 3), w = state.wq;
  const waiting = w && w.q && Date.now() - w.at < 36 * 36e5 && !QA.some(x => x.question === w.q && tp(x.at) > w.at - 60e3);
  // 2.6.2: no aria-live here (this block is replaced on each copy, and a new live region is seldom read): the toast says it
  if (!waiting && !QA.length) return '<div data-b="answers" class="ans" tabindex="-1"></div>';
  const one = (x, k) => k === 0 ? `<div class="qa"><b>${esc(x.question || '')}</b><p>${esc(x.answer)}</p>${x.action ? `<p class="do">${esc(x.action)}</p>` : ''}<small>${esc(when(tp(x.at)))}</small></div>`
    : `<details class="fold qa" ${foldAttr('qa:' + x.at)}><summary><span>${esc(x.question || 'An earlier question')}</span>${DOWN}</summary><p>${esc(x.answer)}</p>${x.action ? `<p class="do">${esc(x.action)}</p>` : ''}<small>${esc(when(tp(x.at)))}</small></details>`;
  return `<div data-b="answers" class="card ans" tabindex="-1">${waiting ? `<p class="waitq"><b>${esc(w.q)}</b><span>Asked ${esc(ago(w.at))}. The PM answers from ${esc(MAC())} in a few minutes while SRM Finance is open there<i class="cur" aria-hidden="true"></i></span></p>` : ''}${QA.map(one).join('')}</div>`;
}
function bFoot() {
  return `<p class="w-foot" data-b="foot">${OWNER() ? `<b>${esc(OWNER())}’s SRM Finance.</b> ` : ''}The Firm suggests. You place every order yourself. Nothing here is advice.</p>`;
}

/* ---------- Settings: check, tweak, about ---------- */
const row = (name, sub, val, cls, extra) => `<div class="srow"><div class="st"><b>${name}</b>${sub ? `<small>${sub}</small>` : ''}${extra || ''}</div>${val ? `<span class="sv${cls ? ' ' + cls : ''}">${cls ? '<i aria-hidden="true"></i>' : ''}${val}</span>` : ''}</div>`;
function viewSettings() {
  const s = state.snap, v = V2();
  return sCheck(s, v) + sTweak(s, v) + sAbout(s, v);
}
function sCheck(s, v) {
  const b = v.bot || {}, f = freshness(s.scanned_at || s.made), next = nextScanText(), rows = [];
  // the Mac: is it keeping up
  const aw = v.awake || {}, awSay = aw.mode === 'off' ? 'Keep awake is off, so it can sleep.' : aw.mode === 'market' ? 'It stays awake on market days.' : aw.mode === 'always' ? 'It stays awake while the app is open.' : '';
  rows.push(row(esc(MAC(1)), esc(`Last heard from ${when(tp(s.made))}.${awSay ? ' ' + awSay : ''}`), f.behind ? (f.cls === 'old' ? 'Missed several checks' : 'Missed its last check') : 'Awake and running', f.behind ? (f.cls === 'old' ? 'bad' : 'warn') : 'ok'));
  rows.push(row('Last scan', esc([b.checked, next ? `Next ${next}` : ''].filter(Boolean).join(' · ')), esc(s.scanned_at ? cap(when(tp(s.scanned_at))) : s.generated || '—')));
  // holdings and cash: where they come from and how old
  const sy = v.sync || {}, bn = HOME();
  const has = !!s.v2;  // 2.8: a copy without the account knows nothing about the broker link or the sign-in: those rows wait for one that does
  if (!has) { /* nothing to say yet */ }
  else if (!sy.connected) rows.push(row('Holdings', esc(`Typed into the Mac app (${bn} isn’t linked).`), 'By hand'));
  else if (sy.error) rows.push(row('Holdings', esc(`The link to ${bn} isn’t working. ${String(sy.error).replace(/\.?$/, '.')} ${sy.fix || 'Open the app on the Mac to fix it.'}`), 'Needs a look', 'warn'));
  else rows.push(row('Holdings', esc(sy.source === 'schwab' ? `Read straight from ${bn}.` : `Matched against ${bn}, about once a day.`), esc(sy.last ? cap(when(tp(sy.last))) : '—'), sy.last && tp(s.made) - tp(sy.last) > 26 * 36e5 ? 'warn' : 'ok'));
  // Claude's sign-in on the Mac, the plan and how much of it is used
  const sg = v.signin || {}, ends = tp(sg.ends);
  if (!has) { /* as above */ }
  else if (sg.out) rows.push(row('Claude sign-in', 'The Firm has stopped. On the Mac, open SRM Finance and press Sign in to Claude.', 'Signed out', 'bad'));
  else if (sg.soon && isFinite(ends)) rows.push(row('Claude sign-in', 'Sign in again on the Mac before then, so the Firm doesn’t stop.', esc(`Ends by ${fmtD(etOf(ends).day)}`), 'warn'));
  else rows.push(row('Claude sign-in', '', 'Signed in', 'ok'));
  const bu = v.budget || {}, us = bu.usage || {}, bars = [];
  [['five', 'this 5-hour stretch'], ['week', 'this week']].forEach(([k, w]) => {
    const u = us[k] || {}; if (!u.known || !isNum(u.used)) return;
    const r = tp(u.resets), share = k === 'five' ? bu.share : bu.week_share;
    bars.push(`<div class="use"><div class="ubar" role="img" aria-label="${Math.round(u.used)}% of ${w} used"><i class="${isNum(share) && u.used >= share ? 'full' : ''}" style="width:${Math.max(2, Math.min(100, u.used)).toFixed(0)}%"></i></div><small>${Math.round(u.used)}% of ${w} used${isFinite(r) && r > Date.now() ? ` · starts over ${esc(when(r))}` : ''}</small></div>`);
  });
  const differs = bu.plan_from === 'owner' && bu.detected && bu.plan_label && bu.detected !== bu.plan_label ? ` The sign-in on the Mac says ${bu.detected}.` : '';
  const hold = planHold(v);  // 2.8: the Firm resting at the plan's limit is said in words, not only an amber bar
  if (bu.plan_label || bu.size_label || hold) rows.push(row('Claude plan', esc((bu.size_label ? `The Firm’s size: ${bu.size_label}${(bu.today || {}).runs ? ` · ${bu.today.runs} ${bu.today.runs === 1 ? 'run' : 'runs'} today` : ''}.` : '') + differs),
    hold ? 'Resting' : esc(bu.plan_label || 'Not picked'), hold ? 'warn' : '', (hold ? `<p class="hold">${esc(hold.line)}</p>` : '') + bars.join('')));
  const st = v.strategy;
  if (st) rows.push(row('Strategy', 'Set on the Mac. The Firm follows it in every call.', esc(st.chosen ? (st.name || st.label || 'Yours') : 'Not picked yet')));
  // this phone's screens against the Mac's version
  const mine = String(window.CT_VERSION || ''), mac = String(s.app || '');
  if (state.newBuild || (mac && mine && mac !== mine)) rows.push(row('This phone’s screens', esc(mac && mine && mac !== mine ? `This phone shows ${mine}; the Mac is on ${mac}.` : 'Newer screens are ready.'), '', '', '<button class="btn small go" data-act="reload">Update now</button>'));
  else rows.push(row('This phone’s screens', mac ? 'The same version as the Mac.' : '', mine ? 'v' + esc(mine) : '—', mac ? 'ok' : ''));
  if ((s.problems || []).length) rows.push(row('Left out of this copy', esc(s.problems.join(', ') + '. The Mac app’s status has the details.'), 'Needs a look', 'warn'));
  return `<section data-b="chk" aria-labelledby="s-chk"><div class="w-h"><h2 id="s-chk">Check</h2><span>how things are running</span></div><div class="card srows">${rows.join('')}</div></section>`;
}
const cap = t => String(t).charAt(0).toUpperCase() + String(t).slice(1);
function sTweak(s) {
  const st = push.st, what = 'Stop-losses, profit targets, big one-day drops and earnings tomorrow: a few per scan at most.';
  const btn = (act, label, go, busy) => `<button class="btn small${go ? ' go' : ''}" data-act="${act}"${busy ? ' disabled aria-busy="true"' : ''}>${label}</button>`;
  const N = {
    none: ['Not set up', '', 'Set up on the Mac first: Settings → This Mac → Your phone.', ''],
    checking: ['Checking', '', 'Looking at this device.', ''],
    working: ['Waiting', '', 'Waiting for your answer (iOS asks once).', ''],
    stopping: ['Turning off', '', 'Telling this device and the Mac.', ''],
    'need-home': ['Needs the app', '', 'In Safari, tap Share, then Add to Home Screen. Open SRM Finance from there and turn them on here.', ''],
    unsupported: ['Not here', '', 'This browser can’t get notifications. On an iPhone or iPad, use the Home Screen app.', ''],
    blocked: ['Blocked', 'warn', 'Turn them on in the iPhone’s Settings → Notifications → SRM Finance, then come back.', ''],
    off: ['Off', '', what, btn('push-on', 'Turn on', true)],
    pending: ['Almost on', 'warn', `${MAC(1)} turns them on at its next check (${nextScanText() || 'soon'}) and sends a welcome notification.`, btn('push-off', 'Cancel')],
    on: ['On', 'ok', what, btn('push-test', push.sending ? 'Sending' : 'Send a test', false, push.sending) + btn('push-off', 'Turn off')],
    error: ['Didn’t work', 'warn', push.err || 'Something stopped it.', btn('push-on', 'Try again', true)],
  }[st] || ['', '', '', ''];
  const remembers = !!state.remembered, last = state.lastCheck ? ago(state.lastCheck) : '', armed = ui.lockArm > Date.now();
  const until = remembers && state.keptAt ? fmtD(new Date(state.keptAt + KEEP_DAYS * 864e5).toISOString().slice(0, 10), 'md') : '';
  const lockLabel = ui.locking ? 'Locking' : armed ? (remembers ? 'Press again to forget the code' : 'Press again to lock') : remembers ? 'Lock this device' : 'Lock now';
  const rows = [
    row('Notifications', esc(N[2]), esc(N[0]), N[1], N[3] ? `<div class="acts">${N[3]}</div>` : ''),
    row('The code', esc(remembers ? `This device remembers it${until ? ` until ${until}` : ''}, then asks again. Locking forgets it here and turns off notifications on this device; the Mac can show the code again.`
      : 'This device asks for it each time the app opens. Locking also turns off notifications on this device.'), remembers ? 'Remembered' : 'Asked each time', '', `<div class="acts">${btn('lock', lockLabel, false, ui.locking)}</div>`),
    row('A newer copy', esc(`${MAC(1)} sends one after every scan, and this phone looks every 5 minutes.${last ? ` Last looked ${last}.` : ''}`), state.offline ? 'Offline' : '', state.offline ? 'warn' : '', `<div class="acts">${btn('check', 'Check now')}</div>`),
  ];
  return `<section data-b="twk" aria-labelledby="s-twk"><div class="w-h"><h2 id="s-twk">Tweak</h2><span>what this phone can change</span></div><div class="card srows">${rows.join('')}</div></section>`;
}
function sAbout(s) {
  const wn = window.CT && CT.whatsNew && CT.whatsNew.open;
  return `<section data-b="abt" aria-labelledby="s-abt"><div class="w-h"><h2 id="s-abt">About</h2></div><div class="card srows">
      <div class="srow"><div class="st"><b>${OWNER() ? esc(OWNER()) + '’s SRM Finance' : 'SRM Finance'}</b><small>A read-only mirror of the Mac app. It shows what the Firm and the app’s own rules say. It can’t trade or move money, and it isn’t advice.</small></div></div>
      <a class="srow link" href="about.html"><span class="st"><b>What is this?</b><small>A short guide to this page.</small></span>${NEXT}</a>
      ${wn ? `<button class="srow link" data-act="whatsnew"><span class="st"><b>What’s new</b><small>What changed in this version.</small></span>${NEXT}</button>` : ''}
      ${row('Version', esc(`Made by ${MAKER}. Powered by Claude; it never trades.`), VER ? esc(VER) : '—')}
    </div></section>`;
}

/* ---------- asking the Firm (a sealed note to the Mac's inbox; the answer comes back in the next copy) ---------- */
// 2.6.2: one send at a time (a second tap or ⌘Enter used to send it twice: two runs on the Mac). A send that timed
// out may still have arrived, so trying the same words again keeps the first try's "at": the Mac answers it once.
function askBtn(on) {
  const b = $('[data-act="q"]'); if (!b) return;
  b.disabled = on || !canAsk(); b.textContent = on ? 'Sending' : 'Ask';
  if (on) b.setAttribute('aria-busy', 'true'); else b.removeAttribute('aria-busy');
}
async function askQ() {
  if (state.asking) return;
  const p = state.snap.push, ta = $('#cq'), q = ta && ta.value.trim();
  if (!q) { if (ta) ta.focus(); return; }
  if (!canAsk()) { toast('Asking needs notifications set up once in the Mac app.'); return; }
  const tried = state.askTry, at = tried && tried.q === q && Date.now() - tried.at < 30 * 60e3 ? tried.at : Date.now();
  state.asking = true; state.askTry = { q, at }; askBtn(true);
  let sent = false;
  try {
    const r = await tfetch('https://ntfy.sh/' + encodeURIComponent(p.inbox), { method: 'POST', body: JSON.stringify(await seal({ q, at, name: devName() })) });
    if (!r.ok) throw new Error('inbox ' + r.status);
    sent = true; state.askTry = null;
    keepQ({ q, at }); state.fastUntil = Date.now() + 20 * 60e3;
    ui.q = ''; if (ta.isConnected) { ta.value = ''; ta.style.height = ''; ta.blur(); }
    toast('Sent. The PM answers from the Mac.');
  } catch (e) {  // the words stay in the box for another try
    toast(netErr(e) + '. Your question is still in the box: press Ask to try again.', 5600, true);
  } finally { state.asking = false; askBtn(false); }
  paint('quick');
  if (sent) { const a = $('[data-b="answers"]'); if (a) a.focus({ preventScroll: true }); }  // VoiceOver lands on the waiting line
}

/* ---------- show a copy, keep the header fresh ---------- */
function whatsNew() {  // a new version introduces itself, once per phone, and never over the big words or the lock
  try { if (window.CT && CT.whatsNew && state.snap && state.snap.v2 && !veilUp()) CT.whatsNew.auto({ phone: true }); } catch (e) { /* the page still works */ }
}
function show(snap) {
  const prev = state.snap, app = $('#app'), lock = $('#lock'), hidden = app.hidden;
  state.snap = snap;
  if (!$('#w')) {  // 2.8: a copy without the account (an older Mac, or a part that broke) draws inside the page too (bOld)
    app.innerHTML = shell(); route(true);
  } else {
    // an answer to the question asked from this phone just arrived
    const w = state.wq, a = (snap.claude_answers || []).find(x => w && x.question === w.q && tp(x.at) > w.at - 60e3);
    if (a) { keepQ(null); if (prev) toast('The PM answered your question.'); }
    paint(!prev || hidden || veilUp() ? 'full' : 'soft');
  }
  lock.hidden = true; app.hidden = false;
  if (hidden && !veilUp()) enter(app);
  if (veilUp()) { if (!state.checking) setTimeout(() => veilOut().then(whatsNew), Math.max(0, state.holdUntil - Date.now())); }
  else whatsNew();
  if (snap.v2) pushCheck();
}
function renderTop() {
  if (!state.snap || !$('#w')) return;
  const set = ui.page === 'settings';
  $('#top-home').hidden = set; $('#top-set').hidden = !set;
  const f = freshness(state.snap.scanned_at || state.snap.made), m = marketNow();
  const ft = (state.offline ? 'Offline · ' : '') + f.text, el = $('#fresh'); if (!el) return;
  const fs = state.offline ? 'Offline' : cap(f.short);  // 2.8: a narrow phone shows only the time (index.html swaps them)
  const key = (m ? m.open : '') + '|' + ft;
  if (el.dataset.k === key) return;
  el.dataset.k = key;
  el.innerHTML = `<span class="mk${m && m.open ? ' open' : ''}"><i aria-hidden="true"></i>${m ? (m.open ? 'Market open' : 'Market closed') : 'Updated'}</span><span class="ag"><span class="ag-l">${esc(ft)}</span><span class="ag-s" aria-hidden="true">${esc(fs)}</span></span>`;
  el.setAttribute('aria-label', `${m ? m.text + '. ' : ''}${ft}. Look for a newer copy`);
  el.classList.toggle('stale', !!f.behind);
}

/* ---------- events ---------- */
function wire() {
  // Safari's page pinch-zoom: blocked so the top bar stays put (the chart handles its own pinch)
  ['gesturestart', 'gesturechange'].forEach(t => document.addEventListener(t, e => e.preventDefault(), { passive: false }));
  document.addEventListener('touchstart', () => {}, { passive: true });  // iPhone Safari only shows a press (:active) when something listens for touches
  $('#lock-form').addEventListener('submit', onUnlock);
  $('#eye').addEventListener('click', () => { const c = $('#code'), hid = c.type === 'password'; c.type = hid ? 'text' : 'password'; $('#eye').textContent = hid ? 'Hide' : 'Show'; $('#eye').setAttribute('aria-label', hid ? 'Hide the code' : 'Show the code'); });
  const onRoute = () => { if (state.snap && $('#w') && !veilUp()) route(false); };
  window.addEventListener('hashchange', onRoute); window.addEventListener('popstate', onRoute);
  document.addEventListener('click', ev => {
    const el = ev.target.closest('[data-act]'); if (!el) return;
    const act = el.dataset.act, t = el.dataset.t;
    if (act === 'check') checkNow();
    else if (act === 'settings') { history.pushState(null, '', '#settings'); ui.pushed = true; go('settings'); }
    else if (act === 'home') { if (ui.pushed) history.back(); else { history.replaceState(null, '', location.pathname + location.search); go('home'); } }
    else if (act === 'row') {  // a holding unfolds in place: the Firm's call and one line of why
      const r = el.closest('.hrow'), on = !ui.open[t];
      if (on) ui.open[t] = true; else delete ui.open[t];
      if (r) r.classList.toggle('open', on); el.setAttribute('aria-expanded', on); resync();
    }
    else if (act === 'place') {  // the directions box on an order card (2.8: found by its id, never its place in the list)
      const o = orderOf(el.dataset.aid); if (!o) { gone(); return; }
      ui.place[o.id] = !ui.place[o.id]; el.setAttribute('aria-expanded', !!ui.place[o.id]); placeBoxes();
      const pb = ui.place[o.id] && $$('.todo .placebox').find(b => b.dataset.aid === o.id); if (pb && pb.firstElementChild) pb.focus({ preventScroll: true });  // 2.6.2: into the box it opened
    }
    else if ((act === 'broker' || act === 'plchg' || act === 'plsteps' || act === 'plcopy' || act === 'copyv') && window.CT && CT.place) {
      const box = el.closest('.placebox'), o = box ? orderOf(box.dataset.aid) : null;
      if (box && !o) { gone(); return; }
      if (CT.place.act(el, o, V2())) placeBoxes();
    }
    else if (act === 'q') askQ();
    else if (act === 'push-on') pushOn();
    else if (act === 'push-off') pushOff();
    else if (act === 'push-test') pushTest();
    else if (act === 'reload') { if (!reloadFor(state.newBuild || 'again-' + Date.now(), true)) location.reload(); }
    else if (act === 'whatsnew') { try { CT.whatsNew.open('phone'); } catch (e) { /* nothing to show */ } }
    else if (act === 'lock' && !(ui.lockArm > Date.now())) {  // 2.6.2: a first press only asks; a mis-tap costs nothing
      ui.lockArm = Date.now() + 5e3; paint('quick');
      clearTimeout(ui.lockTm); ui.lockTm = setTimeout(() => { ui.lockArm = 0; if (ui.page === 'settings' && state.snap) paint('quick'); }, 5e3);
    }
    else if (act === 'lock') lockDevice();
    else if (act === 'pv-out') { PV.left = true; veilOut(); }
    else if (act === 'w-zoomreset') { const c = el.closest('.wch'); if (c && c._reset) c._reset(); }
  });
  function placeBoxes() {  // only the boxes are drawn again, so the page doesn't jump
    $$('.todo .placebox').forEach(b => { const o = orderOf(b.dataset.aid); let h = ''; try { h = o && ui.place[o.id] ? CT.place.box(o, +b.dataset.i, V2()) : ''; } catch (e) { h = ''; } b.innerHTML = h; });
    resync();
  }
  // the card on screen belongs to an order the newest copy no longer has (placed, changed or dropped on the Mac)
  function gone() { toast('This order changed on the Mac. The page is up to date now.', 4200); ui.html = ''; paint('quick'); }
  document.addEventListener('toggle', ev => { const d = ev.target; if (d && d.dataset && d.dataset.fold) { if (d.open) ui.folds[d.dataset.fold] = 1; else delete ui.folds[d.dataset.fold]; resync(); } }, true);
  document.addEventListener('input', ev => {
    const ta = ev.target; if (ta.id !== 'cq') return;
    ui.q = ta.value; grow(ta);
  });
  document.addEventListener('focusout', () => { if (ui.stale) setTimeout(() => { if (ui.stale && state.snap) paint('soft'); }, 250); });
  ['pointerdown', 'pointerup', 'pointercancel'].forEach(t => document.addEventListener(t, ev => {  // a block under a finger on its chart waits for its new numbers
    const c = ev.target.closest && ev.target.closest('.wch'), b = c && c.closest('[data-b]'); if (!b) return;
    b._drag = t === 'pointerdown'; if (!b._drag && ui.stale) setTimeout(() => { if (ui.stale && state.snap) paint('soft'); }, 600);
  }, { passive: true }));
  document.addEventListener('keydown', ev => {
    if (ev.target.id === 'cq' && ev.key === 'Enter' && (ev.metaKey || ev.ctrlKey)) { ev.preventDefault(); askQ(); }
    else if (ev.key === 'Escape' && ui.page === 'settings' && !veilUp()) { const b = $('#back'); if (b) b.click(); }
  });
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  // while waiting for an answer, look for it every 30 seconds
  setInterval(() => { if (state.fastUntil > Date.now() && !document.hidden && state.wq) refresh(); }, 30e3);
}

boot();
})();
