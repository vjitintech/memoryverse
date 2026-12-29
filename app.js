// Interface: joins the experience engine (universe.js) and the memory engine (engine.js).
import * as E from './engine.js';
import { samples } from './sample.js';
import * as V from './voice.js';
import { createUniverse } from './universe.js';
import { PLACES, JOURNEYS } from './nature.js';
import { PLAN } from './cloud.js';

const $ = i => document.getElementById(i);
const h = (tag, props = {}, ...kids) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(props)) k in e && k !== 'list' ? e[k] = v : e.setAttribute(k, v); e.append(...kids.flat().filter(x => x != null && x !== false)); return e; };
const btn = (t, f, c = 'quiet', p = {}) => h('button', { type: 'button', textContent: t, onclick: f, className: c, ...p });
const nice = d => { const [y, m, a] = d.split('-').map(Number); return new Date(y, m - 1, a).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' }); };
const demo = samples(E.palette); let started = false, showDemo = true, panel = null, talk = [], view = [], viewName = '', playing = null;
const real = () => E.here();
const all = () => (showDemo ? demo : real()).slice().sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : (a.at || 0) - (b.at || 0));
const get = id => E.memories.get(id) || demo.find(m => m.id === id);
const ls = { get: k => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch {} } };

/* ---------- painting a card for any kind of memory ---------- */
const imgs = new Map();
const load = u => imgs.get(u) || (imgs.set(u, new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => { imgs.delete(u); no(); }; i.src = u; })), imgs.get(u));
async function paintCard(c, m) {
  const g = c.getContext('2d'), W = c.width, H = c.height, r = W * .045; g.clearRect(0, 0, W, H); g.save(); g.beginPath(); g.roundRect(2, 2, W - 4, H - 4, r); g.clip();
  const u = m.paint ? null : E.thumbURL(m) || await E.thumbLater(m); let img = null; if (u) try { img = await load(u); } catch {}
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
  U = createUniverse($('sky'), $('labels'), { paintCard, get, planet: k => { setView(null); U.flyTo(k); }, memory: m => { if (playing) stopPlay(); openMemory(m.id); }, mode: onMode, place: on => { if (on) work('Preparing the landscape'); else { work(); status(); } }, facing: (m, i, n) => { fitWorld(m); if (!playing) placeText(E.titleOf(m), [[m.event, m.people.join(', ')].filter(Boolean).join(' with '), [nice(m.date), m.place].filter(Boolean).join(', '), `${i + 1} of ${n}`].filter(Boolean).join('. ')); } });
} catch (e) { console.error(e); const f = () => {}; U = { setYears: f, flyTo: f, home: f, highlight: f, enterWorld: f, setEnv: f, lookAtItem: f, refresh: f, leaveWorld: f, next: f, turn: f, zoomBy: f, mode: 'universe', none: true }; nogl(); }
const FALL = [['#e8875a', '#8a4a44', '#2a1c26'], ['#5fb3a8', '#2f6d6a', '#142a30'], ['#d9b36a', '#8a6a48', '#2b241c'], ['#c96a72', '#6a3a52', '#241826']];
function colors(items, k) { const p = items.filter(m => m.pal).sort((a, b) => (b.star ? 1 : 0) - (a.star ? 1 : 0)); if (!p.length) return FALL[k % 4]; const at = i => p[Math.min(p.length - 1, i)].pal; return [at(0)[0], p.length > 1 ? at(1)[0] : at(0)[1], at(p.length > 2 ? 2 : 0)[2]]; }
/** Memories the owner has marked as hard live together on one planet, whatever their year. */
const STORMY = 'Stormy days', homeOf = m => m.hard ? STORMY : m.date.slice(0, 4);
let sig = '', hold = false; // hold: the black hole is still at work
function rebuild() {
  if (hold) return;
  const by = {}; all().forEach(m => (by[homeOf(m)] ??= []).push(m)); const ys = Object.keys(by).sort(), years = ys.filter(y => y !== STORMY).length;
  const s = ys.map(y => y + by[y].map(m => m.id).join()).join('|'); if (s !== sig) { sig = s; U.setYears(ys.map((y, k) => ({ key: y, label: y, items: by[y], hard: y === STORMY, colors: y === STORMY ? ['#8d5a48', '#5b4348', '#2a1c22'] : colors(by[y], k) }))); }
  $('years').replaceChildren(...ys.map(y => btn(y, () => { setView(null); U.flyTo(y); }, '', { 'aria-current': U.focus === y })));
  if (!started) return; const n = all().length;
  $('sub').textContent = U.none ? $('sub').textContent : showDemo ? 'A sample universe. Yours begins with the first memory you add.' : n ? `${n} ${n === 1 ? 'memory' : 'memories'} across ${years} ${years === 1 ? 'year' : 'years'}` : 'Your universe is waiting for its first memory.';
}
const placeText = (a, b) => { $('ptitle').textContent = a; $('ptext').textContent = b; };
function describe(items) { const c = k => { const n = {}; items.forEach(m => [].concat(m[k] || []).forEach(v => n[v] = (n[v] || 0) + 1)); return Object.keys(n).sort((a, b) => n[b] - n[a]).slice(0, 3); }; const p = c('place'), e = c('event'); return `${items.length} ${items.length === 1 ? 'memory' : 'memories'}${e.length ? '. ' + e.join(', ') : ''}${p.length ? '. ' + p.join(', ') : ''}.`; }
function onMode(mode, key) {
  document.body.className = mode === 'world' ? 'w' : mode === 'planet' ? 'p' : ''; $('back').hidden = mode === 'universe' && !view.length; $('place').hidden = mode === 'universe' && !view.length;
  $('brand').hidden = $('sub').hidden = mode !== 'universe';
  if (mode === 'planet') { const items = all().filter(m => homeOf(m) === key); placeText(key, (key === STORMY ? 'Storms pass. ' : '') + describe(items)); $('pbtns').replaceChildren(btn('Step inside', () => step(items), 'main'), btn('Play the story', () => play(items, key === STORMY ? 'hard days, told gently' : 'the year ' + key))); ls.set('mv-year', key); }
  else if (mode === 'universe') { ls.set('mv-year', ''); viewText(); }
  else if (mode === 'world') worldButtons();
  [...$('years').children].forEach(b => b.setAttribute('aria-current', b.textContent === key)); nav();
}
/** The landscape follows the memory. Moments of one occasion share a landscape; hard ones get weather, never a sunny beach. */
const hash = t => { let n = 7; for (const c of String(t)) n = (n * 31 + c.charCodeAt(0)) % 9973; return n; }, HARD = ['storm', 'volcano', 'tsunami', 'blizzard'], CALM = ['sea', 'forest', 'ice', 'dino', 'aurora', 'nebula'];
const worldOf = m => { if (m.hard) return HARD[hash(m.event || m.id) % 4]; const t = [m.event, m.place, m.title, m.note, m.summary, ...(m.tags || [])].join(' ').toLowerCase(), has = r => r.test(t);
  return has(/\b(beach|sea|seaside|shore|ocean|lake|river|island|boat|swim\w*|goa|varkala|vizag)\b/) ? 'sea' : has(/\b(snow\w*|peaks?|glacier|ice|manali|ladakh|leh|kashmir|himalaya\w*|alps|winter)\b/) ? 'ice' : has(/\b(zoo|museum|dinosaurs?|jurassic|fossils?|toys?|theme park)\b/) ? 'dino' : has(/\b(forests?|waterfalls?|garden|park|hills?|valley|trek\w*|camp\w*|farm|village|safari|jungle|tree|trees|train|ooty|coonoor|coorg|araku)\b/) ? 'forest' : CALM[hash(m.event || m.date) % CALM.length]; };
function fitWorld(m) { if (E.prefs.world === 'auto') U.setEnv(worldOf(m), m.pal?.[0]); }
function worldButtons() {
  if (playing) return $('pbtns').replaceChildren(btn('Stop', stopPlay));
  const opt = (v, t) => h('option', { value: v, textContent: t, selected: E.prefs.world === v }), group = (label, L) => h('optgroup', { label }, L.map(k => opt(k, PLACES[k].name)));
  const pick = h('select', { id: 'landscape', ariaLabel: 'Landscape around the memories', onchange: () => { E.prefs.world = pick.value; if (pick.value === 'auto') U.next(0); else U.setEnv(pick.value); E.savePrefs(); } }, opt('auto', 'Landscape to match'), group('Nature', ['sea', 'ice', 'forest', 'dino']), group('Storms', HARD), h('optgroup', { label: 'Dreams' }, opt('ocean', 'Glass ocean'), opt('aurora', 'Aurora'), opt('nebula', 'Nebula')));
  $('pbtns').replaceChildren(btn('Previous', () => U.next(-1)), btn('Next', () => U.next(1)), btn('Play the story', () => play(worldItems, worldName), 'main'), pick);
}
function setView(items, name) { view = items || []; viewName = name || ''; U.highlight(view.map(m => m.id)); $('place').hidden = !view.length && U.mode === 'universe'; $('back').hidden = !view.length && U.mode === 'universe'; if (view.length) viewText(); }
function viewText() { if (!view.length || U.mode !== 'universe') return; placeText(viewName, describe(view)); const v = view, n = viewName; $('pbtns').replaceChildren(btn('Step inside', () => step(v, 0, n), 'main'), btn('Play the story', () => play(v, n)), btn('Clear', () => setView(null))); }
function show(items, name) { if (U.mode === 'world') U.leaveWorld(); U.home(); setView(items, name); if (innerWidth < 860) closePanel(); }

