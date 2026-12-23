// Face matching that runs on this device. It never knows who anyone is: it only says "this face looks like
// the one you called Asha". Names come from the owner. Nothing here is sent to Claude or any other service.
let api = null, loading = null;
const add = u => new Promise((ok, no) => { const s = document.createElement('script'); s.src = u; s.onload = ok; s.onerror = () => no(Error('The face reader could not load.')); document.head.append(s); });
export function ready(tell = () => {}) {
  return loading ||= (async () => {
    tell(0); if (!window.faceapi) await add('https://cdn.jsdelivr.net/npm/@vladmandic/face-api@1.7.15/dist/face-api.js'); const F = window.faceapi; await F.tf.ready(); let n = 0;
    for (const [file, net] of [['find', F.nets.ssdMobilenetv1], ['shape', F.nets.faceLandmark68Net], ['match', F.nets.faceRecognitionNet]]) {
      const r = await fetch(new URL(`faces-${file}.json`, import.meta.url)); if (!r.ok) throw Error('The face reader could not load.'); const j = await r.json(), bin = Uint8Array.from(atob(j.data), c => c.charCodeAt(0));
      net.loadFromWeightMap(F.tf.io.decodeWeights(bin.buffer, j.manifest)); tell(++n / 3);
    } api = F; return F;
  })().catch(e => { loading = null; throw e; });
}
const pack = d => { const a = new Int8Array(128); for (let i = 0; i < 128; i++) a[i] = Math.max(-127, Math.min(127, Math.round(d[i] * 200))); return btoa(String.fromCharCode(...new Uint8Array(a.buffer))); };
const seen = new Map();
const open = f => { let v = seen.get(f); if (!v) { const a = new Int8Array(Uint8Array.from(atob(f), c => c.charCodeAt(0)).buffer); v = Float32Array.from(a, x => x / 200); if (seen.size > 8000) seen.clear(); seen.set(f, v); } return v; };
const gap = (a, b) => { let s = 0; for (let i = 0; i < 128; i++) { const d = a[i] - b[i]; s += d * d; } return Math.sqrt(s); };
/** canvas -> [{b: box as fractions, f: signature, c: small crop, s: certainty}] */
export async function detect(canvas) {
  await ready(); const W = canvas.width, H = canvas.height, r = await api.detectAllFaces(canvas, new api.SsdMobilenetv1Options({ minConfidence: .5, maxResults: 40 })).withFaceLandmarks().withFaceDescriptors(), out = [];
  for (const x of r) {
    const { x: l, y: t, width: w, height: h } = x.detection.box; if (Math.min(w, h) < 26) continue; // too small to tell people apart
    const c = document.createElement('canvas'), k = Math.max(w, h) * 1.5; c.width = c.height = 72; c.getContext('2d').drawImage(canvas, l + w / 2 - k / 2, t + h / 2 - k / 2, k, k, 0, 0, 72, 72);
    out.push({ b: [l / W, t / H, w / W, h / H].map(v => +v.toFixed(3)), f: pack(x.descriptor), c: c.toDataURL('image/jpeg', .72), s: +x.detection.score.toFixed(2) });
  } return out.sort((a, b) => b.b[2] * b.b[3] - a.b[2] * a.b[3]).slice(0, 20);
}
export const alike = (a, b) => gap(open(a), open(b));
/** people: Map(name -> signatures the owner confirmed). Sure enough to name, worth asking, or neither. */
export function match(f, people, no = []) {
  const v = open(f), L = []; for (const [name, S] of people) if (!no.includes(name)) { const d = S.map(s => gap(v, open(s))).sort((x, y) => x - y).slice(0, 3); L.push([d.reduce((x, y) => x + y, 0) / d.length * .5 + d[0] * .5, name]); }
  L.sort((a, b) => a[0] - b[0]); if (!L.length || L[0][0] > .53) return null; const clear = L.length < 2 || L[1][0] - L[0][0] > .06; return { name: L[0][1], d: L[0][0], sure: L[0][0] < .39 && clear };
}
/** Puts pictures of the same unknown person together. */
export function cluster(list) {
  const G = []; for (const x of list) { const v = open(x.f); let best = null, bd = .42; for (const g of G) { if (g.all.some(y => y.id === x.id)) continue; // one person is in a picture once
      const d = gap(v, g.mid); if (d < bd) { bd = d; best = g; } } if (best) { const n = best.all.push(x); for (let i = 0; i < 128; i++) best.mid[i] += (v[i] - best.mid[i]) / n; } else G.push({ mid: Float32Array.from(v), all: [x] }); }
  return G.map(g => g.all).sort((a, b) => b.length - a.length);
}
