// 교사회 포털 화면. 내용은 data/*.json 과 DB(backend.js)에 있습니다.
import { connect } from './backend.js';
import { member } from './member.js';
(() => {
  const $ = s => document.querySelector(s);
  const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
  const pad = n => String(n).padStart(2, '0');
  const D = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
  const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const wd = d => '일월화수목금토'[d.getDay()];
  const dot = s => s.replace(/-/g, '.');
  const span = e => { const d = D(e.date); return e.end ? `${d.getMonth() + 1}.${d.getDate()}~${D(e.end).getDate()}` : `${d.getMonth() + 1}.${d.getDate()}(${wd(d)})`; };
  const anchor = (kind, x) => `${kind}-${x.date}-${data[kind].filter(y => y.date === x.date).indexOf(x) + 1}`;
  const svg = p => `<svg viewBox="0 0 24 24" aria-hidden="true">${p}</svg>`;
  const ICON = { chat: '<path d="M4 5h16v11H10l-5 4v-4H4zM8 9h8M8 12h5"/>', mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M4 7l8 6 8-6"/>', user: '<circle cx="12" cy="8" r="4"/><path d="M4 21q0-7 8-7t8 7"/>', cup: '<path d="M5 9h11v6a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4zM16 10h2a2.500 2.500 0 0 1 0 5h-2M8 3v3M12 3v3"/>', photo: '<rect x="4" y="4" width="16" height="16" rx="4"/><circle cx="12" cy="12" r="3.600"/><path d="M16.600 7.400h.01"/>', book: '<path d="M12 6Q8 4 3 5v13q5-1 9 1 4-2 9-1V5q-5-1-9 1zM12 6v13"/>', home: '<path d="M4 11l8-7 8 7v9h-5v-6H9v6H4z"/>', horn: '<path d="M4 10v4h3l8 5V5L7 10zM19 9v6"/>', calendar: '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M8 3v4M16 3v4"/>', paper: '<path d="M6 3h9l4 4v14H6zM9 11h7M9 15h7"/>', tent: '<path d="M12 4L3 20h18zM12 11l-4 9M12 11l4 9"/>', grid: '<path d="M5 5h5v5H5zM14 5h5v5h-5zM5 14h5v5H5zM14 14h5v5h-5z"/>', down: '<path d="M12 4v11M7 11l5 5 5-5M5 20h14"/>', bible: '<path d="M6 3h13v18H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM12 7v9M9 10h6"/>', church: '<path d="M12 2v6M10 4h4M12 8l6 5v8H6v-8zM10 21v-4a2 2 0 0 1 4 0v4"/>', globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3q-7 9 0 18 7-9 0-18z"/>' };

  let team = null, turn = 0;
  const data = {}, now = new Date(), today = iso(now), CAFE = 'https://cafe.naver.com/maduteenager';
  let month = new Date(now.getFullYear(), now.getMonth(), 1), picked = '', tab = 'notices';

  const events = l => l.length ? `<ul class="evs">${l.map(e => `<li><b>${span(e)}</b><div>${esc(e.title)}${e.note ? `<small>${esc(e.note)}</small>` : ''}</div></li>`).join('')}</ul>` : '<p class="empty">등록된 일정이 없습니다.</p>';
  const upcoming = () => data.events.filter(e => (e.end || e.date) >= today);
  const inMonth = (y, m) => data.events.filter(e => e.date.startsWith(`${y}-${pad(m + 1)}`));
  const board = (kind, n = 5) => kind === 'lessons'
    ? (data.lessons.current.length ? `<ul class="list">${data.lessons.current.slice(0, n).map(l => `<li><a href="#lessons"><b>${esc(l.title)}</b><time>${dot(l.date)}</time></a></li>`).join('')}</ul>` : `<ul class="list"><li><a href="#lessons"><b>2026년 교리 일정</b><time>${data.lessons.past.length}건</time></a></li></ul>`)
    : `<ul class="list">${data[kind].slice(0, n).map(x => `<li><a href="#${anchor(kind, x)}"><b>${x.pin ? '<span class="tag">공지</span>' : ''}${esc(x.title)}</b><time>${dot(x.date)}</time></a></li>`).join('')}</ul>`;
  const box = (title, key, body, cls = '') => `<section class="box ${cls}"><div class="top"><h2>${title}</h2><a href="#${key}">더보기</a></div>${body}</section>`;
  const links = () => `<div class="links">${data.links.map(l => `<a href="${esc(l.url)}" target="_blank" rel="noopener"><i>${svg(ICON[l.icon])}</i>${esc(l.name)}</a>`).join('')}</div>`;
  const ddayParts = () => {
    const e = upcoming().find(x => x.main) || upcoming()[0];
    if (!e) return null;
    const n = Math.round((D(e.date) - D(today)) / 864e5);
    const notice = data.notices.find(x => x.pin && x.title.includes(e.title));
    return { n: n > 0 ? `D-${n}` : 'D-DAY', title: e.title, when: span(e), note: e.note || '', href: e.title === '겨울피정' && data.menu.some(m => m.id === 'retreat') ? 'retreat' : notice ? anchor('notices', notice) : 'calendar' };
  };
  const dday = () => {
    const d = ddayParts(); if (!d) return '';
    return `<a class="dday" href="#${d.href}"><strong>${d.n}</strong><div><h2>${esc(d.title)}</h2><p>${d.when}${d.note ? ` / ${esc(d.note)}` : ''}</p></div></a>`;
  };
  function calendar() {
    const y = month.getFullYear(), m = month.getMonth(), last = new Date(y, m + 1, 0).getDate();
    let cells = [...'일월화수목금토'].map(w => `<span>${w}</span>`).join('') + '<i></i>'.repeat(month.getDay());
    for (let d = 1; d <= last; d++) {
      const key = `${y}-${pad(m + 1)}-${pad(d)}`, e = data.events.find(x => key >= x.date && key <= (x.end || x.date));
      cells += `<button type="button" data-day="${key}" class="${[e && 'ev', key === today && 'today', !((month.getDay() + d - 1) % 7) && 'sun'].filter(Boolean).join(' ')}" aria-pressed="${key === picked}" aria-label="${m + 1}월 ${d}일${e ? ' ' + esc(e.title) : ''}">${d}</button>`;
    }
    return `<div class="top"><button type="button" data-move="-1" aria-label="이전 달">‹</button><h2>${y}. ${m + 1}.</h2><button type="button" data-move="1" aria-label="다음 달">›</button></div><div class="grid">${cells}</div>${events(picked ? data.events.filter(x => picked >= x.date && picked <= (x.end || x.date)) : inMonth(y, m))}`;
  }
  const cal = () => `<section class="box cal" id="cal">${calendar()}</section>`;
  const until2w = iso(new Date(now.getFullYear(), now.getMonth(), now.getDate() + 13));
  const soon = () => upcoming().filter(e => e.date <= until2w);
  const week = () => {
    return `<div class="week">${[...Array(14).keys()].map(i => { const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i), k = iso(d), e = data.events.some(x => k >= x.date && k <= (x.end || x.date)); return `<span class="${e ? 'ev ' : ''}${k === today ? 'today' : ''}">${wd(d)}<b>${d.getDate()}</b><i></i></span>`; }).join('')}</div>`; };

  const HOME = () => `<div class="home">${links()}<div class="two"><div class="col">${dday()}<div id="extra"></div>
      <section class="box weekbox mobile"><div class="top"><h2>앞으로 2주 일정</h2><a href="#calendar">전체 일정</a></div>${week()}${events(soon())}</section>
      <section class="box board"><div class="tabs" role="tablist">${['notices', 'minutes', 'lessons'].filter(k => data.menu.some(m => m.id === k)).map(k => `<button type="button" role="tab" id="tab-${k}" data-tab="${k}" aria-controls="panel" aria-selected="${k === tab}">${data.menu.find(m => m.id === k).name}</button>`).join('')}</div><div id="panel" role="tabpanel">${board(tab)}</div></section>
      <div class="desktop">${box('앞으로 2주 일정', 'calendar', events(soon()))}</div></div><div class="col desktop">${cal()}</div></div></div>`;
  const PAGE = {
    retreat() {
      const R = data.retreat, n = Math.round((D(R.start) - D(today)) / 864e5), list = data.notices.filter(x => x.topic === 'retreat');
      const days = data.events.filter(e => e.title.includes('피정'));
      return `<h1>겨울피정</h1><section class="hero"><strong>${n > 0 ? `D-${n}` : n > -2 ? '진행 중' : '종료'}</strong><div><h2>${esc(R.title)}</h2><dl>${R.info.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl></div></section>
        <section><h2>피정 공지</h2>${list.length ? `<ul class="list">${list.map(x => `<li><a href="#${anchor('notices', x)}"><b>${esc(x.title)}</b><time>${dot(x.date)}</time></a></li>`).join('')}</ul>` : '<p class="empty">등록된 공지가 없습니다.</p>'}</section>
        <div class="months">${R.sections.map(s => `<article><h2>${esc(s.h)}</h2><ul>${s.items.map(i => `<li>${esc(i)}</li>`).join('')}</ul></article>`).join('')}</div>
        <div class="months"><section><h2>피정 일정</h2>${events(days)}</section><section><h2>자료실</h2>${R.files.length ? `<ul class="list">${R.files.map(f => `<li><a href="${esc(f.url)}" target="_blank" rel="noopener"><b>${esc(f.title)}</b><time>${dot(f.date)}</time></a></li>`).join('')}</ul>` : '<p class="empty">등록된 자료가 없습니다.</p>'}</section></div>`;
    },
    notices: () => `<h1>공지사항</h1>${data.notices.map(n => `<article id="${anchor('notices', n)}"><time>${dot(n.date)}</time><h2>${n.pin ? '<span class="tag">공지</span>' : ''}${esc(n.title)}</h2><ul>${n.body.map(b => `<li>${esc(b)}</li>`).join('')}</ul></article>`).join('')}`,
    all: () => `<h1>전체 메뉴</h1><div class="all">${data.menu.map(m => `<a href="#${m.id}">${svg(ICON[m.icon])}${esc(m.name)}</a>`).join('')}<button type="button" data-open="theme"><i class="swatch"></i>테마 설정</button>${canInstall() ? `<button type="button" data-open="install">${svg(ICON.down)}앱 설치</button>` : ''}</div>`,
    minutes: () => `<h1>회의록</h1>${data.minutes.map(m => `<article id="${anchor('minutes', m)}"><time>${dot(m.date)}</time><h2>${esc(m.title)}</h2>${m.sections.map((s, i) => `<h3>${i + 1}. ${esc(s.h)}</h3><ul>${s.items.map(x => `<li>${esc(x)}</li>`).join('')}</ul>`).join('')}</article>`).join('')}`,
    calendar: () => `<h1>일정</h1><div class="months">${[...new Set(data.events.map(e => e.date.slice(0, 7)))].filter(k => k >= today.slice(0, 7)).map(k => { const [y, m] = k.split('-').map(Number); return `<section><h2>${y}년 ${m}월</h2>${events(inMonth(y, m - 1))}</section>`; }).join('')}</div>`,
    lessons: () => { const L = data.lessons; return `<h1>교리자료</h1><section><h2>2027년 교안</h2>${L.current.length ? `<ul class="list">${L.current.map(l => `<li><a href="${esc(l.url)}" target="_blank" rel="noopener"><b>${esc(l.title)}</b><time>${dot(l.date)}</time></a></li>`).join('')}</ul>` : '<p class="empty">등록된 자료가 없습니다.</p>'}<p class="empty">제출기한: 반별 교리 2주 전, 전체 교리 3주 전</p></section><div id="extra"></div><section><div class="top"><h2>2026년 교리 일정</h2><a href="${CAFE}" target="_blank" rel="noopener">카페 자료실</a></div><table><thead><tr><th>날짜</th><th>구분</th><th>주제</th></tr></thead><tbody>${L.past.map(r => `<tr>${r.map(c => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></section>`; }
  };
  function results(q) {
    const hit = (...t) => t.join(' ').toLowerCase().includes(q.toLowerCase());
    const mk = s => esc(s).replace(new RegExp(esc(q).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi'), m => `<mark>${m}</mark>`);
    const out = [...data.notices.filter(n => hit(n.title, ...n.body)).map(n => ['공지사항', n.title, anchor('notices', n), n.body.find(b => hit(b))]),
      ...data.minutes.flatMap(m => m.sections.filter(s => hit(s.h, ...s.items)).map(s => ['회의록', s.h, anchor('minutes', m), s.items.find(i => hit(i))])),
      ...data.events.filter(e => hit(e.title, e.note || '')).map(e => ['일정', e.title, 'calendar', span(e)]),
      ...(data.menu.some(m => m.id === 'retreat') ? data.retreat.sections.flatMap(s => s.items.filter(i => hit(i, s.h)).map(i => ['겨울피정', i, 'retreat', s.h])) : []),
      ...data.lessons.past.filter(r => hit(r[2])).map(r => ['교리자료', r[2], 'lessons', '2026. ' + r[0]])];
    return `<h1>‘${esc(q)}’ 검색결과 ${out.length}건</h1><section>${out.length ? `<ul class="list">${out.map(([k, t, h, s]) => `<li><a href="#${h}"><div><b>${mk(t)}</b>${s ? `<br><small>${mk(s)}</small>` : ''}</div><time>${k}</time></a></li>`).join('')}</ul>` : '<p class="empty">검색결과가 없습니다.</p>'}</section>`;
  }
  function draw(focus) {
    if (!data.notices) return;
    const h = decodeURIComponent(location.hash.slice(1)), key = h.split('-')[0], mine = team?.has(key), v = mine || PAGE[key] && (key === 'all' || data.menu.some(m => m.id === key)) ? key : 'home', my = ++turn;
    const cur = k => k === v ? ' aria-current="page"' : '';
    $('#menu').innerHTML = data.menu.map(m => `<a href="#${m.id}"${m.bottom ? '' : ' class="desktop"'}${cur(m.id)}>${svg(ICON[m.icon])}${esc(m.name)}</a>`).join('')
      + `<a href="#all" class="mobile"${v === 'all' || !data.menu.find(m => m.id === v)?.bottom ? ' aria-current="page"' : ''}>${svg(ICON.grid)}전체</a>`;
    $('#view').className = v === 'home' ? '' : 'page';
    $('#account').innerHTML = team ? team.account() : '';
    if (mine) {
      if (focus) { $('#view').innerHTML = '<p class="empty">불러오는 중입니다.</p>'; scrollTo(0, 0); }
      team.page(key, h.slice(key.length + 1)).then(html => { if (my === turn) $('#view').innerHTML = html; }, e => { if (my === turn) $('#view').innerHTML = `<section><p class="empty">${esc(team.why(e))}</p></section>`; });
      if (focus) $('#view').focus({ preventScroll: true });
      return;
    }
    $('#view').innerHTML = v === 'home' ? HOME() : PAGE[v]();
    if (team?.extra[v]) team.extra[v]().then(html => { if (my === turn && $('#extra')) $('#extra').innerHTML = html; }).catch(console.error);
    const t = h.includes('-') && document.getElementById(h);
    if (t) t.scrollIntoView({ block: 'center' }); else if (focus) scrollTo(0, 0);
    if (focus) $('#view').focus({ preventScroll: true });
  }
  $('#view').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b || b.dataset.open) return;
    if (b.dataset.tab) { tab = b.dataset.tab; document.querySelectorAll('[data-tab]').forEach(x => x.setAttribute('aria-selected', x === b)); $('#panel').innerHTML = board(tab); return; }
    let again;
    if (b.dataset.move) { month = new Date(month.getFullYear(), month.getMonth() + +b.dataset.move, 1); picked = ''; again = `[data-move="${b.dataset.move}"]`; }
    if (b.dataset.day) { picked = picked === b.dataset.day ? '' : b.dataset.day; again = `[data-day="${b.dataset.day}"]`; }
    if (again) { $('#cal').innerHTML = calendar(); $('#cal').querySelector(again).focus(); }
  });
  $('#search').addEventListener('submit', e => { e.preventDefault(); const q = $('#q').value.trim(); if (!q || !data.notices) return; turn++; $('#view').className = 'page'; $('#view').innerHTML = results(q); scrollTo(0, 0); });
  document.addEventListener('click', e => { const a = e.target.closest('a[href^="#"]'); if (a && a.getAttribute('href') === (location.hash || '#home')) { e.preventDefault(); draw(true); } });
  addEventListener('hashchange', () => draw(true));
  // 테마
  const THEMES = [['pink', '마두 핑크', '#e42b6e', '#f99d1b'], ['lime', '코발트 라임', '#2b3bff', '#c8f542']];
  const setTheme = id => {
    const t = THEMES.find(x => x[0] === id) || THEMES[0];
    document.documentElement.dataset.themeColor = t[0];
    $('meta[name=theme-color]').content = t[2];
    try { localStorage.setItem('ttobagi-theme', t[0]); } catch {}
    $('#themes').innerHTML = THEMES.map(x => `<button type="button" id="theme-${x[0]}" data-theme-id="${x[0]}" aria-pressed="${x === t}"><i class="swatch" style="--x:${x[2]};--y:${x[3]}"></i>${x[1]}</button>`).join('');
  };
  $('#themes').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { setTheme(b.dataset.themeId); $('#theme-' + b.dataset.themeId).focus(); } });
  setTheme(document.documentElement.dataset.themeColor);

  // 앱 설치
  const ua = navigator.userAgent, kakao = /KAKAOTALK/i.test(ua), ios = /iPhone|iPad|iPod/.test(ua), android = /Android/.test(ua);
  const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  let installer = null;
  function canInstall() { return !standalone && (installer || ios || android); }
  const showInstall = () => { $('#install').hidden = !canInstall(); if (location.hash === '#all') draw(false); };
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); installer = e; showInstall(); });
  addEventListener('appinstalled', () => { installer = null; $('#install').hidden = true; });
  $('#install').hidden = !canInstall();
  async function install() {
    if (installer) { const p = installer; installer = null; p.prompt(); await p.userChoice; return; }
    const steps = ios ? ['Safari 하단의 공유 버튼 선택', '‘홈 화면에 추가’ 선택', '오른쪽 위 ‘추가’ 선택'] : ['Chrome 오른쪽 위 메뉴(⋮) 선택', '‘홈 화면에 추가’ 또는 ‘앱 설치’ 선택'];
    if (kakao) steps.unshift(`카카오톡 메뉴에서 ‘다른 브라우저로 열기’ 선택 (${ios ? 'Safari' : 'Chrome'})`);
    $('#steps').innerHTML = steps.map(s => `<li>${s}</li>`).join('');
    $('#d-install').showModal();
  }
  document.addEventListener('click', e => { const b = e.target.closest('[data-open]'); if (!b) return; b.dataset.open === 'theme' ? $('#d-theme').showModal() : install(); });
  if ('serviceWorker' in navigator && location.hostname.endsWith('github.io')) navigator.serviceWorker.register('sw.js').catch(() => {});

  // DB에 등록한 공지, 일정, 교안을 data/*.json 내용과 합칩니다.
  let api, base;
  async function merge() {
    const [notices, events, lessons] = await Promise.all([api.notices(), api.events(), api.lessons()]);
    data.notices = [...notices.map(n => ({ ...n, body: n.body.split('\n').filter(Boolean) })), ...base.notices].sort((a, b) => b.date.localeCompare(a.date));
    data.events = [...events.map(e => ({ ...e, end: e.end_date })), ...base.events].sort((a, b) => a.date.localeCompare(b.date));
    data.lessons.current = [...lessons, ...base.lessons].sort((a, b) => b.date.localeCompare(a.date));
  }
  async function start() {
    api = await connect(); if (!api) return;
    await Promise.all([api.start().catch(console.error), merge().catch(console.error)]);
    const reload = async () => { await merge().catch(console.error); draw(false); };
    team = member(api, { esc, dot, D, wd, svg, ICON, today, redraw: () => draw(false), reload });
    data.menu.splice(data.menu.length, 0, ...team.menu);
    document.body.classList.toggle('demo', !!api.demo);
    draw(false);
  }

  Promise.all(['menu', 'retreat', 'notices', 'events', 'minutes', 'lessons', 'links'].map(async k => { const r = await fetch(`data/${k}.json`); if (!r.ok) throw new Error(k); return [k, await r.json()]; })).then(all => {
    Object.assign(data, Object.fromEntries(all));
    // until 날짜가 지난 메뉴는 자동으로 숨기고, 모바일 하단에는 앞에서부터 4개만 둡니다.
    data.menu = data.menu.filter(m => !m.until || m.until >= today);
    data.menu.filter(m => m.bottom).slice(4).forEach(m => { m.bottom = false; });
    for (const k of ['notices', 'minutes']) data[k].sort((a, b) => b.date.localeCompare(a.date));
    data.events.sort((a, b) => a.date.localeCompare(b.date));
    base = { notices: data.notices, events: data.events, lessons: data.lessons.current };
    draw(false);
    start().catch(console.error);
  }).catch(() => { $('#view').innerHTML = '<p class="empty">페이지를 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.</p>'; });
})();