/* ---------- voice: the device's own first, Claude's only when the device has none ---------- */
const claudeVoice = l => E.caps.tts && (E.prefs.claude || !V.voiceFor(l));
async function say(text) { const l = V.langOf(text, E.prefs.lang); if (claudeVoice(l)) return E.caps.tts.speak(text.slice(0, 2000), { voice: 'airy', rate: E.prefs.rate, language: l.slice(0, 2) }); return V.speak(text, E.prefs.lang, E.prefs.rate); }
/** The owner's own recording speaks before any made voice. */
const player = new Audio(); let endOwn = null;
async function own(m) { const b = await E.voiceOf(m); if (!b) return false; const u = URL.createObjectURL(b); player.src = u; try { await player.play(); await new Promise(r => { endOwn = r; player.onended = player.onerror = r; }); } finally { URL.revokeObjectURL(u); endOwn = null; } return true; }
function hush() { player.pause(); endOwn?.(); V.stop(); try { E.caps.tts?.stop(); } catch {} }
const listen = (text, label = 'Listen', m) => { const b = btn(label, async () => { if (b.dataset.on) return hush(); V.wake(); hush(); b.dataset.on = 1; b.dataset.listen = 1; b.textContent = 'Stop'; let t = label; try { if (!m || !await own(m)) await say(text); } catch (e) { if (e?.code !== 'viewer_stopped') t = 'No voice here. See Settings'; } delete b.dataset.on; b.textContent = t; }); return b; };

/* ---------- portals and journeys ---------- */
let worldItems = [], worldName = '';
const quick = matchMedia('(prefers-reduced-motion:reduce)').matches;
function step(items, at = 0, name = '') {
  if (!items.length) return Promise.resolve(); closePanel(); worldItems = items.slice(0, 40); worldName = name || 'these memories'; const g = $('gate'); g.style.setProperty('--g', items.find(m => m.pal)?.pal[0] || '#ff8060'); g.classList.remove('go'); void g.offsetWidth; g.classList.add('go');
  return new Promise(r => setTimeout(() => { U.enterWorld(worldItems, E.prefs.world === 'auto' ? worldOf(worldItems[at] || worldItems[0]) : E.prefs.world, at); r(); }, quick ? 0 : 720));
}
function chosen(items, n = 10) { if (items.length <= n) return items; const s = items.filter(m => m.star), rest = items.filter(m => !m.star), pick = s.slice(0, n); for (let i = 0; pick.length < n; i++) pick.push(rest[Math.floor(i * rest.length / (n - Math.min(n, s.length)))]); return [...new Set(pick)].sort((a, b) => a.date < b.date ? -1 : 1); }
async function play(items, about) {
  if (playing || !items.length) return; V.wake(); const list = chosen(items, items[0]?.album ? 30 : 10), me = playing = { on: true }; closePanel(); let lines = list.map(E.caption);
  work('Preparing the story');
  if (E.caps.sample && (showDemo ? E.prefs.lang !== 'en-IN' : E.prefs.ai && list.every(m => m.ai !== false))) try { lines = await E.narrate(list, about); } catch {}
  work(); if (!me.on) return; await step(list, 0, about); if (!me.on) return; document.body.classList.add('playing'); worldButtons(); let mute = false;
  for (let i = 0; i < list.length && me.on; i++) {
    U.lookAtItem(i); placeText(E.titleOf(list[i]), lines[i]); const wait = s => new Promise(r => { me.skip = r; setTimeout(r, s); }), min = wait(3200);
    if (mute) await wait(lines[i].length * 65); else try { if (!await own(list[i])) await say(lines[i]); } catch { mute = true; if (me.on) await wait(lines[i].length * 65); } await min;
  } if (me.on) stopPlay();
}
function stopPlay() { if (!playing) return; const p = playing; p.on = false; playing = null; p.skip?.(); hush(); document.body.classList.remove('playing'); work(); if (U.mode === 'world') worldButtons(); }

