// posts/*.html 안의 data-photo="검색어" 자리에 Unsplash 사진을 채워 넣는다.
// GitHub Actions에서 UNSPLASH_KEY 시크릿으로 실행된다. 키가 없으면 아무것도 하지 않는다.
// 검색 결과가 없으면 검색어를 줄여 다시 찾고, 그래도 없으면 섹션 기본 검색어로 찾는다.
// 사용량 한도(시간당 50회)에 걸리면 남은 자리는 그대로 두고 다음 배포 때 이어서 채운다.
const fs = require('fs');
const path = require('path');

const KEY = process.env.UNSPLASH_KEY;
if (!KEY) { console.log('UNSPLASH_KEY 없음 — 사진 삽입 건너뜀'); process.exit(0); }

const UTM = 'utm_source=fieldnote&utm_medium=referral';
const postsDir = path.join(__dirname, '..', 'posts');
const postsJsonPath = path.join(__dirname, '..', 'posts.json');
const postsJson = JSON.parse(fs.readFileSync(postsJsonPath, 'utf8'));
const esc = s => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
const SECTION_QUERY = { license: 'study desk notes', safety: 'construction worker safety', case: 'industrial warning sign',
  tools: 'workshop tools', trend: 'factory automation', life: 'worker break', guide: 'exam study textbook' };

class RateLimit extends Error {}
const cache = new Map();
async function fetchResults(query) {
  if (cache.has(query)) return cache.get(query);
  const r = await fetch(`https://api.unsplash.com/search/photos?query=${encodeURIComponent(query)}&per_page=30&orientation=landscape&content_filter=high`,
    { headers: { Authorization: `Client-ID ${KEY}`, 'Accept-Version': 'v1' } });
  if (r.status === 403 || r.status === 429) throw new RateLimit(`Unsplash ${r.status}`);
  if (!r.ok) throw new Error(`Unsplash ${r.status} (${query})`);
  const results = (await r.json()).results || [];
  cache.set(query, results);
  return results;
}

// used: 같은 글 안에서 이미 쓴 사진 id (중복 방지)
// 검색어를 줄여 가며 아무 사진이나 받지 않는다. 사진 설명·태그에 핵심 단어가 들어 있는 것만 고르고,
// 없으면 섹션 기본 검색어의 사진을 쓴다. (전에는 "foam earplugs"가 "foam"으로 줄어 거품 사진이 걸렸다)
const STOP = new Set(['worker', 'workers', 'factory', 'industrial', 'site', 'hand', 'hands', 'close', 'up', 'closeup', 'work', 'working', 'man', 'woman', 'person', 'people', 'korean', 'korea', 'the', 'a', 'an', 'of', 'in', 'on', 'with', 'and', 'at']);
const stem = w => w.toLowerCase().replace(/(ies|es|s|ing|ed)$/, '');
// 글자·간판·일러스트 사진은 제외 ("Noise text over black background" 같은 것)
const BAD = /\b(text|typography|letter|word|sign|signage|logo|illustration|drawing|poster|screenshot|quote|chinese|china|japanese|japan|kanji|hanzi|calligraphy|mandarin|cantonese|arabic|hindi|thai|vietnam|cyrillic)\b/i;
// 네이버용 사진은 사람이 나온 사진을 뺀다 (외국인 얼굴이 나오면 한국 현장 글과 어울리지 않는다)
const PEOPLE = /\b(man|men|woman|women|people|someone|crowd|male|female|portrait|he|she|his|her|(person|worker|guy|girl|boy|human|couple|engineer|mechanic|technician|welder|employee|builder|carpenter|laborer|labourer|operator)s?)\b/i;
function relevance(photo, keys, noPeople) {
  // 태그에는 손만 나와도 person·human이 붙어서, 사진 설명 글만 본다
  if (noPeople && [photo.alt_description, photo.description].some(s => PEOPLE.test(s || ''))) return -1;
  const text = [photo.alt_description, photo.description, ...(photo.tags || []).map(t => t.title)].filter(Boolean).join(' ').toLowerCase();
  if (BAD.test(photo.alt_description || '') || BAD.test(photo.description || '') || (photo.tags || []).some(t => BAD.test(t.title || ''))) return -1;
  // 첫 번째 핵심 단어(주 피사체)가 반드시 들어 있어야 한다. 나머지는 가점.
  if (keys.length && !text.includes(keys[0])) return 0;
  return 1 + keys.slice(1).filter(k => text.includes(k)).length;
}
async function pick(query, keys, used, requireMatch, noPeople) {
  const results = (await fetchResults(query)).filter(x => !used.has(x.id));
  const scored = results.map(x => [relevance(x, keys, noPeople), x]).sort((a, b) => b[0] - a[0]);
  const best = scored.find(([sc]) => requireMatch ? sc > 0 : sc >= 0);
  return best ? best[1] : null;
}
async function search(query, section, used, noPeople) {
  const words = query.trim().split(/\s+/);
  const keys = [...new Set(words.filter(w => !STOP.has(w.toLowerCase())).map(stem))].filter(k => k.length >= 3);
  const tries = [query];
  if (words.length > 2) tries.push(words.slice(0, 2).join(' '));
  if (keys.length) tries.push(keys.join(' '));
  let p = null;
  for (const q of [...new Set(tries)]) { p = await pick(q, keys, used, true, noPeople); if (p) break; }
  if (!p && !noPeople && SECTION_QUERY[section]) p = await pick(SECTION_QUERY[section], [], used, false);
  if (!p) return null;
  used.add(p.id);
  // Unsplash API 가이드라인: 사용 시 download 엔드포인트 호출
  fetch(p.links.download_location, { headers: { Authorization: `Client-ID ${KEY}` } }).catch(() => {});
  return {
    url: `${p.urls.raw}&w=1200&h=600&q=80&auto=format&fit=crop&crop=entropy`,
    og: `${p.urls.raw}&w=1200&h=630&q=80&auto=format&fit=crop&crop=entropy`,
    body: `${p.urls.raw}&w=1200&q=80&auto=format`,
    thumb: `${p.urls.raw}&w=600&h=300&q=70&auto=format&fit=crop&crop=entropy`,
    alt: p.alt_description || query,
    credit: `사진: <a href="${p.user.links.html}?${UTM}" target="_blank" rel="noopener">${esc(p.user.name)}</a> / <a href="https://unsplash.com/?${UTM}" target="_blank" rel="noopener">Unsplash</a>`,
  };
}

