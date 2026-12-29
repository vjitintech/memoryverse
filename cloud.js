// Where a person's chosen memories are kept. Every provider answers the same small set of calls, so a new partner is one more function here
// and nothing else in the app changes.
//   docs(cb, fail)  tells cb about every saved memory, now and whenever they change
//   setDoc(id, doc) delDoc(id)
//   put(blob, key)  stores a file and returns the reference to remember; get(ref) gives the file back; del(ref) erases it; url(ref) shows it if it can be shown directly
//   usage()         { bytes, max } or null
const PART = 20 * 1048576, DIRECT = /^(image\/(png|jpeg|gif|webp)|video\/(mp4|webm)|application\/pdf|text\/(csv|markdown|plain))$/;
/** Early access is free. Plans are shown here when they start; nothing in the app charges anybody. */
export const PLAN = { name: 'Early access', price: 'Free' };
const b64 = b => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result.slice(r.result.indexOf(',') + 1)); r.onerror = () => no(r.error); r.readAsDataURL(b); });
const unb64 = s => fetch ? Uint8Array.from(atob(s), c => c.charCodeAt(0)) : null;

/* ---------- the cloud that comes with MemoryVerse inside Claude ---------- */
export function claudeCloud(db, assets, uid) {
  const col = db.collection('data/users/' + uid), one = async (b, type) => { for (let i = 0; ; i++) try { return (await assets.upload(b, type ? { type } : undefined)).id; } catch (e) { if (i || e?.code !== 'store_unavailable') throw Error({ quota_or_state: 'The cloud is full. Free some space first.', too_large: 'This file is too large for this cloud.', rate_limited: 'The cloud is busy. Try again in a minute.' }[e?.code] || e?.message || 'The cloud did not take it.'); await new Promise(r => setTimeout(r, 1500)); } };
  return { id: 'claude', name: 'MemoryVerse cloud', live: true,
    docs: (cb, fail) => col.onSnapshot(s => cb(s.docs.map(x => ({ ...x.data(), id: x.id })), !s.metadata?.fromCache), fail),
    setDoc: (id, d) => col.doc(id).set(d), delDoc: id => col.doc(id).delete(),
    /** Pictures, films, PDFs and text go as they are. Anything else, or anything big, is carried in numbered JSON parts. */
    async put(b, key, tell) { const type = (b.type || '').split(';')[0]; if (DIRECT.test(type) && b.size <= 32 * 1048576) return { a: await one(b, type) }; const n = Math.ceil(b.size / PART), p = []; try { for (let i = 0; i < n; i++) { p.push(await one(new Blob([JSON.stringify({ part: i, of: n, type: b.type, data: await b64(b.slice(i * PART, (i + 1) * PART)) })], { type: 'application/json' }), 'application/json')); tell?.((i + 1) / n); } } catch (e) { for (const x of p) await assets.delete(x).catch(() => {}); throw e; } return { p, type: b.type }; },
    async get(r) { if (r.a) { const x = await fetch('/_blob/' + r.a); if (!x.ok) throw Error('The cloud copy could not be read.'); return x.blob(); } const out = []; for (const id of r.p) { const x = await fetch('/_blob/' + id); if (!x.ok) throw Error('Part of the cloud copy is missing.'); out.push(unb64((await x.json()).data)); } return new Blob(out, { type: r.type }); },
    del: r => Promise.all((r.a ? [r.a] : r.p || []).map(x => assets.delete(x))), url: r => r.a ? '/_blob/' + r.a : null,
    async usage() { const u = (await assets.list()).usage; return { bytes: u.bytes, max: u.maxBytes }; } };
}

