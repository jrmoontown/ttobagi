// 로그인해야 쓰는 화면: 자유게시판, 교감 건의사항, 마이페이지, 교감단 관리
export function member(api, { esc, dot, D, wd, svg, ICON, today, redraw, reload }) {
  const $ = s => document.querySelector(s);
  const ROLE = { pending: '승인 대기', teacher: '교사', leader: '교감단', admin: '교감' }, STATUS = { open: '접수', review: '검토 중', done: '답변 완료' };
  const BOARD = { board: ['free', '자유게시판'], suggest: ['suggest', '교감 건의사항'], leaders: ['leader', '교감단 게시판'] };
  const me = () => api.me, member = () => me() && me().role !== 'pending' && !me().must_change, admin = () => me()?.role === 'admin', leader = () => admin() || me()?.role === 'leader';
  const name = p => esc(p?.name || '탈퇴 회원');
  const when = t => { const d = new Date(t), p = n => String(n).padStart(2, '0'); return `${d.getFullYear()}.${p(d.getMonth() + 1)}.${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`; };
  const md = s => { const d = D(s); return `${d.getMonth() + 1}.${d.getDate()}(${wd(d)})`; };
  const text = s => esc(s).replace(/https?:\/\/[^\s<]+/g, u => `<a class="url" href="${u}" target="_blank" rel="noopener">${u}</a>`);
  const left = s => Math.round((D(s) - D(today)) / 864e5);
  const due = t => { if (t.done_at) return `<span class="tag ok">${t.kind === 'lesson' ? '제출' : '완료'}</span>`; const n = left(t.due); return `<span class="tag${n <= 3 ? ' hot' : ''}">${n < 0 ? `${-n}일 지남` : n ? `D-${n}` : '오늘까지'}</span>`; };
  const field = (label, input) => `<label class="field"><span>${label}</span>${input}</label>`;
  const send = (label = '등록') => `<button class="btn" type="submit">${label}</button>`;
  const del = (act, id, label = '삭제') => `<button type="button" class="mini" data-act="${act}" data-id="${id}">${label}</button>`;
  const none = s => `<p class="empty">${s}</p>`;
  let people = [], open = null, files = [];

  const pw = (name, auto, more = '') => `<input name="${name}" type="password" required maxlength="50" autocomplete="${auto}"${more}>`;
  const user = '<input name="name" required maxlength="10" autocomplete="username" placeholder="실명 (예: 홍길동)">';
  const twice = `${field('새 비밀번호 (4자 이상)', pw('next', 'new-password', ' minlength="4"'))}${field('새 비밀번호 확인', pw('again', 'new-password'))}`;
  const gate = () => !me()
    ? `<section class="gate"><h2>로그인</h2><form data-form="login">${field('이름', user)}${field('비밀번호', pw('password', 'current-password'))}${send('로그인')}</form><p class="hint">한 번 로그인하면 로그아웃할 때까지 유지됩니다.<br>교감에게 등록된 교사의 초기비밀번호는 0000입니다.</p>
      <details><summary>회원가입</summary><form data-form="signup">${field('이름', user)}${twice.replaceAll('새 비밀번호', '비밀번호')}${send('가입')}</form><p class="hint">교감이 승인한 뒤 이용할 수 있습니다.</p></details></section>`
    : me().must_change
      ? `<section class="gate"><h2>비밀번호 변경</h2><p>${name(me())} 선생님, 초기비밀번호를 본인 비밀번호로 변경해 주세요.</p><form data-form="password">${field('현재 비밀번호', pw('current', 'current-password'))}${twice}${send('변경')}</form>${del('logout', '', '로그아웃')}</section>`
      : `<section class="gate"><h2>승인 대기 중입니다</h2><p>${name(me())} 선생님, 교감이 승인하면 이용할 수 있습니다.</p>${del('logout', '', '로그아웃')}</section>`;

  async function board(key, arg) {
    const [kind, title] = BOARD[key];
    if (arg === 'new') return write(key);
    if (arg) return read(key, arg);
    const list = await api.posts(kind);
    return `<div class="top"><h1>${title}</h1><a class="btn" href="#${key}-new">글쓰기</a></div>
      <section>${list.length ? `<ul class="list posts">${list.map(p => `<li><a href="#${key}-${p.id}"><div><b>${p.is_private ? '<span class="tag">비공개</span>' : ''}${esc(p.title)}${p.comments[0].count ? ` <em>[${p.comments[0].count}]</em>` : ''}</b><small>${name(p.author)} · ${when(p.created_at)}${p.images.length ? ` · 사진 ${p.images.length}` : ''}</small></div>${kind === 'suggest' ? `<span class="tag${p.status === 'done' ? ' ok' : ''}">${STATUS[p.status]}</span>` : ''}</a></li>`).join('')}</ul>` : none('등록된 글이 없습니다.')}</section>`;
  }
  function write(key, p) {
    const kind = BOARD[key][0]; files = [];
    return `<h1>${p ? '글 수정' : `${BOARD[key][1]} 글쓰기`}</h1><section><form data-form="post" data-key="${key}" data-id="${p?.id || ''}">
      ${field('제목', `<input name="title" required maxlength="100" value="${esc(p?.title || '')}">`)}${field('내용', `<textarea name="body" rows="8" maxlength="10000"${kind === 'free' ? '' : ' required'}>${esc(p?.body || '')}</textarea>`)}
      ${kind === 'suggest' ? `<fieldset class="pick"><legend>공개 여부</legend><label><input type="radio" name="open" value="1"${p?.is_private ? '' : ' checked'}>공개 (교사 모두)</label><label><input type="radio" name="open" value=""${p?.is_private ? ' checked' : ''}>비공개 (교감과 작성자)</label></fieldset>` : ''}
      ${kind === 'free' && !p ? `<label class="btn sub">사진 추가<input type="file" id="photos" accept="image/*" multiple hidden></label><small class="hint">10장까지, 자동으로 용량을 줄여 등록합니다.</small><div class="thumbs" id="thumbs"></div>` : ''}
      ${send(p ? '저장' : '등록')}</form></section>`;
  }
  async function read(key, id) {
    const p = await api.post(id);
    if (!p || p.board !== BOARD[key][0]) return `<h1>${BOARD[key][1]}</h1><section>${none('삭제되었거나 볼 수 없는 글입니다.')}</section>`;
    const [urls, comments] = await Promise.all([api.photos(p.images), api.comments(id)]), mine = p.author?.id === me().id;
    open = p;
    return `<a class="back" href="#${key}">‹ ${BOARD[key][1]}</a><article class="post"><h2>${p.is_private ? '<span class="tag">비공개</span>' : ''}${esc(p.title)}</h2><div class="top"><small>${name(p.author)} · ${when(p.created_at)}</small><span>${mine ? del('edit', id, '수정') : ''}${mine || admin() ? del('delpost', id) : ''}</span></div>
      <div class="body">${text(p.body)}</div>${urls.map((u, i) => `<a href="${esc(u)}" target="_blank" rel="noopener"><img class="photo" src="${esc(u)}" alt="첨부 사진 ${i + 1}" loading="lazy"></a>`).join('')}
      ${p.board === 'suggest' ? (admin() ? `<div class="pick status">${Object.entries(STATUS).map(([k, v]) => `<button type="button" class="mini" data-act="status" data-id="${id}" data-v="${k}" aria-pressed="${p.status === k}">${v}</button>`).join('')}</div>` : `<p><span class="tag">${STATUS[p.status]}</span></p>`) : ''}</article>
      <section><h2>댓글 ${comments.length}</h2><ul class="comments">${comments.map(c => `<li><div class="top"><small>${name(c.author)} · ${when(c.created_at)}</small>${c.author?.id === me().id || admin() ? del('delcomment', c.id) : ''}</div><div class="body">${text(c.body)}</div></li>`).join('')}</ul>
      <form data-form="comment" data-id="${id}">${field('댓글 쓰기', '<textarea name="body" rows="2" required maxlength="2000"></textarea>')}${send()}</form></section>`;
  }

  const taskItem = t => `<li><div class="top"><div><b>${t.kind === 'lesson' ? '[교안] ' : ''}${esc(t.title)}</b><small>${t.kind === 'lesson' ? `교리 ${md(t.lesson_date)} · 제출기한 ` : '기한 '}${md(t.due)}</small>${t.detail ? `<small>${text(t.detail)}</small>` : ''}</div>${due(t)}</div>
    ${t.done_at ? del('undone', t.id, '완료 취소') : t.kind === 'lesson' ? `<form class="inline" data-form="lesson" data-id="${t.id}"><input name="link" type="url" required pattern="https?://.*" maxlength="1000" placeholder="교안 주소(카페, 드라이브 링크)" aria-label="교안 주소">${send('제출')}</form>` : `<button type="button" class="btn sub" data-act="done" data-id="${t.id}">완료</button>`}</li>`;
  const mine = l => l.filter(t => t.assignee?.id === me().id);

  async function my() {
    const [tasks, absences, push] = await Promise.all([api.tasks(), api.absences(), pushState()]);
    const m = mine(tasks), todo = m.filter(t => !t.done_at), done = m.filter(t => t.done_at).slice(-5), abs = absences.filter(a => a.user?.id === me().id && a.date >= today);
    return `<div class="top"><h1>마이페이지</h1>${del('logout', '', '로그아웃')}</div>
      <section><h2>${name(me())} <span class="tag">${ROLE[me().role]}</span></h2>${leader() ? '<p class="row"><a class="btn sub" href="#manage">교감단 관리</a><a class="btn sub" href="#leaders">교감단 게시판</a></p>' : ''}</section>
      <section><h2>내 할 일 ${todo.length}</h2>${todo.length ? `<ul class="tasks">${todo.map(taskItem).join('')}</ul>` : none('남은 할 일이 없습니다.')}${done.length ? `<details><summary>완료한 일</summary><ul class="tasks">${done.map(taskItem).join('')}</ul></details>` : ''}</section>
      <section><h2>불참 입력</h2>${abs.length ? `<ul class="tasks">${abs.map(a => `<li class="top"><div><b>${md(a.date)}</b><small>${esc(a.reason)}</small></div>${del('delabsence', a.id, '취소')}</li>`).join('')}</ul>` : ''}
        <form data-form="absence">${field('날짜', `<input type="date" name="date" required min="${today}">`)}${field('사유', '<input name="reason" maxlength="200" placeholder="교감단만 볼 수 있습니다">')}${send()}</form></section>
      <section><h2>푸시 알림</h2><p>${push.text}</p>${push.act ? `<button type="button" class="btn" data-act="${push.act}">${push.label}</button>` : ''}${push.act === 'pushoff' ? del('pushtest', '', '시험 알림 받기') : ''}</section>
      <section><h2>비밀번호 변경</h2><form data-form="password"><input type="hidden" name="name" autocomplete="username" value="${esc(me().name)}">${field('현재 비밀번호', pw('current', 'current-password'))}${twice}${send('변경')}</form></section>`;
  }

  // 교안 담당표 (교리자료 메뉴 아래)
  async function lessons() {
    if (!member()) return '';
    const l = (await api.tasks()).filter(t => t.kind === 'lesson' && t.lesson_date >= today).sort((a, b) => a.lesson_date.localeCompare(b.lesson_date));
    return `<section><h2>교안 담당</h2>${l.length ? `<table><thead><tr><th>교리일</th><th>주제</th><th>담당</th><th>제출기한</th></tr></thead><tbody>${l.map(t => `<tr><td>${md(t.lesson_date)}</td><td>${esc(t.title)}</td><td>${name(t.assignee)}</td><td>${md(t.due)}<br>${due(t)}</td></tr>`).join('')}</tbody></table>` : none('배정된 교안이 없습니다.')}</section>`;
  }
  async function home() {
    if (!member()) return '';
    const l = mine(await api.tasks()).filter(t => !t.done_at);
    return `<section class="box"><div class="top"><h2>내 할 일 ${l.length}</h2><a href="#my">마이페이지</a></div>${l.length ? `<ul class="list">${l.slice(0, 3).map(t => `<li><a href="#my"><b>${t.kind === 'lesson' ? '[교안] ' : ''}${esc(t.title)}</b>${due(t)}</a></li>`).join('')}</ul>` : none('남은 할 일이 없습니다.')}</section>`;
  }

  async function manage() {
    if (!leader()) return `<h1>교감단 관리</h1><section>${none('교감단만 볼 수 있습니다.')}</section>`;
    const [all, tasks, absences, notices, events, log, first] = await Promise.all([api.people(), api.tasks(), api.absences(), api.notices(), api.events(), admin() ? api.pushLog() : [], admin() ? api.initial() : []]);
    people = all.filter(p => p.role !== 'pending');
    const wait = all.filter(p => p.role === 'pending'), checks = `<fieldset class="pick"><legend>담당교사</legend>${people.map(p => `<label><input type="checkbox" name="who" value="${p.id}">${name(p)}</label>`).join('')}</fieldset>`;
    const act = tasks.filter(t => !t.done_at || left(t.due) > -14), abs = absences.filter(a => a.date >= today);
    const A = !admin() ? '' : `
      ${wait.length ? `<section><h2>가입 승인 ${wait.length}</h2><ul class="tasks">${wait.map(p => `<li class="top"><b>${name(p)}</b><button type="button" class="btn" data-act="approve" data-id="${p.id}">승인</button></li>`).join('')}</ul></section>` : ''}
      <section><h2>푸시 알림 보내기</h2><form data-form="push">${field('제목', '<input name="title" required maxlength="60">')}${field('내용', '<textarea name="body" rows="2" maxlength="200"></textarea>')}
        ${field('누르면 열리는 화면', `<select name="url"><option value="#home">홈</option><option value="#notices">공지사항</option><option value="#calendar">일정</option><option value="#board">자유게시판</option><option value="#my">마이페이지</option></select>`)}
        <details><summary>받는 사람 선택 (선택하지 않으면 전체)</summary>${checks.replace('담당교사', '받는 사람')}</details>${send('보내기')}</form>
        ${log.length ? `<ul class="tasks">${log.map(l => `<li><b>${esc(l.title)}</b><small>${when(l.created_at)} · ${l.people}명 수신</small></li>`).join('')}</ul>` : ''}</section>
      <section><h2>할 일·교안 배정</h2><form data-form="task"><fieldset class="pick"><legend>구분</legend><label><input type="radio" name="kind" value="task" checked>할 일</label><label><input type="radio" name="kind" value="2">반별 교안</label><label><input type="radio" name="kind" value="3">전체 교안</label></fieldset>
        ${field('제목', '<input name="title" required maxlength="100" placeholder="할 일 또는 교리 주제">')}<div data-lesson hidden>${field('교리일', '<input type="date" name="lesson_date">')}</div>${field('기한', '<input type="date" name="due" required>')}${field('내용', '<textarea name="detail" rows="2" maxlength="2000"></textarea>')}${checks}
        <label class="check"><input type="checkbox" name="push" checked>담당교사에게 푸시 알림 보내기</label>${send('배정')}</form></section>`;
    return `<h1>교감단 관리</h1>${A}
      <section><h2>배정 현황</h2>${act.length ? `<ul class="tasks">${act.map(t => `<li class="top"><div><b>${t.kind === 'lesson' ? '[교안] ' : ''}${esc(t.title)}</b><small>${name(t.assignee)} · 기한 ${md(t.due)}</small></div><span class="row">${due(t)}${admin() ? del('deltask', t.id) : ''}</span></li>`).join('')}</ul>` : none('배정된 일이 없습니다.')}</section>
      <section><h2>불참 현황</h2>${abs.length ? `<ul class="tasks">${[...new Set(abs.map(a => a.date))].map(d => { const l = abs.filter(a => a.date === d); return `<li><b>${md(d)} ${l.length}명</b><small>${l.map(a => name(a.user) + (a.reason ? ` (${esc(a.reason)})` : '')).join(', ')}</small></li>`; }).join('')}</ul>` : none('등록된 불참이 없습니다.')}</section>
      <section><h2>공지 등록</h2><p class="hint">로그인하지 않은 사람에게도 공개됩니다.</p><form data-form="notice">${field('제목', '<input name="title" required maxlength="100">')}${field('내용', '<textarea name="body" rows="4" required maxlength="5000"></textarea>')}<label class="check"><input type="checkbox" name="pin">중요 공지</label><label class="check"><input type="checkbox" name="retreat">겨울피정 메뉴에도 표시</label>${admin() ? '<label class="check"><input type="checkbox" name="push">푸시 알림도 보내기</label>' : ''}${send()}</form>
        ${notices.length ? `<ul class="tasks">${notices.map(n => `<li class="top"><div><b>${esc(n.title)}</b><small>${dot(n.date)}</small></div>${del('delnotice', n.id)}</li>`).join('')}</ul>` : ''}</section>
      <section><h2>일정 등록</h2><p class="hint">로그인하지 않은 사람에게도 공개됩니다.</p><form data-form="event">${field('제목', '<input name="title" required maxlength="100">')}${field('시작일', '<input type="date" name="date" required>')}${field('종료일 (하루 일정이면 비움)', '<input type="date" name="end_date">')}${field('장소·시간', '<input name="note" maxlength="200">')}${send()}</form>
        ${events.length ? `<ul class="tasks">${events.map(n => `<li class="top"><div><b>${esc(n.title)}</b><small>${dot(n.date)}</small></div>${del('delevent', n.id)}</li>`).join('')}</ul>` : ''}</section>
      ${admin() ? `<section><h2>교사 등록</h2><form data-form="register">${field('이름 (여러 명은 쉼표로 구분)', '<textarea name="names" rows="2" required placeholder="홍길동, 김하늘"></textarea>')}${send()}</form><p class="hint">초기비밀번호는 0000이고, 처음 로그인할 때 본인 비밀번호로 변경합니다.</p></section>
      <section><h2>교사 권한</h2><ul class="tasks">${people.map(p => `<li class="top"><div><b>${name(p)}</b>${first.includes(p.id) ? '<small>초기비밀번호 상태</small>' : ''}${p.id === me().id ? '' : del('reset', p.id, '비밀번호 초기화')}</div>${p.id === me().id ? '<span class="tag">교감</span>' : `<select data-role="${p.id}" aria-label="${name(p)} 권한">${['teacher', 'leader', 'admin', 'pending'].map(r => `<option value="${r}"${r === p.role ? ' selected' : ''}>${r === 'pending' ? '이용 중지' : ROLE[r]}</option>`).join('')}</select>`}</li>`).join('')}</ul></section>` : ''}`;
  }

  // 사진: 긴 변 1600px, 장당 약 400KB 이하 JPEG 로 줄입니다. 촬영 위치 정보도 함께 지워집니다.
  async function shrink(file) {
    const img = await createImageBitmap(file, { imageOrientation: 'from-image' }).catch(() => { throw new Error(`‘${file.name}’ 사진을 읽지 못했습니다.`); });
    const k = Math.min(1, 1600 / Math.max(img.width, img.height)), c = document.createElement('canvas');
    c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
    const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height); img.close();
    let out;
    for (const q of [.82, .7, .55, .4]) { out = await new Promise(r => c.toBlob(r, 'image/jpeg', q)); if (out.size <= 400 * 1024) break; }
    return out;
  }
  const size = n => n > 1048576 ? `${(n / 1048576).toFixed(1)}MB` : `${Math.round(n / 1024)}KB`;
  function thumbs() {
    $('#thumbs').innerHTML = files.map((f, i) => `<figure><img src="${f.url}" alt="선택한 사진 ${i + 1}"><button type="button" data-act="unphoto" data-id="${i}" aria-label="사진 ${i + 1} 빼기">×</button><figcaption>${size(f.before)} → ${size(f.blob.size)}</figcaption></figure>`).join('');
  }

  const sw = async () => 'serviceWorker' in navigator ? navigator.serviceWorker.getRegistration() : null;
  async function pushState() {
    const ios = /iPhone|iPad|iPod/.test(navigator.userAgent), app = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
    if (api.demo) return { text: '체험 모드에서는 알림이 발송되지 않습니다.' };
    if (!('PushManager' in window)) return { text: ios && !app ? '아이폰은 홈 화면에 앱을 설치한 뒤, 설치한 앱에서 알림을 켤 수 있습니다.' : '이 브라우저는 알림을 지원하지 않습니다. Safari나 Chrome으로 열어 주세요.' };
    if (Notification.permission === 'denied') return { text: '알림이 차단되어 있습니다. 휴대폰 설정에서 또바기 알림을 허용해 주세요.' };
    const sub = await (await sw())?.pushManager.getSubscription();
    return sub ? { text: '이 기기에서 알림을 받고 있습니다.', act: 'pushoff', label: '알림 끄기' } : { text: '공지와 할 일 기한을 이 기기로 받아 봅니다.', act: 'pushon', label: '알림 켜기' };
  }
  async function pushOn() {
    if (await Notification.requestPermission() !== 'granted') throw new Error('알림이 허용되지 않았습니다.');
    const { key } = await api.push('key'), reg = await navigator.serviceWorker.ready;
    const raw = Uint8Array.from(atob(key.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
    await api.savePush(await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: raw }));
  }
  async function pushOff() { const sub = await (await sw())?.pushManager.getSubscription(); if (sub) { await api.removePush(sub.endpoint); await sub.unsubscribe(); } }

  const say = m => { const t = $('#toast'); t.textContent = m; t.hidden = false; clearTimeout(say.t); say.t = setTimeout(() => { t.hidden = true; }, 3500); };
  const why = e => { console.error(e); return e?.code === '23505' ? '이미 등록되어 있습니다.' : e?.code === '42501' ? '권한이 없습니다.' : /[가-힣]/.test(e?.message || '') ? e.message : '처리하지 못했습니다. 잠시 후 다시 시도해 주세요.'; };
  const sent = r => `알림을 ${r.people}명에게 보냈습니다.`;

  const same = f => { if (f.get('next') !== f.get('again')) throw new Error('비밀번호 확인이 일치하지 않습니다.'); };
  const FORM = {
    async login(f) { await api.login(f.get('name'), f.get('password')); refreshPush(); await reload(); return me().must_change ? '' : `${me().name} 선생님, 로그인되었습니다.`; },
    async signup(f) { same(f); await api.signup(f.get('name'), f.get('next')); await reload(); return '가입했습니다.'; },
    async password(f) { same(f); await api.password(f.get('current'), f.get('next')); await reload(); return '비밀번호를 변경했습니다.'; },
    async register(f) { const { count } = await api.register(f.get('names').split(/[\s,]+/).filter(Boolean)); redraw(); return `${count}명을 등록했습니다.`; },
    async post(f, el) {
      const { key, id } = el.dataset, board = BOARD[key][0];
      const n = await api.savePost({ id: id || undefined, board, title: f.get('title').trim(), body: f.get('body').trim(), is_private: board === 'suggest' && !f.get('open'), files: id ? undefined : files.map(x => x.blob) });
      const to = `#${key}-${n}`; if (location.hash === to) redraw(); else location.replace(to);
      return id ? '저장했습니다.' : '등록했습니다.';
    },
    async comment(f, el) { await api.addComment(el.dataset.id, f.get('body').trim()); redraw(); },
    async lesson(f, el) { await api.finishTask(el.dataset.id, true, f.get('link').trim()); await reload(); return '제출했습니다.'; },
    async absence(f) { await api.addAbsence({ date: f.get('date'), reason: f.get('reason').trim() }); redraw(); return '등록했습니다.'; },
    async push(f) {
      const to = f.getAll('who'), n = to.length ? `${to.length}명` : '교사 전체';
      if (!confirm(`${n}에게 알림을 보냅니다.\n\n${f.get('title')}`)) return;
      const r = await api.push('send', { title: f.get('title'), body: f.get('body'), url: f.get('url'), ...(to.length && { to }) }); redraw(); return sent(r);
    },
    async task(f) {
      const to = f.getAll('who'), lesson = f.get('kind') !== 'task', title = f.get('title').trim(); if (!to.length) throw new Error('담당교사를 선택해 주세요.');
      if (lesson && !f.get('lesson_date')) throw new Error('교리일을 입력해 주세요.');
      await api.addTasks(to.map(assignee => ({ kind: lesson ? 'lesson' : 'task', title, detail: f.get('detail').trim(), due: f.get('due'), lesson_date: lesson ? f.get('lesson_date') : null, assignee })));
      let m = '배정했습니다.';
      if (f.get('push')) m += ' ' + await api.push('send', { title: lesson ? '교안 담당 배정' : '할 일 배정', body: `${title} (기한 ${md(f.get('due'))})`, url: '#my', to }).then(sent, e => `알림은 보내지 못했습니다. ${why(e)}`);
      redraw(); return m;
    },
    async notice(f) {
      const title = f.get('title').trim();
      await api.add('notices', { title, body: f.get('body').trim(), pin: !!f.get('pin'), topic: f.get('retreat') ? 'retreat' : null });
      let m = '등록했습니다.';
      if (f.get('push')) m += ' ' + await api.push('send', { title: '새 공지', body: title, url: '#notices' }).then(sent, e => `알림은 보내지 못했습니다. ${why(e)}`);
      await reload(); return m;
    },
    async event(f) {
      if (f.get('end_date') && f.get('end_date') <= f.get('date')) throw new Error('종료일은 시작일보다 뒤여야 합니다.');
      await api.add('events', { title: f.get('title').trim(), date: f.get('date'), end_date: f.get('end_date') || null, note: f.get('note').trim() }); await reload(); return '등록했습니다.';
    },
  };
  const sure = m => confirm(m || '삭제하시겠습니까?');
  const ACT = {
    async logout() { if (!sure('로그아웃하시겠습니까?')) return; await pushOff().catch(console.error); await api.logout(); location.hash = '#home'; redraw(); },
    async reset(id) { if (!sure('비밀번호를 0000으로 초기화하시겠습니까?')) return; await api.reset(id); redraw(); return '초기화했습니다.'; },
    async edit() { $('#view').innerHTML = write(location.hash.slice(1).split('-')[0], open); scrollTo(0, 0); },
    async delpost() { if (!sure()) return; const key = location.hash.split('-')[0]; await api.delPost(open); location.replace(key); return '삭제했습니다.'; },
    async delcomment(id) { if (sure()) { await api.delComment(id); redraw(); } },
    async status(id, b) { await api.setStatus(id, b.dataset.v); redraw(); return '변경했습니다.'; },
    async done(id) { await api.finishTask(id, true, null); redraw(); return '완료 처리했습니다.'; },
    async undone(id) { await api.finishTask(id, false, null); await reload(); },
    async deltask(id) { if (sure()) { await api.delTask(id); await reload(); } },
    async delabsence(id) { await api.delAbsence(id); redraw(); },
    async approve(id) { await api.setRole(id, 'teacher'); redraw(); return '승인했습니다.'; },
    async delnotice(id) { if (sure()) { await api.remove('notices', id); await reload(); } },
    async delevent(id) { if (sure()) { await api.remove('events', id); await reload(); } },
    async pushon() { await pushOn(); redraw(); return '알림을 켰습니다.'; },
    async pushoff() { await pushOff(); redraw(); return '알림을 껐습니다.'; },
    async pushtest() { const r = await api.push('test'); return r.sent ? '시험 알림을 보냈습니다.' : '알림을 보내지 못했습니다. 알림을 껐다가 다시 켜 주세요.'; },
    async unphoto(i) { URL.revokeObjectURL(files.splice(+i, 1)[0].url); thumbs(); },
  };
  async function run(el, job) {
    if (el.disabled) return; el.disabled = true;
    try { const m = await job(); if (m) say(m); } catch (e) { say(why(e)); } finally { el.disabled = false; }
  }
  document.addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (b) run(b, () => ACT[b.dataset.act](b.dataset.id, b)); });
  document.addEventListener('submit', e => { const f = e.target.closest('[data-form]'); if (!f) return; e.preventDefault(); const v = new FormData(f); run(f.querySelector('[type=submit]'), () => FORM[f.dataset.form](v, f)); });
  document.addEventListener('change', async e => {
    const t = e.target;
    if (t.id === 'photos') {
      const btn = t.closest('form').querySelector('[type=submit]'), list = [...t.files]; t.value = '';
      run(btn, async () => { let m; if (files.length + list.length > 10) { m = '사진은 10장까지 등록할 수 있습니다.'; list.length = 10 - files.length; } for (const f of list) { const blob = await shrink(f); files.push({ blob, before: f.size, url: URL.createObjectURL(blob) }); thumbs(); } return m; });
    }
    if (t.dataset.role) run(t, async () => { try { await api.setRole(t.dataset.role, t.value); return '변경했습니다.'; } finally { redraw(); } });
    const f = t.closest('[data-form=task]');
    if (f && ['kind', 'lesson_date'].includes(t.name)) {
      const weeks = +f.elements.kind.value || 0; f.querySelector('[data-lesson]').hidden = !weeks; f.elements.lesson_date.required = !!weeks;
      if (weeks && f.elements.lesson_date.value) { const d = D(f.elements.lesson_date.value); d.setDate(d.getDate() - weeks * 7); f.elements.due.value = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }
    }
  });
  // 이미 알림을 켠 기기는 로그인할 때마다 주소를 새로 저장합니다.
  const refreshPush = () => { if (member() && !api.demo && 'PushManager' in window && Notification.permission === 'granted') sw().then(r => r?.pushManager.getSubscription()).then(s => s && api.savePush(s)).catch(console.error); };
  refreshPush();

  const PAGES = { board: a => board('board', a), suggest: a => board('suggest', a), leaders: a => board('leaders', a), my, manage };
  return {
    menu: [{ id: 'board', name: '자유게시판', icon: 'chat' }, { id: 'suggest', name: '교감 건의사항', icon: 'mail' }],
    account: () => me() ? `<a href="#my">${svg(ICON.user)}<span>마이페이지</span></a>` : `<a href="#my">${svg(ICON.user)}<span>로그인</span></a>`,
    has: k => k in PAGES, page: (k, arg) => member() ? PAGES[k](arg) : Promise.resolve(gate()), extra: { home, lessons }, why,
  };
}
