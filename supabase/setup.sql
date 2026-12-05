-- =====================================================================
-- إعداد قاعدة بيانات السحابة لنظام إدارة السكن الطلابي  (Supabase)
-- الصقه كاملاً في:  Dashboard ▸ SQL Editor ▸ New query ▸ Run
-- آمن للتشغيل أكثر من مرة (لا يحذف بيانات).
-- =====================================================================

-- 1) الجدول الذي تُحفظ فيه كل سجلات النظام (طلاب، فواتير، عاملون...)
create table if not exists public.records (
  store      text        not null,                 -- اسم الجدول المنطقي: students, payments ...
  id         text        not null,                 -- معرّف السجل
  data       jsonb       not null default '{}'::jsonb,
  deleted    boolean     not null default false,   -- الحذف يُسجَّل ليصل لبقية الأجهزة
  updated_at timestamptz not null default now(),
  updated_by uuid        default auth.uid(),
  primary key (store, id)
);
create index if not exists records_updated_at_idx on public.records (updated_at);

-- 2) ختم وقت التعديل من الخادم (لا يعتمد على ساعة الهاتف)
create or replace function public.records_touch() returns trigger
language plpgsql as $$
begin
  new.updated_at := now();
  new.updated_by := auth.uid();
  return new;
end $$;
drop trigger if exists records_touch on public.records;
create trigger records_touch before insert or update on public.records
  for each row execute function public.records_touch();

-- 3) الحماية: لا يصل للجدول إلا حساب مُفعَّل لهذا النظام
alter table public.records enable row level security;
drop policy if exists "housing read"   on public.records;
drop policy if exists "housing insert" on public.records;
drop policy if exists "housing update" on public.records;
create policy "housing read"   on public.records for select to authenticated
  using ( (auth.jwt() -> 'app_metadata' ->> 'org') = 'housing' );
create policy "housing insert" on public.records for insert to authenticated
  with check ( (auth.jwt() -> 'app_metadata' ->> 'org') = 'housing' );
create policy "housing update" on public.records for update to authenticated
  using ( (auth.jwt() -> 'app_metadata' ->> 'org') = 'housing' )
  with check ( (auth.jwt() -> 'app_metadata' ->> 'org') = 'housing' );
-- لا توجد سياسة حذف عمداً: الحذف يتم كتعليم (deleted=true) حفاظاً على السجلات.

revoke all on public.records from anon;
grant select, insert, update on public.records to authenticated;

-- =====================================================================
-- 4) تفعيل حساب السحابة  ← عدّل البريد ثم شغّل هذا الأمر بعد إنشاء المستخدم
--    (Authentication ▸ Users ▸ Add user ▸ Create new user ▸ فعّل Auto Confirm User)
--    هذا "الحساب المشترك" الذي تربط به الأجهزة؛ مستخدمو التطبيق وصلاحياتهم تُدار داخل التطبيق.
-- =====================================================================
-- update auth.users
--    set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb) || '{"org":"housing"}'::jsonb
--  where email = 'ضع-بريد-الحساب-هنا@example.com';
-- (احذف علامتي -- من الأسطر الثلاثة أعلاه بعد تعديل البريد، ثم Run)