/* ---------- a person's own storage: anything that speaks S3 (Cloudflare R2, Backblaze B2, Wasabi, MinIO, Amazon S3 and others) ---------- */
const te = new TextEncoder(), hx = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join(''), sha = async d => hx(await crypto.subtle.digest('SHA-256', typeof d === 'string' ? te.encode(d) : d));
const mac = async (k, s) => crypto.subtle.sign('HMAC', await crypto.subtle.importKey('raw', typeof k === 'string' ? te.encode(k) : k, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']), te.encode(s)), esc = s => encodeURIComponent(s).replace(/[!'()*]/g, c => '%' + c.charCodeAt(0).toString(16).toUpperCase());
export function ownCloud({ endpoint, region = 'auto', bucket, key, secret }) {
  const root = new URL(endpoint); if (root.protocol !== 'https:' && !/^(localhost|127\.0\.0\.1)$/.test(root.hostname)) throw Error('Use an address that starts with https://'); const pre = 'memoryverse/', rg = region || 'auto';
  async function call(method, path, { body, query = {}, type } = {}) {
    const d = new Date().toISOString().replace(/[-:]|\.\d+/g, ''), day = d.slice(0, 8), url = `${root.pathname.replace(/\/$/, '')}/${esc(bucket)}${path ? '/' + path.split('/').map(esc).join('/') : ''}`, q = Object.keys(query).sort().map(k => esc(k) + '=' + esc(query[k])).join('&');
    const H = { host: root.host, 'x-amz-content-sha256': 'UNSIGNED-PAYLOAD', 'x-amz-date': d }, names = Object.keys(H).sort(), signed = names.join(';'), scope = `${day}/${rg}/s3/aws4_request`, req = [method, url, q, ...names.map(n => n + ':' + H[n]), '', signed, 'UNSIGNED-PAYLOAD'].join('\n');
    let k = 'AWS4' + secret; for (const s of [day, rg, 's3', 'aws4_request']) k = await mac(k, s); const sig = hx(await mac(k, ['AWS4-HMAC-SHA256', d, scope, await sha(req)].join('\n')));
    let r; try { r = await fetch(root.origin + url + (q ? '?' + q : ''), { method, body, headers: { 'x-amz-content-sha256': 'UNSIGNED-PAYLOAD', 'x-amz-date': d, ...(type ? { 'content-type': type } : {}), authorization: `AWS4-HMAC-SHA256 Credential=${key}/${scope}, SignedHeaders=${signed}, Signature=${sig}` } }); } catch { throw Error('Your storage did not answer. Check the address, and that it allows this website (CORS).'); }
    if (!r.ok) throw Error(r.status === 403 ? 'Your storage refused the key.' : r.status === 404 ? 'That was not found in your storage. Check the bucket name.' : 'Your storage answered with error ' + r.status + '.'); return r;
  }
  const list = async p => { const out = []; let t = ''; do { const x = new DOMParser().parseFromString(await (await call('GET', '', { query: { 'list-type': '2', prefix: pre + p, ...(t ? { 'continuation-token': t } : {}) } })).text(), 'text/xml'); out.push(...[...x.getElementsByTagName('Contents')].map(c => ({ key: c.getElementsByTagName('Key')[0].textContent, size: +c.getElementsByTagName('Size')[0].textContent }))); t = x.getElementsByTagName('NextContinuationToken')[0]?.textContent || ''; } while (t); return out; };
  const read = async () => { const L = await list('docs/'), out = []; for (let i = 0; i < L.length; i += 12) out.push(...await Promise.all(L.slice(i, i + 12).map(async o => { try { return await (await call('GET', o.key)).json(); } catch { return null; } }))); return out.filter(m => m && /^[\w:-]{1,80}$/.test(m.id || '') && /^\d{4}-\d\d-\d\d$/.test(m.date || '')); };
  return { id: 'own', name: 'My own storage', live: false, async test() { await list('docs/'); }, async docs(cb, fail) { try { cb(await read(), true); } catch (e) { fail?.(e); } },
    setDoc: (id, d) => call('PUT', `${pre}docs/${id}.json`, { body: JSON.stringify({ ...d, id }), type: 'application/json' }), delDoc: id => call('DELETE', `${pre}docs/${id}.json`),
    async put(b, k) { await call('PUT', pre + 'files/' + k, { body: b, type: b.type || 'application/octet-stream' }); return { k, type: b.type }; }, async get(r) { const b = await (await call('GET', pre + 'files/' + r.k)).blob(); return new Blob([b], { type: r.type || b.type }); }, del: r => call('DELETE', pre + 'files/' + r.k), url: () => null,
    async usage() { return { bytes: (await list('')).reduce((a, o) => a + o.size, 0), max: 0 }; } };
}
