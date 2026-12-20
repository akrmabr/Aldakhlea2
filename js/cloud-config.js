'use strict';
/* إعدادات السحابة (Supabase). المفتاح من نوع publishable ومخصص للاستخدام داخل التطبيق،
   والحماية الفعلية تتم عبر سياسات RLS في قاعدة البيانات (انظر supabase/setup.sql).
   لا تضع هنا أبداً أي مفتاح من نوع secret أو service_role. */
const CLOUD={
 url:'https://ldeyutgqzrjxyquzzzrj.supabase.co',
 key:'sb_publishable_b8-GhJtJ8kW89zvDlioagw_aIPsKIVE',
 table:'records',
 intervalMs:20000
};
