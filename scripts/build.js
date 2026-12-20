// 배포 때마다 실행: 검색엔진용 정적 산출물을 만든다.
//  - 섹션 페이지 6개 (license.html …), 메인 페이지의 정적 카드, sitemap.xml, feed.xml, robots.txt
//  - 글마다 JSON-LD(Article·BreadcrumbList·FAQPage) 삽입, 검색 색인 search.json
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const BASE = fs.existsSync(path.join(ROOT, 'CNAME')) ? `https://${fs.readFileSync(path.join(ROOT, 'CNAME'), 'utf8').trim()}/` : 'https://field.ynote.co.kr/';
const SECTIONS = { license: ['자격증', '📜', '국가기술자격증·면허 취득 방법, 시험 구성, 공부법'], safety: ['산업안전', '🦺', '법정 안전교육, 위험성평가, 보호구, 작업별 안전수칙'], case: ['사고사례 분석', '🚨', '산업재해 유형별 원인과 예방 대책'], tools: ['장비·공구', '🔧', '공구·측정기·설비 사용법과 고르는 기준'], trend: ['산업 트렌드', '🔋', '2차전지·반도체·자동화·물류 산업의 흐름'], life: ['현장 생활', '💼', '교대근무 건강관리, 작업복 관리, 현장 직장인 생활 팁'], guide: ['산업안전지도사', '📋', '산업안전지도사 시험 과목별 정보, 응시자격, 일정, 공부법'] };
const NAVER = '<meta name="naver-site-verification" content="c254b450f730ddc6064c4494834efa93d383bd94">';
const ADS = '<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-9274785237746410" crossorigin="anonymous"></script>';
// 디자인 파일이 바뀌면 주소 뒤 ?v=가 바뀌어 휴대폰 캐시에 남은 옛 파일 대신 새 파일을 받는다
const CSSV = require('crypto').createHash('md5').update(fs.readFileSync(path.join(ROOT, 'assets/style.css'))).digest('hex').slice(0, 8);
const ver = h => h.replace(/assets\/style\.css(\?v=\w+)?"/g, `assets/style.css?v=${CSSV}"`);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const write = (f, s) => fs.writeFileSync(path.join(ROOT, f), s);

// 쿠팡파트너스 상품: 글 본문에 키워드가 있으면 관련 상품 카드를 최대 2개 넣는다 (법정 고지 문구 포함)
const products = fs.existsSync(path.join(ROOT, 'products.json')) ? JSON.parse(read('products.json')) : [];
const DISCLOSE = '이 포스팅은 쿠팡 파트너스 활동의 일환으로, 이에 따른 일정액의 수수료를 제공받습니다.';
function productBlock(p, text) {
  if (p.section === 'trend' || p.section === 'case') return '';
  // 제목에 키워드가 있거나 본문에 3번 이상 나올 때만 (스치듯 언급한 글에는 넣지 않는다)
  const cnt = (s, k) => (s.match(new RegExp(k, 'g')) || []).length;
  const hits = products.map(x => ({ x, t: x.keywords.some(k => cnt(p.title, k)), n: x.keywords.reduce((s, k) => s + cnt(text, k), 0) }))
    .filter(h => h.t || h.n >= 3).sort((a, b) => (b.t - a.t) || (b.n - a.n)).slice(0, 2);
  if (!hits.length) return '';
  return `<!--products--><div class="products"><b>🛒 관련 상품</b><div class="plist">${hits.map(({ x }) => `<a href="${x.url}" target="_blank" rel="nofollow sponsored noopener"><img src="${x.image}" alt="${esc(x.name)}" width="120" height="240" loading="lazy"><span><b>${esc(x.short)}</b><em>${esc(x.name)}</em><small>쿠팡에서 가격 보기 →</small></span></a>`).join('')}</div><p>${DISCLOSE}</p></div><!--/products-->`;
}
const posts = JSON.parse(read('posts.json')).sort((a, b) => b.date.localeCompare(a.date));
const stats = fs.existsSync(path.join(ROOT, 'stats.json')) ? JSON.parse(read('stats.json')) : null;
const today = new Date().toISOString().slice(0, 10);

const card = (p, big) => {
  const [name, icon] = SECTIONS[p.section] || ['', ''];
  const views = stats?.pages?.['posts/' + p.file];
  return `<a class="card c-${p.section}${big ? ' big' : ''}" href="posts/${esc(p.file)}"><div class="hero-box">${p.image ? `<img src="${esc(p.image)}" alt="" loading="lazy">` : icon}</div>
    <div class="t"><small>${name} · ${p.date}${views ? ` · 조회 ${views.toLocaleString()}` : ''}</small><b>${esc(p.title)}</b><p>${esc(p.summary)}</p></div></a>`;
};
const head = (title, desc, url) => ver(`<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
${NAVER}
${ADS}
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${url}">
<meta property="og:type" content="website"><meta property="og:site_name" content="현장노트">
<meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${url}"><meta property="og:image" content="${BASE}assets/og-image.png">
<meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta name="twitter:card" content="summary_large_image">
<link rel="alternate" type="application/rss+xml" title="현장노트" href="${BASE}feed.xml">
<!-- Google Analytics -->
<script async src="https://www.googletagmanager.com/gtag/js?id=G-GMS58YZHEH"></script>
<script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}gtag('js',new Date());gtag('config','G-GMS58YZHEH');</script>
<link rel="stylesheet" href="assets/style.css">`);
const header = `<header class="site"><div class="in">
  <a class="logo" href="index.html">현장<span>노트</span></a>
  <nav>${Object.entries(SECTIONS).map(([id, [name]]) => `<a href="${id}.html">${name}</a>`).join('')}</nav>