(async () => {
  let changed = 0;
  try {
    for (const file of fs.readdirSync(postsDir).filter(f => f.endsWith('.html'))) {
      const fp = path.join(postsDir, file);
      let html = fs.readFileSync(fp, 'utf8');
      if (!html.includes('data-photo=')) continue;
      const entry = postsJson.find(p => p.file === file);
      const section = entry?.section;
      const used = new Set([...html.matchAll(/images\.unsplash\.com\/(photo-[\w-]+)/g)].map(m => m[1]));

      try {
        // 대표 사진: <div class="post-hero" data-photo="...">
        const hero = html.match(/<div class="post-hero" data-photo="([^"]+)">/);
        if (hero) {
          const p = await search(hero[1], section, used);
          if (p) {
            html = html.replace(hero[0], `<div class="post-hero photo" style="--photo:url('${p.url}')">`);
            html = html.replace('<div class="wrap">', `<div class="wrap">\n    <p class="credit">${p.credit}</p>`);
            if (entry) entry.image = p.thumb;
            html = html.replace(/<meta property="og:image" content="[^"]*">/, `<meta property="og:image" content="${p.og}">`);
          } else {
            html = html.replace(hero[0], '<div class="post-hero">');
          }
        }

        // 본문 사진: <figure data-photo="..."><figcaption>설명</figcaption></figure>
        for (const m of [...html.matchAll(/<figure data-photo="([^"]+)">\s*<figcaption>([^<]*)<\/figcaption>\s*<\/figure>/g)]) {
          const p = await search(m[1], section, used);
          html = html.replace(m[0], p
            ? `<figure><img src="${p.body}" alt="${esc(p.alt)}" loading="lazy"><figcaption>${esc(m[2])} · ${p.credit}</figcaption></figure>`
            : '');
        }
      } finally {
        // 한도에 걸려 중간에 멈춰도 이미 채운 자리는 저장한다
        fs.writeFileSync(fp, html);
      }
      changed++;
      console.log('사진 삽입:', file);
    }
    // 네이버용 글: naver/날짜.txt의 [사진] 줄(영문 검색어 | 설명)마다 사진을 찾아 naver/날짜.json에 저장한다
    const nvDir = path.join(__dirname, '..', 'naver');
    for (const f of fs.existsSync(nvDir) ? fs.readdirSync(nvDir).filter(f => /^\d{4}-\d{2}-\d{2}(-\d)?\.txt$/.test(f)) : []) {
      const out = path.join(nvDir, f.replace('.txt', '.json'));
      const lines = ((fs.readFileSync(path.join(nvDir, f), 'utf8').split('[사진]')[1] || '').split(/\n\[(?:태그|표|체크)\]/)[0]).split('\n').map(l => l.split('|').map(s => s.trim())).filter(a => a[0]);
      if (!lines.length || fs.existsSync(out)) continue;
      const used = new Set(), shots = [];
      for (const [q, caption] of lines.slice(0, 6)) { const p = await search(q, 'tools', used, true); shots.push(p ? { url: p.body, caption: caption || '', alt: p.alt } : { url: '', caption: caption || q, q }); } // 못 찾은 자리는 붙여넣기 페이지에서 AI 그림 문구로 안내한다
      fs.writeFileSync(out, JSON.stringify(shots, null, 2) + '\n');
      console.log('네이버 사진:', f, shots.length + '장');
    }
  } catch (e) {
    if (!(e instanceof RateLimit)) throw e;
    console.log(`사용량 한도 도달 — 남은 사진은 다음 배포 때 채움 (${e.message})`);
  }
  fs.writeFileSync(postsJsonPath, JSON.stringify(postsJson, null, 2) + '\n');
  console.log(`완료: ${changed}개 글`);
})().catch(e => { console.error(e); process.exit(0); }); // 사진 실패가 배포를 막지 않게
