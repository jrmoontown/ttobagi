// 푸시 알림 발송. JWT 확인을 끄고(verify_jwt=false) 배포합니다. 호출자는 아래에서 직접 확인합니다.
import { createClient } from "npm:@supabase/supabase-js@2.121.0";
import webpush from "npm:web-push@3.6.7";

const SITE = "https://jrmoontown.github.io/ttobagi/";
const HOSTS = /(^|\.)(fcm\.googleapis\.com|push\.apple\.com|push\.services\.mozilla\.com|notify\.windows\.com)$/;
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });
const text = (v: unknown, max: number) => String(v ?? "").trim().slice(0, max);

type Message = { title: string; body: string; url: string };

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
    const input = await req.json();
    const keys = await vapid(db);

    if (input.action === "remind") {
      if (req.headers.get("x-cron-key") !== keys.cron_key) return json({ error: "권한이 없습니다." }, 401);
      return json(await remind(db, keys));
    }

    const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer /, "");
    const { data: { user } } = await db.auth.getUser(token);
    if (!user) return json({ error: "로그인이 필요합니다." }, 401);
    const { data: me } = await db.from("profiles").select("role, must_change").eq("id", user.id).single();
    if (!me || me.role === "pending" || me.must_change) return json({ error: "승인된 교사만 이용할 수 있습니다." }, 403);

    if (input.action === "key") return json({ key: keys.vapid_public });
    if (input.action === "test") {
      return json(await deliver(db, keys, [user.id], { title: "또바기 교사회", body: "알림이 정상적으로 설정되었습니다.", url: "#my" }));
    }
    if (input.action === "send") {
      if (me.role !== "admin") return json({ error: "교감만 보낼 수 있습니다." }, 403);
      const title = text(input.title, 60);
      if (!title) return json({ error: "제목을 입력해 주세요." }, 400);
      const msg = { title, body: text(input.body, 200), url: /^#[\w-]*$/.test(input.url ?? "") ? input.url : "#home" };
      const { data: members, error } = await db.from("profiles").select("id").neq("role", "pending");
      if (error) throw error;
      const ids = members!.map((m: { id: string }) => m.id).filter((id: string) => !Array.isArray(input.to) || input.to.includes(id));
      const result = await deliver(db, keys, ids, msg);
      const { error: logError } = await db.from("push_log").insert({ title: msg.title, body: msg.body, ...result });
      if (logError) console.error(logError);
      return json(result);
    }
    return json({ error: "알 수 없는 요청입니다." }, 400);
  } catch (e) {
    console.error(e);
    return json({ error: "알림을 처리하지 못했습니다." }, 500);
  }
});

// deno-lint-ignore no-explicit-any
async function vapid(db: any) {
  const read = async () => {
    const { data, error } = await db.from("app_secrets").select("*").single();
    if (error) throw error;
    return data;
  };
  const row = await read();
  if (row.vapid_public) return row;
  const k = webpush.generateVAPIDKeys();
  const { error } = await db.from("app_secrets").update({ vapid_public: k.publicKey, vapid_private: k.privateKey }).eq("id", 1).is("vapid_public", null);
  if (error) throw error;
  return await read();
}

// deno-lint-ignore no-explicit-any
async function deliver(db: any, keys: any, ids: string[], msg: Message) {
  if (!ids.length) return { people: 0, sent: 0 };
  const { data: subs, error } = await db.from("push_subscriptions").select("*").in("user_id", ids);
  if (error) throw error;
  const people = new Set<string>();
  let sent = 0;
  await Promise.all(subs.map(async (s: { endpoint: string; p256dh: string; auth: string; user_id: string }) => {
    try {
      const extra = Deno.env.get("PUSH_TEST_HOST");
      const host = new URL(s.endpoint).hostname;
      if (!HOSTS.test(host) && host !== extra) return;
      const r = webpush.generateRequestDetails({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify(msg), {
        TTL: 86400,
        vapidDetails: { subject: SITE, publicKey: keys.vapid_public, privateKey: keys.vapid_private },
      });
      const res = await fetch(r.endpoint, { method: "POST", headers: r.headers as Record<string, string>, body: new Uint8Array(r.body), redirect: "error" });
      if (res.ok) { sent++; people.add(s.user_id); }
      else if (res.status === 404 || res.status === 410) await db.from("push_subscriptions").delete().eq("endpoint", s.endpoint);
      else console.error(res.status, await res.text());
    } catch (e) {
      console.error(e);
    }
  }));
  return { people: people.size, sent };
}

// 기한 3일 전, 1일 전, 당일에 담당교사에게 알립니다.
// deno-lint-ignore no-explicit-any
async function remind(db: any, keys: any) {
  const day = (n: number) => new Date(Date.now() + 9 * 36e5 + n * 864e5).toISOString().slice(0, 10);
  const when = new Map([[day(0), "오늘까지"], [day(1), "내일까지"], [day(3), "3일 남음"]]);
  const { data, error } = await db.from("tasks").select("title, kind, due, assignee").is("done_at", null).in("due", [...when.keys()]);
  if (error) throw error;
  let sent = 0;
  for (const t of data) {
    const r = await deliver(db, keys, [t.assignee], { title: `${t.kind === "lesson" ? "교안 제출" : "할 일"} ${when.get(t.due)}`, body: t.title, url: "#my" });
    sent += r.sent;
  }
  return { tasks: data.length, sent };
}
