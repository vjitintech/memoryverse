// Interface: joins the experience engine (universe.js) and the memory engine (engine.js).
import * as E from './engine.js';
import { samples } from './sample.js';
import * as V from './voice.js';
import { createUniverse } from './universe.js';

const $ = i => document.getElementById(i);
const h = (tag, props = {}, ...kids) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(props)) k in e && k !== 'list' ? e[k] = v : e.setAttribute(k, v); e.append(...kids.flat().filter(x => x != null && x !== false)); return e; };
const btn = (t, f, c = 'quiet', p = {}) => h('button', { type: 'button', textContent: t, onclick: f, className: c, ...p });
const nice = d => { const [y, m, a] = d.split('-').map(Number); return new Date(y, m - 1, a).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' }); };
const demo = samples(E.palette); let started = false, showDemo = true, panel = null, talk = [], view = [], viewName = '', playing = null;
const real = () => E.here();
const all = () => (showDemo ? demo : real()).slice().sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : 0);
const get = id => E.memories.get(id) || demo.find(m => m.id === id);
const ls = { get: k => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch {} } };

/* ---------- painting a card for any kind of memory ---------- */
const imgs = new Map();
const load = u => imgs.get(u) || (imgs.set(u, new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => { imgs.delete(u); no(); }; i.src = u; })), imgs.get(u));
async function paintCard(c, m) {
  const g = c.getContext('2d'), W = c.width, H = c.height, r = W * .045; g.clearRect(0, 0, W, H); g.save(); g.beginPath(); g.roundRect(2, 2, W - 4, H - 4, r); g.clip();
  const u = E.thumbURL(m); let img = null; if (u) try { img = await load(u); } catch {}
  if (img) { const k = Math.max(W / img.width, H / img.height); g.drawImage(img, (W - img.width * k) / 2, (H - img.height * k) / 2.6, img.width * k, img.height * k); }
  else if (m.paint) m.paint(g, W, H);
  else if (m.kind === 'audio') { g.fillStyle = '#123b3d'; g.fillRect(0, 0, W, H); g.fillStyle = '#9fe0d6'; let s = 7; for (const x of m.id) s = (s * 31 + x.charCodeAt(0)) % 9973; for (let i = 0; i < 34; i++) { s = (s * 137 + 11) % 9973; const q = H * (.06 + .42 * (s / 9973) * Math.sin(i / 34 * 3.14)); g.fillRect(W * (.1 + i * .0235), H * .46 - q / 2, W * .012, q); } write(g, E.titleOf(m), W * .1, H * .84, W * .8, W * .055, '#e8f6f1', 1); }
  else { const chat = m.kind === 'chat'; g.fillStyle = chat ? '#1f3a3c' : '#ece3d3'; g.fillRect(0, 0, W, H); if (chat) { const L = (m.text || '').split('\n').filter(Boolean).slice(0, 4); L.forEach((t, i) => { const me = i % 2; g.fillStyle = me ? '#ff8060' : '#f4ede1'; g.beginPath(); g.roundRect(me ? W * .22 : W * .07, H * (.09 + i * .22), W * .71, H * .175, H * .05); g.fill(); write(g, t, me ? W * .26 : W * .11, H * (.2 + i * .22), W * .63, W * .047, '#1d1a16', 1); }); } else write(g, m.text || m.summary || E.titleOf(m), W * .09, H * .19, W * .82, W * .06, '#3a2c22', 8); }
  if (m.kind === 'video') { g.fillStyle = '#0008'; g.beginPath(); g.arc(W / 2, H / 2, H * .13, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(W / 2 - H * .04, H / 2 - H * .065); g.lineTo(W / 2 + H * .07, H / 2); g.lineTo(W / 2 - H * .04, H / 2 + H * .065); g.fill(); }
  g.restore(); g.strokeStyle = m.star ? '#ffd9a8' : '#ffffff66'; g.lineWidth = m.star ? W * .014 : W * .006; g.beginPath(); g.roundRect(3, 3, W - 6, H - 6, r); g.stroke();
}
function write(g, t, x, y, w, s, col, max) { g.fillStyle = col; g.font = `${s}px Figtree,sans-serif`; let l = '', n = 0; for (const word of String(t).split(/\s+/)) { if (g.measureText(l + word).width > w && l) { n++; g.fillText(n === max ? l.trimEnd() + '…' : l, x, y); if (n === max) return; y += s * 1.35; l = ''; } l += word + ' '; } g.fillText(l, x, y, w); }

/* ---------- universe ---------- */
let U; const nogl = () => { $('sub').textContent = 'This browser cannot draw the 3D universe, but Memories, Explore and Ask still work.'; };
try {
  U = createUniverse($('sky'), $('labels'), { paintCard, get, planet: k => { setView(null); U.flyTo(k); }, memory: m => { if (playing) stopPlay(); openMemory(m.id); }, mode: onMode, facing: (m, i, n) => { if (!playing) placeText(E.titleOf(m), `${nice(m.date)}${m.place ? ', ' + m.place : ''}. ${i + 1} of ${n}`); } });
} catch (e) { console.error(e); const f = () => {}; U = { setYears: f, flyTo: f, home: f, highlight: f, enterWorld: f, setEnv: f, lookAtItem: f, refresh: f, leaveWorld: f, next: f, turn: f, zoomBy: f, mode: 'universe', none: true }; nogl(); }
const FALL = [['#e8875a', '#8a4a44', '#2a1c26'], ['#5fb3a8', '#2f6d6a', '#142a30'], ['#d9b36a', '#8a6a48', '#2b241c'], ['#c96a72', '#6a3a52', '#241826']];
function colors(items, k) { const p = items.filter(m => m.pal).sort((a, b) => (b.star ? 1 : 0) - (a.star ? 1 : 0)); if (!p.length) return FALL[k % 4]; const at = i => p[Math.min(p.length - 1, i)].pal; return [at(0)[0], p.length > 1 ? at(1)[0] : at(0)[1], at(p.length > 2 ? 2 : 0)[2]]; }
let sig = '';
function rebuild() {
  const by = {}; all().forEach(m => (by[m.date.slice(0, 4)] ??= []).push(m)); const ys = Object.keys(by).sort();
  const s = ys.map(y => y + by[y].map(m => m.id).join()).join('|'); if (s !== sig) { sig = s; U.setYears(ys.map((y, k) => ({ key: y, label: y, items: by[y], colors: colors(by[y], k) }))); }
  $('years').replaceChildren(...ys.map(y => btn(y, () => { setView(null); U.flyTo(y); }, '', { 'aria-current': U.focus === y })));
  if (!started) return; const n = all().length;
  $('sub').textContent = U.none ? $('sub').textContent : showDemo ? 'A sample universe. Yours begins with the first memory you add.' : n ? `${n} ${n === 1 ? 'memory' : 'memories'} across ${ys.length} ${ys.length === 1 ? 'year' : 'years'}` : 'Your universe is waiting for its first memory.';
}
const placeText = (a, b) => { $('ptitle').textContent = a; $('ptext').textContent = b; };
function describe(items) { const c = k => { const n = {}; items.forEach(m => [].concat(m[k] || []).forEach(v => n[v] = (n[v] || 0) + 1)); return Object.keys(n).sort((a, b) => n[b] - n[a]).slice(0, 3); }; const p = c('place'), e = c('event'); return `${items.length} ${items.length === 1 ? 'memory' : 'memories'}${e.length ? '. ' + e.join(', ') : ''}${p.length ? '. ' + p.join(', ') : ''}.`; }
function onMode(mode, key) {
  document.body.className = mode === 'world' ? 'w' : mode === 'planet' ? 'p' : ''; $('back').hidden = mode === 'universe' && !view.length; $('place').hidden = mode === 'universe' && !view.length;
  $('brand').hidden = $('sub').hidden = mode !== 'universe';
  if (mode === 'planet') { const items = all().filter(m => m.date.startsWith(key)); placeText(key, describe(items)); $('pbtns').replaceChildren(btn('Step inside', () => step(items), 'main'), btn('Play the story', () => play(items, 'the year ' + key))); ls.set('mv-year', key); }
  else if (mode === 'universe') { ls.set('mv-year', ''); viewText(); }
  else if (mode === 'world') worldButtons();
  [...$('years').children].forEach(b => b.setAttribute('aria-current', b.textContent === key)); nav();
}
function worldButtons() {
  if (playing) return $('pbtns').replaceChildren(btn('Stop', stopPlay));
  const env = (t, e) => btn(t, () => { E.prefs.env = e; U.setEnv(e); E.savePrefs(); worldButtons(); }, 'quiet', { 'aria-pressed': E.prefs.env === e });
  $('pbtns').replaceChildren(btn('Previous', () => U.next(-1)), btn('Next', () => U.next(1)), btn('Play the story', () => play(worldItems, worldName), 'main'), env('Ocean', 'ocean'), env('Aurora', 'aurora'), env('Nebula', 'nebula'));
}
function setView(items, name) { view = items || []; viewName = name || ''; U.highlight(view.map(m => m.id)); $('place').hidden = !view.length && U.mode === 'universe'; $('back').hidden = !view.length && U.mode === 'universe'; if (view.length) viewText(); }
function viewText() { if (!view.length || U.mode !== 'universe') return; placeText(viewName, describe(view)); const v = view, n = viewName; $('pbtns').replaceChildren(btn('Step inside', () => step(v, 0, n), 'main'), btn('Play the story', () => play(v, n)), btn('Clear', () => setView(null))); }
function show(items, name) { if (U.mode === 'world') U.leaveWorld(); U.home(); setView(items, name); if (innerWidth < 860) closePanel(); }

/* ---------- voice: the device's own first, Claude's only when the device has none ---------- */
const claudeVoice = l => E.caps.tts && (E.prefs.claude || !V.voiceFor(l));
async function say(text) { const l = V.langOf(text, E.prefs.lang); if (claudeVoice(l)) return E.caps.tts.speak(text.slice(0, 2000), { voice: 'airy', rate: E.prefs.rate, language: l.slice(0, 2) }); return V.speak(text, E.prefs.lang, E.prefs.rate); }
function hush() { V.stop(); try { E.caps.tts?.stop(); } catch {} }
const listen = (text, label = 'Listen') => { const b = btn(label, async () => { if (b.dataset.on) return hush(); V.wake(); hush(); b.dataset.on = 1; b.textContent = 'Stop'; let t = label; try { await say(text); } catch (e) { if (e?.code !== 'viewer_stopped') t = 'No voice here. See Settings'; } delete b.dataset.on; b.textContent = t; }); return b; };

/* ---------- portals and journeys ---------- */
let worldItems = [], worldName = '';
const quick = matchMedia('(prefers-reduced-motion:reduce)').matches;
function step(items, at = 0, name = '') {
  if (!items.length) return Promise.resolve(); closePanel(); worldItems = items.slice(0, 40); worldName = name || 'these memories'; const g = $('gate'); g.style.setProperty('--g', items.find(m => m.pal)?.pal[0] || '#ff8060'); g.classList.remove('go'); void g.offsetWidth; g.classList.add('go');
  return new Promise(r => setTimeout(() => { U.enterWorld(worldItems, E.prefs.env, at); r(); }, quick ? 0 : 720));
}
function chosen(items, n = 10) { if (items.length <= n) return items; const s = items.filter(m => m.star), rest = items.filter(m => !m.star), pick = s.slice(0, n); for (let i = 0; pick.length < n; i++) pick.push(rest[Math.floor(i * rest.length / (n - Math.min(n, s.length)))]); return [...new Set(pick)].sort((a, b) => a.date < b.date ? -1 : 1); }
async function play(items, about) {
  if (playing || !items.length) return; V.wake(); const list = chosen(items), me = playing = { on: true }; closePanel(); let lines = list.map(E.caption);
  work('Preparing the story');
  if (E.caps.sample && (showDemo ? E.prefs.lang !== 'en-IN' : E.prefs.ai && list.every(m => m.ai !== false))) try { lines = await E.narrate(list, about); } catch {}
  work(); if (!me.on) return; await step(list, 0, about); if (!me.on) return; document.body.classList.add('playing'); worldButtons(); let mute = false;
  for (let i = 0; i < list.length && me.on; i++) {
    U.lookAtItem(i); placeText(E.titleOf(list[i]), lines[i]); const wait = s => new Promise(r => { me.skip = r; setTimeout(r, s); }), min = wait(3200);
    if (mute) await wait(lines[i].length * 65); else try { await say(lines[i]); } catch { mute = true; if (me.on) await wait(lines[i].length * 65); } await min;
  } if (me.on) stopPlay();
}
function stopPlay() { if (!playing) return; const p = playing; p.on = false; playing = null; p.skip?.(); hush(); document.body.classList.remove('playing'); work(); if (U.mode === 'world') worldButtons(); }

/* ---------- panels ---------- */
function openPanel(name, title, body) { if (name !== 'capture') endLive(); panel = name; $('phead').textContent = title; const keep = $('pbody').dataset.n === name ? $('pbody').scrollTop : 0; $('pbody').dataset.n = name; $('pbody').replaceChildren(...[body].flat(9).filter(Boolean)); $('panel').hidden = false; $('pbody').scrollTop = keep; nav(); }
function closePanel() { endLive(); if (!playing) hush(); sel = null; if (dictTo) { E.caps.dictation?.stop(); dictTo = null; } document.querySelectorAll('#media video,#media audio').forEach(v => v.pause()); panel = null; $('panel').hidden = true; nav(); }
$('pclose').onclick = closePanel;
const TABS = [['universe', 'Universe', () => { closePanel(); setView(null); if (U.mode === 'world') U.leaveWorld(); U.home(); }], ['memories', 'Memories', () => { sel = null; showMemories(); }], ['explore', 'Explore', showExplore], ['sync', 'Sync', showSync], ['settings', 'Settings', showSettings]];
function nav() { const cur = panel || (U?.mode === 'universe' ? 'universe' : ''); $('nav').replaceChildren(...TABS.map(([k, t, f]) => btn(t, f, '', { 'aria-current': cur === k }))); }
let sel = null; // ids chosen in Memories, or null when not choosing
function grid(items, n = 60, choose) {
  const box = h('div', { className: 'grid' }); let at = 0; const more = btn('Show more', add);
  function add() { items.slice(at, at += n).forEach(m => { const c = h('canvas', { width: 240, height: 180 }); paintCard(c, m).catch(() => {}); const b = h('button', { type: 'button', onclick: () => { if (!choose) return openMemory(m.id); sel.has(m.id) ? sel.delete(m.id) : sel.add(m.id); choose(); }, title: E.titleOf(m) + ', ' + nice(m.date) }, c, h('span', { textContent: E.titleOf(m) })); b.dataset.id = m.id; if (choose) b.setAttribute('aria-pressed', sel.has(m.id)); box.append(b); }); more.hidden = at >= items.length; }
  add(); return [box, more];
}
const note = (t, c = '') => h('p', { className: 'note ' + c, textContent: t });
function showMemories() {
  const nameless = showDemo ? [] : all().filter(m => /photo|video|audio/.test(m.kind) && !m.people.length && !m.note);
  const by = {}; all().forEach(m => (by[m.date.slice(0, 7)] ??= []).push(m)); const ks = Object.keys(by).sort().reverse();
  const jump = h('input', { type: 'date', id: 'jump' }); jump.onchange = () => { const L = all(); if (!jump.value || !L.length) return; const t = s => +new Date(s), n = L.reduce((a, b) => Math.abs(t(b.date) - t(jump.value)) < Math.abs(t(a.date) - t(jump.value)) ? b : a); openMemory(n.id); };
  const box = h('div', { style: 'display:grid;gap:18px' }), more = btn('Earlier months', add); let at = 0;
  const bar = h('div', { className: 'bar' }), choose = sel && (() => { box.querySelectorAll('[data-id]').forEach(b => b.setAttribute('aria-pressed', sel.has(b.dataset.id))); const n = sel.size, L = () => [...sel].map(get).filter(Boolean); bar.replaceChildren(h('span', { textContent: n ? n + ' chosen' : 'Tap the ones you want' }), btn('Edit details', () => editMany([...sel]), 'main', { disabled: !n }), btn('Pass on', () => passOn(L()), 'main', { disabled: !n }), btn('Remove', () => takeOut(L()), 'quiet', { disabled: !n }), btn('Delete', () => deleteThem(L()), 'quiet danger', { disabled: !n })); });
  function add() { ks.slice(at, at += 12).forEach(k => { const [y, m] = k.split('-'); box.append(h('section', {}, h('h3', { textContent: new Date(y, m - 1, 1).toLocaleDateString(undefined, { month: 'long', year: 'numeric' }) }), choose && btn('Choose the whole month', () => { const all = by[k].every(m => sel.has(m.id)); by[k].forEach(m => all ? sel.delete(m.id) : sel.add(m.id)); choose(); }, 'quiet', { style: 'margin-bottom:8px' }), ...grid(by[k].slice().reverse(), 12, choose))); }); more.hidden = at >= ks.length; } add(); choose && choose(); const mine = !showDemo && ks.length;
  openPanel('memories', 'Memories', [mine && h('div', { className: 'row' }, btn(sel ? 'Stop choosing' : 'Choose several', () => { sel = sel ? null : new Set(); showMemories(); }, 'quiet', { 'aria-pressed': !!sel })), !sel && nameless.length > 0 && btn(`Tell me about ${nameless.length} without names`, () => editMemory(nameless[0].id, nameless.slice(1).map(m => m.id)), 'main'), ks.length ? h('label', { className: 'f' }, h('span', { textContent: 'Go to the memory nearest a date' }), jump) : note('Nothing here yet. Add photos, videos, recordings, chat exports or documents.'), box, more, !choose && E.aside().length > 0 && btn(`Removed memories (${E.aside().length})`, showRemoved), choose && bar]);
}
function showExplore() {
  const L = all(), chips = (k, title, empty, lead) => { const n = new Map(); L.forEach(m => [].concat(m[k] || []).forEach(v => { if (v) n.set(v, [...(n.get(v) || []), m]); })); const a = [...n].sort((x, y) => y[1].length - x[1].length).slice(0, 40); return h('section', {}, h('h3', { textContent: title }), a.length ? h('div', { className: 'chips' }, a.map(([v, ms]) => h('button', { type: 'button', onclick: () => show(ms, lead + v) }, v, h('i', { textContent: ms.length })))) : note(empty)); };
  const fam = h('textarea', { id: 'x-names', rows: 3, value: E.prefs.names || '', placeholder: 'my daughter = her name\nmy mother = her name' }); fam.onchange = () => { E.prefs.names = fam.value.slice(0, 1000); E.savePrefs(); };
  const y = new Set(L.map(m => m.date.slice(0, 4))), md = E.day(new Date()).slice(5), today = L.filter(m => m.date.slice(5) === md), stars = L.filter(m => m.star), last = [...y].sort().pop();
  openPanel('explore', 'Explore', [h('section', {}, h('h3', { textContent: 'Journeys' }), h('div', { className: 'chips' }, stars.length > 1 && btn('Most important moments', () => show(stars, 'Important moments')), today.length && btn('On this day', () => show(today, 'On this day')), last && btn('Recap of ' + last, () => play(L.filter(m => m.date.startsWith(last)), 'the year ' + last)), L.length > 1 && btn('My whole life so far', () => play(L, 'a whole life so far')))),
    chips('people', 'People', 'Name people in your own words and they appear here. MemoryVerse does not recognise faces.', 'With '), !showDemo && h('label', { className: 'f' }, h('span', { textContent: 'Family names, one on each line. When you say “my daughter”, her name is used.' }), fam), chips('event', 'Events', 'Events appear once memories are read or edited.', ''), chips('place', 'Places', 'Places appear once memories are read or edited.', '')]);
}
const from = { camera: 'from the camera', name: 'from the file name', file: 'file date, please check', chat: 'from the chat', ai: 'written by AI', you: 'written by you', note: 'from your words', passed: 'from the sender', capture: 'when captured', sample: 'sample' };
async function openMemory(id) {
  const m = get(id); if (!m) return; const s = !!m.sample, src = m.src || {}, box = h('div', { id: 'media' });
  if (m.paint) { const c = h('canvas', { width: 960, height: 720 }); m.paint(c.getContext('2d'), 960, 720); box.append(c); }
  const star = btn(m.star ? 'Important' : 'Mark as important', async () => { if (s) { m.star = !m.star; } else await E.update(id, { star: !m.star }).catch(() => {}); sig = ''; rebuild(); openMemory(id); }, 'quiet', { 'aria-pressed': !!m.star });
  const ai = h('input', { type: 'checkbox', id: 'f-ai', checked: m.ai !== false, disabled: s, onchange: () => E.update(id, { ai: ai.checked }).catch(() => { ai.checked = !ai.checked; }) });
  const near = all().filter(x => x.id !== id).map(x => [x.people.filter(p => m.people.includes(p)).length + (m.event && x.event === m.event ? 3 : 0) + (m.place && x.place === m.place ? 2 : 0), x]).filter(x => x[0] > 1).sort((a, b) => b[0] - a[0]).slice(0, 6).map(x => x[1]);
  const fact = (k, t, v) => v && [h('dt', { textContent: t }), h('dd', {}, v, src[k] && src[k] !== 'sample' && h('i', { textContent: from[src[k]] }))];
  openPanel('memory', E.titleOf(m), [box, m.from && note('Passed on by ' + m.from), m.status === 'reading' && note('Claude is reading this one.'), m.note && h('p', { className: 'say', textContent: m.note }), m.summary && h('p', { className: m.note ? 'note' : 'say', textContent: m.summary }),
    h('dl', { className: 'facts' }, [fact('date', 'When', nice(m.date)), fact('people', 'Who', m.people.join(', ')), fact('event', 'Occasion', m.event), fact('place', 'Where', m.place)].flat().filter(Boolean)),
    !s && !m.people.length && !m.note && note('Nobody is named here yet. Claude does not guess who people are, so tell it in your own words.'),
    h('div', { className: 'row' }, !s && btn('Edit details', () => editMemory(id), 'main'), !s && btn('Pass on', () => passOn([m])), star, (m.note || m.summary) && listen(m.note || m.summary), btn('Fly there', () => { closePanel(); if (U.mode === 'world') U.leaveWorld(); U.flyTo(m.date.slice(0, 4)); }), !s && btn('Remove', () => takeOut([m])), !s && btn('Delete', () => deleteThem([m]), 'quiet danger')),
    m.text && h('div', { className: 'text', textContent: m.text }), s ? note('This is a sample memory. Yours can be edited and passed on.') : h('label', { className: 'sw' }, ai, 'Claude may read this memory'), near.length > 0 && h('section', {}, h('h3', { textContent: 'Connected memories' }), ...grid(near))]);
  const u = await E.original(m); if (!u) { if (m.kind === 'audio' && !s || m.device) box.replaceWith(note('The original is stored on the device where you added it.')); else if (!m.paint) box.remove(); return; }
  if (m.kind === 'photo') box.append(h('img', { src: u, alt: m.summary || E.titleOf(m) })); else if (m.kind === 'video' || m.kind === 'audio') box.append(h(m.kind, { src: u, controls: true, playsInline: true })); else box.replaceWith(h('a', { href: u, target: '_blank', textContent: 'Open the original file', style: 'color:var(--hot)' }));
}

/* ---------- remove (can be undone) and delete (cannot) ---------- */
let undo = null;
const many = L => L.length === 1 ? '1 memory' : L.length + ' memories';
async function takeOut(list) {
  const ids = list.map(m => m.id), done = []; for (const id of ids) try { await E.setAside(id); done.push(id); } catch {}
  closePanel(); if (U.mode === 'world') U.leaveWorld(); setView(null); sig = ''; rebuild(); const t = {}; undo = done.length ? { t, n: done.length, bad: ids.length - done.length, go: async () => { undo = null; for (const id of done) await E.setAside(id, false).catch(() => {}); sig = ''; rebuild(); status(); } } : null; if (!done.length) return work('Could not remove. Try again.'); status(); setTimeout(() => { if (undo?.t === t) { undo = null; status(); } }, 12000);
}
async function deleteThem(list) {
  sel = null; const found = []; for (const m of list) { const x = await E.sourceOf(m.id); if (x) found.push([m.id, x]); } const own = list.filter(m => m.src?.date === 'capture'), rest = list.filter(m => m.src?.date !== 'capture' && !found.some(x => x[0] === m.id)), chats = list.some(m => m.kind === 'chat');
  const phone = matchMedia('(pointer:coarse)').matches, also = found.length > 0 && h('input', { type: 'checkbox', id: 'd-src', checked: true });
  const go = btn('Delete ' + (list.length === 1 ? 'for good' : list.length + ' for good'), async () => {
    go.disabled = true; go.textContent = 'Deleting'; const ok = also?.checked ? await E.allowSource(found) : new Map(), kept = [], gone = []; let src = 0;
    for (const m of list) { if (ok.has(m.id)) try { await E.eraseSource(m.id, ok.get(m.id)); src++; } catch { kept.push(m); } else if (also?.checked && found.some(x => x[0] === m.id)) kept.push(m); try { await E.remove(m.id); gone.push(m); } catch {} }
    if (U.mode === 'world') U.leaveWorld(); setView(null); sig = ''; rebuild(); status(); const left = [...rest.filter(m => m.kind !== 'chat'), ...kept, ...(also && !also.checked ? list.filter(m => found.some(x => x[0] === m.id)) : [])].filter((m, i, a) => gone.includes(m) && a.indexOf(m) === i);
    openPanel('delete', gone.length ? 'Deleted' : 'Not deleted', [note(`${many(gone)} deleted from MemoryVerse.` + (src ? ` ${src} original ${src === 1 ? 'file' : 'files'} deleted from this computer.` : '') + (gone.length < list.length ? ` ${list.length - gone.length} could not be deleted. Try again.` : ''), gone.length < list.length ? 'bad' : ''),
      left.length > 0 && h('section', {}, h('h3', { textContent: phone ? 'Now delete from your gallery' : 'Originals still on your devices' }), note(phone ? 'A web page is not allowed to delete from your phone’s gallery. Open your Photos or Gallery app, find these by date, and delete them there. Empty “Recently Deleted” or the bin to erase them fully.' : 'MemoryVerse could not reach these files. Delete them where you keep them.'), h('ul', {}, left.slice(0, 60).map(m => h('li', { textContent: nice(m.date) + (m.name ? ', ' + m.name : '') }))), left.length > 60 && note('and ' + (left.length - 60) + ' more')),
      h('div', { className: 'row' }, btn('Done', closePanel, 'main'))]);
  }, 'danger full');
  openPanel('delete', 'Delete ' + many(list) + '?', [strip(list), h('p', { className: 'say', textContent: 'This cannot be undone. The details, your words and MemoryVerse’s copy of the file are erased.' }),
    own.length > 0 && note(`${own.length === list.length ? (list.length === 1 ? 'This was' : 'These were') : own.length + ' of these were'} captured inside MemoryVerse, so this may be the only copy.`, 'bad'), also && h('label', { className: 'sw' }, also, `Also delete ${found.length === 1 ? 'the original file' : found.length + ' original files'} from this computer. Your browser may ask first. This skips the recycle bin.`),
    rest.length > 0 && note(phone ? 'The original in your gallery stays until you delete it there. The next screen lists what to look for.' : 'Originals that MemoryVerse cannot reach stay where they are. The next screen lists them.'), chats && note('If other months came from the same chat export, they stay.'), note('Copies you already passed on to another MemoryVerse are not affected.'),
    h('div', { className: 'row' }, go, list.some(m => !m.removed) && btn('Remove instead', () => takeOut(list)), btn('Cancel', closePanel))]);
}
function showRemoved() {
  const L = E.aside(); openPanel('removed', 'Removed memories', [note(L.length ? 'These are out of your universe, but still stored. Put them back, or delete them for good.' : 'Nothing here.'), ...L.slice(0, 100).map(m => { const c = h('canvas', { width: 240, height: 180 }); paintCard(c, m).catch(() => {}); return h('div', { className: 'gone' }, c, h('div', {}, h('b', { textContent: E.titleOf(m) }), h('span', { textContent: nice(m.date) }), h('div', { className: 'row' }, btn('Put back', async () => { await E.setAside(m.id, false).catch(() => {}); sig = ''; rebuild(); showRemoved(); }), btn('Delete', () => deleteThem([m]), 'quiet danger')))); }), L.length > 1 && h('div', { className: 'row' }, btn('Put all back', async () => { for (const m of L) await E.setAside(m.id, false).catch(() => {}); sig = ''; rebuild(); showRemoved(); }), btn('Delete all', () => deleteThem(L), 'quiet danger'))]);
}

/* ---------- telling MemoryVerse about a moment ---------- */
const EX = 'For example: Aamani with my daughter on pre-Christmas evening, Pedda church, Kurnool';
let dictTo = null;
function words(id, label, value, ph = EX) {
  const t = h('textarea', { id, value, rows: 3, placeholder: ph, maxLength: 2000 }), mic = E.caps.dictation && btn('Speak', () => { const d = E.caps.dictation; if (dictTo) return d.stop(); dictTo = { t, b: mic, was: t.value.trim() }; d.start().catch(e => { dictTo = null; if (e?.code === 'not_granted') mic.remove(); }); });
  return [t, h('div', {}, h('label', { className: 'f' }, h('span', { textContent: label }), t), mic && h('div', { className: 'row', style: 'margin-top:8px' }, mic))];
}
function fields(v, src = {}, bulk) {
  const F = {}, f = (k, t, val, type = 'text') => { F[k] = h('input', { id: 'f-' + k, type, value: val || '' }); F[k].dataset.was = val || ''; return h('label', { className: 'f' }, h('span', {}, t, src[k] && h('i', { textContent: from[src[k]] })), F[k]); };
  const el = h('div', { className: 'form' }, !bulk && f('title', 'Title', v.title), f('people', bulk ? 'Add people, with commas' : 'Who, with commas', (v.people || []).join(', ')), f('event', 'Occasion', v.event), f('place', 'Where', v.place), f('date', bulk ? 'Date, only if the same for all' : 'When', v.date, 'date')); let told = {};
  return { el, F, fill(x) { for (const k in F) { const n = k === 'people' ? (x.people || []).join(', ') : x[k]; if (n) { F[k].value = n; told[k] = n; } } },
    read() { const p = {}, s = {}; for (const k in F) { const val = F[k].value.trim(); if (val === F[k].dataset.was || k === 'date' && !val) continue; p[k] = k === 'people' ? [...new Set(val.split(',').map(x => x.trim()).filter(Boolean))] : val; s[k] = told[k] === val ? 'note' : 'you'; } return { p, s }; } };
}
function filler(t, form, date) {
  if (!E.caps.sample) return null; const b = btn('Fill in the details from my words', async () => { if (!t.value.trim()) return t.focus(); b.disabled = true; b.textContent = 'Reading your words'; try { form.fill(await E.understand(t.value.trim(), date)); b.textContent = 'Filled in. Check, then save'; b.dataset.done = 1; } catch (e) { b.textContent = e?.code === 'not_granted' ? 'Claude was not allowed. Fill them in below' : 'Did not work. Try again'; } b.disabled = false; }); t.addEventListener('input', () => { b.textContent = 'Fill in the details from my words'; delete b.dataset.done; }); return b;
}
const strip = L => h('div', { className: 'strip' }, L.slice(0, 12).map(m => { const c = h('canvas', { width: 240, height: 180 }); paintCard(c, m).catch(() => {}); return c; }), L.length > 12 && h('span', { textContent: 'and ' + (L.length - 12) + ' more' }));
function editMemory(id, rest = []) {
  const m = get(id); if (!m) return; const c = h('canvas', { width: 640, height: 480, className: 'big' }); paintCard(c, m).catch(() => {}); const [t, tw] = words('f-note', 'In your own words: who, where, which occasion', m.note || ''), form = fields(m, m.src), fill = filler(t, form, m.date), next = () => rest.length ? editMemory(rest[0], rest.slice(1)) : openMemory(id);
  const save = btn(rest.length ? 'Save and next' : 'Save details', async () => {
    const { p, s } = form.read(), n = t.value.trim(); p.src = { ...m.src, ...s }; if (n !== (m.note || '')) { p.note = n; p.src.note = 'you'; if (n && !fill?.dataset.done) { p.sort = true; p.status = 'new'; } } if (fill?.dataset.done) p.sort = false;
    save.disabled = true; try { await E.update(id, p); sig = ''; rebuild(); status(); if (E.prefs.ai) E.readAll(); next(); } catch { save.disabled = false; save.textContent = 'Not saved. Try again'; }
  }, 'main');
  openPanel('edit', 'Edit details', [rest.length > 0 && note(rest.length + ' more after this one'), c, tw, fill, form.el, h('div', { className: 'row' }, save, btn(rest.length ? 'Skip' : 'Cancel', next))]);
}
function editMany(ids) {
  sel = null; const L = ids.map(get).filter(Boolean); if (!L.length) return; if (L.length === 1) return editMemory(L[0].id); const [t, tw] = words('f-note', 'In your own words, for all ' + L.length, ''), form = fields({}, {}, true), fill = filler(t, form, L[0].date);
  const save = btn('Save to all ' + L.length, async () => {
    const { p, s } = form.read(), n = t.value.trim(); save.disabled = true; let bad = 0;
    for (const m of L) { const q = { ...p, src: { ...m.src, ...s } }; if (p.people) q.people = [...new Set([...m.people, ...p.people])]; if (n) { q.note = m.note && m.note !== n ? m.note + '\n' + n : n; q.src.note = 'you'; if (!fill?.dataset.done) { q.sort = true; q.status = 'new'; } } try { await E.update(m.id, q); } catch { bad++; } }
    sig = ''; rebuild(); if (bad) { save.disabled = false; save.textContent = bad + ' not saved. Try again'; return; } if (E.prefs.ai) E.readAll(); closePanel(); status();
  }, 'main');
  openPanel('edit', L.length + ' memories', [strip(L), note('What you enter goes on every one of these. Anything left blank stays as it is.'), tw, fill, form.el, h('div', { className: 'row' }, save, btn('One by one instead', () => editMemory(L[0].id, L.slice(1).map(m => m.id))))]);
}

/* ---------- capture: say what it is, then take it ---------- */
let live = null;
const phone = matchMedia('(pointer:coarse)').matches;
function endLive() { if (live) { live.rec?.state === 'recording' && (live.drop = true, live.rec.stop()); live.stream.getTracks().forEach(t => t.stop()); live = null; } }
function showCapture(msg) {
  endLive(); const [t, tw] = words('c-note', 'First, say what this moment is', ls.get('mv-draft') || ''), keep = () => ls.set('mv-draft', t.value); t.addEventListener('input', keep); const more = h('p', { className: 'note', id: 'c-msg', textContent: msg || '' });
  const input = (accept, cap) => { const i = h('input', { type: 'file', accept, hidden: true }); if (cap) i.setAttribute('capture', 'environment'); i.onchange = () => got([...i.files]); return i; }, ip = input('image/*', 1), iv = input('video/*', 1), ia = input('audio/*');
  const got = f => { if (!f.length) return; const n = t.value.trim(); take(f, { capture: true, note: n }); showCapture(n ? 'Added with your words. Take another of the same moment, or change the words for a new one.' : 'Added. You can describe it from its page.'); };
  const cam = (video, i) => () => phone || !navigator.mediaDevices?.getUserMedia ? i.click() : view(video, i);
  const view = async (video, i) => { ls.set('mv-cap', '1'); try { live = { stream: await navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 1920 } }, audio: video }) }; } catch { more.textContent = 'The camera is not available here. Choose a file instead.'; return i.click(); } finally { ls.set('mv-cap', ''); }
    const v = h('video', { muted: true, autoplay: true, playsInline: true, srcObject: live.stream }), shot = video ? recorder(v, 'video', got) : btn('Take the photo', () => { const c = h('canvas', { width: v.videoWidth, height: v.videoHeight }); c.getContext('2d').drawImage(v, 0, 0); c.toBlob(b => got([new File([b], stampName('photo', 'jpg'), { type: 'image/jpeg' })]), 'image/jpeg', .95); }, 'main');
    stage.replaceChildren(h('div', { id: 'media' }, v), h('p', { className: 'say', textContent: t.value.trim() }), h('div', { className: 'row' }, shot, btn('Cancel', () => showCapture()))); };
  const voice = async () => { ls.set('mv-cap', '1'); try { live = { stream: await navigator.mediaDevices.getUserMedia({ audio: true }) }; } catch { more.textContent = 'This app cannot use the microphone directly. Record in your phone’s recorder, then choose the recording here.'; if (!ia.dataset.shown) { ia.dataset.shown = 1; stage.append(btn('Choose a recording', () => ia.click())); } return; } finally { ls.set('mv-cap', ''); }
    stage.replaceChildren(h('p', { className: 'say', textContent: 'Voice note' }), h('div', { className: 'row' }, recorder(null, 'audio', got), btn('Cancel', () => showCapture()))); };
  const write = () => { const n = t.value.trim(); if (!n) return t.focus(); got([new File([n], stampName('note', 'txt'), { type: 'text/plain' })]); };
  const stage = h('div', { className: 'stage' }, h('div', { className: 'four' }, btn('Take a photo', cam(false, ip), 'main'), btn('Record a video', cam(true, iv), 'main'), btn('Record a voice note', voice), btn('Keep the words only', write)));
  openPanel('capture', 'Capture a moment', [tw, more, stage, ip, iv, ia, note('Your words travel with the memory and decide who, where and which occasion. The date is today.'), h('div', { className: 'row' }, btn('Clear the words', () => { t.value = ''; keep(); more.textContent = ''; t.focus(); }), btn('Add existing files', pick))]);
}
const stampName = (k, e) => { const d = new Date(), p = n => String(n).padStart(2, '0'); return `${k} ${E.day(d)} ${p(d.getHours())}.${p(d.getMinutes())}.${p(d.getSeconds())}.${e}`; };
function recorder(v, kind, done) {
  const b = btn('Start recording', () => {
    if (live.rec) return live.rec.stop(); const me = live, parts = [], type = (kind === 'video' ? ['video/mp4', 'video/webm'] : ['audio/mp4', 'audio/webm']).find(x => MediaRecorder.isTypeSupported(x)), rec = me.rec = new MediaRecorder(me.stream, { ...(type && { mimeType: type }), videoBitsPerSecond: 5e6 }), t0 = Date.now(); const tick = setInterval(() => { const s = (Date.now() - t0) / 1000 | 0; b.textContent = `Stop, ${s / 60 | 0}:${String(s % 60).padStart(2, '0')}`; }, 500);
    rec.ondataavailable = e => e.data.size && parts.push(e.data); rec.onstop = () => { clearInterval(tick); if (me.drop) return; const mime = (rec.mimeType || type || kind + '/webm').split(';')[0]; done([new File(parts, stampName(kind === 'video' ? 'video' : 'voice note', mime.includes('mp4') ? (kind === 'video' ? 'mp4' : 'm4a') : 'webm'), { type: mime })]); }; rec.start(1000); b.textContent = 'Stop, 0:00';
  }, 'main'); return b;
}

