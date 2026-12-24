// Dialogue. {year}, {name}, {other}, {n} are filled in. t = Tinker, f = the Fade, h = a hero, o = another hero.
export const LINES = {
  wake: ['t', 'Heroes, wake up! The planet of {year} is losing its colours.', 'హీరోలూ, లేవండి! {year} గ్రహం తన రంగులు కోల్పోతోంది.', 'हीरो, उठो! {year} का ग्रह अपने रंग खो रहा है।'],
  fade1: ['f', 'Forget. Nobody tells their stories any more.', 'మర్చిపోండి. వాళ్ళ కథలు ఇక ఎవరూ చెప్పడం లేదు.', 'भूल जाओ। अब उनकी कहानियाँ कोई नहीं सुनाता।'],
  vow: ['h', 'We remember. And we are not leaving.', 'మాకు గుర్తుంది. మేము ఇక్కడి నుంచి వెళ్ళం.', 'हमें याद है। और हम यहाँ से नहीं जाएँगे।'],
  tinker: ['t', 'I am Tinker. My ship is in pieces, and so are my jokes. Find my memory crystals!', 'నా పేరు టింకర్. నా ఓడ ముక్కలైంది, నా జోకులూ అంతే. నా జ్ఞాపక స్ఫటికాలు వెతకండి!', 'मैं टिंकर हूँ। मेरा जहाज़ टूट गया है, और मेरे चुटकुले भी। मेरे यादों के क्रिस्टल ढूँढो!'],
  hunt: ['t', 'Look around. The crystals glow brighter when you are close.', 'చుట్టూ చూడండి. దగ్గరికి వెళ్తే స్ఫటికాలు ఇంకా మెరుస్తాయి.', 'चारों ओर देखो। पास जाने पर क्रिस्टल और चमकते हैं।'],
  huntwin: ['t', 'You found them! My engine is humming your family song.', 'దొరికాయి! నా ఇంజిన్ మీ ఇంటి పాట పాడుతోంది.', 'मिल गए! मेरा इंजन तुम्हारे घर का गाना गुनगुना रहा है।'],
  battle: ['t', 'Viruses! Strike when the ring turns gold. Remembering makes you stronger.', 'వైరస్‌లు! వలయం బంగారు రంగులోకి మారగానే కొట్టండి. గుర్తు చేసుకుంటే మీ బలం పెరుగుతుంది.', 'वायरस! घेरा सुनहरा होते ही वार करो। याद करने से ताक़त बढ़ती है।'],
  ready: ['h', 'I am {name}. Stay behind me!', 'నేను {name}. నా వెనకే ఉండండి!', 'मैं हूँ {name}। मेरे पीछे रहो!'],
  right: ['o', 'Yes! That is exactly how it was.', 'అవును! సరిగ్గా అలాగే జరిగింది.', 'हाँ! बिल्कुल ऐसा ही था।'],
  wrong: ['h', 'Oh no. We should look at that photo again.', 'అయ్యో. ఆ ఫోటో మళ్ళీ ఒకసారి చూడాలి.', 'अरे नहीं। वह फ़ोटो फिर से देखनी होगी।'],
  hurt: ['h', 'That hurt. But I am still standing!', 'నొప్పిగా ఉంది. కానీ నేను ఇంకా నిలబడే ఉన్నాను!', 'दर्द हुआ। पर मैं अब भी खड़ा हूँ!'],
  combo: ['h', '{other}, together! For our family!', '{other}, ఇద్దరం కలిసి! మన కుటుంబం కోసం!', '{other}, साथ में! हमारे परिवार के लिए!'],
  battlewin: ['t', 'The colours are coming back! Look at that sky.', 'రంగులు తిరిగి వస్తున్నాయి! ఆ ఆకాశం చూడండి.', 'रंग लौट रहे हैं! उस आसमान को देखो।'],
  run: ['t', 'The ground is breaking! Run! Left, right, jump!', 'నేల బద్దలవుతోంది! పరిగెత్తండి! ఎడమ, కుడి, దూకండి!', 'ज़मीन टूट रही है! भागो! बाएँ, दाएँ, कूदो!'],
  runwin: ['h', 'We made it. Nobody gets left behind.', 'బయటపడ్డాం. ఎవరినీ వెనక వదిలేయం.', 'हम बच गए। कोई पीछे नहीं छूटेगा।'],
  board: ['t', 'The Living Board is rolling. Nobody knows what comes next!', 'ప్రాణమున్న ఆట పలక తిరుగుతోంది. తర్వాత ఏం వస్తుందో ఎవరికీ తెలియదు!', 'ज़िंदा बोर्ड घूम रहा है। आगे क्या होगा, कोई नहीं जानता!'],
  meteor: ['t', 'Fire from the sky! Tap the meteors before they land!', 'ఆకాశం నుంచి నిప్పు! ఉల్కలు పడేలోపే వాటిని తాకండి!', 'आसमान से आग! उल्का गिरने से पहले उन्हें छुओ!'],
  float: ['o', 'Whoa! Gravity is gone. I am flying!', 'అమ్మో! గురుత్వాకర్షణ పోయింది. నేను ఎగురుతున్నా!', 'अरे वाह! गुरुत्वाकर्षण चला गया। मैं उड़ रहा हूँ!'],
  heal: ['t', 'Warm rain. Somebody, somewhere, is thinking of you.', 'వెచ్చని వాన. ఎక్కడో ఎవరో మిమ్మల్ని తలుచుకుంటున్నారు.', 'गुनगुनी बारिश। कहीं कोई तुम्हें याद कर रहा है।'],
  surge: ['h', 'I feel stronger. Every hit counts twice!', 'నా బలం పెరిగింది. ప్రతి దెబ్బ రెండింతలు!', 'मेरी ताक़त बढ़ गई। हर वार दोगुना!'],
  twin: ['o', 'Is that me? From a parallel universe? Welcome!', 'అది నేనేనా? సమాంతర విశ్వం నుంచా? రండి!', 'क्या वह मैं हूँ? दूसरे ब्रह्मांड से? स्वागत है!'],
  boss1: ['f', 'I was loved once. Then everybody forgot my name.', 'ఒకప్పుడు నన్ను కూడా ప్రేమించారు. తర్వాత అందరూ నా పేరు మర్చిపోయారు.', 'कभी मुझे भी प्यार मिला था। फिर सब मेरा नाम भूल गए।'],
  boss2: ['h', 'Then we will not stop until we remember you.', 'అయితే నువ్వు గుర్తొచ్చే వరకు మేము ఆగం.', 'तो जब तक तुम याद न आओ, हम नहीं रुकेंगे।'],
  name: ['f', 'Who is this? If you truly remember, say it.', 'ఇది ఎవరు? నిజంగా గుర్తుంటే చెప్పండి.', 'यह कौन है? सच में याद है, तो बोलो।'],
  freed: ['f', 'You remembered. I can see the light again. Thank you.', 'మీకు గుర్తుంది. నాకు మళ్ళీ వెలుగు కనిపిస్తోంది. ధన్యవాదాలు.', 'तुम्हें याद है। मुझे फिर से रोशनी दिख रही है। धन्यवाद।'],
  tears: ['o', 'It was never a monster. It was only lonely.', 'అది రాక్షసుడు కాదు. ఒంటరిగా ఉంది, అంతే.', 'वह राक्षस नहीं था। बस अकेला था।'],
  feast: ['t', 'The planet of {year} is saved! Tonight we feast, we sing, we dance!', '{year} గ్రహం బతికింది! ఈ రాత్రి విందు, పాట, ఆట!', '{year} का ग्रह बच गया! आज दावत होगी, गाना होगा, नाचना होगा!'],
  lose: ['t', 'The Fade is strong today. But families always try again.', 'ఈ రోజు చీకటి బలంగా ఉంది. కానీ కుటుంబాలు మళ్ళీ ప్రయత్నిస్తాయి.', 'आज अँधेरा ताक़तवर है। पर परिवार फिर कोशिश करते हैं।'],
  next: ['t', 'Level {n}. Another world is calling us.', 'స్థాయి {n}. ఇంకో లోకం మనల్ని పిలుస్తోంది.', 'स्तर {n}। एक और दुनिया हमें बुला रही है।'],
};
const COL = { 'en-IN': 1, 'te-IN': 2, 'hi-IN': 3 };
let extra = {};
export const ready = l => !!(COL[l] || extra[l]);
/** Other languages are translated once by Claude and kept on the device. */
export async function translate(l, langName, sample) {
  if (ready(l) || !sample) return; try { extra[l] = JSON.parse(localStorage.getItem('mv-lines-' + l) || 'null') || undefined; } catch {} if (extra[l]) return;
  const r = await sample.json(`Translate these spoken lines from a family adventure game into everyday spoken ${langName}, in ${langName} script. Keep {year}, {name}, {other} and {n} unchanged. Short, warm, easy for a child. Return only a JSON object with the same keys.\n${JSON.stringify(Object.fromEntries(Object.entries(LINES).map(([k, v]) => [k, v[1]])))}`, { modelTier: 'default' });
  if (Object.keys(LINES).every(k => typeof r?.[k] === 'string')) { extra[l] = r; try { localStorage.setItem('mv-lines-' + l, JSON.stringify(r)); } catch {} }
}
export const line = (k, l, v = {}) => { const L = LINES[k], s = extra[l]?.[k] || L[COL[l] || 1] || L[1]; return { who: L[0], text: s.replace(/\{(\w+)\}/g, (_, x) => v[x] ?? '') }; };
