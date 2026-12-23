// 이름과 비밀번호로 가입·로그인합니다. JWT 확인을 끄고(verify_jwt=false) 배포합니다. 호출자는 아래에서 직접 확인합니다.
// 실제 계정 비밀번호는 서버 키로 만든 값이라, 이 함수를 거치지 않으면 로그인할 수 없습니다.
import { createClient } from "npm:@supabase/supabase-js@2.121.0";

const INITIAL = "0000";
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });
class Refuse extends Error {}
const refuse = (m: string): never => { throw new Refuse(m); };

const client = () => createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false, autoRefreshToken: false } });
const email = (id: string) => `${id}@ttobagi.invalid`;
const db = client();

async function secret(id: string, password: string) {
  const { data, error } = await db.from("app_secrets").select("auth_key").single();
  if (error) throw error;
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey("raw", enc.encode(data.auth_key), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(`${id}:${password}`));
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

const cleanName = (v: unknown) => {
  const s = String(v ?? "").normalize("NFC").replace(/\s/g, "");
  return /^[가-힣]{2,10}$/.test(s) ? s : refuse("이름은 한글 2~10자로 입력해 주세요.");
};
const newPassword = (v: unknown) => {
  const s = String(v ?? "");
  if (s.length < 4 || s.length > 50) refuse("비밀번호는 4자 이상으로 입력해 주세요.");
  if (s === INITIAL) refuse("초기비밀번호와 다른 비밀번호를 입력해 주세요.");
  return s;
};

async function create(name: string, password: string, profile: Record<string, unknown>) {
  const { data: same } = await db.from("profiles").select("id").eq("name", name).maybeSingle();
  if (same) refuse(`이미 등록된 이름입니다: ${name}`);
  // 계정 주소와 비밀번호 값에 쓰는 번호이며, 이름과 관계없습니다.
  const id = crypto.randomUUID();
  const { data, error } = await db.auth.admin.createUser({ id, email: email(id), password: await secret(id, password), email_confirm: true });
  if (error) throw error;
  const { error: e } = await db.from("profiles").insert({ id: data.user.id, name, ...profile });
  if (e) {
    await db.auth.admin.deleteUser(data.user.id);
    if (e.code === "23505") refuse(`이미 등록된 이름입니다: ${name}`);
    throw e;
  }
  return id;
}

async function check(id: string, password: string) {
  const { data: allowed, error } = await db.rpc("login_try", { target: id });
  if (error) throw error;
  if (!allowed) refuse("비밀번호를 여러 번 잘못 입력했습니다. 15분 뒤에 다시 시도해 주세요.");
  const { data, error: e } = await client().auth.signInWithPassword({ email: email(id), password: await secret(id, password) });
  if (e && e.code !== "invalid_credentials") throw e;
  if (e || !data.session) return null;
  await db.from("login_guard").delete().eq("user_id", id);
  return { access_token: data.session.access_token, refresh_token: data.session.refresh_token };
}

async function setPassword(id: string, password: string, must_change: boolean) {
  // 초기화할 때는 권한을 먼저 막고, 변경할 때는 비밀번호를 바꾼 뒤에 권한을 엽니다.
  const flag = async () => { const { error } = await db.from("profiles").update({ must_change }).eq("id", id); if (error) throw error; };
  if (must_change) await flag();
  const { error } = await db.auth.admin.updateUserById(id, { password: await secret(id, password) });
  if (error) throw error;
  if (!must_change) await flag();
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const input = await req.json();

    if (input.action === "signup") {
      const name = cleanName(input.name), password = newPassword(input.password);
      const { count } = await db.from("profiles").select("id", { count: "exact", head: true }).eq("role", "pending");
      if ((count ?? 0) >= 30) refuse("승인 대기 인원이 많아 지금은 가입할 수 없습니다. 교감에게 문의해 주세요.");
      return json({ session: await check(await create(name, password, {}), password) });
    }
    if (input.action === "login") {
      const wrong = "이름 또는 비밀번호가 맞지 않습니다.";
      const { data: p } = await db.from("profiles").select("id").eq("name", cleanName(input.name)).maybeSingle();
      return json({ session: (p && await check(p.id, String(input.password ?? "").slice(0, 50))) || refuse(wrong) });
    }

    const { data: { user } } = await db.auth.getUser((req.headers.get("Authorization") ?? "").replace(/^Bearer /, ""));
    const { data: me } = user ? await db.from("profiles").select("id, role, must_change").eq("id", user.id).maybeSingle() : { data: null };
    if (!me) return json({ error: "로그인이 필요합니다." }, 401);

    if (input.action === "password") {
      const next = newPassword(input.next);
      if (!await check(me.id, String(input.current ?? "").slice(0, 50))) refuse("현재 비밀번호가 맞지 않습니다.");
      await setPassword(me.id, next, false);
      return json({ session: await check(me.id, next) });
    }

    if (me.role !== "admin" || me.must_change) return json({ error: "교감만 할 수 있습니다." }, 403);
    if (input.action === "register") {
      const names = [...new Set((Array.isArray(input.names) ? input.names : []).slice(0, 30).map(cleanName))] as string[];
      if (!names.length) refuse("이름을 입력해 주세요.");
      const { data: same, error } = await db.from("profiles").select("name").in("name", names);
      if (error) throw error;
      if (same.length) refuse(`이미 등록된 이름입니다: ${same.map((p: { name: string }) => p.name).join(", ")}`);
      for (const n of names) await create(n, INITIAL, { role: "teacher", must_change: true });
      return json({ count: names.length });
    }
    if (input.action === "reset") {
      if (input.id === me.id) refuse("본인 비밀번호는 마이페이지에서 변경해 주세요.");
      const { data: p } = await db.from("profiles").select("id").eq("id", input.id).maybeSingle();
      if (!p) refuse("등록되지 않은 교사입니다.");
      await setPassword(p!.id, INITIAL, true);
      await db.from("login_guard").delete().eq("user_id", p!.id);
      return json({ ok: true });
    }
    return json({ error: "알 수 없는 요청입니다." }, 400);
  } catch (e) {
    if (e instanceof Refuse) return json({ error: e.message }, 400);
    console.error(e);
    return json({ error: "처리하지 못했습니다. 잠시 후 다시 시도해 주세요." }, 500);
  }
});