/* ---------- passing on to another MemoryVerse ---------- */
function passOn(list) {
  sel = null; const who = h('input', { id: 'p-me', value: E.prefs.me || '', maxLength: 60, autocomplete: 'name' }), det = h('input', { type: 'checkbox', id: 'p-det', checked: true }), code = h('input', { id: 'p-code', autocomplete: 'off', placeholder: 'Leave empty for none' }), out = h('div', { className: 'stage' });
  const go = btn(list.length === 1 ? 'Prepare this memory' : `Prepare ${list.length} memories`, async () => {
    go.disabled = true; go.textContent = 'Preparing'; try {
      if (who.value.trim() !== E.prefs.me) { E.prefs.me = who.value.trim(); E.savePrefs(); } const r = await E.pack(list, { from: who.value.trim(), details: det.checked, code: code.value.trim() }), name = `MemoryVerse ${E.titleOf(list[0]).replace(/[^\p{L}\p{N} _-]/gu, '').trim().slice(0, 40) || 'memories'}${list.length > 1 ? ' and ' + (r.count - 1) + ' more' : ''}.zip`, state = h('p', { className: 'note' });
      const send = btn('Send to a device', async () => { state.textContent = ''; try { if (await give(r.blob, name)) state.textContent = 'Handed over. Send the same capsule again to reach more devices.'; } catch (e) { state.textContent = e?.code === 'host_unavailable' || e?.code === 'unavailable' ? 'This app cannot hand over files. Open MemoryVerse in a browser to pass it on.' : 'That did not work. Try again in a moment.'; } }, 'main');
      out.replaceChildren(...[h('p', { className: 'say', textContent: `Your capsule is ready: ${r.count} ${r.count === 1 ? 'memory' : 'memories'}, ${Math.max(.1, r.blob.size / 1048576).toFixed(1)} MB.` }), r.missing.length > 0 && note(`${r.missing.length} left out, because the original is on another device.`, 'bad'), h('div', { className: 'row' }, send), state, h('section', {}, h('h3', { textContent: 'On each receiving device' }), h('ol', {}, ['Get the capsule there, for example with AirDrop, Quick Share, a cable or email.', 'Open MemoryVerse and press Add.', 'Choose the capsule' + (code.value.trim() ? ', enter the passcode' : '') + ' and press Keep.'].map(x => h('li', { textContent: x }))))].filter(Boolean));
      go.hidden = true; out.scrollIntoView({ block: 'start' });
    } catch (e) { go.disabled = false; go.textContent = 'Try again'; out.replaceChildren(note(e?.message || 'Could not prepare it.', 'bad')); }
  }, 'main'); const again = () => { go.hidden = false; go.disabled = false; go.textContent = 'Prepare again'; out.replaceChildren(); }; [det, code, who].forEach(x => x.addEventListener('input', again));
  openPanel('pass', 'Pass on', [strip(list), note('Sends a copy to another MemoryVerse. One capsule opens on as many phones and computers as you like, and yours stays here.'), h('label', { className: 'sw' }, det, 'Include who, where, occasion and my words'), list.some(m => m.people.some(p => /^(my|our) /i.test(p))) && note('Some people are named only as “My …”. That will read wrongly in someone else’s universe, so consider editing in their names first.'), h('div', { className: 'form' }, h('label', { className: 'f' }, h('span', { textContent: 'From' }), who), h('label', { className: 'f' }, h('span', { textContent: 'Passcode for the capsule' }), code)), note('Photos and videos go unchanged, including any location the camera saved in them. If you set a passcode, tell it to the other person separately; it cannot be recovered.'), go, out]);
}
async function give(blob, name) {
  if (E.caps.downloads) { try { await E.caps.downloads.save({ filename: name, data: blob }); return true; } catch (e) { if (e?.code === 'declined') return false; throw e; } }
  if (window.claude) throw { code: 'unavailable' }; const f = new File([blob], name, { type: 'application/zip' });
  if (navigator.canShare?.({ files: [f] })) try { await navigator.share({ files: [f] }); return true; } catch (e) { if (e.name === 'AbortError') return false; }
  const a = h('a', { href: URL.createObjectURL(blob), download: name }); a.click(); return true;
}
async function receive(file, code) {
  let c; const again = msg => { const i = h('input', { id: 'r-code', autocomplete: 'off' }), f = h('form', { className: 'form', onsubmit: e => { e.preventDefault(); receive(file, i.value.trim()); } }, h('label', { className: 'f' }, h('span', { textContent: 'Passcode' }), i), h('button', { className: 'main', textContent: 'Open the capsule' })); openPanel('receive', 'A locked capsule', [note(msg, code ? 'bad' : ''), f]); i.focus(); };
  if (code) openPanel('receive', 'Opening', [note('Unlocking the capsule')]);
  try { c = await E.openCapsule(file, code); } catch (e) { return code ? again(e.message) : openPanel('receive', 'Not added', [note(e.message, 'bad')]); }
  if (c.locked) return again('Ask the person who sent it for the passcode.');
  const L = Array.isArray(c.manifest.items) ? c.manifest.items : [], who = String(c.manifest.from || '').slice(0, 60), box = h('div', { className: 'strip' });
  for (const x of L.slice(0, 12)) { const b = c.files.get(x.thumb); if (b) { const g = h('canvas', { width: 240, height: 180 }); createImageBitmap(new Blob([b], { type: 'image/jpeg' })).then(i => { const k = Math.max(240 / i.width, 180 / i.height); g.getContext('2d').drawImage(i, (240 - i.width * k) / 2, (180 - i.height * k) / 2, i.width * k, i.height * k); }).catch(() => {}); box.append(g); } }
  const keep = btn(L.length === 1 ? 'Keep this memory' : `Keep ${L.length} memories`, async () => { keep.disabled = true; keep.textContent = 'Adding to your universe'; const r = await E.accept(c); if (r.ids.length) { showDemo = demoAsked = false; sig = ''; rebuild(); } const got = r.ids.map(get).filter(Boolean);
    openPanel('receive', r.ids.length ? 'Now in your universe' : 'Nothing new', [strip(got), note([r.ids.length && `${r.ids.length} added.`, r.had && `${r.had} already here.`, r.failed && `${r.failed} could not be added.`].filter(Boolean).join(' '), r.failed ? 'bad' : ''), got.length > 0 && h('div', { className: 'row' }, btn('Step inside', () => step(got, 0, 'memories passed on'), 'main'), btn('Show in the universe', () => show(got, who ? 'From ' + who : 'Passed on')))]); }, 'main');
  openPanel('receive', who ? 'From ' + who : 'Memories for you', [box, note(`${L.length} ${L.length === 1 ? 'memory' : 'memories'}. Keep only what comes from someone you trust.`), h('ul', {}, L.slice(0, 8).map(x => h('li', { textContent: String(x.title || 'Untitled').slice(0, 80) + ', ' + String(x.date || '').slice(0, 10) }))), h('div', { className: 'row' }, keep, btn('Not now', closePanel))]);
}
function showSync() {
  const s = E.sync, L = real(), c = k => L.filter(m => m.kind === k).length, un = E.unread().length, u = s.usage, used = u && (u.usedBytes ?? u.bytes ?? u.totalBytes ?? u.sizeBytes), size = L.reduce((a, m) => a + (m.size || 0), 0);
  openPanel('sync', 'Sync', [note('Choose your gallery again whenever you like. Files already here are recognised and skipped, so only new memories are added. A web page cannot watch your gallery by itself.'), h('div', { className: 'row' }, btn('Choose files', pick, 'main'), s.failed.length > 0 && btn('Try failed files again', E.retry)),
    h('dl', {}, ...[['Photos', c('photo')], ['Videos', c('video')], ['Recordings', c('audio')], ['Conversation months', c('chat')], ['Documents', c('document')], ['Waiting to be added', s.queue.length], ['Added this visit', s.added], ['Already here, skipped', s.dupes], ['Not yet read by Claude', un], ['Original files', (Number.isFinite(used) ? used : size) / 1048576 < .1 ? '0 MB' : ((Number.isFinite(used) ? used : size) / 1048576).toFixed(1) + ' MB']].flatMap(([a, b]) => [h('dt', { textContent: a }), h('dd', { textContent: b })])),
    un > 0 && E.caps.sample && btn(E.isReading() ? 'Pause reading' : 'Read new memories', () => E.isReading() ? E.pauseReading() : allowAI()), s.note && note(s.note, 'bad'), s.failed.length > 0 && h('section', {}, h('h3', { textContent: 'Could not be added' }), h('ul', {}, s.failed.map(f => h('li', {}, f.name + ': ' + f.why)))),
    h('section', {}, h('h3', { textContent: 'What you can add' }), note('Photos up to 32 MB, videos and recordings up to 400 MB, PDFs, text files, WhatsApp chats exported without media as a .txt file, and capsules from another MemoryVerse. Recordings and videos over 32 MB stay on the device you add them from. Word, Excel and direct Google Photos or iCloud links are not connected yet.'))]);
}
function voiceSettings() {
  const l = E.prefs.lang, L = V.LANGS.find(x => x[0] === l), list = V.voices(l), cur = V.voiceFor(l), phone = /iPhone|iPad|Macintosh/.test(navigator.userAgent);
  const lang = h('select', { id: 'v-lang', onchange: () => { E.prefs.lang = lang.value; E.savePrefs(); hush(); showSettings(); } }, V.LANGS.map(x => h('option', { value: x[0], textContent: x[2] === x[1] ? x[1] : `${x[1]} (${x[2]})`, selected: x[0] === l })));
  const pickV = h('select', { id: 'v-voice', onchange: () => { E.prefs.claude = pickV.value === 'claude'; if (!E.prefs.claude) V.setVoice(l, pickV.value); E.savePrefs(); showSettings(); } }, list.map(v => h('option', { value: v.voiceURI, textContent: v.name + (v.localService ? '' : ' (sends words to the internet)'), selected: !E.prefs.claude && v === cur })), !cur && !E.prefs.claude && h('option', { value: '', textContent: list.length ? 'Choose a voice' : 'None on this device yet', selected: true }), E.caps.tts && h('option', { value: 'claude', textContent: 'Claude’s voice', selected: !!E.prefs.claude }));
  const rate = h('input', { type: 'range', id: 'v-rate', min: .7, max: 1.2, step: .02, value: E.prefs.rate, onchange: () => { E.prefs.rate = +rate.value; E.savePrefs(); } });
  return h('section', { className: 'form' }, h('h3', { textContent: 'Voice and language' }), h('label', { className: 'f' }, h('span', { textContent: 'Stories and answers in' }), lang), h('label', { className: 'f' }, h('span', { textContent: 'Voice on this device' }), pickV), h('label', { className: 'f' }, h('span', { textContent: 'Slower or faster' }), rate), h('div', { className: 'row' }, listen(L[3], 'Hear it')),
    !cur && note(`This device has no ${L[2]} voice of its own yet. ${E.caps.tts ? 'Until it does, Claude’s voice is used. ' : ''}` + (phone ? 'On iPhone, open Settings, Accessibility, Read & Speak (Spoken Content on older versions), Voices, then ' + L[2] + ' and download one.' : 'On Android, search Settings for “Text-to-speech”, open the speech engine’s settings and install ' + L[2] + ' voice data.') + ' Then close and reopen MemoryVerse.', 'bad'),
    cur && phone && note('For a more human sound, download the Enhanced or Premium version of a voice, if your device offers one, in Settings, Accessibility, Read & Speak, Voices.'),
    !E.caps.sample && l !== 'en-IN' && note(`Claude is not available here, so stories use your own words. Write them in ${L[2]} to hear them in ${L[2]}.`));
}
V.onVoices(() => { if (panel === 'settings') showSettings(); });
function showSettings() {
  const t = h('input', { type: 'checkbox', id: 'p-ai', checked: E.prefs.ai, disabled: !E.caps.sample, onchange: () => { E.prefs.ai = t.checked; E.savePrefs(); if (t.checked) E.readAll(); else E.pauseReading(); status(); } }), d = h('input', { type: 'checkbox', id: 'p-demo', checked: showDemo, onchange: () => { showDemo = demoAsked = d.checked; setView(null); rebuild(); if (U.mode !== 'universe') U.home(); } });
  openPanel('settings', 'Settings', [voiceSettings(), h('h3', { textContent: 'Privacy' }), h('label', { className: 'sw' }, t, 'Claude reads new memories as they arrive'), note('Claude then sees a small copy of the picture or the text, and writes a title, summary, place and event. Turn it off for a single memory from its own page. When you press Ask, Claude sees the written details of memories you allow, not the files.'), h('label', { className: 'sw' }, d, 'Show the sample universe'),
    h('section', {}, h('h3', { textContent: 'What this app promises' }), h('ul', { className: 'note' }, ['Original files are stored exactly as you gave them.', 'Everything written by AI is marked as written by AI, and you can replace it.', 'Voices on your device speak without sending your words anywhere, unless the voice’s name says it uses the internet.', 'Faces are never recognised. People appear only when you or a chat export names them.', 'Your list of memories is stored in your private space. Keep this page unshared: people you make editors of it could list the uploaded files.', 'Recordings, and videos over 32 MB, stay on the device where you added them. Keep your gallery copy too.', 'Passing a memory on sends a copy only to the people you give the capsule to.', 'Remove takes a memory out of your universe and can be undone. Delete erases MemoryVerse’s copy for good. A web page cannot delete from a phone’s gallery, so it tells you what to delete there.'].map(x => h('li', { textContent: x })))), E.sync.note && note(E.sync.note, 'bad')]);
}

