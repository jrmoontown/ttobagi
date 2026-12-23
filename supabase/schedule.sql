-- 매일 오전 10시(한국 시간)에 기한 알림을 보냅니다. PROJECT_REF 를 바꾼 뒤 실행합니다.
create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;
select cron.schedule('ttobagi-remind', '0 1 * * *', $$
  select net.http_post(
    url := 'https://PROJECT_REF.supabase.co/functions/v1/push',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-cron-key', (select cron_key from public.app_secrets)),
    body := '{"action":"remind"}'::jsonb)
$$);