/* ---------- panels ---------- */
function openPanel(name, title, body) { if (name !== 'capture') endLive(); panel = name; $('phead').textContent = title; const keep = $('pbody').dataset.n === name ? $('pbody').scrollTop : 0; $('pbody').dataset.n = name; $('pbody').replaceChildren(...[body].flat(9).filter(Boolean)); $('panel').hidden = false; $('pbody').scrollTop = keep; nav(); }
function closePanel() { endLive(); if (!playing) hush(); sel = null; if (dictTo) { E.caps.dictation?.stop(); dictTo = null; } document.querySelectorAll('#media video,#media audio').forEach(v => v.pause()); panel = null; toCloud = false; $('panel').hidden = true; nav(); }
$('pclose').onclick = closePanel;
/** Games live in our separate Dhamaal app, which is for adults and does not allow framing, so it opens outside this page. */
const GAMES = 'https://dhamaal.playdhamaal.workers.dev/';
const TABS = [['universe', 'Universe', () => { closePanel(); setView(null); if (U.mode === 'world') U.leaveWorld(); U.home(); }], ['memories', 'Memories', () => { sel = null; toCloud = false; showMemories(); }], ['play'], ['explore', 'Explore', showExplore], ['settings', 'Settings', showSettings]];
function nav() { const cur = (/sync|cloud/.test(panel) ? 'settings' : panel) || (U?.mode === 'universe' ? 'universe' : ''); $('nav').replaceChildren(...TABS.map(([k, t, f]) => k === 'play' ? h('a', { href: GAMES, target: '_blank', rel: 'noopener', ariaLabel: 'Play Dhamaal party games. For adults, 18 and over. Opens outside MemoryVerse.', onclick: () => { if (playing) stopPlay(); hush(); } }, 'Play', h('small', { textContent: '18+' })) : btn(t, f, '', { 'aria-current': cur === k }))); }
let toCloud = false; // choosing what goes to the cloud
let sel = null; // ids chosen in Memories, or null when not choosing
function grid(items, n = 60, choose) {
  const box = h('div', { className: 'grid' }); let at = 0; const more = btn('Show more', add);
  function add() { items.slice(at, at += n).forEach(m => { const c = h('canvas', { width: 240, height: 180 }); paintCard(c, m).catch(() => {}); const b = h('button', { type: 'button', onclick: () => { if (!choose) return openMemory(m.id); sel.has(m.id) ? sel.delete(m.id) : sel.add(m.id); choose(); }, title: E.titleOf(m) + ', ' + nice(m.date) }, c, h('span', { textContent: E.titleOf(m) })); if (!m.sample && E.isUp(m)) b.append(h('i', { className: 'up', title: 'In your cloud' })); b.dataset.id = m.id; if (choose) b.setAttribute('aria-pressed', sel.has(m.id)); box.append(b); }); more.hidden = at >= items.length; }
  add(); return [box, more];
}
const note = (t, c = '') => h('p', { className: 'note ' + c, textContent: t });
function showMemories() {
  const nameless = showDemo ? [] : all().filter(m => /photo|video|audio/.test(m.kind) && !m.people.length && !m.note);
  const by = {}; all().forEach(m => (by[m.date.slice(0, 7)] ??= []).push(m)); const ks = Object.keys(by).sort().reverse();
  const jump = h('input', { type: 'date', id: 'jump' }); jump.onchange = () => { const L = all(); if (!jump.value || !L.length) return; const t = s => +new Date(s), n = L.reduce((a, b) => Math.abs(t(b.date) - t(jump.value)) < Math.abs(t(a.date) - t(jump.value)) ? b : a); openMemory(n.id); };
  const box = h('div', { style: 'display:grid;gap:18px' }), more = btn('Earlier months', add); let at = 0;
  const bar = h('div', { className: 'bar' }), choose = sel && (() => {
    if (toCloud) { box.querySelectorAll('[data-id]').forEach(b => b.setAttribute('aria-pressed', sel.has(b.dataset.id))); const L = [...sel].map(get).filter(m => m && !E.isUp(m)); return bar.replaceChildren(h('span', { textContent: L.length ? `${many(L)} chosen, ${mb(E.total(L))}` : 'Tap what should be safe in your cloud' }), btn('Save to cloud', () => cloudDo(E.backUp, L), 'main', { disabled: !L.length }), btn('Cancel', showCloud)); } box.querySelectorAll('[data-id]').forEach(b => b.setAttribute('aria-pressed', sel.has(b.dataset.id))); const n = sel.size, L = () => [...sel].map(get).filter(Boolean); bar.replaceChildren(h('span', { textContent: n ? n + ' chosen' : 'Tap the ones you want' }), btn('Edit details', () => editMany([...sel]), 'main', { disabled: !n }), btn('Pass on', () => passOn(L()), 'main', { disabled: !n }), btn('Hard memories', async () => { const M = L(), on = !M.every(m => m.hard); for (const m of M) await E.update(m.id, { hard: on || null }).catch(() => {}); sel = null; sig = ''; rebuild(); showMemories(); }, 'quiet', { disabled: !n }), btn('Remove', () => takeOut(L()), 'quiet', { disabled: !n }), btn('Delete', () => deleteThem(L()), 'quiet danger', { disabled: !n })); });
  function add() { ks.slice(at, at += 12).forEach(k => { const [y, m] = k.split('-'); box.append(h('section', {}, h('h3', { textContent: new Date(y, m - 1, 1).toLocaleDateString(undefined, { month: 'long', year: 'numeric' }) }), choose && btn('Choose the whole month', () => { const all = by[k].every(m => sel.has(m.id)); by[k].forEach(m => all ? sel.delete(m.id) : sel.add(m.id)); choose(); }, 'quiet', { style: 'margin-bottom:8px' }), ...grid(by[k].slice().reverse(), 12, choose))); }); more.hidden = at >= ks.length; } add(); choose && choose(); const mine = !showDemo && ks.length;
  openPanel('memories', 'Memories', [mine && h('div', { className: 'row' }, !toCloud && btn(sel ? 'Stop choosing' : 'Choose several', () => { sel = sel ? null : new Set(); showMemories(); }, 'quiet', { 'aria-pressed': !!sel }), !sel && E.sync.cloud && btn('Cloud', showCloud)), !sel && nameless.length > 0 && btn(`Tell me about ${nameless.length} without names`, () => editMemory(nameless[0].id, nameless.slice(1).map(m => m.id)), 'main'), ks.length ? h('label', { className: 'f' }, h('span', { textContent: 'Go to the memory nearest a date' }), jump) : note('Nothing here yet. Add photos, videos, recordings, chat exports or documents.'), box, more, !choose && E.aside().length > 0 && btn(`Removed memories (${E.aside().length})`, showRemoved), choose && bar]);
}
function showExplore() {
  const L = all(), chips = (k, title, empty, lead) => { const n = new Map(); L.forEach(m => [].concat(m[k] || []).forEach(v => { if (v) n.set(v, [...(n.get(v) || []), m]); })); const a = [...n].sort((x, y) => y[1].length - x[1].length).slice(0, 40); return h('section', {}, h('h3', { textContent: title }), a.length ? h('div', { className: 'chips' }, a.map(([v, ms]) => h('button', { type: 'button', onclick: () => show(ms, lead + v) }, v, h('i', { textContent: ms.length })))) : note(empty)); };
  const fam = h('textarea', { id: 'x-names', rows: 3, value: E.prefs.names || '', placeholder: 'my daughter = her name\nmy mother = her name' }); fam.onchange = () => { E.prefs.names = fam.value.slice(0, 1000); E.savePrefs(); };
  const y = new Set(L.filter(m => !m.hard).map(m => m.date.slice(0, 4))), md = E.day(new Date()).slice(5), today = L.filter(m => !m.hard && m.date.slice(5) === md), stars = L.filter(m => m.star), last = [...y].sort().pop();
  openPanel('explore', 'Explore', [h('section', {}, h('h3', { textContent: 'Journeys' }), h('div', { className: 'chips' }, stars.length > 1 && btn('Most important moments', () => show(stars, 'Important moments')), today.length && btn('On this day', () => show(today, 'On this day')), last && btn('Recap of ' + last, () => play(L.filter(m => !m.hard && m.date.startsWith(last)), 'the year ' + last)), L.length > 1 && btn('My whole life so far', () => play(L, 'a whole life so far')))),
    chips('people', 'People', 'Name people in your own words and they appear here. People matched by face appear here too, if you switch that on.', 'With '), !showDemo && h('label', { className: 'f' }, h('span', { textContent: 'Family names, one on each line. When you say “my daughter”, her name is used.' }), fam), chips('event', 'Events', 'Events appear once memories are read or edited.', ''), chips('place', 'Places', 'Places appear once memories are read or edited.', '')]);
}
const from = { camera: 'from the camera', name: 'from the file name', file: 'file date, please check', chat: 'from the chat', ai: 'written by AI', you: 'written by you', note: 'from your words', passed: 'from the sender', capture: 'when captured', face: 'matched by face, please check', sample: 'sample' };
async function openMemory(id) {
  const m = get(id); if (!m) return; const s = !!m.sample, src = m.src || {}, box = h('div', { id: 'media' }), year = (m.album ? E.album(m.album) : all().filter(x => homeOf(x) === homeOf(m))), at = year.findIndex(x => x.id === id), pdf = m.kind === 'document' && /\.pdf$/i.test(m.name || ''), pages = pdf ? E.album(id) : [];
  if (m.paint) { const c = h('canvas', { width: 960, height: 720 }); m.paint(c.getContext('2d'), 960, 720); box.append(c); }
  const star = btn(m.star ? 'Important' : 'Mark as important', async () => { if (s) { m.star = !m.star; } else await E.update(id, { star: !m.star }).catch(() => {}); sig = ''; rebuild(); openMemory(id); }, 'quiet', { 'aria-pressed': !!m.star });
  const hard = h('input', { type: 'checkbox', id: 'f-hard', checked: !!m.hard, onchange: async () => { if (s) m.hard = hard.checked; else await E.update(id, { hard: hard.checked || null }).catch(() => { hard.checked = !hard.checked; }); sig = ''; rebuild(); } });
  const where = s || !E.sync.cloud ? null : E.stateOf(m), up = where && where !== 'cloud' && where !== 'both';
  const ai = h('input', { type: 'checkbox', id: 'f-ai', checked: m.ai !== false, disabled: s, onchange: () => E.update(id, { ai: ai.checked }).catch(() => { ai.checked = !ai.checked; }) });
  const near = all().filter(x => x.id !== id && x.album !== id).map(x => [x.people.filter(p => m.people.includes(p)).length + (m.event && x.event === m.event ? 3 : 0) + (m.place && x.place === m.place ? 2 : 0), x]).filter(x => x[0] > 1).sort((a, b) => b[0] - a[0]).slice(0, 6).map(x => x[1]);
  const fact = (k, t, v) => v && [h('dt', { textContent: t }), h('dd', {}, v, src[k] && src[k] !== 'sample' && h('i', { textContent: from[src[k]] }))], faces = (m.faces || []).map((f, i) => ({ ...f, i })).filter(f => !f.skip);
  const spoken = m.note || m.summary || `${E.titleOf(m)}. ${nice(m.date)}.`, turn = year.length > 1 && h('div', { className: 'turn' }, btn('Previous', () => swipe(-1)), h('span', { textContent: `${at + 1} of ${year.length} in ${m.album ? 'this album' : homeOf(m)}` }), btn('Next', () => swipe(1)));
  swipe.list = year; swipe.at = at;
  openPanel('memory', E.titleOf(m), [box, turn, m.from && note('Passed on by ' + m.from), m.status === 'reading' && note('Claude is reading this one.'), m.note && h('p', { className: 'say', textContent: m.note }), m.summary && h('p', { className: m.note ? 'note' : 'say', textContent: m.summary }),
    h('dl', { className: 'facts' }, [fact('date', 'When', nice(m.date)), fact('people', 'Who', m.people.join(', ')), fact('event', 'Occasion', m.event), fact('place', 'Where', m.place)].flat().filter(Boolean)),
    faces.length > 0 && h('div', { className: 'faces' }, faces.map(f => h('button', { type: 'button', onclick: () => whoIs([{ id, ...f }], f.n || '', () => openMemory(id)) }, h('img', { src: f.c, alt: '' }), h('span', { textContent: f.n || 'Name?' })))),
    !s && !m.people.length && !m.note && note(E.prefs.faces ? 'Nobody is named here yet. Tap a face to name it, or tell it in your own words.' : 'Nobody is named here yet. Tell it in your own words, or switch on face matching in Settings.'),
    h('div', { className: 'row' }, !s && btn('Edit details', () => editMemory(id), 'main'), !s && btn('Pass on', () => passOn([m])), star, listen(spoken, m.voice ? 'Play my voice' : 'Listen', m), btn('Fly there', () => { closePanel(); if (U.mode === 'world') U.leaveWorld(); U.flyTo(homeOf(m)); }), !s && btn('Remove', () => takeOut([m])), !s && btn('Delete', () => deleteThem([m]), 'quiet danger')),
    where && h('div', { className: 'where' }, h('span', { className: up ? '' : 'up', textContent: { device: 'Only on this device', part: 'Details in the cloud, original not yet', cloud: 'In your cloud', both: 'In your cloud and on this device' }[where] }), up ? btn('Save to cloud', () => cloudDo(E.backUp, [m], () => openMemory(id))) : where === 'cloud' ? btn('Restore here', () => cloudDo(E.restore, [m], () => openMemory(id))) : btn('Take out of cloud', () => cloudDo(E.leaveCloud, [m], () => openMemory(id)))),
    pages.length > 0 && h('section', {}, h('h3', { textContent: 'Its photos' }), h('div', { className: 'row', style: 'margin-bottom:10px' }, btn('Step inside', () => step(pages, 0, E.titleOf(m)), 'main'), btn('Play the story', () => play(pages, E.titleOf(m)))), ...grid(pages, 12)), pdf && !pages.length && m.pages > 1 && !s && unfoldBtn(m),
    m.text && h('div', { className: 'text', textContent: m.text }), s ? note('This is a sample memory. Yours can be edited and passed on.') : h('label', { className: 'sw' }, ai, 'Claude may read this memory'), h('label', { className: 'sw' }, hard, 'A hard memory. Keep it on the Stormy days planet'), near.length > 0 && h('section', {}, h('h3', { textContent: 'Connected memories' }), ...grid(near))]);
  if (U.mode === 'planet' && U.focus === homeOf(m)) U.face(id); else if (U.mode === 'world') { const i = worldItems.findIndex(x => x.id === id); if (i >= 0) U.lookAtItem(i); }
  if (pdf) return pdfView(m, box);
  const u = await E.original(m); if (panel !== 'memory' || !box.isConnected) return; if (!u) { if (m.kind === 'audio' && !s || !s && m.size) box.replaceWith(note('The original is stored on the device where you added it.')); else if (!m.paint) box.remove(); return; }
  if (m.kind === 'photo') box.append(h('img', { src: u, alt: m.summary || E.titleOf(m) })); else if (m.kind === 'video' || m.kind === 'audio') box.append(h(m.kind, { src: u, controls: true, playsInline: true })); else box.replaceWith(h('a', { href: u, target: '_blank', textContent: 'Open the original file', style: 'color:var(--hot)' }));
}
/** Next or previous memory of the same year: the picture, details, world and voice all change with it. */
function swipe(d) { const L = swipe.list; if (!L?.length) return; const on = !!document.querySelector('#pbody [data-on]'); hush(); $('pbody').scrollTop = 0; openMemory(L[(swipe.at + d + L.length) % L.length].id).then(() => { if (on) [...document.querySelectorAll('#pbody button')].find(b => /^(Listen|Play my voice)$/.test(b.textContent))?.click(); }); }
{ let x0 = null, y0; const el = $('pbody'); el.addEventListener('touchstart', e => { x0 = panel === 'memory' && e.touches.length === 1 && !e.target.closest('input,textarea,audio,video,.text') ? e.touches[0].clientX : null; y0 = e.touches[0].clientY; }, { passive: true }); el.addEventListener('touchend', e => { if (x0 === null) return; const t = e.changedTouches[0], dx = t.clientX - x0, dy = t.clientY - y0; x0 = null; if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 2) swipe(dx < 0 ? 1 : -1); }); }
async function pdfView(m, box) {
  let pdf, n = 1, busy = false; const c = h('canvas'), t = h('span'), go = async d => { if (busy) return; busy = true; n = Math.max(1, Math.min(pdf.numPages, n + d)); t.textContent = `Page ${n} of ${pdf.numPages}`; try { const p = await E.page(pdf, n, 1400); c.width = p.width; c.height = p.height; c.getContext('2d').drawImage(p, 0, 0); } catch {} busy = false; };
  try { pdf = await E.pages(m); } catch (e) { return box.replaceWith(note(e.message)); } if (!box.isConnected) return; box.append(c); if (pdf.numPages > 1) box.after(h('div', { className: 'turn' }, btn('Page back', () => go(-1)), t, btn('Page on', () => go(1)))); go(0);
}
function unfoldBtn(m, then) { const b = btn(`Turn its ${Math.min(m.pages, 120)} pages into photos`, async () => { b.disabled = true; try { await E.unfold(get(m.id), (i, n) => { b.textContent = `Page ${i} of ${n}`; }); sig = ''; rebuild(); status(); if (then) then(); else openMemory(m.id); } catch (e) { b.disabled = false; b.textContent = e.message || 'Try again'; } }, 'main'); return b; }