</div></header>`;
const footer = `<footer>
  <div><a href="about.html">소개</a>·<a href="contact.html">문의</a>·<a href="privacy.html">개인정보처리방침</a>·<a href="feed.xml">RSS</a></div>
  <div style="margin-top:8px">© 2026 현장노트 · 운영 황제효도르</div>
</footer>`;

// 1) 섹션 페이지
for (const [id, [name, icon, desc]] of Object.entries(SECTIONS)) {
  const list = posts.filter(p => p.section === id);
  const title = `${name} 글 모음 (${list.length}편) | 현장노트`;
  const ld = { '@context': 'https://schema.org', '@type': 'CollectionPage', name: title, description: desc, url: `${BASE}${id}.html`,
    breadcrumb: { '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: '현장노트', item: BASE }, { '@type': 'ListItem', position: 2, name, item: `${BASE}${id}.html` }] } };
  write(`${id}.html`, `<!DOCTYPE html>
<html lang="ko">
<head>
${head(title, `${desc}. 현장노트 ${name} 섹션의 모든 글이에요.`, `${BASE}${id}.html`)}
<script type="application/ld+json">${JSON.stringify(ld)}</script>
</head>
<body>
${header}
<main class="home">
  <div class="banner c-${id}"><h1>${icon} ${name}</h1><p>${esc(desc)} · ${list.length}편</p></div>
  <div class="tabs">${Object.entries(SECTIONS).map(([s, [n, i]]) => `<a class="tab${s === id ? ' on' : ''}" href="${s}.html">${i} ${n}</a>`).join('')}</div>
  <div class="grid">${list.map((p, i) => card(p, i === 0)).join('\n')}</div>
</main>
${footer}
</body>
</html>
`);
}

// 1-1) 허브 페이지: 같은 주제 글을 순서대로 묶은 모음 (글 목록은 여기서 고른다, 없는 파일은 건너뜀)
const HUBS = {
  'hub-safety-shoes': ['안전화 총정리: 수명·고르는 법·깔창·냄새 관리', '👟', 'life', '안전화 수명과 교체 신호, 고르는 법, 깔창, 냄새·무좀 관리까지 안전화 글을 순서대로 모았어요.',
    '안전화는 법으로 정한 수명이 없어서 상태를 보고 바꿔야 해요. 처음 고를 때는 종류·인증·사이즈를, 신는 동안은 깔창과 건조를, 바꿀 때는 교체 신호를 보면 돼요. 아래 글을 위에서부터 읽으면 한 켤레를 사서 버릴 때까지 필요한 내용이 이어져요.',
    [['apps/ppe.html', '🦺 보호구 교체 알림판']],
    [['고르기와 교체', ['safety-shoes-choosing-and-care', 'ppe-provision-employer-duty-10-items', 'ppe-selection-and-wearing-guide']], ['신는 동안 관리', ['safety-shoe-insole-choosing-guide', 'safety-shoes-odor-removal-athletes-foot-care']], ['발·다리 건강', ['standing-work-leg-foot-knee-care']]]],
  'hub-shift': ['교대근무 총정리: 수면·식사·건강·수당 한 번에', '🌙', 'life', '교대근무 수면 관리, 야간 식사와 체중, 운동·건강검진, 근무 형태와 야간수당 계산까지 교대근무 글을 주제별로 모았어요.',
    '교대근무에서 가장 먼저 무너지는 건 잠이고, 그다음이 식사와 체중이에요. 그래서 수면 → 식사 → 건강 → 근무 형태·수당 순서로 묶었어요. 내 근무표는 달력 도구로 만들고, 이번 달 야간·연장 수당은 계산기로 미리 볼 수 있어요.',
    [['apps/shift.html', '📅 교대근무 달력 만들기'], ['apps/shift.html#pay', '💰 수당 예상 계산기']],
    [['수면과 졸음', ['shift-work-sleep-management', 'shift-worker-day-off-sleep-rhythm-reset', 'night-shift-sleepiness-3am-5am-tips', 'night-shift-drowsy-driving-prevention']], ['식사·카페인·체중', ['shift-work-meal-timing-diet', 'shift-worker-caffeine-intake-timing', 'shift-work-weight-gain-diet-management']], ['운동과 건강 수치', ['shift-worker-exercise-routine', 'shift-worker-blood-pressure-glucose-management', 'shift-worker-sunlight-vitamin-d-tips']], ['근무 형태와 수당', ['4-crew-vs-3-crew-two-shift-comparison', 'night-shift-allowance-calculation-overtime-holiday']]]],
  'hub-consultant': ['산업안전지도사 시험 총정리: 1차·2차·3차 공부 순서', '📋', 'guide', '산업안전지도사 응시자격과 일정, 1차 과목별 공부법과 기출 유형, 2차 전공별 공부법과 답안 작성, 3차 면접까지 시험 순서대로 모았어요.',
    '산업안전지도사 시험은 1차(객관식 3과목) → 2차(전공 1과목 논술) → 3차(면접) 순서로 치러요. 처음이라면 "시작하기"의 세 편으로 전체 흐름을 잡고, 지금 준비하는 차수의 묶음으로 내려가면 돼요. 과목·일정·합격 기준은 해마다 바뀔 수 있으니 큐넷 시행 공고를 함께 확인하세요.',
    [['apps/dday.html', '⏳ 시험 D-day 계산기']],
    [['시작하기', ['consultant-what-they-do', 'consultant-eligibility-schedule', 'consultant-first-exam-structure']], ['1차 과목별 공부법', ['consultant-law-subject-study', 'consultant-safety-general-study', 'consultant-business-diagnosis-study']], ['1차 기출 유형', ['consultant-law-exam-question-types', 'consultant-safety-general-question-types', 'consultant-business-diagnosis-question-types']], ['2차 전공과 답안', ['consultant-second-exam-major-choice', 'consultant-mechanical-safety-study', 'consultant-electrical-safety-study', 'consultant-chemical-safety-study', 'consultant-construction-safety-study', 'consultant-second-exam-answer-writing']], ['3차 면접과 법령 개정', ['consultant-third-interview-guide', 'consultant-law-amendment-2026-study']]]],
};
const hubDate = {};
for (const [id, [title, icon, sec, desc, intro, tools, groups]] of Object.entries(HUBS)) {
  const find = k => posts.find(p => p.file.endsWith(k + '.html'));
  const all = groups.flatMap(([, ks]) => ks.map(find).filter(Boolean));
  hubDate[id] = all.reduce((m, p) => (p.updated || p.date) > m ? (p.updated || p.date) : m, '');
  const ld = { '@context': 'https://schema.org', '@type': 'CollectionPage', name: title, description: desc, url: `${BASE}${id}.html`,
    mainEntity: { '@type': 'ItemList', itemListElement: all.map((p, i) => ({ '@type': 'ListItem', position: i + 1, name: p.title, url: `${BASE}posts/${p.file}` })) } };
  write(`${id}.html`, `<!DOCTYPE html>
