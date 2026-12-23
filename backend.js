// 로그인과 DB 연결. 화면(member.js)은 여기 있는 함수만 부릅니다. demo.js 가 같은 함수를 체험용으로 흉내 냅니다.
import { SUPABASE_URL, SUPABASE_KEY, LOGIN_READY } from './config.js';

const ok = ({ data, error }) => { if (error) throw error; return data; };
const store = { get: k => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch { } } };

export async function connect() {
  const demo = new URLSearchParams(location.search).get('demo');
  if (demo !== null) return (await import('./demo.js')).demo(demo);
  if (!LOGIN_READY) return null;
  await new Promise((done, fail) => { const s = document.createElement('script'); s.src = 'vendor/supabase-2.121.0.js'; s.onload = done; s.onerror = fail; document.head.append(s); });
  const db = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { flowType: 'pkce' } });
  const POST = 'id,board,title,body,images,is_private,status,created_at,author:profiles(id,name),comments(count)';
  const TASK = 'id,kind,title,detail,due,lesson_date,link,done_at,assignee:profiles(id,name)';

  const api = {
    me: null,
    async start() {
      const { data: { session } } = await db.auth.getSession();
      const q = new URLSearchParams(location.search);
      if (['error', 'error_code', 'error_description', 'code'].some(k => q.has(k))) history.replaceState(null, '', location.pathname + (sessionStorage.getItem('ttobagi-back') || ''));
      if (session) { this.me = ok(await db.from('profiles').select('id,name,role').eq('id', session.user.id).single()); return; }
      // 카카오톡 안에서 처음 열면 한 번만 자동 로그인을 시도합니다. 동의한 적이 없으면 조용히 돌아옵니다.
      if (/KAKAOTALK/i.test(navigator.userAgent) && !store.get('ttobagi-auto')) { store.set('ttobagi-auto', '1'); await this.login(true); }
    },
    async login(auto) {
      sessionStorage.setItem('ttobagi-back', location.hash);
      // scope: 이메일 동의항목 없이 닉네임만 받습니다.
      ok(await db.auth.signInWithOAuth({ provider: 'kakao', options: { redirectTo: location.origin + location.pathname, queryParams: { scope: 'profile_nickname', ...(auto && { prompt: 'none' }) } } }));
      await new Promise(() => { });
    },
    async logout() { store.set('ttobagi-auto', '1'); ok({ error: (await db.auth.signOut({ scope: 'local' })).error }); this.me = null; },
    posts: async board => ok(await db.from('posts').select(POST).eq('board', board).order('created_at', { ascending: false }).limit(100)),
    post: async id => ok(await db.from('posts').select(POST).eq('id', id).maybeSingle()),
    async savePost({ id, files = [], ...row }) {
      if (id) { ok(await db.from('posts').update({ title: row.title, body: row.body, is_private: row.is_private }).eq('id', id)); return id; }
      const images = files.map(() => `${this.me.id}/${crypto.randomUUID()}.jpg`);
      try {
        for (const [i, f] of files.entries()) ok(await db.storage.from('photos').upload(images[i], f, { contentType: 'image/jpeg' }));
        return ok(await db.from('posts').insert({ ...row, images }).select('id').single()).id;
      } catch (e) { if (images.length) await db.storage.from('photos').remove(images); throw e; }
    },
    async delPost(p) { if (p.images.length) ok(await db.storage.from('photos').remove(p.images)); ok(await db.from('posts').delete().eq('id', p.id)); },
    photos: async paths => paths.length ? ok(await db.storage.from('photos').createSignedUrls(paths, 3600)).map(x => x.signedUrl) : [],
    comments: async id => ok(await db.from('comments').select('id,body,created_at,author:profiles(id,name)').eq('post_id', id).order('created_at')),
    addComment: async (post_id, body) => ok(await db.from('comments').insert({ post_id, body })),
    delComment: async id => ok(await db.from('comments').delete().eq('id', id)),
    setStatus: async (post, new_status) => ok(await db.rpc('set_status', { post, new_status })),
    tasks: async () => ok(await db.from('tasks').select(TASK).order('due')),
    addTasks: async rows => ok(await db.from('tasks').insert(rows)),
    finishTask: async (task, done, new_link) => ok(await db.rpc('finish_task', { task, done, new_link })),
    delTask: async id => ok(await db.from('tasks').delete().eq('id', id)),
    people: async () => ok(await db.from('profiles').select('id,name,role').order('name')),
    setRole: async (target, new_role) => ok(await db.rpc('set_role', { target, new_role })),
    async setName(name) { ok(await db.from('profiles').update({ name }).eq('id', this.me.id)); this.me.name = name; },
    absences: async () => ok(await db.from('absences').select('id,date,reason,user:profiles(id,name)').order('date')),
    addAbsence: async row => ok(await db.from('absences').insert(row)),
    delAbsence: async id => ok(await db.from('absences').delete().eq('id', id)),
    notices: async () => ok(await db.from('notices').select('*')),
    events: async () => ok(await db.from('events').select('*')),
    lessons: async () => ok(await db.rpc('public_lessons')),
    add: async (table, row) => ok(await db.from(table).insert(row)),
    remove: async (table, id) => ok(await db.from(table).delete().eq('id', id)),
    async push(action, body = {}) {
      const { data, error } = await db.functions.invoke('push', { body: { action, ...body } });
      if (error) throw new Error((await error.context?.json?.().catch(() => null))?.error || '알림 서버에 연결하지 못했습니다.');
      return data;
    },
    async savePush(s) { const k = s.toJSON(); ok(await db.rpc('save_push', { new_endpoint: k.endpoint, new_p256dh: k.keys.p256dh, new_auth: k.keys.auth })); },
    removePush: async endpoint => ok(await db.rpc('remove_push', { old_endpoint: endpoint })),
    pushLog: async () => ok(await db.from('push_log').select('*').order('created_at', { ascending: false }).limit(5)),
  };
  return api;
}