/* ---------- people: named once, recognised after ---------- */
let later = new Set(), S = [];
const waiting = () => S.filter(g => !g.refs.every(x => later.has(x.id + x.i)));
const askConsent = () => openPanel('faces', 'Recognise people?', [h('p', { className: 'say', textContent: 'Name a person once, and MemoryVerse finds them in your other photos, videos and albums. It asks you only about new faces.' }), h('ul', { className: 'note' }, ['Faces are compared on this device. They are not sent to Claude or to any other service.', 'The face patterns are saved in your private space, and never travel in a memory you pass on.', 'It can be wrong, above all with relatives who look alike and children as they grow. You can correct any face.', 'Use it for family and friends who are happy with it. You can switch it off and erase all face patterns in Settings.'].map(x => h('li', { textContent: x }))), note('The first time, it loads about 17 MB.'), h('div', { className: 'row' }, btn('Switch it on', () => { E.prefs.faces = true; E.savePrefs(); closePanel(); E.scanFaces(); status(); }, 'main'), btn('No thanks', () => { E.prefs.faces = false; E.savePrefs(); closePanel(); status(); }))]);
function askFaces() { S = E.strangers(); const L = waiting(); if (!L.length) { closePanel(); return status(); } whoIs(L[0].refs, L[0].guess, askFaces, L.length, true); }
function whoIs(refs, guess, then, n = 0, fresh) {
  const out = new Set(), names = [...new Set(real().flatMap(m => m.people))].sort(), i = h('input', { id: 'w-name', autocomplete: 'off', list: 'w-list', value: fresh ? '' : guess, placeholder: 'Name, or for example My daughter' }), left = () => refs.filter(x => !out.has(x.id + x.i));
  i.setAttribute('list', 'w-list'); const save = async name => { if (!name.trim()) return i.focus(); const L = left(); await E.nameFaces(L, name.trim()); if (out.size && guess) await E.nameFaces(refs.filter(x => out.has(x.id + x.i)), '', { no: [name.trim()] }); sig = ''; rebuild(); then(); };
  const pics = refs.slice(0, 12).map(x => { const b = h('button', { type: 'button', 'aria-pressed': true, onclick: () => { const k = x.id + x.i; out.has(k) ? out.delete(k) : out.add(k); b.setAttribute('aria-pressed', !out.has(k)); } }, h('img', { src: x.c, alt: '' })); return b; });
  const ask = guess && fresh;
  openPanel('faces', ask ? `Is this ${guess}?` : 'Who is this?', [n > 1 && note(`${n} new people to name`), h('div', { className: 'faces big' }, pics), refs.length > 1 && note(`${refs.length} pictures look like the same person. Tap any that is someone else.`),
    ask && h('div', { className: 'row' }, btn('Yes, ' + guess, () => save(guess), 'main'), btn('No, someone else', async () => { await E.nameFaces(refs, '', { no: [...(refs[0].no || []), guess] }); then(); })), h('form', { className: 'form', onsubmit: e => { e.preventDefault(); save(i.value); } }, h('label', { className: 'f' }, h('span', { textContent: ask ? 'Or type the right name' : 'Name' }), i), h('datalist', { id: 'w-list' }, names.map(x => h('option', { value: x }))), h('button', { className: ask ? 'quiet' : 'main', textContent: 'Save name' })),
    h('div', { className: 'row' }, btn('Not someone I know', async () => { await E.nameFaces(refs, '', { skip: true, n: '', ok: false }); then(); }), btn(fresh ? 'Ask me later' : 'Cancel', () => { if (fresh) refs.forEach(x => later.add(x.id + x.i)); then(); }), btn('See the photo', () => openMemory(refs[0].id)))]);
}

