'use strict';
/* المصادقة المحلية والصلاحيات */
const _enc=new TextEncoder();
const _b64=b=>{let s='';const u=new Uint8Array(b);for(let i=0;i<u.length;i++)s+=String.fromCharCode(u[i]);return btoa(s);};
async function hashPassword(password,salt){
 if(!(window.crypto&&crypto.subtle))throw new Error('المتصفح لا يدعم التشفير. افتح التطبيق عبر Chrome/Edge حديث.');
 const raw=salt?Uint8Array.from(atob(salt),c=>c.charCodeAt(0)):crypto.getRandomValues(new Uint8Array(16));
 const key=await crypto.subtle.importKey('raw',_enc.encode(password),'PBKDF2',false,['deriveBits']);
 const bits=await crypto.subtle.deriveBits({name:'PBKDF2',salt:raw,iterations:180000,hash:'SHA-256'},key,256);
 return {salt:_b64(raw),hash:_b64(bits)};
}
async function verifyPassword(password,user){const x=await hashPassword(password,user.salt);return x.hash===user.password_hash;}
const ROLE_LABELS={admin:'مدير النظام',registrar:'موظف التسجيل',accountant:'محاسب',supervisor:'مشرف السكن',viewer:'مشاهدة فقط'};
const PERMISSIONS={
 admin:['*'],
 registrar:['dashboard','students','buildings','housing','reports'],
 accountant:['dashboard','finance','reports'],
 supervisor:['dashboard','buildings','housing','employees','maintenance','product-requests','violations','visitors','reports'],
 viewer:['dashboard','reports']
};
const can=(user,p)=>!!user&&!!PERMISSIONS[user.role]&&(PERMISSIONS[user.role].includes('*')||PERMISSIONS[user.role].includes(p));
const requirePermission=(user,p)=>{if(!can(user,p))throw new Error('ليست لديك صلاحية لهذه الوحدة');};
/* حماية بسيطة من تخمين كلمة المرور: بعد 5 محاولات خاطئة ينتظر المستخدم دقيقة */
const Lockout={
 key:'housing_lockout',
 get(){try{return JSON.parse(localStorage.getItem(this.key))||{n:0,until:0};}catch{return {n:0,until:0};}},
 set(v){try{localStorage.setItem(this.key,JSON.stringify(v));}catch{}},
 remaining(){const s=this.get();return Math.max(0,Math.ceil((s.until-Date.now())/1000));},
 fail(){const s=this.get();s.n++;if(s.n>=5){s.until=Date.now()+60000;s.n=0;}this.set(s);},
 reset(){this.set({n:0,until:0});}
};
