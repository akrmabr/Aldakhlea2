'use strict';
/* إعدادات السحابة (Supabase). المفتاح من نوع publishable ومخصص للاستخدام داخل التطبيق،
   والحماية الفعلية تتم عبر سياسات RLS في قاعدة البيانات (انظر supabase/setup.sql).
   لا تضع هنا أبداً أي مفتاح من نوع secret أو service_role. */
const CLOUD={
 url:'https://beubmgsvurkzywlsfwur.supabase.co',
 key:'sb_publishable_lPLQZys9i9bufXSwNb-F6g_cwBNDPzS',
 table:'records',
 intervalMs:20000
};