/* ---------- remove (can be undone) and delete (cannot) ---------- */
let undo = null;
async function vanish(list) { if (U.mode === 'world') U.leaveWorld(); if (U.none || E.prefs.sky === false || !list.some(m => !m.removed)) return; hold = true; document.body.classList.add('playing'); try { await Promise.race([U.swallow(list), new Promise(r => setTimeout(r, 8000))]); } finally { document.body.classList.remove('playing'); hold = false; } }
const many = L => L.length === 1 ? '1 memory' : L.length + ' memories';
async function takeOut(list) {
  closePanel(); await vanish(list); const ids = list.map(m => m.id), done = []; for (const id of ids) try { await E.setAside(id); done.push(id); } catch {}
  hold = false; setView(null); sig = ''; rebuild(); const t = {}; undo = done.length ? { t, n: done.length, bad: ids.length - done.length, go: async () => { undo = null; for (const id of done) await E.setAside(id, false).catch(() => {}); sig = ''; rebuild(); status(); } } : null; if (!done.length) return work('Could not remove. Try again.'); status(); setTimeout(() => { if (undo?.t === t) { undo = null; status(); } }, 12000);
}
async function deleteThem(list) {
  sel = null; const found = []; for (const m of list) { const x = await E.sourceOf(m.id); if (x) found.push([m.id, x]); } const own = list.filter(m => m.src?.date === 'capture'), rest = list.filter(m => m.src?.date !== 'capture' && !found.some(x => x[0] === m.id)), chats = list.some(m => m.kind === 'chat');
  const phone = matchMedia('(pointer:coarse)').matches, also = found.length > 0 && h('input', { type: 'checkbox', id: 'd-src', checked: true });
  const go = btn('Delete ' + (list.length === 1 ? 'for good' : list.length + ' for good'), async () => {
    go.disabled = true; go.textContent = 'Deleting'; const ok = also?.checked ? await E.allowSource(found) : new Map(); closePanel(); await vanish(list); const kept = [], gone = []; let src = 0;
    for (const m of list) { if (ok.has(m.id)) try { await E.eraseSource(m.id, ok.get(m.id)); src++; } catch { kept.push(m); } else if (also?.checked && found.some(x => x[0] === m.id)) kept.push(m); try { await E.remove(m.id); gone.push(m); } catch {} }
    hold = false; setView(null); sig = ''; rebuild(); status(); const left = [...rest.filter(m => m.kind !== 'chat'), ...kept, ...(also && !also.checked ? list.filter(m => found.some(x => x[0] === m.id)) : [])].filter((m, i, a) => gone.includes(m) && a.indexOf(m) === i);
    openPanel('delete', gone.length ? 'Deleted' : 'Not deleted', [note(`${many(gone)} deleted from MemoryVerse.` + (src ? ` ${src} original ${src === 1 ? 'file' : 'files'} deleted from this computer.` : '') + (gone.length < list.length ? ` ${list.length - gone.length} could not be deleted. Try again.` : ''), gone.length < list.length ? 'bad' : ''),
      left.length > 0 && h('section', {}, h('h3', { textContent: phone ? 'Now delete from your gallery' : 'Originals still on your devices' }), note(phone ? 'A web page is not allowed to delete from your phone’s gallery. Open your Photos or Gallery app, find these by date, and delete them there. Empty “Recently Deleted” or the bin to erase them fully.' : 'MemoryVerse could not reach these files. Delete them where you keep them.'), h('ul', {}, left.slice(0, 60).map(m => h('li', { textContent: nice(m.date) + (m.name ? ', ' + m.name : '') }))), left.length > 60 && note('and ' + (left.length - 60) + ' more')),
      h('div', { className: 'row' }, btn('Done', closePanel, 'main'))]);
  }, 'danger full');
  openPanel('delete', 'Delete ' + many(list) + '?', [strip(list), h('p', { className: 'say', textContent: 'This cannot be undone. The details, your words and MemoryVerse’s copy of the file are erased' + (list.some(E.isUp) ? ', here and in your cloud.' : '.') }),
    own.length > 0 && note(`${own.length === list.length ? (list.length === 1 ? 'This was' : 'These were') : own.length + ' of these were'} captured inside MemoryVerse, so this may be the only copy.`, 'bad'), also && h('label', { className: 'sw' }, also, `Also delete ${found.length === 1 ? 'the original file' : found.length + ' original files'} from this computer. Your browser may ask first. This skips the recycle bin.`),
    rest.length > 0 && note(phone ? 'The original in your gallery stays until you delete it there. The next screen lists what to look for.' : 'Originals that MemoryVerse cannot reach stay where they are. The next screen lists them.'), list.some(m => E.album(m.id).length) && note('Photos made from its pages stay in your universe.'), chats && note('If other months came from the same chat export, they stay.'), note('Copies you already passed on to another MemoryVerse are not affected.'),
    h('div', { className: 'row' }, go, list.some(m => !m.removed) && btn('Remove instead', () => takeOut(list)), btn('Cancel', closePanel))]);
}
function showRemoved() {
  const L = E.aside(); openPanel('removed', 'Removed memories', [note(L.length ? 'These are out of your universe, but still stored. Put them back, or delete them for good.' : 'Nothing here.'), ...L.slice(0, 100).map(m => { const c = h('canvas', { width: 240, height: 180 }); paintCard(c, m).catch(() => {}); return h('div', { className: 'gone' }, c, h('div', {}, h('b', { textContent: E.titleOf(m) }), h('span', { textContent: nice(m.date) }), h('div', { className: 'row' }, btn('Put back', async () => { await E.setAside(m.id, false).catch(() => {}); sig = ''; rebuild(); showRemoved(); }), btn('Delete', () => deleteThem([m]), 'quiet danger')))); }), L.length > 1 && h('div', { className: 'row' }, btn('Put all back', async () => { for (const m of L) await E.setAside(m.id, false).catch(() => {}); sig = ''; rebuild(); showRemoved(); }), btn('Delete all', () => deleteThem(L), 'quiet danger'))]);
}

/* ---------- telling MemoryVerse about a moment ---------- */
const EX = 'For example: Aamani with my daughter on pre-Christmas evening, Pedda church, Kurnool';
let dictTo = null, recording = null;
function endRec() { if (recording) { const r = recording; recording = null; r.drop = true; try { r.rec.stop(); } catch {} r.stream.getTracks().forEach(t => t.stop()); } }
/** Typed or spoken words, plus an optional recording in the owner's own voice. voice.blob: undefined = unchanged, null = taken away */
function words(id, label, value, ph = EX, m, voice = {}) {
  const t = h('textarea', { id, value, rows: 3, placeholder: ph, maxLength: 2000 }), mic = E.caps.dictation && btn('Speak to type', () => { const d = E.caps.dictation; if (dictTo) return d.stop(); dictTo = { t, b: mic, was: t.value.trim() }; d.start().catch(e => { dictTo = null; if (e?.code === 'not_granted') mic.remove(); }); });
  const has = h('div', { className: 'mine' }), msg = h('p', { className: 'note' }), show = async () => { const b = voice.blob === undefined ? m && await E.voiceOf(m) : voice.blob; has.replaceChildren(...(b ? [h('audio', { controls: true, src: URL.createObjectURL(b) }), btn('Take away', () => { voice.blob = null; show(); })] : [])); r.textContent = b ? 'Record again' : 'Record my voice'; };
  const file = h('input', { type: 'file', accept: 'audio/*', hidden: true, onchange: () => { if (file.files[0]) { voice.blob = file.files[0]; show(); } } });
  const r = btn('Record my voice', async () => {
    if (recording) return recording.rec.stop(); msg.textContent = ''; ls.set('mv-redo', JSON.stringify({ id: m?.id || '', note: t.value })); let stream; try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); } catch { msg.textContent = 'The microphone is not available here. Record in your phone’s recorder, then choose the recording.'; if (!r.dataset.f) { r.dataset.f = 1; r.after(btn('Choose a recording', () => file.click())); } return; } finally { ls.set('mv-redo', ''); }
    const type = ['audio/mp4', 'audio/webm'].find(x => MediaRecorder.isTypeSupported(x)), rec = new MediaRecorder(stream, type ? { mimeType: type } : {}), parts = [], me = recording = { rec, stream }, t0 = Date.now(), tick = setInterval(() => { const s = (Date.now() - t0) / 1000 | 0; r.textContent = `Stop, ${s / 60 | 0}:${String(s % 60).padStart(2, '0')}`; }, 300);
    rec.ondataavailable = e => e.data.size && parts.push(e.data); rec.onstop = () => { clearInterval(tick); stream.getTracks().forEach(x => x.stop()); if (recording === me) recording = null; if (me.drop) return; voice.blob = new Blob(parts, { type: (rec.mimeType || type || 'audio/webm').split(';')[0] }); show(); }; rec.start(1000); r.textContent = 'Stop, 0:00';
  }); show();
  return [t, h('div', { className: 'form' }, h('label', { className: 'f' }, h('span', { textContent: label }), t), h('div', { className: 'row' }, mic, r, file), msg, has), voice];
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
  const m = get(id); if (!m) return; const c = h('canvas', { width: 640, height: 480, className: 'big' }); paintCard(c, m).catch(() => {}); const [t, tw, voice] = words('f-note', 'In your own words: who, where, which occasion', m.note || '', EX, m), form = fields(m, m.src), fill = filler(t, form, m.date), next = saved => { if (rest.length) return editMemory(rest[0], rest.slice(1)); const now = get(id), sib = saved === true && now.event ? E.siblings(now) : []; if (sib.length) return sameOccasion(now, sib); openMemory(id); if (saved === true) after(); };
  const save = btn(rest.length ? 'Save and next' : 'Save details', async () => {
    const { p, s } = form.read(), n = t.value.trim(); p.src = { ...m.src, ...s }; if (n !== (m.note || '')) { p.note = n; p.src.note = 'you'; if (n && !fill?.dataset.done) { p.sort = true; p.status = 'new'; } } if (fill?.dataset.done) p.sort = false; if (p.people) Object.assign(p, E.agree(m, p.people));
    save.disabled = true; try { if (voice.blob !== undefined) await E.setVoice(id, voice.blob); await E.update(id, p); sig = ''; rebuild(); status(); if (E.prefs.ai) E.readAll(); next(true); } catch { save.disabled = false; save.textContent = 'Not saved. Try again'; }
  }, 'main');
  openPanel('edit', 'Edit details', [rest.length > 0 && note(rest.length + ' more after this one'), c, tw, fill, form.el, h('div', { className: 'row' }, save, btn(rest.length ? 'Skip' : 'Cancel', () => next()))]);
}
/** After an upload: one occasion at a time. */
function tellBatch(ids) { const G = E.occasions(ids).map(g => g.map(m => m.id)); if (G.length) editMany(G[0], G.slice(1), true); }
function sameOccasion(m, sib) {
  openPanel('same', 'Same occasion?', [strip(sib), h('p', { className: 'say', textContent: `${sib.length === 1 ? 'One more memory is' : sib.length + ' more memories are'} from the same time as this one.` }), note(`Give ${sib.length === 1 ? 'it' : 'them'} the occasion “${m.event}”${m.place ? ' and the place “' + m.place + '”' : ''}? People stay as they are, because they can differ from picture to picture.`), h('div', { className: 'row' }, btn(sib.length === 1 ? 'Yes, same occasion' : `Yes, for all ${sib.length}`, async () => { await copyOccasion(m, sib); openMemory(m.id); after(); }, 'main'), btn('No', () => { openMemory(m.id); after(); }))]);
}
async function copyOccasion(m, L) { for (const x of L) await E.update(x.id, { event: m.event, ...(m.place && !x.place && { place: m.place }), src: { ...x.src, event: 'you', ...(m.place && !x.place && { place: 'you' }) } }).catch(() => {}); sig = ''; rebuild(); }
/** What is worth asking next: an album to open up, permission for faces, or a new person's name. */
function after() { const d = real().find(m => m.pics && !m.unfolded && !E.album(m.id).length); if (d) return openPanel('album', 'Is this a photo album?', [strip([d]), h('p', { className: 'say', textContent: `“${E.titleOf(d)}” has ${d.pages} pages, mostly pictures.` }), note('Turned into photos, every page gets its own place in your universe, keeps your words, occasion and date, and can be shown, played as a story and matched to people.'), h('div', { className: 'row' }, unfoldBtn(d, () => { openMemory(d.id); }), btn('Keep it as a document', () => { E.update(d.id, { unfolded: true }).catch(() => {}); closePanel(); }))]); }
function editMany(ids, queue = [], fresh) {
  sel = null; const L = ids.map(get).filter(Boolean); if (!L.length) return; if (L.length === 1 && !queue.length && !fresh) return editMemory(L[0].id); const [t, tw, voice] = words('f-note', L.length === 1 ? 'In your own words: who, where, which occasion' : 'In your own words, for all ' + L.length, ''), form = fields({}, {}, true), done = () => { if (queue.length) return editMany(queue[0], queue.slice(1), fresh); closePanel(); status(); after(); }, like = E.likely(L), fill = filler(t, form, L[0].date);
  const save = btn((L.length === 1 ? 'Save' : 'Save to all ' + L.length) + (queue.length ? ' and next' : ''), async () => {
    const { p, s } = form.read(), n = t.value.trim(); save.disabled = true; let bad = 0;
    for (const m of L) { const q = { ...p, src: { ...m.src, ...s } }; if (p.people) q.people = [...new Set([...m.people, ...p.people])]; if (n) { q.note = m.note && m.note !== n ? m.note + '\n' + n : n; q.src.note = 'you'; if (!fill?.dataset.done) { q.sort = true; q.status = 'new'; } } try { if (voice.blob) await E.setVoice(m.id, voice.blob); await E.update(m.id, q); } catch { bad++; } }
    sig = ''; rebuild(); if (bad) { save.disabled = false; save.textContent = bad + ' not saved. Try again'; return; } if (E.prefs.ai) E.readAll(); done();
  }, 'main');
  openPanel('edit', fresh ? (L.length === 1 ? 'One memory' : L.length + ' from one occasion') : L.length + ' memories', [strip(L), fresh && note(nice(L[0].date) + (L[L.length - 1].date !== L[0].date ? ' to ' + nice(L[L.length - 1].date) : '') + (queue.length ? `. ${queue.length} more ${queue.length === 1 ? 'occasion' : 'occasions'} after this.` : '.')), like.length > 0 && h('section', {}, h('h3', { textContent: 'Same as one you have?' }), h('div', { className: 'chips' }, like.map(x => btn(x.event + (x.place ? ', ' + x.place : ''), async () => { await copyOccasion(x, L); done(); })))), L.length > 1 && note('What you enter goes on every one of these. Anything left blank stays as it is. If different people are in them, name only those who are in all.'), tw, fill, form.el, h('div', { className: 'row' }, save, L.length > 1 && btn('One by one instead', () => editMemory(L[0].id, L.slice(1).map(m => m.id))), fresh && btn(queue.length ? 'Skip' : 'Later', done))]);
}

