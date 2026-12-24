// Speaks with the voices already on the phone or computer. No voice company, no key, no cost.
export const LANGS = [['en-IN', 'English', 'English', 'Hello. Shall we visit one of your memories?'], ['te-IN', 'తెలుగు', 'Telugu', 'నమస్తే. మీ జ్ఞాపకాల్లోకి ఒకసారి వెళ్దామా?'], ['hi-IN', 'हिन्दी', 'Hindi', 'नमस्ते। चलिए, आपकी यादों की सैर करते हैं?'], ['ta-IN', 'தமிழ்', 'Tamil', 'வணக்கம். உங்கள் நினைவுகளைப் பார்க்கலாமா?'], ['kn-IN', 'ಕನ್ನಡ', 'Kannada', 'ನಮಸ್ಕಾರ. ನಿಮ್ಮ ನೆನಪುಗಳನ್ನು ನೋಡೋಣವೇ?'], ['ml-IN', 'മലയാളം', 'Malayalam', 'നമസ്കാരം. നിങ്ങളുടെ ഓർമ്മകൾ കാണാമോ?'], ['mr-IN', 'मराठी', 'Marathi', 'नमस्कार. तुमच्या आठवणी पाहूया का?'], ['bn-IN', 'বাংলা', 'Bengali', 'নমস্কার। চলুন, আপনার স্মৃতিগুলো দেখি?'], ['gu-IN', 'ગુજરાતી', 'Gujarati', 'નમસ્તે. ચાલો, તમારી યાદો જોઈએ?'], ['pa-IN', 'ਪੰਜਾਬੀ', 'Punjabi', 'ਸਤ ਸ੍ਰੀ ਅਕਾਲ। ਚਲੋ, ਤੁਹਾਡੀਆਂ ਯਾਦਾਂ ਵੇਖੀਏ?'], ['or-IN', 'ଓଡ଼ିଆ', 'Odia', 'ନମସ୍କାର। ଆପଣଙ୍କ ସ୍ମୃତି ଦେଖିବା କି?']];
const synth = window.speechSynthesis, SCRIPT = [[/[\u0C00-\u0C7F]/, 'te-IN'], [/[\u0B80-\u0BFF]/, 'ta-IN'], [/[\u0C80-\u0CFF]/, 'kn-IN'], [/[\u0D00-\u0D7F]/, 'ml-IN'], [/[\u0980-\u09FF]/, 'bn-IN'], [/[\u0A80-\u0AFF]/, 'gu-IN'], [/[\u0A00-\u0A7F]/, 'pa-IN'], [/[\u0B00-\u0B7F]/, 'or-IN']];
/** A Telugu voice cannot read English letters well, and the reverse, so the script of the words decides. */
export const langOf = (t, chosen) => { const s = SCRIPT.find(([r]) => r.test(t)); return s ? s[1] : /[\u0900-\u097F]/.test(t) ? (chosen === 'mr-IN' ? chosen : 'hi-IN') : 'en-IN'; };
const key = l => 'mv-voice-' + l.slice(0, 2), get = k => { try { return localStorage.getItem(k); } catch { return null; } };
export const setVoice = (l, uri) => { try { localStorage.setItem(key(l), uri); } catch {} };
const score = v => (v.localService ? 100 : 0) + (/premium/i.test(v.name + v.voiceURI) ? 40 : 0) + (/enhanced|natural|neural/i.test(v.name + v.voiceURI) ? 30 : 0) + (/siri/i.test(v.name + v.voiceURI) ? 20 : 0) - (/compact|eloquence|espeak/i.test(v.name + v.voiceURI) ? 10 : 0) + (/[-_]IN$/i.test(v.lang) ? 5 : 0) + (v.default ? 1 : 0);
/** Voices for a language, best first. */
export const voices = l => (synth?.getVoices() || []).filter(v => v.lang.slice(0, 2).toLowerCase() === l.slice(0, 2) && !/^(albert|bad news|bahh|bells|boing|bubbles|cellos|good news|jester|organ|superstar|trinoids|whisper|wobble|zarvox)/i.test(v.name)).sort((a, b) => score(b) - score(a));
/** A voice that sends words to the internet is used only when the person picked it. */
export const voiceFor = l => { const V = voices(l), want = get(key(l)); return V.find(v => v.voiceURI === want) || V.find(v => v.localService) || null; };
export const onVoices = f => synth?.addEventListener?.('voiceschanged', f);
/** Phones allow speech only after a tap. Call this inside the tap, before any waiting. */
export function wake() { if (!synth || wake.done) return; wake.done = true; const u = new SpeechSynthesisUtterance(' '); u.volume = 0; synth.speak(u); }
let run = 0, keep = null, end = null;
export function stop() { run++; synth?.cancel(); end?.(); end = null; }
/** Resolves true when everything was spoken, false when stopped. Rejects when this device cannot speak it. */
export async function speak(text, chosen, rate = 1, as = {}) { // as: {pitch, cast} gives game characters voices of their own
  const l = langOf(text, chosen); let v = voiceFor(l); if (v && as.cast) { const L = voices(l).filter(x => x.localService); v = L[as.cast % L.length] || v; } if (!v) throw { code: 'no_voice', lang: l }; stop(); const me = run;
  const parts = (text.match(/[^.!?।\n]+[.!?।]*\s*/g) || [text]).flatMap(s => s.length > 180 ? s.match(/.{1,180}(\s|$)|.{1,180}/g) : [s]).filter(s => s.trim()); // long lines are cut off by some browsers
  for (const p of parts) {
    if (me !== run) return false;
    await new Promise((ok, no) => { const u = keep = new SpeechSynthesisUtterance(p.trim()); u.voice = v; u.lang = v.lang; u.rate = rate; u.pitch = as.pitch || 1; let began = false; const t = setTimeout(() => { if (!began) { synth.cancel(); no({ code: 'silent' }); } }, 5000), cap = setTimeout(() => { synth.cancel(); ok(); }, 12000 + p.length * 220 / rate), done = f => x => { clearTimeout(t); clearTimeout(cap); f(x); };
      end = done(ok); u.onstart = () => { began = true; }; u.onend = done(ok); u.onerror = e => /interrupted|canceled/.test(e.error) ? done(ok)() : done(no)({ code: e.error }); if (synth.paused) synth.resume(); synth.speak(u); });
  } return me === run;
}
