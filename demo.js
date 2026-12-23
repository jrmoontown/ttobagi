// 체험 모드(?demo=teacher, ?demo=admin). 모두 가상의 내용이고 새로고침하면 처음으로 돌아갑니다.
export function demo(role) {
  const day = n => { const d = new Date(Date.now() + 9 * 36e5 + n * 864e5); return d.toISOString().slice(0, 10); };
  const ago = h => new Date(Date.now() - h * 36e5).toISOString();
  const id = () => crypto.randomUUID();
  const people = [['교감 체험', 'admin'], ['김교사', 'teacher'], ['이교사', 'teacher'], ['박교사', 'leader'], ['최교사', 'pending']].map(([name, role]) => ({ id: id(), name, role }));
  const [boss, kim, lee, park] = people, me = role === 'admin' ? boss : kim;
  const who = p => ({ id: p.id, name: p.name });
  let posts = [
    { board: 'free', title: '성탄제 간식 추천 받습니다', body: '학생들이 좋아할 만한 간식이 있으면 댓글로 남겨 주세요.', author: lee, created_at: ago(5) },
    { board: 'free', title: '교리실 난방 안내', body: '리모컨은 교사실 책상 서랍에 있습니다.', author: park, created_at: ago(30) },
    { board: 'suggest', title: '회합 시작 시간 조정 건의', body: '10분 늦게 시작하는 방안을 건의합니다.', author: lee, created_at: ago(20), status: 'review' },
    { board: 'suggest', title: '개인 일정 관련 상담', body: '교감 선생님과 작성자만 볼 수 있는 글입니다.', author: kim, created_at: ago(50), is_private: true },
    { board: 'leader', title: '1월 회의 안건', body: '안건을 댓글로 모읍니다.', author: park, created_at: ago(9) },
  ].map(p => ({ id: id(), images: [], is_private: false, status: 'open', ...p, author: who(p.author) }));
  let comments = [{ id: id(), post_id: posts[0].id, body: '귤 어떨까요?', author: who(kim), created_at: ago(3) }];
  let tasks = [
    { kind: 'task', title: '피정 명찰 제작', detail: '이름표 케이스 수량 확인 포함', due: day(3), assignee: kim },
    { kind: 'task', title: '가정통신문 인쇄', detail: '', due: day(-1), assignee: kim },
    { kind: 'lesson', title: '생활교리', detail: '', due: day(10), lesson_date: day(24), assignee: kim },
    { kind: 'lesson', title: '전체 교리', detail: '', due: day(17), lesson_date: day(38), assignee: lee },
  ].map(t => ({ id: id(), link: null, done_at: null, lesson_date: null, ...t, assignee: who(t.assignee) }));
  let absences = [{ id: id(), date: day(11), reason: '가족 행사', user: who(lee) }];
  const pub = { notices: [], events: [] }, log = [];
  const count = p => p && { ...p, comments: [{ count: comments.filter(c => c.post_id === p.id).length }] };
  const see = p => p.board === 'leader' ? me.role !== 'teacher' : !p.is_private || p.author.id === me.id || me.role === 'admin';
  return {
    demo: true, me: { ...me },
    async start() { }, async login() { this.me = { ...me }; }, async signup() { this.me = { ...me }; }, async password() { }, async logout() { this.me = null; },
    async register(names) { names.forEach(name => people.push({ id: id(), name, role: 'teacher', first: true })); return { count: names.length }; }, async reset(i) { people.find(p => p.id === i).first = true; },
    initial: async () => people.filter(p => p.first).map(p => p.id),
    posts: async b => posts.filter(p => p.board === b && see(p)).map(count).sort((a, b) => b.created_at.localeCompare(a.created_at)),
    post: async i => count(posts.find(p => p.id === i && see(p))),
    async savePost({ id: old, files = [], ...row }) {
      if (old) { Object.assign(posts.find(p => p.id === old), row); return old; }
      const p = { id: id(), status: 'open', created_at: ago(0), author: who(me), ...row, images: files.map(f => URL.createObjectURL(f)) };
      posts.push(p); return p.id;
    },
    async delPost(p) { posts = posts.filter(x => x.id !== p.id); },
    photos: async x => x,
    comments: async i => comments.filter(c => c.post_id === i),
    async addComment(post_id, body) { comments.push({ id: id(), post_id, body, author: who(me), created_at: ago(0) }); },
    async delComment(i) { comments = comments.filter(c => c.id !== i); },
    async setStatus(i, s) { posts.find(p => p.id === i).status = s; },
    tasks: async () => tasks.filter(t => t.kind === 'lesson' || t.assignee.id === me.id || me.role !== 'teacher').sort((a, b) => a.due.localeCompare(b.due)),
    async addTasks(rows) { for (const r of rows) tasks.push({ id: id(), link: null, done_at: null, lesson_date: null, ...r, assignee: who(people.find(p => p.id === r.assignee)) }); },
    async finishTask(i, done, link) { Object.assign(tasks.find(t => t.id === i), { done_at: done ? ago(0) : null, link: done && link || null }); },
    async delTask(i) { tasks = tasks.filter(t => t.id !== i); },
    people: async () => people.filter(p => me.role === 'admin' || p.role !== 'pending'),
    async setRole(i, r) { people.find(p => p.id === i).role = r; },
    absences: async () => absences.filter(a => a.user.id === me.id || me.role !== 'teacher').sort((a, b) => a.date.localeCompare(b.date)),
    async addAbsence(r) { if (absences.some(a => a.user.id === me.id && a.date === r.date)) throw { code: '23505' }; absences.push({ id: id(), ...r, user: who(me) }); },
    async delAbsence(i) { absences = absences.filter(a => a.id !== i); },
    notices: async () => pub.notices, events: async () => pub.events,
    lessons: async () => tasks.filter(t => t.kind === 'lesson' && t.link).map(t => ({ title: t.title, date: t.lesson_date, url: t.link })),
    async add(t, row) { pub[t].push({ id: id(), date: day(0), ...row }); },
    async remove(t, i) { pub[t] = pub[t].filter(x => x.id !== i); },
    async push(action, b) { if (action === 'send') log.unshift({ title: b.title, body: b.body, people: 0, sent: 0, created_at: ago(0) }); return { people: 0, sent: 0 }; },
    async savePush() { }, async removePush() { }, pushLog: async () => log.slice(0, 5),
  };
}