/* ---------- ask ---------- */
let asking = null;
function showAnswer(live) { openPanel('ask', 'Companion', [...talk.map(t => h('section', { style: 'display:grid;gap:10px' }, h('p', { className: 'me', textContent: t.q }), h('p', { className: 'say', textContent: t.a }), t.items.length > 0 && [h('div', { className: 'row' }, btn('Step inside', () => step(t.items, 0, t.q), 'main'), btn('Play the story', () => play(t.items, t.q)), btn('Show in the universe', () => show(t.items, t.items.length + ' memories')), listen(t.a)), ...grid(t.items, 9)])), live && note('Looking through your memories')]); $('pbody').scrollTop = 1e6; }
$('ask').onsubmit = async e => {
  e.preventDefault(); V.wake(); const q = $('q').value.trim(); if (!q || asking) return; $('q').value = ''; $('q').blur(); const L = all(), hits = E.search(q, L);
  if (!E.caps.sample) { talk.push({ q, a: hits.length ? `${hits.length} ${hits.length === 1 ? 'memory matches' : 'memories match'}.` : 'Nothing matches those words. Try a name, a place, or a month and year.', items: hits.slice(0, 40) }); setView(null); return showAnswer(); }
  asking = new AbortController(); $('go').disabled = true; const live = { q, a: '', items: [] }; talk.push(live); showAnswer(true);
  try { const r = await E.ask(q, L, talk.slice(-5, -1).map(t => ({ q: t.q, a: t.a })), asking.signal); live.a = r.answer; live.items = r.items; live.ai = true; }
  catch (x) { live.a = (x?.code === 'not_granted' ? 'Claude was not given permission, so this is a plain search. ' : x?.code === 'rate_limited' ? 'Claude needs a few minutes’ rest, so this is a plain search. ' : 'Claude could not answer just now, so this is a plain search. ') + (hits.length ? `${hits.length} found.` : 'Nothing matched.'); live.items = hits.slice(0, 40); }
  asking = null; $('go').disabled = false; if (live.items.length) { U.mode === 'universe' && U.highlight(live.items.map(m => m.id)); } showAnswer();
};
let deb; $('q').oninput = () => { clearTimeout(deb); deb = setTimeout(() => { const q = $('q').value.trim(), hits = E.search(q, all()); if (U.mode === 'universe') setView(hits, hits.length ? (hits.length === 1 ? '1 match' : hits.length + ' matches') : ''); }, 180); window.claude?.hot?.snapshot?.(() => ({ q: $('q').value })); };
window.claude?.hot?.ready?.(d => { if (d?.q) $('q').value = d.q; });
let mic = false; $('mic').onclick = () => { const d = E.caps.dictation; if (mic) d.stop(); else d.start().catch(e => { if (e?.code === 'not_granted') $('mic').hidden = true; }); };
function wireMic() { const d = E.caps.dictation; if (!d || d === wireMic.d) return; wireMic.d = d; $('mic').hidden = false; const put = (x, text) => { x.t.value = (x.was ? x.was + ' ' : '') + text; x.t.dispatchEvent(new Event('input')); };
  d.onPartial(({ text }) => { if (dictTo) return put(dictTo, text); $('q').value = text; }); d.onFinal(({ text }) => { if (dictTo) { put(dictTo, text); dictTo.was = dictTo.t.value; return; } $('q').value = text; d.stop(); setTimeout(() => $('ask').requestSubmit(), 200); }); d.onState(({ state }) => { if (dictTo) { dictTo.b.textContent = state === 'listening' ? 'Stop listening' : 'Speak'; if (state === 'idle') { const x = dictTo; setTimeout(() => { if (dictTo === x) dictTo = null; }, 300); } return; } mic = state === 'listening'; $('mic').textContent = mic ? 'Listening' : 'Speak'; }); }

