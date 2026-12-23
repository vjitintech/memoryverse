// Memory capsule: carries memories from one MemoryVerse to another as a single file.
// It is a plain ZIP (memoryverse.json + originals), optionally locked with a passcode (AES-GCM).
const T = (() => { const t = new Uint32Array(256); for (let i = 0; i < 256; i++) { let c = i; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ c >>> 1 : c >>> 1; t[i] = c >>> 0; } return t; })();
const crc = b => { let c = ~0; for (let i = 0; i < b.length; i++) c = T[(c ^ b[i]) & 255] ^ c >>> 8; return ~c >>> 0; };
const enc = s => new TextEncoder().encode(s);

export async function zip(entries) { // [{name, blob}]
  const parts = [], dir = []; let at = 0;
  for (const { name, blob } of entries) {
    const n = enc(name), k = crc(new Uint8Array(await blob.arrayBuffer())), h = new DataView(new ArrayBuffer(30));
    h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x800, true); h.setUint32(10, 0x210000, true); h.setUint32(14, k, true); h.setUint32(18, blob.size, true); h.setUint32(22, blob.size, true); h.setUint16(26, n.length, true);
    const d = new DataView(new ArrayBuffer(46)); d.setUint32(0, 0x02014b50, true); d.setUint16(4, 20, true); d.setUint16(6, 20, true); d.setUint16(8, 0x800, true); d.setUint32(12, 0x210000, true); d.setUint32(16, k, true); d.setUint32(20, blob.size, true); d.setUint32(24, blob.size, true); d.setUint16(28, n.length, true); d.setUint32(42, at, true);
    parts.push(h.buffer, n, blob); dir.push(d.buffer, n); at += 30 + n.length + blob.size;
  }
  const size = dir.reduce((s, x) => s + x.byteLength, 0), e = new DataView(new ArrayBuffer(22)); e.setUint32(0, 0x06054b50, true); e.setUint16(8, entries.length, true); e.setUint16(10, entries.length, true); e.setUint32(12, size, true); e.setUint32(16, at, true);
  return new Blob([...parts, ...dir, e.buffer], { type: 'application/zip' });
}
export async function unzip(file) {
  const bad = () => Error('This file is damaged or is not a memory capsule.'), tail = new DataView(await file.slice(Math.max(0, file.size - 66000)).arrayBuffer()); let i = tail.byteLength - 22;
  while (i >= 0 && tail.getUint32(i, true) !== 0x06054b50) i--; if (i < 0) throw bad();
  const n = tail.getUint16(i + 10, true), size = tail.getUint32(i + 12, true), at = tail.getUint32(i + 16, true), d = new DataView(await file.slice(at, at + size).arrayBuffer()), out = new Map(); let p = 0;
  for (let k = 0; k < n; k++) {
    if (p + 46 > d.byteLength || d.getUint32(p, true) !== 0x02014b50) throw bad();
    const method = d.getUint16(p + 10, true), len = d.getUint32(p + 20, true), nl = d.getUint16(p + 28, true), xl = d.getUint16(p + 30, true), cl = d.getUint16(p + 32, true), off = d.getUint32(p + 42, true), name = new TextDecoder().decode(new Uint8Array(d.buffer, p + 46, nl)), l = new DataView(await file.slice(off, off + 30).arrayBuffer()), start = off + 30 + l.getUint16(26, true) + l.getUint16(28, true);
    let b = file.slice(start, start + len); if (method === 8) b = await new Response(b.stream().pipeThrough(new DecompressionStream('deflate-raw'))).blob(); else if (method) throw bad(); out.set(name, b); p += 46 + nl + xl + cl;
  } return out;
}
const key = async (code, salt) => crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: 600000, hash: 'SHA-256' }, await crypto.subtle.importKey('raw', enc(code.normalize('NFKC')), 'PBKDF2', false, ['deriveKey']), { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
const b64 = u => btoa(String.fromCharCode(...u)), un = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));

export async function seal(manifest, files, code) {
  const inner = await zip([{ name: 'memoryverse.json', blob: new Blob([JSON.stringify(manifest)]) }, ...files]); if (!code) return inner;
  const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12)), data = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await key(code, salt), await inner.arrayBuffer());
  return zip([{ name: 'memoryverse.json', blob: new Blob([JSON.stringify({ app: 'memoryverse', v: 1, locked: true, salt: b64(salt), iv: b64(iv) })]) }, { name: 'locked.bin', blob: new Blob([data]) }]);
}
/** -> {manifest, files} or {locked:true} when a passcode is needed */
export async function open(file, code) {
  let files = await unzip(file), m; const read = async () => { try { m = JSON.parse(await files.get('memoryverse.json').text()); } catch { m = null; } if (m?.app !== 'memoryverse') throw Error('This ZIP did not come from MemoryVerse. Unzip it and add the files inside.'); if (m.v > 1) throw Error('This capsule was made by a newer MemoryVerse. Update this one first.'); };
  await read(); if (!m.locked) return { manifest: m, files }; if (!code) return { locked: true };
  let plain; try { plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: un(m.iv) }, await key(code, un(m.salt)), await files.get('locked.bin').arrayBuffer()); } catch { throw Error('That passcode does not open this capsule.'); }
  files = await unzip(new Blob([plain])); await read(); return { manifest: m, files };
}