<html lang="ko">
<head>
${head(`${title} | 현장노트`, desc, `${BASE}${id}.html`)}
<script type="application/ld+json">${JSON.stringify(ld)}</script>
</head>
<body>
${header}
<main class="home">
  <div class="banner c-${sec}"><h1>${icon} ${esc(title)}</h1><p>${esc(desc)}</p>${tools.map(([u, n]) => `<a class="tool" href="${u}">${n}</a>`).join(' ')}</div>
  <p style="font-size:17px;line-height:1.8;margin:0 0 8px">${esc(intro)}</p>
${groups.map(([g, ks]) => `  <h2>${esc(g)}</h2>\n  <div class="grid">${ks.map(find).filter(Boolean).map(p => card(p)).join('\n')}</div>`).join('\n')}
  <p style="margin:36px 0 0"><a href="${sec}.html">${SECTIONS[sec][1]} ${SECTIONS[sec][0]} 글 전체 보기 →</a></p>
</main>
${footer}
</body>
</html>
`);
}

// 2) 메인 페이지: 정적 카드(최신 12편)와 섹션 링크를 심는다 (JS가 뜨면 대체됨)
let idx = read('index.html');
idx = idx.replace(/<div class="grid" id="grid">[\s\S]*?<!--\/grid-->/, `<div class="grid" id="grid">${posts.slice(0, 12).map((p, i) => card(p, i === 0)).join('\n')}<!--/grid-->`);
idx = idx.replace(/<ul class="cats" id="cats">[\s\S]*?<\/ul>/, `<ul class="cats" id="cats">${Object.entries(SECTIONS).map(([id, [name, icon]]) => `<li><a href="${id}.html">${icon} ${name}</a><span>${posts.filter(p => p.section === id).length}</span></li>`).join('')}</ul>`);
if (!idx.includes('rss+xml')) idx = idx.replace('<!-- Google Analytics -->', `<link rel="alternate" type="application/rss+xml" title="현장노트" href="${BASE}feed.xml">\n<!-- Google Analytics -->`);
write('index.html', idx);

// 3) 글: JSON-LD + 검색 색인
const index = {};
for (const p of posts) {
  const fp = path.join(ROOT, 'posts', p.file);
  if (!fs.existsSync(fp)) continue;
  let html = fs.readFileSync(fp, 'utf8');
  const body = (html.split('<div class="wrap">')[1] || '').split('<div class="author">')[0];
  const text = body.replace(/<script[\s\S]*?<\/script>/g, '').replace(/<[^>]+>/g, ' ').replace(/&[a-z]+;/g, ' ').replace(/\s+/g, ' ').trim();
  index[p.file] = text.slice(0, 4000);

  const [name] = SECTIONS[p.section] || [''];
  const image = (html.match(/og:image" content="([^"]+)"/) || [])[1] || `${BASE}assets/og-image.png`;
  const faqs = [...body.matchAll(/<details class="faq">\s*<summary>([^<]+)<\/summary>\s*<p>([\s\S]*?)<\/p>\s*<\/details>/g)]
    .map(m => ({ '@type': 'Question', name: m[1].trim(), acceptedAnswer: { '@type': 'Answer', text: m[2].replace(/<[^>]+>/g, '').trim() } }));
  const ld = [
    { '@context': 'https://schema.org', '@type': 'Article', headline: p.title, description: p.summary, image, datePublished: p.date, dateModified: p.date,
      author: { '@type': 'Person', name: '황제효도르', url: `${BASE}about.html` }, publisher: { '@type': 'Organization', name: '현장노트', logo: { '@type': 'ImageObject', url: `${BASE}assets/og-image.png` } },
      mainEntityOfPage: `${BASE}posts/${p.file}`, articleSection: name, inLanguage: 'ko', wordCount: text.length },
    { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
      { '@type': 'ListItem', position: 1, name: '현장노트', item: BASE }, { '@type': 'ListItem', position: 2, name, item: `${BASE}${p.section}.html` }, { '@type': 'ListItem', position: 3, name: p.title }] },
  ];
  if (faqs.length) ld.push({ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faqs });
  const tag = `<script type="application/ld+json" id="ld">${JSON.stringify(ld)}</script>`;
  // 상품 카드: 기존 블록은 교체, 없으면 FAQ 앞에 삽입
  html = html.replace(/\s*<!--products-->[\s\S]*?<!--\/products-->/, '');
  const pb = productBlock(p, p.title + ' ' + text);
  const anchor = ['<h2>자주 묻는 질문</h2>', '<h2>함께 보면 좋은 글</h2>', '<p class="note">'].find(a => html.includes(a));
  if (pb && anchor) html = html.replace(anchor, `${pb}\n\n    ${anchor}`);
  html = html.includes('id="ld"') ? html.replace(/<script type="application\/ld\+json" id="ld">[\s\S]*?<\/script>/, tag) : html.replace('</head>', `${tag}\n</head>`);
  if (!html.includes('naver-site-verification')) html = html.replace('<meta name="viewport" content="width=device-width, initial-scale=1.0">', `$&\n${NAVER}`);
  // 구글이 읽고 색인하지 않은 글 중 노출·조회가 없는 글은 검색엔진 평가에서 제외(noindex). 방문자에게는 그대로 보인다. 보강 후 posts.json에서 noindex를 지우면 다시 열린다.
  html = html.replace(/\n<meta name="robots" content="noindex,follow">/, '');
  if (p.noindex) html = html.replace('<meta name="viewport" content="width=device-width, initial-scale=1.0">', `$&\n<meta name="robots" content="noindex,follow">`);
  if (!html.includes('adsbygoogle')) html = html.replace('</head>', `${ADS}\n</head>`);
  // 저자 상자에 작성·검토 기준 명시
  html = html.replace(/<div class="author"><div class="av">효<\/div><div>[\s\S]*?<\/div><\/div>/, '<div class="author"><div class="av">효</div><div><b>황제효도르</b> · 현장노트 운영자<br>제조 현장에서 일하며 배운 것을 정리해요. 법령·기준·수치는 법제처, 안전보건공단, 큐넷, 제조사 자료를 확인해 쓰고, 바뀌는 기준은 기준 연도를 밝혀요. 틀린 내용은 <a href="../contact.html">문의</a>로 알려주시면 바로 고쳐요.</div></div>');
  // 상단 메뉴를 섹션 페이지로
  html = html.replace(/<nav>[\s\S]*?<\/nav>/, `<nav>${Object.entries(SECTIONS).map(([id, [n]]) => `<a href="../${id}.html">${n}</a>`).join('')}</nav>`);
  fs.writeFileSync(fp, ver(html));
}
write('search.json', JSON.stringify(index));

// 정적 페이지에도 네이버 인증 태그와 애드센스 코드, 디자인 파일 버전
for (const f of ['index.html', 'about.html', 'contact.html', 'privacy.html', 'templates/post.html', 'apps/shift.html', 'apps/injury-rate.html', 'apps/convert.html', 'apps/dday.html', 'apps/ppe.html', 'apps/sling.html']) {
  let h = read(f);
  if (!h.includes('naver-site-verification')) h = h.replace('<meta name="viewport" content="width=device-width, initial-scale=1.0">', `$&\n${NAVER}`);
  if (!h.includes('adsbygoogle')) h = h.replace('</head>', `${ADS}\n</head>`);
  write(f, ver(h));
}

// 정리 그림(표·체크리스트)을 보는 사람 브라우저에서 캔버스로 그려 PNG <img>로 바꾼다 (길게 눌러 저장 → 네이버에 사진으로 올림)
const CHART_HTML = (c, at) => `<p><b>정리 그림</b> (${at}번째 소제목 앞) · 길게 눌러 저장하거나 <a id="chartdl" download="정리그림.png">여기를 눌러 저장</a></p><p><img id="chart" alt="${esc(c.title)}" style="max-width:100%;border:1px solid #d5dce6;border-radius:8px"></p>
<script>(function(){var C=${JSON.stringify(c).replace(/</g, '\\u003c')},W=1080,P=44,F='"Apple SD Gothic Neo","Malgun Gothic","Noto Sans KR",sans-serif',cv=document.createElement('canvas'),x=cv.getContext('2d');
function wrap(s,w,font){x.font=font;var out=[],cur='';s.split(' ').forEach(function(wd){var t=cur?cur+' '+wd:wd;if(x.measureText(t).width<=w){cur=t;return}if(cur)out.push(cur);cur='';Array.from(wd).forEach(function(ch){if(x.measureText(cur+ch).width>w){out.push(cur);cur=ch}else cur+=ch})});if(cur)out.push(cur);return out}
var TF='bold 46px '+F,HF='bold 30px '+F,BF='30px '+F,IF='34px '+F,LH=44,pad=18,tl=wrap(C.title,W-P*2,TF),th=tl.length*60+56,rows=[],y=th+P;
if(C.type==='표'){var n=C.rows[0].length,wt=[];for(var i=0;i<n;i++)wt.push(Math.min(14,Math.max(5,Math.max.apply(null,C.rows.map(function(r){return Array.from(r[i]||'').length})))));var sum=wt.reduce(function(a,b){return a+b},0),cw=wt.map(function(v){return (W-P*2)*v/sum});
C.rows.forEach(function(r,ri){var cells=r.map(function(s,i){return wrap(s,cw[i]-pad*2,ri?BF:HF)}),h=Math.max.apply(null,cells.map(function(l){return l.length}))*LH+pad*2;rows.push({cells:cells,h:h,y:y});y+=h})}
else C.rows.forEach(function(r){var l=wrap(r[0],W-P*2-70,IF),h=l.length*50+26;rows.push({l:l,h:h,y:y});y+=h});
var H=y+P+34;cv.width=W;cv.height=H;x.fillStyle='#fff';x.fillRect(0,0,W,H);x.fillStyle='#1e3a5f';x.fillRect(0,0,W,th);x.fillStyle='#fff';x.font=TF;x.textBaseline='middle';tl.forEach(function(s,i){x.fillText(s,P,28+30+i*60)});
if(C.type==='표'){rows.forEach(function(r,ri){x.fillStyle=ri===0?'#e3ebf5':ri%2?'#fff':'#f6f8fb';x.fillRect(P,r.y,W-P*2,r.h);var cx=P;r.cells.forEach(function(l,i){x.fillStyle=ri===0?'#1e3a5f':'#1c2430';x.font=ri===0||i===0?HF:BF;l.forEach(function(s,k){x.fillText(s,cx+pad,r.y+pad+LH/2+k*LH)});cx+=cw[i]});x.strokeStyle='#d5dce6';x.lineWidth=2;x.strokeRect(P,r.y,W-P*2,r.h)});var gx=P;cw.slice(0,-1).forEach(function(w){gx+=w;x.beginPath();x.moveTo(gx,rows[0].y);x.lineTo(gx,y);x.stroke()})}
else rows.forEach(function(r,ri){if(ri){x.strokeStyle='#e3e8ef';x.lineWidth=2;x.beginPath();x.moveTo(P,r.y);x.lineTo(W-P,r.y);x.stroke()}var cy=r.y+13+25;x.fillStyle='#1f9d55';x.beginPath();x.arc(P+22,cy,20,0,7);x.fill();x.strokeStyle='#fff';x.lineWidth=5;x.lineCap='round';x.lineJoin='round';x.beginPath();x.moveTo(P+12,cy+1);x.lineTo(P+19,cy+8);x.lineTo(P+32,cy-7);x.stroke();x.fillStyle='#1c2430';x.font=IF;r.l.forEach(function(s,k){x.fillText(s,P+70,cy+k*50)})});
x.fillStyle='#8a94a3';x.font='24px '+F;x.textAlign='right';x.fillText('황제효도르 · blog.naver.com/fedor0725',W-P,H-30);
var u=cv.toDataURL('image/png');document.getElementById('chart').src=u;document.getElementById('chartdl').href=u})();</script>`;

// 3-1) 네이버 블로그 붙여넣기용 페이지: naver/날짜.txt → naver/날짜.html (전체 선택·복사하면 문단·링크·사진이 그대로 들어간다)
const nvDir = path.join(ROOT, 'naver');
// 붙여넣기 페이지는 오늘(한국 시간) 이후 날짜만 만든다. 지난 날짜 페이지는 지운다(운영자 요청: 다음 날 자동 삭제).
// 같은 날 두 번째 글은 naver/날짜-2.txt
const kstToday = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
if (fs.existsSync(nvDir)) for (const f of fs.readdirSync(nvDir).filter(f => /^\d{4}-\d{2}-\d{2}(-\d)?\.html$/.test(f) && f.slice(0, 10) < kstToday)) fs.unlinkSync(path.join(nvDir, f));
if (fs.existsSync(nvDir)) for (const f of fs.readdirSync(nvDir).filter(f => /^\d{4}-\d{2}-\d{2}(-\d)?\.txt$/.test(f) && f.slice(0, 10) >= kstToday)) {
  const t = fs.readFileSync(path.join(nvDir, f), 'utf8');
  const title = (t.match(/\[제목\]\s*(.+)/) || [, ''])[1].trim();
  const body = ((t.split('[본문]')[1] || '').split(/\n\[(?:태그|사진|그림|표|체크)\]/)[0]).trim();
  // 정리 그림: [표] 제목 + "칸 | 칸" 줄, 또는 [체크] 제목 + 항목 줄 → 붙여넣기 페이지에서 PNG 그림으로 그린다
  const gm = t.match(/\n\[(표|체크)\][ \t]*(.*)\n([\s\S]*?)(?=\n\s*\n|\n\[|$)/);
  const chart = gm ? { type: gm[1], title: gm[2].trim(), rows: gm[3].split('\n').map(l => l.trim()).filter(Boolean).map(l => gm[1] === '표' ? l.split('|').map(s => s.trim()) : [l.replace(/^[-✅]\s*/, '')]) } : null;
  const tags = (t.match(/\[태그\]\s*(.+)/) || [, ''])[1].trim();
  const postFile = (body.match(/posts\/([\w-]+\.html)/) || [])[1];
  const post = postFile && posts.find(p => p.file === postFile);
  // 저장용 사진: 두 장 모두 같은 크기(1200×675, 16:9) JPG로 통일
  const jpg = u => u ? u.replace(/&(w|h|q|auto|fit|crop|fm)=[^&]*/g, '') + '&w=1200&h=675&q=85&fit=crop&crop=entropy&fm=jpg' : '';
  const img = post && post.image ? jpg(post.image.replace('w=600&q=70', 'w=1200&q=80')) : '';
  const NCAT = { license: '자격증', safety: '산업안전', case: '산업안전', tools: '장비·공구', trend: '현장 생활', life: '현장 생활', guide: '산업안전지도사' };
  const cat = (t.match(/\[카테고리\]\s*(.+)/) || [])[1]?.trim() || (post ? NCAT[post.section] : '') || '장비·공구';
  const tagList = tags.replace(/#/g, ' ').trim().split(/[\s,]+/).filter(Boolean);
  // 문단마다 빈 줄을 끼워 넣는다: 네이버 편집기에 붙여넣어도 문단 간격이 그대로 남는다. 링크 줄은 각각 한 문단.
  const lines = body.split(/\n\s*\n/).map(s => s.trim()).filter(Boolean)
    .flatMap(s => /https?:\/\//.test(s) || /^■/m.test(s) ? s.split('\n').map(x => x.trim()).filter(Boolean) : [s]);
  // 본문 사진: 현장노트 글의 본문 사진 1장을 중간(두 번째 소제목 앞)에 넣는다
  const postHtml = post && fs.existsSync(path.join(ROOT, 'posts', post.file)) ? fs.readFileSync(path.join(ROOT, 'posts', post.file), 'utf8') : '';
  const midImg = jpg((postHtml.match(/<figure><img src="([^"]+)"/) || [])[1] || '');
  // 새 형식: [사진] 5줄 → add-photos.js가 naver/날짜.json에 사진 주소를 채운다. 있으면 그 사진들을, 없으면 예전처럼 현장노트 글 사진 2장을 쓴다.
  const shotFile = path.join(nvDir, f.replace('.txt', '.json'));
  // [그림] 칸(장면 묘사 | 설명)이 있으면 사진을 찾지 않고, ChatGPT에 한 번에 붙여넣을 그림 주문 문구를 보여 준다
  const arts = ((t.split('\n[그림]')[1] || '').split(/\n\[/)[0]).split('\n').map(l => l.split('|').map(s => s.trim())).filter(a => a[0]);
  const shots = arts.length ? arts.map(a => ({ q: a[0], caption: a[1] || '', url: '' })) : fs.existsSync(shotFile) ? JSON.parse(fs.readFileSync(shotFile, 'utf8')).filter(x => x && (x.url || x.q)) : [];
  // 정리 그림·그림 자리를 글마다 다르게 섞는다(파일 이름으로 고정한 무작위라 다시 배포해도 같은 자리). 그림 1은 늘 글 맨 위.
  const nHead = lines.filter(s => /^■/.test(s)).length;
  const nPic = shots.length || [img, midImg].filter(Boolean).length;
  let seed = [...f].reduce((a, c) => (Math.imul(a, 31) + c.charCodeAt(0)) >>> 0, 7);
  const rnd = () => (seed = (Math.imul(seed, 1103515245) + 12345) >>> 0) / 4294967296;
  const slots = Array.from({ length: nHead }, (_, i) => i + 1);
  for (let i = slots.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [slots[i], slots[j]] = [slots[j], slots[i]]; }
  const chartAt = chart ? slots.shift() : 0;
  const picAt = slots.slice(0, Math.max(0, nPic - 1)).sort((a, b) => a - b);
  const where = n => n === 0 ? '글 맨 위' : picAt[n - 1] ? `${picAt[n - 1]}번째 소제목 앞` : '소제목이 모자라 넣지 않음';
  // 제미나이는 여러 장을 한 번에 못 그려서, 그림마다 공통 조건을 붙인 완성 문구를 따로 보여 주고 각각 복사 버튼을 단다
  const ART_COMMON = '실제로 찍은 사진처럼 사실적으로, 가로로 긴 16:9 비율. 배경은 한국의 공장·건설 현장이나 정비소. 사람이 나오면 한국인 작업자. 그림 안에 글자·숫자·로고·워터마크는 넣지 말 것. 공구와 보호구의 모양, 손 모양은 실제와 같게.';
  const artBlock = arts.length ? `<p><b>① 그림 ${arts.length}장 만들기</b> — 문구를 하나씩 복사해 제미나이(또는 ChatGPT)에 붙여넣으세요. 한 번에 한 장씩 만들고 저장해 두세요.</p>