/* ---------- capture: say what it is, then take it ---------- */
let live = null;
const phone = matchMedia('(pointer:coarse)').matches;
function endLive() { endRec(); if (live) { live.rec?.state === 'recording' && (live.drop = true, live.rec.stop()); live.stream.getTracks().forEach(t => t.stop()); live = null; } }
let capVoice = {};
function showCapture(msg) {
  endLive(); const [t, tw, voice] = words('c-note', 'First, say what this moment is', ls.get('mv-draft') || '', EX, null, capVoice), keep = () => ls.set('mv-draft', t.value); t.addEventListener('input', keep); const more = h('p', { className: 'note', id: 'c-msg', textContent: msg || '' });
  const input = (accept, cap) => { const i = h('input', { type: 'file', accept, hidden: true }); if (cap) i.setAttribute('capture', 'environment'); i.onchange = () => got([...i.files]); return i; }, ip = input('image/*', 1), iv = input('video/*', 1), ia = input('audio/*');
  const got = f => { if (!f.length) return; const n = t.value.trim(); take(f, { capture: true, note: n, voice: voice.blob || undefined }); showCapture(n || voice.blob ? 'Added with your description. Take another of the same moment, or change it for a new one.' : 'Added. You can describe it from its page.'); };
  const cam = (video, i) => () => phone || !navigator.mediaDevices?.getUserMedia ? i.click() : view(video, i);
  const view = async (video, i) => { ls.set('mv-cap', '1'); try { live = { stream: await navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 1920 } }, audio: video }) }; } catch { more.textContent = 'The camera is not available here. Choose a file instead.'; return i.click(); } finally { ls.set('mv-cap', ''); }
    const v = h('video', { muted: true, autoplay: true, playsInline: true, srcObject: live.stream }), shot = video ? recorder(v, 'video', got) : btn('Take the photo', () => { const c = h('canvas', { width: v.videoWidth, height: v.videoHeight }); c.getContext('2d').drawImage(v, 0, 0); c.toBlob(b => got([new File([b], stampName('photo', 'jpg'), { type: 'image/jpeg' })]), 'image/jpeg', .95); }, 'main');
    stage.replaceChildren(h('div', { id: 'media' }, v), h('p', { className: 'say', textContent: t.value.trim() }), h('div', { className: 'row' }, shot, btn('Cancel', () => showCapture()))); };
  const voiceNote = async () => { endRec(); ls.set('mv-cap', '1'); try { live = { stream: await navigator.mediaDevices.getUserMedia({ audio: true }) }; } catch { more.textContent = 'This app cannot use the microphone directly. Record in your phone’s recorder, then choose the recording here.'; if (!ia.dataset.shown) { ia.dataset.shown = 1; stage.append(btn('Choose a recording', () => ia.click())); } return; } finally { ls.set('mv-cap', ''); }
    stage.replaceChildren(h('p', { className: 'say', textContent: 'Voice note' }), h('div', { className: 'row' }, recorder(null, 'audio', got), btn('Cancel', () => showCapture()))); };
  const write = () => { const n = t.value.trim(); if (!n) return t.focus(); got([new File([n], stampName('note', 'txt'), { type: 'text/plain' })]); };
  const stage = h('div', { className: 'stage' }, h('div', { className: 'four' }, btn('Take a photo', cam(false, ip), 'main'), btn('Record a video', cam(true, iv), 'main'), btn('Record a voice note', voiceNote), btn('Keep the words only', write)));
  openPanel('capture', 'Capture a moment', [tw, more, stage, ip, iv, ia, note('Your words travel with the memory and decide who, where and which occasion. The date is today.'), h('div', { className: 'row' }, btn('Start afresh', () => { t.value = ''; capVoice = {}; keep(); showCapture(); more.textContent = ''; t.focus(); }), btn('Add existing files', pick))]);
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
/* ---------- the cloud: only what the owner chooses ---------- */
const mb = b => !b ? '0 MB' : b < 104858 ? 'under 0.1 MB' : b < 1048576e3 ? (b / 1048576).toFixed(b < 1e7 ? 1 : 0) + ' MB' : (b / 1073741824).toFixed(1) + ' GB';
let cloudSay = null;
async function cloudDo(f, list, then = showCloud) {
  toCloud = false; sel = null; cloudSay = null; if (then === showCloud) setTimeout(() => panel === 'cloud' || panel === 'memories' ? showCloud() : 0); else closePanel(); let r; try { r = await f(list); } catch (e) { r = { ok: 0, failed: [{ name: '', why: e.message }] }; }
  cloudSay = r; sig = ''; rebuild(); status(); if (r.failed.length || panel === 'cloud') showCloud(); else if (!panel) then();
}
const KINDS = [['photo', 'Photos'], ['video', 'Videos'], ['audio', 'Audio notes'], ['document', 'Documents'], ['chat', 'Conversations']];
function showCloud() {
  sel = null; toCloud = false; const L = real(), S = E.sync, on = !!S.cloud, up = L.filter(E.isUp), wait = E.waiting(), away = L.filter(m => E.stateOf(m) === 'cloud'), both = L.filter(m => E.stateOf(m) === 'both' && m.size), u = S.usage, b = S.busy;
  const auto = on && h('section', {}, h('h3', { textContent: 'Save new ones by themselves' }), note('Off means nothing goes to the cloud unless you choose it.'), KINDS.map(([k, t]) => { const i = h('input', { type: 'checkbox', id: 'c-' + k, checked: !!E.prefs.auto?.[k], onchange: () => { E.prefs.auto = { ...E.prefs.auto, [k]: i.checked }; E.savePrefs(); } }); return h('label', { className: 'sw' }, i, t); }));
  openPanel('cloud', 'Cloud storage', [
    h('p', { className: 'say', textContent: !on ? 'No cloud is connected here yet, so your memories are only in this browser.' : up.length ? `${many(up)} safe in your cloud` : 'Nothing is in your cloud yet' }),
    on && u && h('div', { className: 'meter' }, u.max > 0 && h('div', { role: 'img', ariaLabel: `${mb(u.bytes)} of ${mb(u.max)} used` }, h('i', { style: `width:${Math.min(100, Math.max(1, u.bytes / u.max * 100))}%` })), h('span', { textContent: `${mb(u.bytes)}${u.max > 0 ? ' of ' + mb(u.max) : ''} used. ${S.cloud === 'claude' ? PLAN.price + ' during early access.' : 'Billed by your own provider.'}` })),
    b && note(`${b.name}: ${Math.min(b.done + 1, b.of)} of ${b.of}${b.part ? ', ' + Math.round(b.part * 100) + '%' : ''}. Keep this page open.`), cloudSay && !b && note((cloudSay.ok ? `Done for ${cloudSay.ok === 1 ? '1 memory' : cloudSay.ok + ' memories'}. ` : '') + cloudSay.failed.slice(0, 4).map(f => (f.name ? f.name + ': ' : '') + f.why).join(' '), cloudSay.failed.length ? 'bad' : ''),
    wait.length > 0 && note(`${many(wait)} (${mb(E.total(wait))}) ${wait.length === 1 ? 'is' : 'are'} only on this device. Clearing this browser or losing the phone would lose ${wait.length === 1 ? 'it' : 'them'}, so choose what matters${on ? '' : ', and keep the originals in your gallery'}.`, 'bad'),
    on && !b && h('div', { className: 'row' }, wait.length > 0 && btn('Choose what to save', () => { sel = new Set(); toCloud = true; showMemories(); }, 'main'), wait.length > 1 && btn(`Save all ${wait.length}`, () => cloudDo(E.backUp, wait)), away.length > 0 && btn(`Restore ${away.length === 1 ? '1 memory' : away.length + ' memories'} here`, () => cloudDo(E.restore, away)), both.length > 0 && btn(`Free up ${mb(E.total(both))} here`, () => cloudDo(E.freeUp, both)), S.cloud === 'own' && btn('Check for changes', async () => { await E.syncNow(); showCloud(); })),
    on && (both.length > 0 || away.length > 0) && note(`${away.length ? 'Memories that are only in the cloud open from there. Restore them to keep them on this device too.' : ''}${both.length ? ' Freeing up space checks the cloud copy first, then removes the copy in this browser. Your phone’s gallery is not touched.' : ''}`.trim()),
    L.length > 0 && on && h('table', {}, h('tr', {}, ['', 'In cloud', 'Only here'].map(t => h('th', { textContent: t }))), KINDS.map(([k, t]) => { const K = L.filter(m => m.kind === k); return K.length > 0 && h('tr', {}, h('th', { textContent: t }), h('td', { textContent: K.filter(E.isUp).length }), h('td', { textContent: K.filter(m => !E.isUp(m)).length })); })), auto,
    h('section', { className: 'form' }, h('h3', { textContent: 'Where it is kept' }), h('dl', {}, [['MemoryVerse cloud', S.cloud === 'claude' ? 'In use' : 'Not in this version yet'], ['My own storage', S.cloud === 'own' ? 'In use' : E.canOwn() ? 'Not connected' : 'In the web version'], ['Google Drive, OneDrive, Dropbox', 'Planned']].flatMap(([a, c]) => [h('dt', { textContent: a }), h('dd', { textContent: c })])),
      S.cloud === 'own' ? btn('Disconnect my storage', () => { E.leaveOwn(); showCloud(); }) : E.canOwn() ? btn('Connect my own storage', showOwn) : null), S.note && note(S.note, 'bad')]);
}
function showOwn() {
  const F = {}, f = (k, t, p, type = 'text') => { F[k] = h('input', { id: 'o-' + k, type, placeholder: p, autocomplete: 'off', autocapitalize: 'off', spellcheck: false }); return h('label', { className: 'f' }, h('span', { textContent: t }), F[k]); }, bad = note('', 'bad');
  const go = btn('Connect', async () => { const c = Object.fromEntries(Object.keys(F).map(k => [k, F[k].value.trim()])); if (!c.endpoint || !c.bucket || !c.key || !c.secret) { bad.textContent = 'Fill in the address, bucket, key and secret.'; return; } go.disabled = true; go.textContent = 'Checking'; try { await E.connectOwn(c); showDemo = !real().length; sig = ''; rebuild(); showCloud(); } catch (e) { bad.textContent = e.message; go.disabled = false; go.textContent = 'Connect'; } }, 'main');
  openPanel('cloud', 'My own storage', [note('For storage you pay for or run yourself that speaks S3: Cloudflare R2, Backblaze B2, Wasabi, MinIO, Amazon S3 and others. Your files go straight from this browser to it.'), h('div', { className: 'form' }, f('endpoint', 'Address', 'https://…'), f('region', 'Region, if it has one', 'auto'), f('bucket', 'Bucket', 'my-memories'), f('key', 'Access key', ''), f('secret', 'Secret key', '', 'password')), note('Make a key that can use only this one bucket, and allow this website in the bucket’s CORS settings. The key is saved in this browser only, so do not do this on a shared computer.'), bad, h('div', { className: 'row' }, go, btn('Cancel', showCloud))]);
}
function showSync() {
  const s = E.sync, L = real(), c = k => L.filter(m => m.kind === k).length, un = E.unread().length;
  openPanel('sync', 'Add files', [note('Choose your gallery again whenever you like. Files already here are recognised and skipped, so only new memories are added. A web page cannot watch your gallery by itself.'), h('div', { className: 'row' }, btn('Choose files', pick, 'main'), btn('Cloud storage', showCloud), s.failed.length > 0 && btn('Try failed files again', E.retry)),
    h('dl', {}, ...[['Photos', c('photo')], ['Videos', c('video')], ['Recordings', c('audio')], ['Conversation months', c('chat')], ['Documents', c('document')], ['Waiting to be added', s.queue.length], ['Added this visit', s.added], ['Already here, skipped', s.dupes], ['Not yet read by Claude', un], ['Safe in your cloud', L.filter(E.isUp).length], ['Only on this device', E.waiting().length]].flatMap(([a, b]) => [h('dt', { textContent: a }), h('dd', { textContent: b })])),
    un > 0 && E.caps.sample && btn(E.isReading() ? 'Pause reading' : 'Read new memories', () => E.isReading() ? E.pauseReading() : allowAI()), s.note && note(s.note, 'bad'), s.failed.length > 0 && h('section', {}, h('h3', { textContent: 'Could not be added' }), h('ul', {}, s.failed.map(f => h('li', {}, f.name + ': ' + f.why)))),
    h('section', {}, h('h3', { textContent: 'What you can add' }), note('Photos up to 32 MB, videos and recordings up to 400 MB, PDFs, text files, WhatsApp chats exported without media as a .txt file, and capsules from another MemoryVerse. Everything stays on this device until you choose to save it to your cloud. Word, Excel and direct Google Photos or iCloud links are not connected yet.'))]);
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
  const fc = h('input', { type: 'checkbox', id: 'p-face', checked: !!E.prefs.faces, onchange: () => { if (fc.checked) { fc.checked = false; return askConsent(); } E.prefs.faces = false; E.savePrefs(); status(); } }), sk = h('input', { type: 'checkbox', id: 'p-sky', checked: E.prefs.sky !== false, onchange: () => { E.prefs.sky = sk.checked; E.savePrefs(); U.live?.(sk.checked); } }), op = h('select', { id: 'p-open', onchange: () => ls.set('mv-opening', op.value) }, [['', 'A different journey each time'], ...Object.keys(TRIPS).map(k => [k, 'Always: ' + TRIPS[k].name]), ['off', 'No journey']].map(([v, t]) => h('option', { value: v, textContent: t, selected: (ls.get('mv-opening') || '') === v })));
  const t = h('input', { type: 'checkbox', id: 'p-ai', checked: E.prefs.ai, disabled: !E.caps.sample, onchange: () => { E.prefs.ai = t.checked; E.savePrefs(); if (t.checked) E.readAll(); else E.pauseReading(); status(); } }), d = h('input', { type: 'checkbox', id: 'p-demo', checked: showDemo, onchange: () => { showDemo = demoAsked = d.checked; setView(null); rebuild(); if (U.mode !== 'universe') U.home(); } });
  openPanel('settings', 'Settings', [h('div', { className: 'row' }, btn('Cloud storage', showCloud, 'main'), btn('Add files', showSync)), voiceSettings(), h('h3', { textContent: 'Privacy' }), h('label', { className: 'sw' }, t, 'Claude reads new memories as they arrive'), note('Claude then sees a small copy of the picture or the text, and writes a title, summary, place and event. Turn it off for a single memory from its own page. When you press Ask, Claude sees the written details of memories you allow, not the files.'), h('label', { className: 'sw' }, fc, 'Recognise people I have named'), note(`Faces are compared on this device only. ${E.faceCount()} ${E.faceCount() === 1 ? 'face pattern' : 'face patterns'} saved.`), E.faceCount() > 0 && btn('Erase all face patterns', async e => { e.target.disabled = true; E.prefs.faces = false; E.savePrefs(); await E.forgetFaces(); showSettings(); }), h('h3', { textContent: 'The sky' }), h('label', { className: 'f' }, h('span', { textContent: 'When MemoryVerse opens' }), op), !calm && h('div', { className: 'row' }, Object.keys(TRIPS).map(k => btn(TRIPS[k].name, () => { if (playing) stopPlay(); hush(); if (U.mode === 'world') U.leaveWorld(); setView(null); takeOff(k); }))), h('label', { className: 'sw' }, sk, 'Comets, lightning, visitors and the black hole'), h('label', { className: 'sw' }, d, 'Show the sample universe'),
    h('section', {}, h('h3', { textContent: 'What this app promises' }), h('ul', { className: 'note' }, ['Original files are stored exactly as you gave them.', 'Everything written by AI is marked as written by AI, and you can replace it.', 'Voices on your device speak without sending your words anywhere, unless the voice’s name says it uses the internet.', 'Claude is never asked who a person is. Names come from you, from a chat export, or from face matching on this device if you switch it on.', 'New memories stay in this browser until you choose to save them to your cloud. Keep your gallery copy too.', 'Your cloud is your private space. Keep this page unshared: people you make editors of it could list the uploaded files.', 'Passing a memory on sends a copy only to the people you give the capsule to.', 'Remove takes a memory out of your universe and can be undone. Delete erases MemoryVerse’s copy for good. A web page cannot delete from a phone’s gallery, so it tells you what to delete there.'].map(x => h('li', { textContent: x })))), E.sync.note && note(E.sync.note, 'bad')]);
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
let mic = false; const SR = !window.claude && (window.SpeechRecognition || window.webkitSpeechRecognition);
if (SR) { // the plain web version: the browser's own speech-to-text, in the chosen language
  const f = {}, r = new SR(); r.interimResults = true; r.continuous = true; r.onresult = e => { for (let i = e.resultIndex; i < e.results.length; i++) f[e.results[i].isFinal ? 'final' : 'part']?.({ text: e.results[i][0].transcript.trim() }); }; r.onstart = () => f.state?.({ state: 'listening' }); r.onend = () => f.state?.({ state: 'idle' }); let no; r.onerror = e => { if (e.error === 'not-allowed') no?.({ code: 'not_granted' }); };
  E.caps.dictation = { start: () => new Promise((ok, bad) => { no = bad; r.lang = E.prefs.lang; try { r.start(); ok(); } catch (e) { bad(e); } }), stop: () => r.stop(), onPartial: x => { f.part = x; }, onFinal: x => { f.final = x; }, onState: x => { f.state = x; } }; setTimeout(wireMic); }
$('mic').onclick = () => { const d = E.caps.dictation; if (mic) d.stop(); else d.start().catch(e => { if (e?.code === 'not_granted') $('mic').hidden = true; }); };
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
  if (s.busy) return work(`${s.busy.name} ${Math.min(s.busy.done + 1, s.busy.of)} of ${s.busy.of}`, 'See', showCloud);
  if (s.queue.length) work(`Adding ${s.queue.length} more ${s.queue.length === 1 ? 'file' : 'files'}`); else if (E.isScanning()) work(s.faces ? `Looking at faces in ${s.faces} ${s.faces === 1 ? 'memory' : 'memories'}` : s.faceLoad < 1 ? `Loading the face reader, ${Math.round(s.faceLoad * 100)}%` : 'Matching faces'); else if (E.isReading()) work(`Claude is reading ${Math.max(1, s.toRead)} ${s.toRead > 1 ? 'memories' : 'memory'}`, 'Pause', E.pauseReading);
  else if (s.failed.length && !s.seen) work(`${s.failed.length} ${s.failed.length === 1 ? 'file was' : 'files were'} not added`, 'See why', () => { s.seen = true; showSync(); status(); });
  else if (s.fresh.length) { const ids = s.fresh.filter(get); const g = E.occasions(ids).length; work(`${ids.length} added${g > 1 ? `, ${g} occasions` : ''}. What are they?`, 'Add details', () => { s.fresh = []; tellBatch(ids); status(); }); }
  else if (E.prefs.faces == null && !showDemo && real().some(m => /photo|video/.test(m.kind))) work('Recognise people by name?', 'Tell me more', askConsent);
  else if (E.prefs.faces && !showDemo && waiting().length) work(`${waiting().length} new ${waiting().length === 1 ? 'person' : 'people'} to name`, 'Who is it?', askFaces);
  else if (n && E.caps.sample && !showDemo) work(`${n} new ${n === 1 ? 'memory' : 'memories'} to understand`, 'Let Claude read', allowAI); else if (s.cloud && !showDemo && !ls.get('mv-only') && E.waiting().length) work(`${many(E.waiting())} only on this device`, 'Choose for cloud', () => { ls.set('mv-only', '1'); showCloud(); status(); }); else work();
  if (panel === 'sync') showSync();
}
let q2; E.onChange((what, id) => { if (what === 'caps') wireMic(); if (what === 'sync' || what === 'data') { if (panel === 'cloud' && !$('o-key') && $('pbody').dataset.busy !== (E.sync.busy ? E.sync.busy.done + '/' + E.sync.busy.part : '') + (E.sync.usage?.bytes ?? '')) { $('pbody').dataset.busy = (E.sync.busy ? E.sync.busy.done + '/' + E.sync.busy.part : '') + (E.sync.usage?.bytes ?? ''); showCloud(); } } if (what === 'prefs') U.live?.(E.prefs.sky !== false); if (id) U.refresh(id); clearTimeout(q2); q2 = setTimeout(() => { if (started) { if (real().length && showDemo && !demoAsked) showDemo = false; if (E.prefs.faces && !E.isScanning()) S = E.strangers(); rebuild(); status(); } }, 60); });
let demoAsked = false;
$('back').onclick = back; function back() { if (panel) return closePanel(); if (playing) stopPlay(); if (U.mode === 'world') { U.leaveWorld(); if (U.mode === 'universe') viewText(); } else if (U.mode === 'planet') U.home(); else setView(null); }
addEventListener('keydown', e => { if (/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) { if (e.key === 'Escape') e.target.blur(); return; } const k = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (k && panel === 'memory') return swipe(k);
  if (U.flying) { if (/Escape|Enter| /.test(e.key)) U.skip(); return; }
  if (e.key === 'Escape') back(); else if (k && U.mode === 'world') U.next(k); else if (k) { const ys = [...$('years').children].map(b => b.textContent), i = ys.indexOf(U.focus), n = i < 0 ? (k > 0 ? 0 : ys.length - 1) : i + k; if (ys[n]) { setView(null); U.flyTo(ys[n]); } } else if (e.key === '+' || e.key === '=') U.zoomBy(.85); else if (e.key === '-') U.zoomBy(1.18); });

