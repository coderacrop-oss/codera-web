-- งานตั้งเวลาทุกนาที: ส่งบรอดแคสต์ที่ถึงเวลา และทยอยส่งอีเมลในคิว
-- คีย์ cron อ่านจากตาราง AppSecret (ใส่ค่าแยกต่างหาก ไม่เก็บใน repo)
select cron.unschedule('alumni-cron') where exists (select 1 from cron.job where jobname = 'alumni-cron');
select cron.schedule('alumni-cron', '* * * * *', $$
  select net.http_post(
    url := 'https://bbiccottugbroixfcldv.supabase.co/functions/v1/alumni',
    headers := jsonb_build_object('content-type','application/json','x-cron-key',(select value from "AppSecret" where name='cron_key')),
    body := '{"action":"cron"}'::jsonb,
    timeout_milliseconds := 55000)
$$);