/* ---------- adding and status ---------- */
const pick = async () => { // a computer's browser can hand over the file itself, so Delete can reach it later; phones cannot
  if (window.claude || !window.showOpenFilePicker || matchMedia('(pointer:coarse)').matches) return $('files').click();
  try { const H = await window.showOpenFilePicker({ multiple: true }); take(await Promise.all(H.map(x => x.getFile())), null, H); } catch (e) { if (e.name !== 'AbortError') $('files').click(); }
}; $('add').onclick = pick; $('cap').onclick = () => showCapture();
$('files').onchange = e => { take([...e.target.files]); e.target.value = ''; };
addEventListener('dragover', e => e.preventDefault()); addEventListener('drop', e => { e.preventDefault(); take([...e.dataTransfer.files]); });
function take(f, ctx, H) { const zips = f.filter(x => /\.zip$/i.test(x.name)); if (H) H = H.filter((x, i) => !zips.includes(f[i])); f = f.filter(x => !zips.includes(x)); if (zips.length && started) receive(zips[0]); if (!f.length) return; if (!started) return work('Your universe is still opening. Try again in a moment.'); E.add(f, ctx, H); if (showDemo) { showDemo = false; setView(null); U.home(); } if (panel !== 'sync' && panel !== 'receive' && !ctx) closePanel(); rebuild(); }
function allowAI() { E.prefs.ai = true; E.savePrefs(); E.readAll(); status(); }
function work(t, label, f) { $('work').hidden = !t; $('worktext').textContent = t || ''; $('work').style.paddingRight = label ? '' : '16px'; $('workbtn').hidden = !label; if (label) { $('workbtn').textContent = label; $('workbtn').onclick = f; } }
function status() {
  if (playing) return; const s = E.sync, n = E.unread().length;
  if (undo) return work(`${undo.n} removed from MemoryVerse${undo.bad ? ', ' + undo.bad + ' could not be' : ''}`, 'Undo', undo.go);
  if (s.queue.length) work(`Adding ${s.queue.length} more ${s.queue.length === 1 ? 'file' : 'files'}`); else if (E.isReading()) work(`Claude is reading ${Math.max(1, s.toRead)} ${s.toRead > 1 ? 'memories' : 'memory'}`, 'Pause', E.pauseReading);
  else if (s.failed.length && !s.seen) work(`${s.failed.length} ${s.failed.length === 1 ? 'file was' : 'files were'} not added`, 'See why', () => { s.seen = true; showSync(); status(); });
  else if (s.fresh.length) { const ids = s.fresh.filter(get); work(`${ids.length} added. Who, where, which occasion?`, 'Add details', () => { s.fresh = []; editMany(ids); status(); }); }
  else if (n && E.caps.sample && !showDemo) work(`${n} new ${n === 1 ? 'memory' : 'memories'} to understand`, 'Let Claude read', allowAI); else work();
  if (panel === 'sync') showSync();
}
let q2; E.onChange((what, id) => { if (what === 'caps') wireMic(); if (id) U.refresh(id); clearTimeout(q2); q2 = setTimeout(() => { if (started) { if (real().length && showDemo && !demoAsked) showDemo = false; rebuild(); status(); } }, 60); });
let demoAsked = false;
$('back').onclick = back; function back() { if (panel) return closePanel(); if (playing) stopPlay(); if (U.mode === 'world') { U.leaveWorld(); if (U.mode === 'universe') viewText(); } else if (U.mode === 'planet') U.home(); else setView(null); }
addEventListener('keydown', e => { if (/INPUT|TEXTAREA/.test(e.target.tagName)) { if (e.key === 'Escape') e.target.blur(); return; } const k = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
  if (e.key === 'Escape') back(); else if (k && U.mode === 'world') U.next(k); else if (k) { const ys = [...$('years').children].map(b => b.textContent), i = ys.indexOf(U.focus), n = i < 0 ? (k > 0 ? 0 : ys.length - 1) : i + k; if (ys[n]) { setView(null); U.flyTo(ys[n]); } } else if (e.key === '+' || e.key === '=') U.zoomBy(.85); else if (e.key === '-') U.zoomBy(1.18); });

nav(); rebuild(); $('sub').textContent = 'Opening your universe';
if (ls.get('mv-cap')) { ls.set('mv-cap', ''); setTimeout(() => showCapture('Camera access is set. Your words are still here.'), 400); }
E.start(has => { if (started) return; started = true; showDemo = !has; demoAsked = false; sig = ''; rebuild(); if (U.mode === 'universe') U.home(true); const y = ls.get('mv-year'); if (has && y && [...$('years').children].some(b => b.textContent === y)) U.flyTo(y); if (E.sync.note && !has) work(E.sync.note); });
if (!window.claude) window.mv = { U, E }; // local testing only
