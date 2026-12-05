// 발행 전 검사: 글(posts/*.html)이나 네이버용 글(naver/*.txt)을 커밋하기 전에 돌린다.
//   node scripts/check-post.js posts/2026-12-02-xxx.html naver/2026-12-02.txt
// 하나라도 ❌가 나오면 종료 코드 1 → 그 글은 커밋하지 않는다. (⚠️는 참고용)
// 기계가 볼 수 있는 것만 본다: 링크, 출처 줄, 지어낸 경험 표현, 기존 글과의 중복, 빈 칸. 숫자가 맞는지는 CLAUDE.md "발행 전 점검"에서 사람이 하듯 따로 확인한다.
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const posts = JSON.parse(fs.readFileSync(path.join(ROOT, 'posts.json'), 'utf8'));
const SECTIONS = ['license', 'safety', 'case', 'tools', 'trend', 'life', 'guide'];
// 겪지 않은 일을 겪은 것처럼 쓰는 표현 (1인칭 경험담)
// ("우리 현장", "우리 회사"는 독자 입장에서 쓰는 말이라 넣지 않는다)
const FAKE = /(^|[\s"'“(])(저는|저도|제가|저희|제 경험)[\s은는이가도에]|직접 (해|써|겪어)\s?보니|(해|써)\s?봤는데|겪어 봤/;
const strip = h => h.replace(/<script[\s\S]*?<\/script>/g, '').replace(/<[^>]+>/g, ' ').replace(/&[a-z#0-9]+;/g, ' ').replace(/\s+/g, ' ').trim();
const bodyOf = h => (h.split('<div class="wrap">')[1] || '').split('<div class="author">')[0];
const sentences = t => t.split(/(?<=[.?!요다])\s+/).map(s => s.trim()).filter(s => s.length >= 25);
const bigrams = s => { const t = s.replace(/[\s·:,()?!]/g, ''), set = new Set(); for (let i = 0; i < t.length - 1; i++) set.add(t.slice(i, i + 2)); return set; };
const jaccard = (a, b) => { let n = 0; for (const x of a) if (b.has(x)) n++; return n / (a.size + b.size - n || 1); };
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const exists = f => fs.existsSync(path.join(ROOT, f));

function checkPost(file) {
  const errs = [], warns = [], name = path.basename(file), html = read(file), body = bodyOf(html), text = strip(body);
  const meta = posts.find(p => p.file === name);
  if (!meta) errs.push('posts.json에 이 글이 없어요');
  else {
    if (!SECTIONS.includes(meta.section)) errs.push(`섹션 "${meta.section}"이 없어요`);
    if (!name.startsWith(meta.date)) errs.push('파일명 날짜와 posts.json의 date가 달라요');
    const n = [...meta.title].length; if (n < 25 || n > 45) warns.push(`제목 ${n}자 (권장 25~45자)`);
    if (!meta.summary) errs.push('posts.json에 summary가 없어요');
    // 같은 주제 중복: 다른 글과 제목이 너무 비슷하면 새 글 대신 기존 글을 고친다
    const mine = bigrams(meta.title);
    for (const p of posts) if (p.file !== name && jaccard(mine, bigrams(p.title)) >= 0.6) errs.push(`제목이 기존 글과 거의 같아요: ${p.file}`);
  }
  if (/\{\{[^}]*\}\}/.test(html)) errs.push('템플릿 빈 칸 {{ }}이 남아 있어요');
  if (!/<p class="src">[^<]{10,}/.test(html)) errs.push('출처 줄 <p class="src">참고: …</p>이 없어요');
  if (!/<p class="note">/.test(html)) errs.push('글 끝 안내 문구 p.note가 없어요');
  if (!/<div class="summary">/.test(html)) errs.push('첫 화면 답(요약 박스)이 없어요');
  const fake = sentences(text).filter(s => FAKE.test(s)); if (fake.length) errs.push(`지어낸 경험 표현: "${fake[0].slice(0, 50)}…"${fake.length > 1 ? ` 외 ${fake.length - 1}곳` : ''}`);
  // 내부 링크가 실제 파일인지
  for (const [, href] of body.matchAll(/href="([^"#]+)(?:#[^"]*)?"/g)) {
    if (/^(https?:|mailto:)/.test(href)) continue;
    const target = path.normalize(path.join('posts', href));
    if (!exists(target)) errs.push(`없는 페이지로 가는 링크: ${href}`);
  }
  // 다른 글과 같은 문장이 많으면 복사·재탕으로 본다
  const mineS = sentences(text), others = fs.existsSync(path.join(ROOT, 'search.json')) ? JSON.parse(read('search.json')) : {};
  if (mineS.length) for (const [f, t] of Object.entries(others)) {
    if (f === name) continue;
    const dup = mineS.filter(s => t.includes(s)).length / mineS.length;
    if (dup >= 0.15) errs.push(`문장의 ${Math.round(dup * 100)}%가 ${f}와 같아요`);
  }
  if (text.replace(/\s/g, '').length < 800) warns.push('본문이 800자 미만이에요. 질문에 답이 되는지 확인하세요');
  return { errs, warns };
}

function checkNaver(file) {
  const errs = [], warns = [], t = read(file);
  for (const tag of ['[제목]', '[본문]', '[태그]']) if (!t.includes(tag)) errs.push(`${tag} 칸이 없어요`);
  const body = (t.split('[본문]')[1] || '').split('[태그]')[0];
  const fake = sentences(body.replace(/\n+/g, ' ')).filter(s => FAKE.test(s)); if (fake.length) errs.push(`지어낸 경험 표현: "${fake[0].slice(0, 50)}…"${fake.length > 1 ? ` 외 ${fake.length - 1}곳` : ''}`);
  const links = [...body.matchAll(/https:\/\/field\.ynote\.co\.kr\/([^\s#]*)/g)].map(m => m[1]);
  if (!links.length) errs.push('현장노트로 가는 링크가 없어요');
  for (const l of links) if (l && !exists(l)) errs.push(`없는 페이지로 가는 링크: ${l}`);
  // 현장노트 글과 같은 문장이 있으면 안 된다 (복사하면 한쪽이 버려진다)
  for (const l of links.filter(l => l.startsWith('posts/') && exists(l))) {
    const src = strip(bodyOf(read(l))), same = sentences(body.replace(/\n+/g, ' ')).filter(s => src.includes(s));
    if (same.length) errs.push(`현장노트 글과 같은 문장 ${same.length}개: "${same[0].slice(0, 40)}…"`);
  }
  // 정리 그림 1장: [표] 제목 + "칸 | 칸" 줄, 또는 [체크] 제목 + 항목 줄
  const gm = t.match(/\n\[(표|체크)\][ \t]*(.*)\n([\s\S]*?)(?=\n\s*\n|\n\[|$)/);
  if (!gm) errs.push('[표] 또는 [체크] 칸이 없어요 (정리 그림 1장)');
  else {
    const rows = gm[3].split('\n').map(l => l.trim()).filter(Boolean);
    if (!gm[2].trim()) errs.push(`[${gm[1]}] 뒤에 그림 제목이 없어요`);
    if (rows.length < 3 || rows.length > 8) errs.push(`[${gm[1]}] 줄 수 ${rows.length}개 (3~8줄)`);
    if (gm[1] === '표') { const n = rows.map(r => r.split('|').length); if (n[0] < 2 || n[0] > 4 || n.some(x => x !== n[0])) errs.push('[표] 칸 수는 2~4칸, 모든 줄이 같아야 해요'); }
    if (rows.some(r => r.split('|').some(c => [...c.trim()].length > (gm[1] === '표' ? 30 : 45)))) warns.push(`[${gm[1]}] 글이 긴 칸이 있어요. 그림에서 글씨가 빽빽해져요`);
  }
  // 사진 검색어에 사람을 넣지 않는다 (외국인 사진이 걸린다)
  const who = ((t.split('[사진]')[1] || '').split(/\n\[/)[0].match(/^[^|\n]*\b(worker|workers|man|woman|person|people|engineer|technician|welder)\b/im) || [])[0];
  if (who) errs.push(`[사진] 검색어에 사람이 들어 있어요: "${who.trim()}" → 물건·장면만`);
  return { errs, warns };
}

const files = process.argv.slice(2);
if (!files.length) { console.log('사용법: node scripts/check-post.js posts/파일.html [naver/날짜.txt …]'); process.exit(2); }
let bad = 0;
for (const f of files) {
  const rel = path.relative(ROOT, path.resolve(f));
  const { errs, warns } = rel.startsWith('naver') ? checkNaver(rel) : checkPost(rel);
  console.log(`${errs.length ? '❌' : '✅'} ${rel}`);
  errs.forEach(e => console.log('   ❌ ' + e)); warns.forEach(w => console.log('   ⚠️ ' + w));
  if (errs.length) bad++;
}
process.exit(bad ? 1 : 0);