${arts.map((a, n) => `<p><b>그림 ${n + 1}</b> (${where(n)})${a[1] ? ' · ' + esc(a[1]) : ''} <button onclick="navigator.clipboard.writeText(document.getElementById('artp${n}').innerText).then(()=>{this.innerText='복사됐어요'})" style="font-size:15px;padding:6px 14px">문구 복사</button></p>
<pre id="artp${n}" class="ai" style="white-space:pre-wrap;font-family:inherit">${esc(`다음 장면을 그림 한 장으로 그려 줘: ${a[0]}\n\n조건: ${ART_COMMON}`)}</pre>`).join('\n')}` : '';
  // url이 빈 자리는 사람 없는 사진을 못 찾은 것 → AI 그림 문구를 보여 준다
  const imgs = shots.length ? shots.map(x => x.url ? jpg(x.url) : '') : [img, midImg].filter(Boolean);
  const [IC, IN] = arts.length ? ['🖼', '그림'] : ['📷', '사진'];
  // 스샷 카드: naver/날짜(-N)/ 폴더에 그림이 있으면 저장용으로 보여 주고, 본문의 [스샷 N] 줄을 그 자리 표시로 바꾼다
  const cardDir = f.replace('.txt', '');
  const cards = fs.existsSync(path.join(nvDir, cardDir)) ? fs.readdirSync(path.join(nvDir, cardDir)).filter(x => /\.(png|jpe?g)$/i.test(x)).sort() : [];
  let headCount = 0;
  const paras = lines.map(s => {
    const sm = s.match(/^\[스샷 (\d+)\]$/); if (sm) return `<p>📷 [스샷 ${sm[1]} 자리 — 이 줄 지우고 스샷 ${sm[1]} 넣기]</p>`;
    if (/^■\s*/.test(s)) { headCount++; const h = `<p><b>■ ${esc(s.replace(/^■\s*/, ''))}</b></p>`; if (headCount === chartAt) return `<p>🖼 [정리 그림 자리 — 이 줄 지우고 그림 넣기]</p>\n<p>&nbsp;</p>\n${h}`; const pi = picAt.indexOf(headCount); return pi >= 0 && pi + 1 < imgs.length ? `<p>${IC} [${IN} ${pi + 2} 자리 — 이 줄 지우고 ${IN} 넣기]</p>\n<p>&nbsp;</p>\n${h}` : h; }
    // 번호·줄표 목록("1) …", "- …")은 한 줄씩 보이게 줄바꿈을 살린다. 일반 문단은 한 줄로 잇는다.
    return '<p>' + esc(s).replace(/\n/g, /^\s*(\d+\)|- )/m.test(s) ? '<br>' : ' ').replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1">$1</a>') + '</p>';
  }).join('\n<p>&nbsp;</p>\n');
  // 소제목이 없는 날(경험담형)은 세 번째 문단 뒤에 사진 2 자리를 둔다
  let paras1 = paras;
  if (imgs.length > 1 && !paras.includes(`${IN} 2 자리`)) { const parts = paras.split('\n<p>&nbsp;</p>\n'); if (parts.length > 4) { parts.splice(3, 0, `<p>${IC} [${IN} 2 자리 — 이 줄 지우고 ${IN} 넣기]</p>`); paras1 = parts.join('\n<p>&nbsp;</p>\n'); } }
  const paras2 = (imgs.length ? `<p>${IC} [${IN} 1 자리 — 이 줄 지우고 ${IN} 넣기]</p>\n<p>&nbsp;</p>\n` : '') + paras1;
  write(`naver/${f.replace('.txt', '.html')}`, `<!DOCTYPE html>