/* ---------- the opening flight ---------- */
const root = document.documentElement;
const TRIPS = { galaxy: { name: 'Galaxies', title: 'Every memory has a place among the stars', wait: 'Preparing the galaxies' }, earth: { name: 'Living Earth', title: JOURNEYS.earth.title, wait: 'Preparing the seas and forests' }, wild: { name: 'Storms', title: JOURNEYS.wild.title, wait: 'Preparing the storm' } };
function takeOff(which) {
  const order = Object.keys(TRIPS), set = ls.get('mv-opening'); which ??= TRIPS[set] ? set : order[(order.indexOf(ls.get('mv-trip')) + 1) % order.length]; ls.set('mv-trip', which); root.dataset.trip = which; $('fly').querySelector('p').textContent = TRIPS[which].title; $('flybar').textContent = TRIPS[which].wait;
  closePanel(); root.classList.add('fly'); $('flybar').hidden = false; $('fly').focus({ preventScroll: true }); let x0 = null;
  const f = $('fly'); f.onpointerdown = e => { x0 = [e.clientX, e.clientY]; f.setPointerCapture(e.pointerId); }; f.onpointermove = e => { if (x0) U.steer((x0[0] - e.clientX) / innerWidth * 1.1, (x0[1] - e.clientY) / innerHeight * .7); }; f.onpointerup = f.onpointercancel = () => { x0 = null; U.steer(0, 0); };
  return U.open(() => { root.classList.add('flying'); $('flybar').hidden = true; }, which).then(() => { root.classList.remove('fly', 'flying'); $('sky').focus({ preventScroll: true }); });
}
$('flyskip').onclick = () => U.skip();
nav(); rebuild(); $('sub').textContent = 'Opening your universe'; const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const flew = ls.get('mv-opening') !== 'off' && !calm && !ls.get('mv-cap') && !ls.get('mv-redo') && !location.hash.includes('still'); if (flew) takeOff();
if (ls.get('mv-cap')) { ls.set('mv-cap', ''); setTimeout(() => showCapture('Camera access is set. Your words are still here.'), 400); }
let redo = null; try { redo = JSON.parse(ls.get('mv-redo') || 'null'); } catch {} ls.set('mv-redo', '');
E.start(has => { if (started) return; started = true; showDemo = !has; demoAsked = false; sig = ''; rebuild(); if (U.mode === 'universe' && !U.flying) U.home(true); const y = ls.get('mv-year'); if (has && y && !flew && [...$('years').children].some(b => b.textContent === y)) U.flyTo(y); if (E.sync.note && !has) work(E.sync.note); U.live?.(E.prefs.sky !== false); if (redo?.id && get(redo.id)) { editMemory(redo.id); $('f-note').value = redo.note || ''; } else if (redo) { if (redo.note) ls.set('mv-draft', redo.note); showCapture('Microphone access is set. Press Record my voice again.'); } if (E.prefs.faces) E.scanFaces(); });
if (!window.claude) window.mv = { U, E, all }; // local testing only
