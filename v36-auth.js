/* ============================================================
   V36 — ЛИЧНЫЙ КАБИНЕТ РОДИТЕЛЯ (152-ФЗ) И ПРОФИЛИ ДЕТЕЙ
   ------------------------------------------------------------
   • Регистрация строго 18+ (родитель / законный представитель).
   • Обязательные согласия 152-ФЗ: 18+, согласие на ПД, оферта
     (+ необязательная рассылка) с записью в журнал согласий.
   • До 5 профилей детей (никнейм, класс 3/5/6, эмодзи-аватар —
     без ФИО, фото и даты рождения).
   • Раздельный прогресс для каждого ребёнка (ol5progress_<childId>).
   • Право субъекта ПД: выгрузка всех данных (JSON) и отзыв согласия
     с полным удалением аккаунта.
   • Работает автономно в браузере И готов к синхронизации с API
     Yandex Cloud (learning/server) при задании window.ZV_API_URL.
   ============================================================ */
(function(global){
'use strict';

const KEY='zv_auth_v1';
const DOC_VER='2026-11-17';
const MAX_CHILDREN=5;
const AVATARS=['🚀','🦁','🦊','🦉','⭐','🐱','🤖','🦄','🐬','🐼'];
const EMAIL_RE=/^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,}$/;
const PROD_API='https://d5d0d97jep1e65l7t891.c9rejyzt.apigw.yandexcloud.net/api';
const ERR_MSG={
  email_invalid:'Введите корректный email.',
  password_weak:'Пароль должен быть не короче 8 символов.',
  adult_required:'По закону 152-ФЗ регистрировать кабинет может только родитель (18+).',
  consent_required:'Нужно согласие на обработку персональных данных.',
  offer_required:'Нужно принять условия оферты.',
  email_taken:'Этот email уже зарегистрирован. Переключитесь на вкладку «Вход».',
  wrong_credentials:'Неверный email или пароль.',
  too_many_attempts:'Слишком много неверных попыток. Подождите 15 минут и попробуйте снова.',
  too_many_children:'Можно добавить не больше 5 профилей детей.',
  no_session:'Сессия истекла — пожалуйста, войдите снова.'
};

function apiBase(){
  if(global.ZV_API_URL)return String(global.ZV_API_URL).replace(/\/+$/,'');
  try{if(global.location&&global.location.origin==='https://aleksarulezzz.ru')return PROD_API}catch(e){}
  return '';
}
function load(){try{return JSON.parse(localStorage.getItem(KEY)||'null')||{users:{},session:null}}catch(e){return {users:{},session:null}}}
function save(db){try{localStorage.setItem(KEY,JSON.stringify(db))}catch(e){}}
function rid(n=8){let s='';for(let i=0;i<n;i++)s+=Math.floor(Math.random()*36).toString(36);return s+Date.now().toString(36).slice(-4)}

async function hashPw(pw,salt){
  const raw=`${salt}:${pw}`;
  try{
    if(global.crypto&&global.crypto.subtle){
      const buf=await global.crypto.subtle.digest('SHA-256',new TextEncoder().encode(raw));
      return Array.from(new Uint8Array(buf)).map(b=>b.toString(16).padStart(2,'0')).join('');
    }
  }catch(e){}
  // Простой детерминированный fallback (для file:// без subtle)
  let h=2166136261;
  for(let i=0;i<raw.length;i++){h^=raw.charCodeAt(i);h=Math.imul(h,16777619)}
  return (h>>>0).toString(16).padStart(8,'0');
}

async function apiCall(method,path,body,token){
  const base=apiBase();if(!base)return null;
  const headers={'Content-Type':'application/json'};
  if(token)headers['Authorization']='Bearer '+token;
  const res=await fetch(base+path,{method,headers,body:body?JSON.stringify(body):undefined});
  const data=await res.json().catch(()=>({}));
  if(!res.ok)throw new Error(ERR_MSG[data.error]||data.error||'Ошибка связи с сервером. Попробуйте ещё раз.');
  return data;
}

async function pullChildProgress(childId,token){
  if(!childId||!token||!apiBase())return;
  try{
    const r=await apiCall('GET','/progress/'+childId,null,token);
    if(r&&r.progress&&r.progress.math&&r.progress.math.data){
      localStorage.setItem('ol5progress_'+childId,JSON.stringify(r.progress.math.data));
    }
  }catch(e){}
}

function getSession(){
  const db=load();
  if(!db.session)return null;
  const u=db.users[db.session.email];
  if(!u)return null;
  return {user:u,token:db.session.token||null,activeChildId:db.session.activeChildId||null};
}

function activeChild(){
  const s=getSession();if(!s)return null;
  const list=s.user.children||[];
  return list.find(c=>c.childId===s.activeChildId)||list[0]||null;
}

function applyChildToTrainer(child){
  if(!child)return;
  try{
    localStorage.setItem('ol5account',JSON.stringify({
      id:child.childId,
      name:child.nick,
      avatar:child.avatar||'⭐',
      grade:child.grade
    }));
    const key='ol5progress_'+child.childId;
    let p={};
    try{p=JSON.parse(localStorage.getItem(key)||'{}')||{}}catch(e){p={}}
    p.v30=p.v30&&typeof p.v30==='object'?p.v30:{};
    p.v30.grade=child.grade;
    if(!p.v30.track){
      p.v30.track=child.grade===3?'grade3':child.grade===6?'grade6':'school';
    }else if(child.grade===3){p.v30.track='grade3'}
    else if(child.grade===6){p.v30.track='grade6'}
    else if(child.grade===5&&(p.v30.track==='grade3'||p.v30.track==='grade6')){p.v30.track='school'}
    localStorage.setItem(key,JSON.stringify(p));
  }catch(e){}
}

async function register({email,password,adult,consentPd,acceptOffer,marketing}){
  email=String(email||'').trim().toLowerCase();
  if(!EMAIL_RE.test(email))throw new Error('Введите корректный email.');
  if(typeof password!=='string'||password.length<8)throw new Error('Пароль должен быть не короче 8 символов.');
  if(adult!==true)throw new Error('По закону 152-ФЗ регистрировать кабинет может только родитель (18+).');
  if(consentPd!==true)throw new Error('Нужно согласие на обработку персональных данных.');
  if(acceptOffer!==true)throw new Error('Нужно принять условия оферты.');

  let token=null,cloudUser=null;
  if(apiBase()){
    const r=await apiCall('POST','/register',{email,password,adult:true,consentPd:true,acceptOffer:true,marketing:!!marketing});
    token=r.token;cloudUser=r.user;
  }
  const db=load();
  if(!apiBase()&&db.users[email])throw new Error('Этот email уже зарегистрирован. Попробуйте войти.');
  const salt=rid(8),pwHash=await hashPw(password,salt),t=Date.now();
  const consents=[
    {kind:'adult_18',version:DOC_VER,ts:t},
    {kind:'pd_consent',version:DOC_VER,ts:t},
    {kind:'offer',version:DOC_VER,ts:t}
  ];
  if(marketing)consents.push({kind:'marketing',version:DOC_VER,ts:t});
  db.users[email]={
    uid:(cloudUser&&cloudUser.id)||rid(10),email,salt,pwHash,createdAt:(cloudUser&&cloudUser.createdAt)||t,marketing:!!marketing,
    consents,children:[]
  };
  db.session={email,token,activeChildId:null};
  save(db);
  return getSession();
}

async function login({email,password}){
  email=String(email||'').trim().toLowerCase();
  if(!EMAIL_RE.test(email))throw new Error('Введите корректный email.');
  let token=null;
  if(apiBase()){
    const r=await apiCall('POST','/login',{email,password});
    token=r.token;
    const me=await apiCall('GET','/me',null,token);
    const db=load();
    db.users[email]={uid:me.user.id,email,createdAt:me.user.createdAt,marketing:!!me.user.marketing,consents:[],children:me.children||[]};
    const firstChild=(me.children||[])[0]||null;
    db.session={email,token,activeChildId:firstChild?firstChild.childId:null};
    save(db);
    for(const c of (me.children||[]))await pullChildProgress(c.childId,token);
    if(firstChild)applyChildToTrainer(firstChild);
    return getSession();
  }
  const db=load();
  const u=db.users[email];
  if(!u)throw new Error('Неверный email или пароль.');
  const h=await hashPw(String(password||''),u.salt);
  if(h!==u.pwHash)throw new Error('Неверный email или пароль.');
  const firstChild=(u.children||[])[0];
  db.session={email,token,activeChildId:firstChild?firstChild.childId:null};
  save(db);
  if(firstChild)applyChildToTrainer(firstChild);
  return getSession();
}

async function logout(){
  const s=getSession();
  if(s&&s.token&&apiBase()){try{await apiCall('POST','/logout',{},s.token)}catch(e){}}
  const db=load();db.session=null;save(db);
  try{localStorage.removeItem('ol5account')}catch(e){}
}

async function addChild({nick,grade,avatar}){
  const s=getSession();if(!s)throw new Error('Сначала войдите в кабинет родителя.');
  nick=String(nick||'').trim().slice(0,24);
  if(!nick)throw new Error('Придумайте никнейм ребёнка (например, Лев или Космос).');
  grade=Number(grade);
  if(![3,5,6].includes(grade))throw new Error('Выберите 3, 5 или 6 класс.');
  avatar=String(avatar||'🚀').slice(0,8);
  const db=load(),u=db.users[s.user.email];
  if((u.children||[]).length>=MAX_CHILDREN)throw new Error('Можно добавить не больше 5 профилей детей.');
  let child={childId:'ch_'+rid(8),nick,grade,avatar,createdAt:Date.now()};
  if(s.token&&apiBase()){
    const r=await apiCall('POST','/children',{nick,grade,avatar},s.token);
    if(r&&r.child)child=r.child;
  }
  u.children=u.children||[];
  u.children.push(child);
  db.session.activeChildId=child.childId;
  save(db);
  applyChildToTrainer(child);
  return child;
}

function selectChild(childId){
  const db=load();if(!db.session)return null;
  const u=db.users[db.session.email];if(!u)return null;
  const ch=(u.children||[]).find(c=>c.childId===childId);
  if(!ch)return null;
  db.session.activeChildId=childId;save(db);
  applyChildToTrainer(ch);
  return ch;
}

async function deleteChild(childId){
  const s=getSession();if(!s)return;
  if(s.token&&apiBase()){try{await apiCall('DELETE','/children/'+childId,null,s.token)}catch(e){}}
  const db=load(),u=db.users[s.user.email];
  u.children=(u.children||[]).filter(c=>c.childId!==childId);
  try{localStorage.removeItem('ol5progress_'+childId)}catch(e){}
  if(db.session.activeChildId===childId){
    const next=u.children[0]||null;
    db.session.activeChildId=next?next.childId:null;
    if(next)applyChildToTrainer(next);else try{localStorage.removeItem('ol5account')}catch(e){}
  }
  save(db);
}

function exportMyData(){
  const s=getSession();if(!s)return null;
  const {pwHash,salt,...pubUser}=s.user;
  const progress={};
  for(const c of (s.user.children||[])){
    try{progress[c.childId]=JSON.parse(localStorage.getItem('ol5progress_'+c.childId)||'{}')}catch(e){progress[c.childId]={}}
  }
  return {exportedAt:new Date().toISOString(),user:pubUser,progress};
}

async function revokeAndDelete(){
  const s=getSession();if(!s)return;
  if(s.token&&apiBase()){try{await apiCall('POST','/consent/revoke',{},s.token)}catch(e){}}
  const db=load(),u=db.users[s.user.email];
  if(u){
    for(const c of (u.children||[])){try{localStorage.removeItem('ol5progress_'+c.childId)}catch(e){}}
    delete db.users[s.user.email];
  }
  db.session=null;save(db);
  try{localStorage.removeItem('ol5account')}catch(e){}
}

async function syncProgressToCloud(progressObj){
  const s=getSession(),ch=activeChild();
  if(!s||!ch||!s.token||!apiBase())return;
  try{await apiCall('PUT','/progress/'+ch.childId+'/math',{data:progressObj},s.token)}catch(e){}
}

global.V36_AUTH={
  AVATARS,DOC_VER,MAX_CHILDREN,
  getSession,activeChild,
  register,login,logout,
  addChild,selectChild,deleteChild,
  exportMyData,revokeAndDelete,
  syncProgressToCloud,
  isCloud:()=>!!apiBase()
};

})(typeof window!=='undefined'?window:globalThis);