<html lang="ko"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><meta name="robots" content="noindex,nofollow">
<title>네이버 붙여넣기용 ${esc(title)}</title>
<style>body{font-family:sans-serif;max-width:720px;margin:24px auto;padding:0 16px;line-height:1.8;font-size:16px}.how{background:#fff5e0;border-radius:10px;padding:12px 16px;font-size:14px;margin-bottom:20px}.copy{border:2px dashed #999;border-radius:10px;padding:16px}.copy img{max-width:100%;height:auto;border-radius:8px}.ai{background:#f3f0ff;border-radius:10px;padding:12px 16px;font-size:14px}.tags{margin-top:20px;background:#eef4ff;border-radius:10px;padding:12px 16px;font-size:14px}</style></head>
<body>
<div class="how"><b>휴대폰 앱 기준 순서</b><br>${arts.length ? `① 아래 <b>그림 문구를 하나씩 복사 → 제미나이로 그림 만들어 저장</b>, 정리 그림도 길게 눌러 저장<br>② <b>제목 복사</b>, <b>본문 전체 복사</b> 버튼으로 복사<br>③ 네이버 앱 글쓰기 → 붙여넣기 → 🖼 표시 줄을 지우고 <b>그 자리에 같은 번호 그림 첨부</b><br>④ 제목 입력 → 등록 → 카테고리·태그(한 줄씩 입력 후 Enter) → 발행</div>` : `① 아래 <b>사진을 길게 눌러 저장</b> (네이버에 직접 올려야 "사진 있는 글"로 인정돼요)<br>② 점선 상자 안 글 전체 선택 → 복사<br>③ 네이버 앱 글쓰기 → 붙여넣기 → 본문 맨 앞 누르고 <b>📷 아이콘 → 저장한 사진 첨부</b><br>④ 제목 입력 → 등록 → 카테고리·태그(한 줄씩 입력 후 Enter) → 발행</div>`}
<p><b>제목:</b> <span id="ttl">${esc(title)}</span> <button onclick="navigator.clipboard.writeText(document.getElementById('ttl').innerText).then(()=>{this.innerText='복사됐어요'})" style="font-size:15px;padding:6px 14px">제목 복사</button></p>
<p><b>카테고리:</b> ${cat}</p>
${arts.length ? artBlock : imgs.length ? `<p><b>① 저장할 사진 ${imgs.length}장</b> (각각 길게 눌러 저장 — JPG로 저장돼요)</p>` + imgs.map((u, n) => `<p><b>사진 ${n + 1}</b> (${where(n)})${shots[n] && shots[n].caption ? ' · ' + esc(shots[n].caption) : ''}</p>${u ? `<p><img src="${u}" alt="" style="max-width:100%;border-radius:8px"></p>` : `<p class="ai">사람이 안 나오는 사진을 못 찾았어요. 아래 문구를 ChatGPT나 Gemini에 붙여넣어 그림을 만들어 저장하세요.<br><b>한국의 제조 공장 현장, ${esc(shots[n].caption)}. 실제 사진처럼 사실적으로, 자연광, 사람 얼굴은 나오지 않게, 글자와 로고 없이, 가로 16:9</b></p>`}`).join('\n') : ''}
${cards.length ? `<p><b>스샷 ${cards.length}장</b> — 각각 길게 눌러 저장 → 본문의 📷 [스샷 N 자리] 줄을 지우고 같은 번호 스샷 넣기. 스샷 1은 글 맨 위(대표 사진).</p>` + cards.map((x, n) => `<p><b>스샷 ${n + 1}</b></p><p><img src="${cardDir}/${x}" alt="" style="max-width:100%;border-radius:8px"></p>`).join('\n') : ''}
${chart ? CHART_HTML(chart, chartAt) : ''}
<p><b>② 복사할 글</b> — 붙여넣은 뒤 ${IC} 표시 줄을 지우고 그 자리에 ${IN}을 넣으세요. ${IN} 번호대로 넣으면 돼요.</p>
<p><button onclick="var r=document.createRange();r.selectNodeContents(document.getElementById('copybox'));var s=getSelection();s.removeAllRanges();s.addRange(r);var ok=false;try{ok=document.execCommand('copy')}catch(e){}s.removeAllRanges();this.innerText=ok?'복사됐어요 ✔':'복사가 안 됐어요. 글을 길게 눌러 복사하세요'" style="font-size:17px;padding:12px 18px;width:100%;border:0;border-radius:10px;background:#1e3a5f;color:#fff;font-weight:bold">본문 전체 복사</button></p>
<div class="copy" id="copybox">
${paras2}
</div>
<p><button onclick="var r=document.createRange();r.selectNodeContents(document.getElementById('copybox'));var s=getSelection();s.removeAllRanges();s.addRange(r);var ok=false;try{ok=document.execCommand('copy')}catch(e){}s.removeAllRanges();this.innerText=ok?'복사됐어요 ✔':'복사가 안 됐어요. 글을 길게 눌러 복사하세요'" style="font-size:17px;padding:12px 18px;width:100%;border:0;border-radius:10px;background:#1e3a5f;color:#fff;font-weight:bold">본문 전체 복사</button></p>
<div class="tags"><b>태그</b> (한 줄씩 복사 → 붙여넣기 → Enter)<br>${tagList.map(t => `<div style="padding:4px 0;font-size:16px">${esc(t)}</div>`).join('')}</div>
</body></html>
`);
}

// 4) sitemap / feed / robots
// lastmod: 실제로 바뀐 날만 적는다 (매일 오늘 날짜로 갱신하면 신호로서 의미가 없다)
const gitDate = f => { try { return require('child_process').execSync(`git log -1 --format=%cs -- "${f}"`, { cwd: ROOT }).toString().trim() || today; } catch { return today; } };
const pages = [['', posts[0].date], ...['about.html', 'contact.html', 'privacy.html', 'apps/shift.html', 'apps/injury-rate.html', 'apps/convert.html', 'apps/dday.html', 'apps/ppe.html', 'apps/sling.html'].map(f => [f, gitDate(f)]),
  ...Object.keys(SECTIONS).map(s => [`${s}.html`, (posts.find(p => p.section === s) || { date: today }).date]),
  ...Object.keys(HUBS).map(h => [`${h}.html`, hubDate[h] || today])];
// 사이트맵 인덱스: 글 사이트맵(매일 갱신)과 페이지 사이트맵을 나눠 구글이 변경을 알아채기 쉽게 한다
const urlset = items => `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${items.map(([u, d]) => `  <url><loc>${u}</loc><lastmod>${d}</lastmod></url>`).join('\n')}
</urlset>
`;
write('sitemap-posts.xml', urlset(posts.filter(p => !p.noindex).map(p => [`${BASE}posts/${p.file}`, p.updated || p.date])));
write('sitemap-pages.xml', urlset(pages.map(([u, d]) => [`${BASE}${u}`, d])));
write('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>
<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <sitemap><loc>${BASE}sitemap-posts.xml</loc><lastmod>${posts.reduce((m, p) => (p.updated || p.date) > m ? (p.updated || p.date) : m, '')}</lastmod></sitemap>
  <sitemap><loc>${BASE}sitemap-pages.xml</loc><lastmod>${pages.reduce((m, [, d]) => d > m ? d : m, '')}</lastmod></sitemap>
</sitemapindex>
`);
write('feed.xml', `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
<channel>
  <title>현장노트</title>
  <link>${BASE}</link>
  <description>현장에서 일하는 사람을 위한 실무 노트. 자격증, 산업안전, 사고사례 분석, 장비·공구, 산업 트렌드, 현장 생활.</description>
  <language>ko</language>
  <atom:link href="${BASE}feed.xml" rel="self" type="application/rss+xml"/>
${posts.filter(p => !p.noindex).slice(0, 30).map(p => `  <item>
    <title>${esc(p.title)}</title>
    <link>${BASE}posts/${p.file}</link>
    <guid>${BASE}posts/${p.file}</guid>
    <pubDate>${new Date(p.date + 'T03:00:00+09:00').toUTCString()}</pubDate>
    <category>${esc((SECTIONS[p.section] || [''])[0])}</category>
    <description>${esc(p.summary)}</description>
  </item>`).join('\n')}
</channel>
</rss>
`);
write('robots.txt', `User-agent: *\nAllow: /\nDisallow: /naver/\nSitemap: ${BASE}sitemap.xml\n`);
console.log(`빌드 완료: 글 ${posts.length}편, 섹션 페이지 ${Object.keys(SECTIONS).length}개, sitemap·feed·robots 갱신`);
