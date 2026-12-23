// Interface: joins the experience engine (universe.js) and the memory engine (engine.js).
import * as E from './engine.js';
import { samples } from './sample.js';
import { createUniverse } from './universe.js';

const $ = i => document.getElementById(i);
const h = (tag, props = {}, ...kids) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(props)) k in e && k !== 'list' ? e[k] = v : e.setAttribute(k, v); e.append(...kids.flat().filter(x => x != null && x !== false)); return e; };
const btn = (t, f, c = 'quiet', p = {}) => h('button', { type: 'button', textContent: t, onclick: f, className: c, ...p });
const nice = d => { const [y, m, a] = d.split('-').map(Number); return new Date(y, m - 1, a).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' }); };
const demo = samples(E.palette); let started = false, showDemo = true, panel = null, talk = [], view = [], viewName = '', playing = null;
const real = () => [...E.memories.values()];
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

/* ---------- portals and journeys ---------- */
let worldItems = [], worldName = '';
const quick = matchMedia('(prefers-reduced-motion:reduce)').matches;
function step(items, at = 0, name = '') {
  if (!items.length) return Promise.resolve(); closePanel(); worldItems = items.slice(0, 40); worldName = name || 'these memories'; const g = $('gate'); g.style.setProperty('--g', items.find(m => m.pal)?.pal[0] || '#ff8060'); g.classList.remove('go'); void g.offsetWidth; g.classList.add('go');
  return new Promise(r => setTimeout(() => { U.enterWorld(worldItems, E.prefs.env, at); r(); }, quick ? 0 : 720));
}
function chosen(items, n = 10) { if (items.length <= n) return items; const s = items.filter(m => m.star), rest = items.filter(m => !m.star), pick = s.slice(0, n); for (let i = 0; pick.length < n; i++) pick.push(rest[Math.floor(i * rest.length / (n - Math.min(n, s.length)))]); return [...new Set(pick)].sort((a, b) => a.date < b.date ? -1 : 1); }
async function play(items, about) {
  if (playing || !items.length) return; const list = chosen(items), me = playing = { on: true }; closePanel(); let lines = list.map(E.caption);
  work('Preparing the story');
  if (E.prefs.ai && E.caps.sample && !showDemo && list.every(m => m.ai !== false)) try { lines = await E.narrate(list, about); } catch {}
  work(); if (!me.on) return; await step(list, 0, about); if (!me.on) return; document.body.classList.add('playing'); worldButtons(); const t = E.caps.tts;
  for (let i = 0; i < list.length && me.on; i++) {
    U.lookAtItem(i); placeText(E.titleOf(list[i]), lines[i]); const wait = s => new Promise(r => { me.skip = r; setTimeout(r, s); }), min = wait(3200 + lines[i].length * (t && !me.mute ? 0 : 48));
    if (t && !me.mute) { try { await t.speak(lines[i], { voice: 'airy', rate: .92 }); } catch (e) { me.mute = true; if (me.on && e?.code !== 'viewer_stopped') await wait(lines[i].length * 48); } } await min;
  } if (me.on) stopPlay();
}
function stopPlay() { if (!playing) return; const p = playing; p.on = false; playing = null; p.skip?.(); try { E.caps.tts?.stop(); } catch {} document.body.classList.remove('playing'); work(); if (U.mode === 'world') worldButtons(); }

/* ---------- panels ---------- */
function openPanel(name, title, body) { panel = name; $('phead').textContent = title; const keep = $('pbody').dataset.n === name ? $('pbody').scrollTop : 0; $('pbody').dataset.n = name; $('pbody').replaceChildren(...[body].flat(9).filter(Boolean)); $('panel').hidden = false; $('pbody').scrollTop = keep; nav(); }
function closePanel() { document.querySelectorAll('#media video,#media audio').forEach(v => v.pause()); panel = null; $('panel').hidden = true; nav(); }
$('pclose').onclick = closePanel;
const TABS = [['universe', 'Universe', () => { closePanel(); setView(null); if (U.mode === 'world') U.leaveWorld(); U.home(); }], ['memories', 'Memories', showMemories], ['explore', 'Explore', showExplore], ['sync', 'Sync', showSync], ['privacy', 'Privacy', showPrivacy]];
function nav() { const cur = panel || (U?.mode === 'universe' ? 'universe' : ''); $('nav').replaceChildren(...TABS.map(([k, t, f]) => btn(t, f, '', { 'aria-current': cur === k }))); }
function grid(items, n = 60) {
  const box = h('div', { className: 'grid' }); let at = 0; const more = btn('Show more', add);
  function add() { items.slice(at, at += n).forEach(m => { const c = h('canvas', { width: 240, height: 180 }); paintCard(c, m).catch(() => {}); box.append(h('button', { type: 'button', onclick: () => openMemory(m.id), title: E.titleOf(m) + ', ' + nice(m.date) }, c, h('span', { textContent: E.titleOf(m) }))); }); more.hidden = at >= items.length; }
  add(); return [box, more];
}
const note = (t, c = '') => h('p', { className: 'note ' + c, textContent: t });
function showMemories() {
  const by = {}; all().forEach(m => (by[m.date.slice(0, 7)] ??= []).push(m)); const ks = Object.keys(by).sort().reverse();
  const jump = h('input', { type: 'date', id: 'jump' }); jump.onchange = () => { const L = all(); if (!jump.value || !L.length) return; const t = s => +new Date(s), n = L.reduce((a, b) => Math.abs(t(b.date) - t(jump.value)) < Math.abs(t(a.date) - t(jump.value)) ? b : a); openMemory(n.id); };
  const box = h('div', { style: 'display:grid;gap:18px' }), more = btn('Earlier months', add); let at = 0;
  function add() { ks.slice(at, at += 12).forEach(k => { const [y, m] = k.split('-'); box.append(h('section', {}, h('h3', { textContent: new Date(y, m - 1, 1).toLocaleDateString(undefined, { month: 'long', year: 'numeric' }) }), ...grid(by[k].slice().reverse(), 12))); }); more.hidden = at >= ks.length; } add();
  openPanel('memories', 'Memories', [ks.length ? h('label', { className: 'f' }, h('span', { textContent: 'Go to the memory nearest a date' }), jump) : note('Nothing here yet. Add photos, videos, recordings, chat exports or documents.'), box, more]);
}
function showExplore() {
  const L = all(), chips = (k, title, empty, lead) => { const n = new Map(); L.forEach(m => [].concat(m[k] || []).forEach(v => { if (v) n.set(v, [...(n.get(v) || []), m]); })); const a = [...n].sort((x, y) => y[1].length - x[1].length).slice(0, 40); return h('section', {}, h('h3', { textContent: title }), a.length ? h('div', { className: 'chips' }, a.map(([v, ms]) => h('button', { type: 'button', onclick: () => show(ms, lead + v) }, v, h('i', { textContent: ms.length })))) : note(empty)); };
  const y = new Set(L.map(m => m.date.slice(0, 4))), md = E.day(new Date()).slice(5), today = L.filter(m => m.date.slice(5) === md), stars = L.filter(m => m.star), last = [...y].sort().pop();
  openPanel('explore', 'Explore', [h('section', {}, h('h3', { textContent: 'Journeys' }), h('div', { className: 'chips' }, stars.length > 1 && btn('Most important moments', () => show(stars, 'Important moments')), today.length && btn('On this day', () => show(today, 'On this day')), last && btn('Recap of ' + last, () => play(L.filter(m => m.date.startsWith(last)), 'the year ' + last)), L.length > 1 && btn('My whole life so far', () => play(L, 'a whole life so far')))),
    chips('people', 'People', 'Add names to a memory and the person appears here. MemoryVerse does not recognise faces.', 'With '), chips('event', 'Events', 'Events appear once memories are read or edited.', ''), chips('place', 'Places', 'Places appear once memories are read or edited.', '')]);
}
const from = { camera: 'from the camera', name: 'from the file name', file: 'file date, please check', chat: 'from the chat', ai: 'written by AI', you: 'written by you', sample: 'sample' };
async function openMemory(id) {
  const m = get(id); if (!m) return; const s = !!m.sample, src = m.src || {}, box = h('div', { id: 'media' });
  if (m.paint) { const c = h('canvas', { width: 960, height: 720 }); m.paint(c.getContext('2d'), 960, 720); box.append(c); }
  const F = {}, field = (k, t, v, type = 'input', extra = {}) => { F[k] = h(type, { id: 'f-' + k, value: v, disabled: s, ...extra }); F[k].dataset.was = v; return h('label', { className: 'f' }, h('span', {}, t, src[k] && h('i', { textContent: from[src[k]] })), F[k]); };
  const saveB = btn('Save changes', async () => {
    const p = { src: { ...src } }; for (const k in F) if (F[k].value !== F[k].dataset.was) { if (k === 'date' && !F[k].value) continue; p[k] = k === 'people' ? F[k].value.split(',').map(x => x.trim()).filter(Boolean) : F[k].value.trim(); p.src[k] = 'you'; }
    try { await E.update(id, p); saveB.textContent = 'Saved'; sig = ''; rebuild(); setTimeout(() => panel === 'memory' && openMemory(id), 700); } catch { saveB.textContent = 'Not saved. Try again'; }
  }, 'main');
  const star = btn(m.star ? 'Important' : 'Mark as important', async () => { if (s) { m.star = !m.star; } else await E.update(id, { star: !m.star }).catch(() => {}); sig = ''; rebuild(); openMemory(id); }, 'quiet', { 'aria-pressed': !!m.star });
  const del = btn('Delete', () => { if (del.dataset.sure) { del.disabled = true; E.remove(id).then(() => { closePanel(); rebuild(); }, () => { del.disabled = false; del.textContent = 'Could not delete. Try again'; }); } else { del.dataset.sure = 1; del.textContent = 'Delete for good?'; } });
  const ai = h('input', { type: 'checkbox', id: 'f-ai', checked: m.ai !== false, disabled: s, onchange: () => E.update(id, { ai: ai.checked }).catch(() => { ai.checked = !ai.checked; }) });
  const near = all().filter(x => x.id !== id).map(x => [x.people.filter(p => m.people.includes(p)).length + (m.event && x.event === m.event ? 3 : 0) + (m.place && x.place === m.place ? 2 : 0), x]).filter(x => x[0] > 1).sort((a, b) => b[0] - a[0]).slice(0, 6).map(x => x[1]);
  openPanel('memory', E.titleOf(m), [box, h('p', { className: 'note', textContent: nice(m.date) + (m.place ? ', ' + m.place : '') + (m.status === 'reading' ? '. Claude is reading this one.' : '') }), m.text && h('div', { className: 'text', textContent: m.text }),
    h('div', { className: 'row' }, star, btn('Fly there', () => { closePanel(); if (U.mode === 'world') U.leaveWorld(); U.flyTo(m.date.slice(0, 4)); }), !s && del),
    field('title', 'Title', m.title), field('summary', 'What it shows', m.summary, 'textarea', { rows: 3 }), h('div', { className: 'two' }, field('date', 'Date', m.date, 'input', { type: 'date' }), field('place', 'Place', m.place)), h('div', { className: 'two' }, field('people', 'People, with commas', m.people.join(', ')), field('event', 'Event', m.event)),
    s ? note('This is a sample memory. Yours can be edited here.') : [saveB, h('label', { className: 'sw' }, ai, 'Claude may read this memory')], near.length > 0 && h('section', {}, h('h3', { textContent: 'Connected memories' }), ...grid(near))]);
  const u = await E.original(m); if (!u) { if (m.kind === 'audio' && !s) box.replaceWith(note('This recording is stored on the device where you added it.')); else if (!m.paint) box.remove(); return; }
  if (m.kind === 'photo') box.append(h('img', { src: u, alt: m.summary || E.titleOf(m) })); else if (m.kind === 'video' || m.kind === 'audio') box.append(h(m.kind, { src: u, controls: true, playsInline: true })); else box.replaceWith(h('a', { href: u, target: '_blank', textContent: 'Open the original file', style: 'color:var(--hot)' }));
}
function showSync() {
  const s = E.sync, L = real(), c = k => L.filter(m => m.kind === k).length, un = E.unread().length, u = s.usage, used = u && (u.usedBytes ?? u.bytes ?? u.totalBytes ?? u.sizeBytes), size = L.reduce((a, m) => a + (m.size || 0), 0);
  openPanel('sync', 'Sync', [note('Choose your gallery again whenever you like. Files already here are recognised and skipped, so only new memories are added. A web page cannot watch your gallery by itself.'), h('div', { className: 'row' }, btn('Choose files', pick, 'main'), s.failed.length > 0 && btn('Try failed files again', E.retry)),
    h('dl', {}, ...[['Photos', c('photo')], ['Videos', c('video')], ['Recordings', c('audio')], ['Conversation months', c('chat')], ['Documents', c('document')], ['Waiting to be added', s.queue.length], ['Added this visit', s.added], ['Already here, skipped', s.dupes], ['Not yet read by Claude', un], ['Original files', (Number.isFinite(used) ? used : size) / 1048576 < .1 ? '0 MB' : ((Number.isFinite(used) ? used : size) / 1048576).toFixed(1) + ' MB']].flatMap(([a, b]) => [h('dt', { textContent: a }), h('dd', { textContent: b })])),
    un > 0 && E.caps.sample && btn(E.isReading() ? 'Pause reading' : 'Read new memories', () => E.isReading() ? E.pauseReading() : allowAI()), s.note && note(s.note, 'bad'), s.failed.length > 0 && h('section', {}, h('h3', { textContent: 'Could not be added' }), h('ul', {}, s.failed.map(f => h('li', {}, f.name + ': ' + f.why)))),
    h('section', {}, h('h3', { textContent: 'What you can add' }), note('Photos and videos up to 32 MB each, recordings, PDFs, text files, and WhatsApp chats exported without media as a .txt file. Word, Excel and direct Google Photos or iCloud links are not connected yet.'))]);
}
function showPrivacy() {
  const t = h('input', { type: 'checkbox', id: 'p-ai', checked: E.prefs.ai, disabled: !E.caps.sample, onchange: () => { E.prefs.ai = t.checked; E.savePrefs(); if (t.checked) E.readAll(); else E.pauseReading(); status(); } }), d = h('input', { type: 'checkbox', id: 'p-demo', checked: showDemo, onchange: () => { showDemo = demoAsked = d.checked; setView(null); rebuild(); if (U.mode !== 'universe') U.home(); } });
  openPanel('privacy', 'Privacy', [h('label', { className: 'sw' }, t, 'Claude reads new memories as they arrive'), note('Claude then sees a small copy of the picture or the text, and writes a title, summary, place and event. Turn it off for a single memory from its own page. When you press Ask, Claude sees the written details of memories you allow, not the files.'), h('label', { className: 'sw' }, d, 'Show the sample universe'),
    h('section', {}, h('h3', { textContent: 'What this app promises' }), h('ul', { className: 'note' }, ['Original files are stored exactly as you gave them.', 'Everything written by AI is marked as written by AI, and you can replace it.', 'Faces are never recognised. People appear only when you or a chat export names them.', 'Your list of memories is stored in your private space. Keep this page unshared: people you make editors of it could list the uploaded files.', 'Recordings stay on the device where you added them.', 'Deleting a memory also deletes its file.'].map(x => h('li', { textContent: x })))), E.sync.note && note(E.sync.note, 'bad')]);
}

/* ---------- ask ---------- */
let asking = null;
function showAnswer(live) { openPanel('ask', 'Companion', [...talk.map(t => h('section', { style: 'display:grid;gap:10px' }, h('p', { className: 'me', textContent: t.q }), h('p', { className: 'say', textContent: t.a }), t.items.length > 0 && [h('div', { className: 'row' }, btn('Step inside', () => step(t.items, 0, t.q), 'main'), btn('Play the story', () => play(t.items, t.q)), btn('Show in the universe', () => show(t.items, t.items.length + ' memories')), E.caps.tts && t.ai && btn('Listen', () => E.caps.tts.speak(t.a).catch(() => {}))), ...grid(t.items, 9)])), live && note('Looking through your memories')]); $('pbody').scrollTop = 1e6; }
$('ask').onsubmit = async e => {
  e.preventDefault(); const q = $('q').value.trim(); if (!q || asking) return; $('q').value = ''; $('q').blur(); const L = all(), hits = E.search(q, L);
  if (!E.caps.sample) { talk.push({ q, a: hits.length ? `${hits.length} ${hits.length === 1 ? 'memory matches' : 'memories match'}.` : 'Nothing matches those words. Try a name, a place, or a month and year.', items: hits.slice(0, 40) }); setView(null); return showAnswer(); }
  asking = new AbortController(); $('go').disabled = true; const live = { q, a: '', items: [] }; talk.push(live); showAnswer(true);
  try { const r = await E.ask(q, L, talk.slice(-5, -1).map(t => ({ q: t.q, a: t.a })), asking.signal); live.a = r.answer; live.items = r.items; live.ai = true; }
  catch (x) { live.a = (x?.code === 'not_granted' ? 'Claude was not given permission, so this is a plain search. ' : x?.code === 'rate_limited' ? 'Claude needs a few minutes’ rest, so this is a plain search. ' : 'Claude could not answer just now, so this is a plain search. ') + (hits.length ? `${hits.length} found.` : 'Nothing matched.'); live.items = hits.slice(0, 40); }
  asking = null; $('go').disabled = false; if (live.items.length) { U.mode === 'universe' && U.highlight(live.items.map(m => m.id)); } showAnswer();
};
let deb; $('q').oninput = () => { clearTimeout(deb); deb = setTimeout(() => { const q = $('q').value.trim(), hits = E.search(q, all()); if (U.mode === 'universe') setView(hits, hits.length ? (hits.length === 1 ? '1 match' : hits.length + ' matches') : ''); }, 180); window.claude?.hot?.snapshot?.(() => ({ q: $('q').value })); };
window.claude?.hot?.ready?.(d => { if (d?.q) $('q').value = d.q; });
let mic = false; $('mic').onclick = () => { const d = E.caps.dictation; if (mic) d.stop(); else d.start().catch(e => { if (e?.code === 'not_granted') $('mic').hidden = true; }); };
function wireMic() { const d = E.caps.dictation; if (!d || d === wireMic.d) return; wireMic.d = d; $('mic').hidden = false; d.onPartial(({ text }) => { $('q').value = text; }); d.onFinal(({ text }) => { $('q').value = text; d.stop(); setTimeout(() => $('ask').requestSubmit(), 200); }); d.onState(({ state }) => { mic = state === 'listening'; $('mic').textContent = mic ? 'Listening' : 'Speak'; }); }

/* ---------- adding and status ---------- */
const pick = () => $('files').click(); $('add').onclick = pick;
$('files').onchange = e => { take([...e.target.files]); e.target.value = ''; };
addEventListener('dragover', e => e.preventDefault()); addEventListener('drop', e => { e.preventDefault(); take([...e.dataTransfer.files]); });
function take(f) { if (!f.length) return; if (!started) return work('Your universe is still opening. Try again in a moment.'); E.add(f); if (showDemo) { showDemo = false; setView(null); U.home(); } if (panel !== 'sync') closePanel(); rebuild(); }
function allowAI() { E.prefs.ai = true; E.savePrefs(); E.readAll(); status(); }
function work(t, label, f) { $('work').hidden = !t; $('worktext').textContent = t || ''; $('work').style.paddingRight = label ? '' : '16px'; $('workbtn').hidden = !label; if (label) { $('workbtn').textContent = label; $('workbtn').onclick = f; } }
function status() {
  if (playing) return; const s = E.sync, n = E.unread().length;
  if (s.queue.length) work(`Adding ${s.queue.length} more ${s.queue.length === 1 ? 'file' : 'files'}`); else if (E.isReading()) work(`Claude is reading ${Math.max(1, s.toRead)} ${s.toRead > 1 ? 'memories' : 'memory'}`, 'Pause', E.pauseReading);
  else if (s.failed.length && !s.seen) work(`${s.failed.length} ${s.failed.length === 1 ? 'file was' : 'files were'} not added`, 'See why', () => { s.seen = true; showSync(); status(); });
  else if (n && E.caps.sample && !showDemo) work(`${n} new ${n === 1 ? 'memory' : 'memories'} to understand`, 'Let Claude read', allowAI); else work();
  if (panel === 'sync') showSync();
}
let q2; E.onChange((what, id) => { if (what === 'caps') wireMic(); if (id) U.refresh(id); clearTimeout(q2); q2 = setTimeout(() => { if (started) { if (real().length && showDemo && !demoAsked) showDemo = false; rebuild(); status(); } }, 60); });
let demoAsked = false;
$('back').onclick = back; function back() { if (panel) return closePanel(); if (playing) stopPlay(); if (U.mode === 'world') { U.leaveWorld(); if (U.mode === 'universe') viewText(); } else if (U.mode === 'planet') U.home(); else setView(null); }
addEventListener('keydown', e => { if (/INPUT|TEXTAREA/.test(e.target.tagName)) { if (e.key === 'Escape') e.target.blur(); return; } const k = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
  if (e.key === 'Escape') back(); else if (k && U.mode === 'world') U.next(k); else if (k) { const ys = [...$('years').children].map(b => b.textContent), i = ys.indexOf(U.focus), n = i < 0 ? (k > 0 ? 0 : ys.length - 1) : i + k; if (ys[n]) { setView(null); U.flyTo(ys[n]); } } else if (e.key === '+' || e.key === '=') U.zoomBy(.85); else if (e.key === '-') U.zoomBy(1.18); });

nav(); rebuild(); $('sub').textContent = 'Opening your universe';
E.start(has => { if (started) return; started = true; showDemo = !has; demoAsked = false; sig = ''; rebuild(); if (U.mode === 'universe') U.home(true); const y = ls.get('mv-year'); if (has && y && [...$('years').children].some(b => b.textContent === y)) U.flyTo(y); if (E.sync.note && !has) work(E.sync.note); });
if (!window.claude) window.mv = { U, E }; // local testing only
