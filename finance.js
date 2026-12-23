/* Norie Finance plug-in — load AFTER the main script:  <script src="finance.js"></script>
   Master-card dashboard (telebirr / CBE / Awash), strict SMS import with duplicate removal,
   smart advisor (forecast, recurring payments, subscriptions) and a Settings setup card. */
(function(){
'use strict';

/*PARSE_START*/
/* every bank Norie knows. c = brand colours (card gradient), fg = text colour on the card.
   s = how the SMS sender looks, t = how the bank is named inside a message. Turn banks on/off in Finance → Your banks. */
const CATALOG={
  telebirr:{n:'telebirr',f:'telebirr · Ethio telecom',l:'T',s:/tele\s?birr|^\+?(?:251)?127$|ቴሌብር/i,t:/tele\s?birr|ethio\s*telecom|ቴሌብር/i,c:['#8ee6a8','#0f9d58'],fg:'#fff'},
  cbe:{n:'CBE',f:'Commercial Bank of Ethiopia',l:'C',s:/\bcbe\b|commercial\s*bank/i,t:/\bcbe|commercial\s*bank|combanketh/i,c:['#8e3fbf','#4a1468'],fg:'#fff'},
  awash:{n:'Awash',f:'Awash Bank',l:'A',s:/awash/i,t:/awash/i,c:['#ffb347','#f57c00'],fg:'#fff'},
  abyssinia:{n:'Abyssinia',f:'Bank of Abyssinia',l:'B',s:/abyssinia|\bboa\b|bank\s*of\s*abyssinia/i,t:/abyssinia|\bBoA\b/i,c:['#ffd23f','#e09b00'],fg:'#2b1d00'},
  cbebirr:{n:'CBE Birr',f:'CBE Birr wallet',l:'CB',s:/cbe\s*-?birr|^\+?(?:251)?847$/i,t:/cbe\s*-?birr/i,c:['#c084fc','#6a1b9a'],fg:'#fff'},
  dashen:{n:'Dashen',f:'Dashen Bank',l:'D',s:/dashen/i,t:/dashen/i,c:['#3d8bfd','#0b3d91'],fg:'#fff'},
  amole:{n:'Amole',f:'Amole (Dashen wallet)',l:'Am',s:/amole/i,t:/amole/i,c:['#ff8a65','#d84315'],fg:'#fff'},
  zemen:{n:'Zemen',f:'Zemen Bank',l:'Z',s:/zemen/i,t:/zemen/i,c:['#ff5a5f','#b3001b'],fg:'#fff'},
  wegagen:{n:'Wegagen',f:'Wegagen Bank',l:'W',s:/wegagen/i,t:/wegagen/i,c:['#ffa94d','#d9480f'],fg:'#fff'},
  hibret:{n:'Hibret',f:'Hibret Bank',l:'H',s:/hibret|united\s*bank/i,t:/hibret|united\s*bank/i,c:['#4dabf7','#1864ab'],fg:'#fff'},
  nib:{n:'NIB',f:'Nib International Bank',l:'N',s:/\bnib\b/i,t:/\bnib\b|nib\s*international/i,c:['#ffd43b','#e67700'],fg:'#3a2600'},
  coop:{n:'Coopbank',f:'Cooperative Bank of Oromia',l:'Co',s:/coop|cooperative/i,t:/cooperative\s*bank|coopbank|\bcoop\b/i,c:['#4fc3f7','#0277bd'],fg:'#fff'},
  oromia:{n:'Oromia',f:'Oromia Bank',l:'O',s:/oromia\s*bank|^obank/i,t:/oromia\s*(?:international\s*)?bank/i,c:['#7fd858','#1e8e3e'],fg:'#fff'},
  bunna:{n:'Bunna',f:'Bunna Bank',l:'Bu',s:/bunna/i,t:/bunna/i,c:['#c08457','#6d3b1e'],fg:'#fff'},
  enat:{n:'Enat',f:'Enat Bank',l:'E',s:/enat/i,t:/enat\s*bank/i,c:['#f783ac','#a61e4d'],fg:'#fff'},
  berhan:{n:'Berhan',f:'Berhan Bank',l:'Be',s:/berhan/i,t:/berhan\s*bank/i,c:['#4c6ef5','#1c2a8a'],fg:'#fff'},
  lion:{n:'Lion',f:'Lion International Bank',l:'L',s:/lion\s*bank|^lib$/i,t:/lion\s*(?:international\s*)?bank/i,c:['#ffcc4d','#b8860b'],fg:'#3a2600'},
  amhara:{n:'Amhara',f:'Amhara Bank',l:'AB',s:/amhara/i,t:/amhara\s*bank/i,c:['#38d9a9','#087f5b'],fg:'#fff'},
  siinqee:{n:'Siinqee',f:'Siinqee Bank',l:'S',s:/siinqee/i,t:/siinqee/i,c:['#94d82d','#2b8a3e'],fg:'#fff'},
  zamzam:{n:'ZamZam',f:'ZamZam Bank',l:'ZZ',s:/zamzam/i,t:/zamzam/i,c:['#63e6be','#0b7a55'],fg:'#fff'},
  hijra:{n:'Hijra',f:'Hijra Bank',l:'Hi',s:/hijra/i,t:/hijra/i,c:['#69db7c','#1b6e3a'],fg:'#fff'},
  global:{n:'Global',f:'Global Bank Ethiopia',l:'G',s:/global\s*bank/i,t:/global\s*bank/i,c:['#74c0fc','#1971c2'],fg:'#fff'},
  addis:{n:'Addis',f:'Addis International Bank',l:'Ad',s:/addis\s*(?:int.*)?bank/i,t:/addis\s*(?:international\s*)?bank/i,c:['#66d9e8','#0b7285'],fg:'#fff'},
  ahadu:{n:'Ahadu',f:'Ahadu Bank',l:'Ah',s:/ahadu/i,t:/ahadu/i,c:['#b197fc','#5f3dc4'],fg:'#fff'},
  gadaa:{n:'Gadaa',f:'Gadaa Bank',l:'Ga',s:/gadaa/i,t:/gadaa/i,c:['#ff922b','#a63e00'],fg:'#fff'},
  tsehay:{n:'Tsehay',f:'Tsehay Bank',l:'Ts',s:/tsehay/i,t:/tsehay/i,c:['#ffe066','#f59f00'],fg:'#3a2600'},
  shabelle:{n:'Shabelle',f:'Shabelle Bank',l:'Sh',s:/shabelle/i,t:/shabelle/i,c:['#3bc9db','#0b7285'],fg:'#fff'},
  rammis:{n:'Rammis',f:'Rammis Bank',l:'R',s:/rammis/i,t:/rammis/i,c:['#9775fa','#3b2a99'],fg:'#fff'},
  mpesa:{n:'M-PESA',f:'Safaricom M-PESA',l:'M',s:/m-?pesa|safaricom/i,t:/m-?pesa|safaricom/i,c:['#7ed957','#2e8b22'],fg:'#fff'}
};
const DEF_BANKS=['telebirr','cbe','awash','abyssinia'];
const BANKS={};
let OTHER=/(?!)/;
const reEsc=x=>String(x).replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
/* build the active bank list from Finance → Your banks (S.fin.bk) */
function applyBanks(){
  const bk=(typeof S!=='undefined'&&S&&S.fin&&S.fin.bk)||null;
  const on=[...new Set(bk&&Array.isArray(bk.on)?bk.on:DEF_BANKS)],cus=bk&&Array.isArray(bk.cus)?bk.cus:[],col=(bk&&bk.col)||{};
  for(const k in BANKS)delete BANKS[k];
  const first=['cbebirr','amole'];
  [...first.filter(k=>on.includes(k)),...on.filter(k=>!first.includes(k))].forEach(k=>{
    if(CATALOG[k])BANKS[k]=Object.assign({},CATALOG[k]);
    else{const c=cus.find(x=>x.k===k);if(c&&c.kw){const kws=String(c.kw).split(',').map(x=>x.trim()).filter(Boolean).map(reEsc);if(kws.length)BANKS[k]={n:c.n,f:c.n,l:(c.n||'?').slice(0,2),s:new RegExp(kws.join('|'),'i'),t:new RegExp(kws.join('|'),'i'),c:c.c||['#8a8a8a','#3d3d3d'],fg:'#fff',custom:1}}}
    if(BANKS[k]&&col[k])BANKS[k].c=col[k];
  });
  const off=Object.keys(CATALOG).filter(k=>!BANKS[k]).map(k=>CATALOG[k].t.source);
  OTHER=off.length?new RegExp(off.join('|'),'i'):/(?!)/;
}
applyBanks();
const num=s=>parseFloat(String(s).replace(/,/g,''));
function bankOf(from,text){
  const fr=String(from||'').trim(),tx=String(text||'');
  for(const k in BANKS)if(BANKS[k].s.test(fr))return k;
  if(fr&&!/^\+?\d{3,}$/.test(fr)&&OTHER.test(fr))return null;
  /* each bank's own signature wins (an Awash message can mention "Commercial Bank of Ethiopia" as the sender of the money) */
  if(BANKS.cbe&&/banking with cbe|cbe\.com\.et|mbreciept/i.test(tx))return 'cbe';
  if(BANKS.awash&&/awash[_ ]?bank|awashbank|call 8980/i.test(tx))return 'awash';
  if(BANKS.dashen&&/dashen\s*bank\s*-\s*always one step/i.test(tx))return 'dashen';
  if(BANKS.abyssinia&&/bank\s*of\s*abyssinia|bankofabyssinia|abyssiniabank|\bBoA\b/.test(tx))return 'abyssinia';
  /* a bank named after "from / to / via" is the OTHER side of a transfer (telebirr -> CBE), not the bank that sent this SMS */
  const COUNTER=/(?:\b(?:from|to|via|through|into|with)\b|\bother\s+bank\b)\s*(?:(?:your|my|the|own|other)\s+)?(?:[A-Za-z]+\s+){0,3}\(?\s*$/i;
  const mine=k=>{const re=new RegExp(BANKS[k].t.source,'gi');let m;while((m=re.exec(tx))){if(!COUNTER.test(tx.slice(Math.max(0,m.index-40),m.index)))return m.index}return -1};
  const hasOwn=Object.keys(BANKS).filter(k=>mine(k)>=0);
  if(hasOwn.length===1)return hasOwn[0];
  if(BANKS.cbe&&!hasOwn.length&&/\bacc(?:oun)?t\s*(?:no\.?\s*)?:?\s*\d\*{2,}\d+|\b1\*{3,}\d{3,}/i.test(tx))return 'cbe';
  if(BANKS.telebirr&&/telebirr|ethio\s*telecom/i.test(tx)&&hasOwn.indexOf('telebirr')>=0)return 'telebirr';
  if(BANKS.telebirr&&!hasOwn.length&&/telebirr|ethio\s*telecom/i.test(tx))return 'telebirr';
  let best=null,bi=1e9;
  for(const k in BANKS){const i=tx.search(BANKS[k].t);if(i>=0&&i<bi){bi=i;best=k}}
  if(!best)return null;
  const o=tx.search(OTHER);
  if(o>=0&&o<bi)return null;
  return best;
}
function parse(raw,from){
  const txt=String(raw||'').replace(/\s+/g,' ').trim();
  if(!txt)return null;
  const bank=bankOf(from,txt);if(!bank)return null;
  const MR=/\b(?:ETB|Birr|Br)\.?\s*([\d,]+(?:\.\d+)?)|([\d,]+\.\d{2})\s*(?:ETB|Birr)\b|([\d,]+(?:\.\d+)?)\s*ብር/gi;
  let amt=null,bal=null;
  for(const m of txt.matchAll(MR)){
    const v=num(m[1]||m[2]||m[3]);if(!isFinite(v))continue;
    const before=txt.slice(Math.max(0,m.index-28),m.index).toLowerCase();
    if(/balance|\bbal\b|ቀሪ|ሂሳብዎ/.test(before)){if(bal==null)bal=v}else if(amt==null)amt=v;
  }
  if(bal==null){const b=txt.match(/balance[^\d]{0,25}([\d,]+(?:\.\d+)?)/i);if(b)bal=num(b[1])}
  if(amt==null)return null;
  const IN=/credit|received|deposit|refund|reversal|reversed|cash in|salary|ተቀብለዋል|ገቢ/i,OUT=/debit|transfer|\bsent\b|paid|payment|withdraw|purchas|bought|airtime|recharge|\bbill|deduct|charge|spent|cash out|ልከዋል|አስተላልፈዋል|ከፍለዋል|ወጪ/i;
  let dir=null;
  /* 1) the sentence about YOUR account: "your account ... has been debited / credited" */
  const own=txt.match(/\byour\s+(?:acc(?:oun)?t|a\/c)\b[^.]{0,70}?\b(debited|credited)\b/i);
  if(own)dir=/^debit/i.test(own[1])?'out':'in';
  /* 2) "you have received / sent / transferred / paid ..." */
  if(!dir){const y=txt.match(/\byou(?:'ve| have)?\s+(received|sent|transferred|transfered|paid|withdrawn|deposited|purchased|bought)\b/i);if(y)dir=/^(received|deposited)/i.test(y[1])?'in':'out'}
  /* 3) only one kind of word is present */
  const hasIn=IN.test(txt),hasOut=OUT.test(txt);
  if(!dir){if(hasOut&&!hasIn)dir='out';else if(hasIn&&!hasOut)dir='in'}
  /* 4) both present: the first one wins */
  if(!dir){const i=txt.search(IN),o=txt.search(OUT);if(i>=0&&(o<0||i<o))dir='in';else if(o>=0)dir='out'}
  if(!dir)return null;
  if(dir==='out'){   /* what really left the account = amount + service fee + VAT */
    const tot=txt.match(/\btotal(?:\s+of)?\s+(?:ETB|Birr)\.?\s*([\d,]+(?:\.\d+)?)/i);
    if(tot&&num(tot[1])>=amt&&num(tot[1])<=amt*1.2+30)amt=num(tot[1]);
    else{const fee=txt.match(/service\s+(?:fee|charge)\s+(?:is\s+|of\s+)?(?:ETB|Birr)\.?\s*([\d,]+(?:\.\d+)?)/i),vat=txt.match(/VAT[^.]{0,50}?(?:ETB|Birr)\.?\s*([\d,]+(?:\.\d+)?)/i);
      if(fee&&num(fee[1])<amt)amt=Math.round((amt+num(fee[1])+(vat?num(vat[1]):0))*100)/100}
  }
  const w=txt.match(/\b(?:to|from)\s+([A-Za-z][A-Za-z0-9 .&'\-]{2,38}?)(?=\s+(?:on|at|with|ETB|Birr|Br|account|acc|Ref|Your|for|using|via)\b|[,.(]|$)/i);
  let who=w?w[1].trim():'';
  if(/^(your|the|my|a|an|account|acc)\b/i.test(who))who='';
  const r=txt.match(/(?:ref(?:erence)?(?:\s*(?:no|number|id))?|trans(?:action)?\s*(?:id|no|number)|txn\s*id|receipt\s*no)(?:\s+is)?\W{0,4}([A-Z0-9]{6,})/i);
  let when=null;
  const d1=txt.match(/\b(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4})(?:[ ,T]+(\d{1,2}):(\d{2}))?/);
  const d0=txt.match(/\b(\d{4})-(\d{2})-(\d{2})(?:[ T]+(\d{1,2}):(\d{2}))?/);
  if(d1){if(+d1[2]<=12){const dt=new Date(+d1[3],+d1[2]-1,+d1[1],+(d1[4]||12),+(d1[5]||0));if(isFinite(dt))when=dt.getTime()}}
  else if(d0){const dt=new Date(+d0[1],+d0[2]-1,+d0[3],+(d0[4]||12),+(d0[5]||0));if(isFinite(dt)&&+d0[2]<=12)when=dt.getTime()}
  else{const d2=txt.match(/\b(\d{1,2})[- ]([A-Za-z]{3})[a-z]*[- ,]+(\d{4})/);
    if(d2){const mi='jan feb mar apr may jun jul aug sep oct nov dec'.split(' ').indexOf(d2[2].toLowerCase());if(mi>=0)when=new Date(+d2[3],mi,+d2[1],12,0).getTime()}}
  return{bank,dir,amt,bal,who,ref:r?r[1]:'',when,raw:txt.slice(0,400)};
}
function why(raw,from){
  const txt=String(raw||'').replace(/\s+/g,' ').trim();
  if(!bankOf(from,txt))return OTHER.test(txt)?'other bank':'no bank name or link';
  if(!/(?:ETB|Birr|Br)\.?\s*[\d,]+|[\d,]+\.\d{2}\s*(?:ETB|Birr)|[\d,]+\s*ብር/i.test(txt))return 'no ETB amount';
  return 'no credit/debit wording';
}
/*PARSE_END*/

/* automatic messages are accepted ONLY when the sender is CBE, 127 (telebirr) or Awash Bank — a friend's number is always rejected */
const SENDER_OK=fr=>{fr=String(fr||'').trim();applyBanks();return !fr||/^norie$/i.test(fr)||Object.keys(BANKS).some(k=>BANKS[k].s.test(fr))};

/* ===== EDIT THESE TWO LINES ONCE (then upload finance.js) =====
   NORIE_CLOUD_URL : your Apps Script Web App URL (…/exec). Every user shares it, so nobody ever sees Apps Script.
   SHORTCUT_LINK   : the iCloud link of the "Norie Bank SMS" shortcut (Shortcuts → ••• → Share → Copy iCloud Link). */
const NORIE_CLOUD_URL='';
const SHORTCUT_LINK='';
const SHORTCUT_LINK_CAPTURE='https://www.icloud.com/shortcuts/1478601c55ed49f48951b32bc5a83866';   /* "Norie Bank SMS": appends each bank message to queue.txt */
const RPC_URL='https://medaaoiunclooqmmjrzq.supabase.co/rest/v1/rpc/sms_ingest',API_KEY='sb_publishable_Agv4PmjAqyrFtwYyCJTFbA_iY4ElXwv';
const SHORTCUT_LINK_PRIVATE='https://www.icloud.com/shortcuts/796cf2b88df641a5973b2a029c804e43';
const SHORTCUT_LINK_MAKE='https://www.icloud.com/shortcuts/f130f30c83f0476ab8bccabef351b5ed';   /* creates queue.txt once */   /* iCloud link: "Norie Bank SMS" that ONLY appends to queue.txt (no ID, no internet) */
const READ_NAME='Norie Read Queue Global';   /* exact name of the Read Queue shortcut */
const SHORTCUT_LINK_ONE='https://www.icloud.com/shortcuts/0e9b3407a4bc444db29dfcedb6f0147b';   /* ONE shortcut: queues a message if given one, then sends the queue */
const SHORTCUT_LINK_SEND='https://www.icloud.com/shortcuts/2bf27151855449688d958798c1572ff2';   /* "Norie send queue global": uploads queue.txt to the account (key NOT included) */
const SHORTCUT_LINK_EASY='';   /* iCloud link of a ready-made "Norie" shortcut (with an Import Question for the link). Empty = show the build steps. */
const ANDROID_APK='https://github.com/sescoblockboy/norie/releases/download/android-latest/norie-sms.apk';
const SHORTCUT_LINK_READ='https://www.icloud.com/shortcuts/f8169cda8318480f96860d342038ed58';      /* iCloud link: "Norie Read Queue" = Get File queue.txt -> Copy to Clipboard */
/* MODE: Private = nothing leaves the phone (no cloud). Auto = the shared cloud (bank SMS + Telegram while the app is closed).
   People who already have a cloud URL stay on Auto; everybody else starts on Private. */
const isAuto=()=>!!(S.settings.gasUrl||'').trim();
function setMode(m){
  const s=S.settings;
  if(m==='auto'){
    const A=window.NorieAccount,kept=(s.gasUrlKept||'').trim();
    if(A&&(!kept||(kept===A.SENT&&!A.signedIn()))){A.open();return}   /* account cloud: sign in first */
    const u=(kept||NORIE_CLOUD_URL||'').trim();
    if(!u){flash('Auto mode needs a cloud address — the app owner has not added one yet');return}
    s.gasUrl=u;getUserKey();
  }else{
    if((s.gasUrl||'').trim())s.gasUrlKept=s.gasUrl;
    s.gasUrl='';
  }
  save();render();
  flash(m==='auto'?'Auto mode on':'Private mode on — everything stays on this phone');
}

/* ---------- state ---------- */
const F=()=>{S.fin=(S.fin&&Array.isArray(S.fin.tx))?S.fin:{tx:[],del:{}};S.fin.hid=Array.isArray(S.fin.hid)?S.fin.hid:[];S.fin.del=S.fin.del||{};S.fin.subs=Array.isArray(S.fin.subs)?S.fin.subs:[];S.fin.wi=Array.isArray(S.fin.wi)?S.fin.wi:[];S.fin.pay=Array.isArray(S.fin.pay)?S.fin.pay:[];S.fin.debts=Array.isArray(S.fin.debts)?S.fin.debts:[];S.fin.zero=S.fin.zero||{on:false,u:0};return S.fin};
const hsh=s=>{let h=5381;for(let i=0;i<s.length;i++)h=(h*33^s.charCodeAt(i))>>>0;return h.toString(36)};
const ETB=v=>Number(v).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
const ETB0=v=>Math.round(Number(v)).toLocaleString('en-US');

/* two messages are the "same" transaction when: same bank+direction+amount AND
   (same reference) or (same balance-after) or (within 10 minutes) */
function same(p,t){
  if(t.bank!==p.bank||t.dir!==p.dir||Math.abs(t.amt-p.amt)>.005)return false;
  if(p.ref&&t.ref)return p.ref===t.ref;
  if(p.bal!=null&&t.bal!=null)return Math.abs(p.bal-t.bal)<.005;
  return Math.abs(t.ts-p.ts)<10*60000;
}
function fixDir(p,list){
  if(p.bal==null)return;
  let prev=null;
  for(const t of list){if(t.bank===p.bank&&t.bal!=null&&t.ts<p.ts&&t.id!==p.id&&(!prev||t.ts>prev.ts))prev=t}
  if(!prev)return;
  const d=p.bal-prev.bal;
  if(Math.abs(d-p.amt)<=0.011)p.dir='in';
  else if(d<0&&-d>=p.amt-0.011&&-d<=p.amt*1.1+10)p.dir='out';
}
function repairAll(){
  const f=F();let n=0;
  f.tx.forEach(t=>{const q=t.raw?parse(t.raw,BANKS[t.bank]?BANKS[t.bank].n:''):null;if(q&&q.bank===t.bank&&q.dir!==t.dir){t.dir=q.dir;n++}});
  f.tx.slice().sort((a,b)=>a.ts-b.ts).forEach(t=>{const d=t.dir;fixDir(t,f.tx);if(t.dir!==d)n++});
  if(n)save();
  return n;
}
const SKK='norie.fin.skip';
const skipGet=()=>{try{return JSON.parse(localStorage.getItem(SKK)||'[]')}catch(_){return[]}};
const skipSet=a=>{try{localStorage.setItem(SKK,JSON.stringify(a.slice(0,40)))}catch(_){}};
function skipAdd(why_,it,can){const a=skipGet();a.unshift({w:why_,t:String(it.text||'').slice(0,500),f:it.from||'',ts:+it.ts||Date.now(),can:!!can});skipSet(a)}
function ingest(items){
  const f=F(),have=new Set(f.tx.map(t=>t.id));let added=0,dup=0,bad=0,reason='';
  for(const it of items||[]){
    const p=parse(it.text,it.from);if(!p){bad++;const w0=why(it.text,it.from);if(!reason)reason=w0;skipAdd('Not read: '+w0,it);continue}
    p.id='f'+hsh(p.bank+'|'+String(it.text).replace(/\s+/g,' ').trim());
    p.ts=+it.ts||p.when||Date.now();delete p.when;
    if(have.has(p.id)){dup++;continue}
    if(f.del[p.id]){   /* deleted earlier: automatic fetches keep skipping it, but when YOU paste it or tap Add anyway it counts again */
      if(it.force||it.manual)delete f.del[p.id];
      else{dup++;skipAdd('You deleted this one earlier',it,1);continue}
    }
    if(!it.force&&f.tx.some(t=>same(p,t))){dup++;skipAdd('Looks the same as an earlier transaction (same bank, type and amount, close in time)',it,1);continue}
    fixDir(p,f.tx);
    f.tx.push(p);have.add(p.id);added++;
  }
  if(added){f.tx.sort((a,b)=>b.ts-a.ts);if(f.tx.length>2000)f.tx.length=2000;save()}
  return{added,dup,bad,reason};
}
function dedupeAll(){
  const f=F(),keep=[],now=Date.now();let n=0;
  f.tx.slice().sort((a,b)=>a.ts-b.ts).forEach(t=>{
    if(keep.some(k=>same(t,k))){f.del[t.id]=now;n++}else keep.push(t);
  });
  if(n){f.tx=keep.sort((a,b)=>b.ts-a.ts);save()}
  return n;
}

/* ---------- merge across devices ---------- */
const _ms=mergeStates;
mergeStates=function(a,b){
  const o=_ms(a,b),fa=a.fin||{},fb=b.fin||{},del=Object.assign({},fb.del||{},fa.del||{}),m=new Map(),lim=Date.now()-60*864e5;
  for(const id in del)if(del[id]<lim)delete del[id];
  [...(fb.tx||[]),...(fa.tx||[])].forEach(t=>{if(!del[t.id])m.set(t.id,t)});
  const sm=new Map();
  [...(fb.subs||[]),...(fa.subs||[])].forEach(x=>{if(del[x.id])return;const old=sm.get(x.id);if(!old||(x.u||0)>=(old.u||0))sm.set(x.id,x)});
  o.fin={tx:[...m.values()].sort((x,y)=>y.ts-x.ts),del,subs:[...sm.values()].sort((x,y)=>x.id<y.id?-1:1)};
  o.fin.zero=((fa.zero&&fa.zero.u)||0)>=((fb.zero&&fb.zero.u)||0)?(fa.zero||{on:false,u:0}):(fb.zero||{on:false,u:0});
  {const dm=new Map();[...(fb.debts||[]),...(fa.debts||[])].forEach(x=>{if(del[x.id])return;const old=dm.get(x.id);if(!old||(x.u||0)>=(old.u||0))dm.set(x.id,x)});o.fin.debts=[...dm.values()].sort((x,y)=>x.id<y.id?-1:1)}
  {const pm=new Map();[...(fb.pay||[]),...(fa.pay||[])].forEach(x=>{if(del[x.id])return;const old=pm.get(x.id);if(!old||(x.u||0)>=(old.u||0))pm.set(x.id,x)});o.fin.pay=[...pm.values()].sort((x,y)=>x.id<y.id?-1:1)}
  {const wm=new Map();[...(fb.wi||[]),...(fa.wi||[])].forEach(x=>{if(!del[x.id])wm.set(x.id,x)});o.fin.wi=[...wm.values()]}
  {const pa=fa.plan,pb=fb.plan,pl=(pa&&(!pb||(pa.u||0)>=(pb.u||0)))?pa:pb;if(pl&&pl.end>Date.now()||pl&&pl.cleared)o.fin.plan=pl}
  {const ba=fa.bk,bb=fb.bk,bk=(ba&&(!bb||(ba.u||0)>=(bb.u||0)))?ba:bb;if(bk){o.fin.bk=bk;
    const on=new Set(Array.isArray(bk.on)?bk.on:DEF_BANKS),hm=new Map();[...(fb.hid||[]),...(fa.hid||[])].forEach(t=>{if(!del[t.id])hm.set(t.id,t)});
    const keep=[];o.fin.tx.forEach(t=>{if(on.has(t.bank))keep.push(t);else hm.set(t.id,t)});
    hm.forEach((t,id)=>{if(on.has(t.bank)){keep.push(t);hm.delete(id)}});
    o.fin.tx=keep.sort((x,y)=>y.ts-x.ts);o.fin.hid=[...hm.values()].slice(0,3000)}}
  return o;
};

/* ---------- helpers ---------- */
let mode='home'; /* home | banks | advice | telebirr | cbe | awash | abyssinia */
let dirF='all';  /* all | in | out (inside a bank) */
let lastRec=[];
let hide=true,hideT=null;
const DOTS='\u2022\u2022\u2022\u2022\u2022\u2022';
const M=x=>hide?DOTS:x;
const MT=x=>hide?String(x).replace(/ETB\s?[\d,]+(?:\.\d+)?/g,'ETB \u2022\u2022\u2022'):x;

/* ---------- Face ID gate (WebAuthn platform authenticator = Face ID / Touch ID / passcode on the phone) ---------- */
const LK='petal.finkey';
const b64=u=>btoa(String.fromCharCode(...new Uint8Array(u)));
const unb=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
async function faceUnlock(){
  if(!window.PublicKeyCredential||!navigator.credentials||!window.crypto)throw new Error('unsupported');
  const ch=crypto.getRandomValues(new Uint8Array(32));let id=null;
  try{id=localStorage.getItem(LK)}catch(_){}
  if(id){
    await navigator.credentials.get({publicKey:{challenge:ch,allowCredentials:[{type:'public-key',id:unb(id),transports:['internal']}],userVerification:'required',timeout:60000}});
  }else{
    const c=await navigator.credentials.create({publicKey:{challenge:ch,rp:{name:'Norie'},user:{id:crypto.getRandomValues(new Uint8Array(16)),name:'norie',displayName:'Norie'},
      pubKeyCredParams:[{type:'public-key',alg:-7},{type:'public-key',alg:-257}],authenticatorSelection:{authenticatorAttachment:'platform',userVerification:'required'},timeout:60000,attestation:'none'}});
    try{localStorage.setItem(LK,b64(c.rawId))}catch(_){}
  }
}
function lockNow(){hide=true;clearTimeout(hideT)}
async function toggleHide(){
  if(!hide){lockNow();render();return}
  try{
    await faceUnlock();hide=false;render();
    clearTimeout(hideT);hideT=setTimeout(()=>{lockNow();if(tab==='finance')render()},600000);
  }catch(e){
    flash(e&&e.message==='unsupported'?'Face ID isn’t available here — open Norie from your Home Screen icon':'Face ID cancelled — amounts stay hidden');
  }
}

/* swipe the week chart right = earlier week, left = later week */
(function(){let x0=null,y0=0;
  document.addEventListener('touchstart',e=>{const t=e.touches[0];x0=e.target.closest&&e.target.closest('[data-fswipe]')?t.clientX:null;y0=t.clientY},{passive:true});
  document.addEventListener('touchend',e=>{if(x0==null)return;const t=e.changedTouches[0],dx=t.clientX-x0,dy=t.clientY-y0;x0=null;
    if(Math.abs(dx)<50||Math.abs(dy)>45)return;
    const n=weekOff+(dx>0?1:-1);if(n<0||n>26)return;
    const y=scrollY;weekOff=n;repDay=null;render();scrollTo(0,y)},{passive:true});
})();
let hiddenAt=0;
document.addEventListener('visibilitychange',()=>{
  if(document.hidden){hiddenAt=Date.now();return}
  /* locks only if the app was away for over 2 minutes, so a quick switch to Messages or the shortcut doesn't ask Face ID again */
  if(!hide&&hiddenAt&&Date.now()-hiddenAt>120000){lockNow();if(tab==='finance')render()}
});
Object.assign(ICONS,{arrowUp:_p('M12 19V5','m5 12 7-7 7 7'),arrowDown:_p('M12 5v14','m19 12-7 7-7-7'),chevL:_p('m15 18-6-6 6-6'),eyeOff:_p('M9.88 9.88a3 3 0 1 0 4.24 4.24','M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68','M6.61 6.61A13.53 13.53 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61','M2 2l20 20')});
if(!ICONS.eye)ICONS.eye=_p('M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z')+'<circle cx="12" cy="12" r="3"/>';
/* a payment out of one of your banks that lands in another of your banks (same amount, within 15 min)
   is MOVING money, not spending or earning it, so it is left out of spending / income totals */
let _xk=null,_xs=null;
function xferSet(){
  const f=F(),k=f.tx.length+'|'+(f.tx[0]&&f.tx[0].id)+'|'+(f.tx[f.tx.length-1]&&f.tx[f.tx.length-1].id);
  if(_xk===k&&_xs)return _xs;
  const set=new Set(),ins=f.tx.filter(t=>t.dir==='in'),used=new Set();
  f.tx.filter(t=>t.dir==='out').forEach(o=>{
    const m=ins.find(i=>!used.has(i.id)&&i.bank!==o.bank&&Math.abs(i.ts-o.ts)<=15*60000&&i.amt<=o.amt+.005&&o.amt-i.amt<=Math.min(60,o.amt*.1));
    if(m){used.add(m.id);set.add(o.id);set.add(m.id)}
  });
  _xk=k;_xs=set;return set;
}
const isX=t=>xferSet().has(t.id);
const mstart=()=>{const d=new Date();d.setDate(1);d.setHours(0,0,0,0);return d.getTime()};
function stats(list){const m=mstart();let i=0,o=0;list.forEach(t=>{if(t.ts>=m&&!isX(t)){t.dir==='in'?i+=t.amt:o+=t.amt}});return{i,o}}
/* newest balance; if several messages share the newest minute, take the one no other message leads up to */
const latestBal=l=>{
  const a=l.filter(x=>x.bal!=null);if(!a.length)return null;
  const top=a.filter(x=>Math.abs(x.ts-a[0].ts)<=60000);
  if(top.length>1){
    const prevOf=y=>y.dir==='in'?y.bal-y.amt:y.bal+y.amt;
    const last=top.find(x=>!top.some(y=>y!==x&&Math.abs(prevOf(y)-x.bal)<.02));
    if(last)return last.bal;
  }
  return a[0].bal;
};
function banksBal(){
  const f=F(),per={};let tot=0,n=0;
  for(const k in BANKS){const b=latestBal(f.tx.filter(t=>t.bank===k));per[k]=b;if(b!=null){tot+=b;n++}}
  return{tot,n,per};
}
const eyeBtn=()=>`<button class="feye dk" data-feye aria-label="Show or hide amounts">${ic(hide?'eyeOff':'eye',18)}</button>`;
const backBtn=(to,label)=>`<div class="ftop"><button class="fback" data-fgo="${to}">${ic('chevL',16)}${label}</button>${eyeBtn()}</div>`;

/* ---------- rows ---------- */
function rowF(t){
  return `<div class="frow" data-ftx="${t.id}"><div class="fic ${t.dir}">${ic(t.dir==='in'?'arrowDown':'arrowUp',16)}</div>
  <div class="fm"><div class="ft">${esc(t.who||(t.dir==='in'?'Money in':'Money out'))}</div><div class="fs">${isX(t)?'Own transfer · ':''}${fmtT(t.ts)}${t.bal!=null?' · Bal '+M(ETB(t.bal)):''}</div></div>
  <div class="fa ${isX(t)?'':t.dir==='in'?'pos':'neg'}">${M((t.dir==='in'?'+':'−')+ETB(t.amt))}</div></div>`;
}
function listHTML(list){
  if(!list.length)return`<div class="empty glass">${ic('dollar',24)}<div style="margin-top:6px">No transactions here.</div></div>`;
  const g=new Map();list.slice(0,200).forEach(t=>{const k=sod(t.ts);if(!g.has(k))g.set(k,[]);g.get(k).push(t)});
  return [...g].map(([k,a])=>`<h2>${dayLabel(k)}</h2><div class="card glass">${a.map(rowF).join('')}</div>`).join('');
}
const bankNames=sep=>Object.keys(BANKS).map(k=>BANKS[k].n).join(sep||', ');
/* bank colours as CSS classes (b-<key>) for badges, dots and cards */
let _bcss='';
function bankCSS(){
  const t=Object.keys(BANKS).map(k=>{const b=BANKS[k];return `.b-${k}{background:linear-gradient(145deg,${b.c[0]},${b.c[1]});color:${b.fg||'#fff'}}`}).join('');
  if(t===_bcss)return;_bcss=t;
  let el=document.getElementById('fbankcss');if(!el){el=document.createElement('style');el.id='fbankcss';document.head.appendChild(el)}
  el.textContent=t;
}
let bankEdit=false;
function cardsHTML(){
  const f=F(),keys=Object.keys(BANKS);
  const cards=keys.map(k=>{
    const B_=BANKS[k],l=f.tx.filter(t=>t.bank===k),s=stats(l),b=latestBal(l);
    return `<div class="fbc" data-fgo="${bankEdit?'':k}" style="--c1:${B_.c[0]};--c2:${B_.c[1]};--fg:${B_.fg||'#fff'}">
      <div class="fbt"><div class="fbl">${esc(String(B_.l||B_.n[0]).toUpperCase())}</div><div class="fbn"><b>${esc(B_.n)}</b><small>${esc(B_.f||'')}</small></div>
      ${bankEdit?`<button class="fbx" data-fbrm="${k}" aria-label="Remove ${esc(B_.n)}">${ic('x',16)}</button>`:`<span class="fbch">${ic('chevL',16)}</span>`}</div>
      <div class="fbb"><small>Balance</small><b>${b==null?'—':M('ETB '+ETB(b))}</b></div>
      <div class="fbf"><span>${M('+'+ETB0(s.i))}</span><span>${M('−'+ETB0(s.o))}</span><i>${l.length} txn${l.length===1?'':'s'}${l[0]?' · '+esc(dayLabel(l[0].ts)):''}</i></div>
      ${bankEdit?`<div class="fbsw">${SWATCH.map((c,i)=>`<button data-fbcol="${k}|${i}" style="background:linear-gradient(145deg,${c[0]},${c[1]})" aria-label="Colour ${i+1}"></button>`).join('')}<button class="fbrs" data-fbcol="${k}|-1">Brand</button></div>`:''}
    </div>`;
  }).join('');
  const add=`<button class="fbadd" data-fbadd><span>${ic('plus',20)}</span><b>Add a bank</b><small>telebirr, CBE Birr, Dashen, Zemen, M-PESA and more</small></button>`;
  return (keys.length?cards:`<div class="empty glass">${ic('dollar',24)}<div style="margin-top:6px">No banks yet — add the ones you use.</div></div>`)+(bankEdit||!keys.length?add:'');
}
const SWATCH=[['#8e3fbf','#4a1468'],['#2aa7e0','#0a7d4f'],['#f7941d','#0b2d6b'],['#1b6fd1','#062f6e'],['#e53935','#8e0000'],['#39b54a','#0b5e2a'],['#ff6a3d','#c2185b'],['#3a3a3a','#0d0d0d'],['#ffb300','#c45f00']];
function bkGet(){const f=F();if(!f.bk||!Array.isArray(f.bk.on))f.bk={on:DEF_BANKS.slice(),cus:[],col:{},u:0};f.bk.cus=f.bk.cus||[];f.bk.col=f.bk.col||{};return f.bk}
function bankAdd(k){
  const f=F(),bk=bkGet();bk.on=[...new Set(bk.on)];if(bk.on.includes(k)){flash((BANKS[k]?BANKS[k].n:'That bank')+' is already in your banks');return}
  bk.on.push(k);bk.u=Date.now();
  const back=f.hid.filter(t=>t.bank===k);
  if(back.length){f.hid=f.hid.filter(t=>t.bank!==k);f.tx=f.tx.concat(back).sort((a,b)=>b.ts-a.ts)}
  applyBanks();save();render();
  flash((BANKS[k]?BANKS[k].n:'Bank')+' added'+(back.length?' · '+back.length+' old transactions are back':''));
}
function bankRemove(k){
  const f=F(),bk=bkGet(),n=f.tx.filter(t=>t.bank===k).length,name=BANKS[k]?BANKS[k].n:k;
  if(!confirm(`Remove ${name}?\n\nNew ${name} messages will be skipped${n?` and its ${n} transaction${n>1?'s are':' is'} hidden from your totals`:''}. Add it back any time to bring them back.`))return;
  bk.on=bk.on.filter(x=>x!==k);bk.u=Date.now();
  f.hid=f.hid.concat(f.tx.filter(t=>t.bank===k));f.tx=f.tx.filter(t=>t.bank!==k);
  applyBanks();save();render();flash(name+' removed');
}
function bankAddAsk(){
  let o=document.getElementById('fbankadd');if(o)o.remove();
  const bk=bkGet(),avail=Object.keys(CATALOG).filter(k=>!bk.on.includes(k)),cus=bk.cus.filter(c=>!bk.on.includes(c.k));
  o=document.createElement('div');o.id='fbankadd';
  o.style.cssText='position:fixed;inset:0;z-index:70;background:rgba(80,40,50,.35);display:grid;place-items:end center;padding:16px 14px calc(16px + env(safe-area-inset-bottom))';
  let col=0;
  o.innerHTML=`<div class="glass fbsheet"><div class="fbsh"><b>Add a bank</b><button class="fbx2" data-x aria-label="Close">${ic('x',16)}</button></div>
    <div class="fbgrid">${[...avail.map(k=>[k,CATALOG[k]]),...cus.map(c=>[c.k,{n:c.n,f:'Your bank',l:c.n.slice(0,2),c:c.c,fg:'#fff'}])].map(([k,b])=>`<button class="fbpick" data-pick="${k}"><i style="background:linear-gradient(145deg,${b.c[0]},${b.c[1]});color:${b.fg}">${esc(String(b.l||b.n[0]).toUpperCase())}</i><span><b>${esc(b.n)}</b><small>${esc(b.f||'')}</small></span></button>`).join('')||'<p class="fcap">Every bank Norie knows is already on.</p>'}</div>
    <details class="fbother"><summary>My bank isn’t here</summary>
      <label>Bank name</label><input id="fbo_n" placeholder="e.g. Kacha" autocomplete="off" maxlength="24">
      <label>How its SMS sender or messages name it</label><input id="fbo_k" placeholder="e.g. Kacha, 8000" autocomplete="off" maxlength="60">
      <div class="hint" style="margin-top:4px">Comma between words. Norie reads a message when the sender or the text contains one of them.</div>
      <label>Colour</label><div class="fbsw on">${SWATCH.map((c,i)=>`<button data-oc="${i}" class="${i===0?'sel':''}" style="background:linear-gradient(145deg,${c[0]},${c[1]})"></button>`).join('')}</div>
      <div class="btns" style="margin-top:12px"><button class="btn main small" id="fbo_ok">Add bank</button></div>
    </details></div>`;
  document.body.append(o);
  o.addEventListener('click',e=>{
    if(e.target===o||e.target.closest('[data-x]')){o.remove();return}
    const p=e.target.closest('[data-pick]');if(p){o.remove();bankAdd(p.dataset.pick);return}
    const oc=e.target.closest('[data-oc]');if(oc){col=+oc.dataset.oc;o.querySelectorAll('[data-oc]').forEach(x=>x.classList.toggle('sel',x===oc));return}
    if(e.target.id==='fbo_ok'){
      const n=o.querySelector('#fbo_n').value.trim(),kw=o.querySelector('#fbo_k').value.trim()||n;
      if(!n){o.querySelector('#fbo_n').focus();return}
      const nl=n.toLowerCase().replace(/\s*bank$/,'').trim();
      const same=Object.keys(CATALOG).find(x=>{const c=CATALOG[x];return c.n.toLowerCase()===nl||c.f.toLowerCase().replace(/\s*bank$/,'')===nl||c.s.test(n)||c.t.test(n)})
        ||bk.cus.map(c=>c.k).find(x=>{const c=bk.cus.find(y=>y.k===x);return c&&c.n.toLowerCase().replace(/\s*bank$/,'')===nl});
      if(same){if(bk.on.includes(same)){flash((BANKS[same]?BANKS[same].n:n)+' is already in your banks');return}o.remove();bankAdd(same);return}
      const k='x'+hsh(n.toLowerCase());
      bk.cus=bk.cus.filter(c=>c.k!==k);bk.cus.push({k,n,kw,c:SWATCH[col]});o.remove();bankAdd(k);
    }
  });
}
/* ---------- numbers: commas while you type ---------- */
function commaIn(el){
  if(!el)return;
  const fmt=()=>{
    const pos=el.selectionStart,before=el.value.length;
    let v=el.value.replace(/[^\d.]/g,'');
    const i=v.indexOf('.');
    if(i>=0)v=v.slice(0,i+1)+v.slice(i+1).replace(/\./g,'').slice(0,2);
    const parts=v.split('.');
    el.value=(parts[0]||'').replace(/^0+(?=\d)/,'').replace(/\B(?=(\d{3})+(?!\d))/g,',')+(parts[1]!==undefined?'.'+parts[1]:'');
    try{const np=Math.max(0,(pos||0)+(el.value.length-before));el.setSelectionRange(np,np)}catch(_){}
  };
  el.addEventListener('input',fmt);
  if(el.value)fmt();
}
const numVal=el=>parseFloat(String(el.value).replace(/,/g,''));
const fmtIn=v=>v==null||v===''?'':Number(v).toLocaleString('en-US',{maximumFractionDigits:2});

/* ---------- payroll: salary and other regular pay ---------- */
const PAYPER={week:['Weekly',52/12],biweek:['Every 2 weeks',26/12],month:['Monthly',1],year:['Yearly',1/12]};
const payMo=p=>p.amt*(PAYPER[p.per]||PAYPER.month)[1];
const payTot=()=>F().pay.reduce((a,p)=>a+payMo(p),0);
let payOpen=(()=>{try{return localStorage.getItem('norie.fin.payopen')==='1'}catch(_){return false}})();
function payCardHTML(A){
  const pay=F().pay,m=payTot(),sm=F().subs.reduce((a,s)=>a+perMo(s),0);
  const head=`<div class="fsh"><button class="fwt" data-fpaytog style="font-size:inherit"><b class="lb">${payOpen?'▾':'▸'} ${ic('dollar',16)}Payroll &amp; salary</b></button>${!payOpen&&pay.length?`<span class="fcap" style="margin:0"><b class="pos">${M('+'+ETB0(m))}</b> / mo</span>`:''}<button class="chip on" data-fpayadd>+ Add</button></div>`;
  if(!payOpen)return `<div class="fsub glass">${head}</div>`;
  if(!pay.length)return `<div class="fsub glass">${head}<p class="fcap" style="margin:6px 2px 2px">Add salary or regular pay to forecast 1 month, 6 months and 1 year.</p></div>`;
  const v=(x)=>`<b class="${x<0?'neg':''}">${M((x<0?'−':'')+ETB0(Math.abs(x)))}</b>`;
  const rows=[['Income',m],['After subscriptions',m-sm]];
  if(A&&A.enough&&A.mOut>0)rows.push(['At your usual spending',m-A.mOut]);
  return `<div class="fsub glass">${head}
  <div class="fsbig"><b class="pos">${M('+'+ETB(m))}</b><small>ETB every month</small></div>
  <div class="fpt"><span></span><i>1 month</i><i>6 months</i><i>1 year</i>
  ${rows.map(([n,x])=>`<span>${n}</span>${v(x)}${v(x*6)}${v(x*12)}`).join('')}</div>
  <div class="fsl">${pay.slice().sort((a,b)=>payMo(b)-payMo(a)).map(p=>`<div class="fsr" data-fpay="${p.id}"><div class="fm"><div class="ft">${esc(p.name)}</div><div class="fs">${PAYPER[p.per][0]}${p.per==='month'?'':' · '+M(ETB(payMo(p)))+' / mo'}</div></div><div class="fa pos">${M('+'+ETB(p.amt))}</div></div>`).join('')}</div></div>`;
}
function finPayAsk(pay){
  let o=document.getElementById('finpay');if(o)o.remove();
  o=document.createElement('div');o.id='finpay';
  o.style.cssText='position:fixed;inset:0;z-index:70;background:rgba(80,40,50,.35);display:grid;place-items:center;padding:20px';
  o.innerHTML=`<div class="glass" style="background:#fffaf3;padding:18px;width:min(380px,100%)"><b style="font-size:18px">${pay?'Edit pay':'Add pay'}</b>
  <label>Name</label><input id="fp_n" value="${esc(pay?pay.name:'')}" placeholder="e.g. Salary, Freelance, Rent income" autocomplete="off">
  <label>Amount (ETB)</label><input id="fp_a" value="${pay?fmtIn(pay.amt):''}" inputmode="decimal" placeholder="0.00" autocomplete="off">
  <label>Paid</label><select id="fp_p">${Object.keys(PAYPER).map(k=>`<option value="${k}" ${(pay?pay.per:'month')===k?'selected':''}>${PAYPER[k][0]}</option>`).join('')}</select>
  <div class="btns" style="margin-top:14px"><button class="btn small" id="fp_c">Cancel</button>${pay?'<button class="btn danger small" id="fp_d">Delete</button>':''}<button class="btn main small" id="fp_o">Save</button></div></div>`;
  document.body.append(o);
  commaIn(o.querySelector('#fp_a'));
  o.addEventListener('click',e=>{if(e.target===o)o.remove()});
  o.querySelector('#fp_c').onclick=()=>o.remove();
  const d=o.querySelector('#fp_d');
  if(d)d.onclick=()=>{const f=F();f.del[pay.id]=Date.now();f.pay=f.pay.filter(x=>x.id!==pay.id);save();o.remove();render()};
  o.querySelector('#fp_o').onclick=()=>{
    const name=o.querySelector('#fp_n').value.trim(),amt=numVal(o.querySelector('#fp_a'));
    if(!name){o.querySelector('#fp_n').focus();return}
    if(!isFinite(amt)||amt<=0){o.querySelector('#fp_a').focus();return}
    const f=F(),per=o.querySelector('#fp_p').value;
    if(pay)Object.assign(pay,{name:name.slice(0,40),amt,per,u:Date.now()});
    else f.pay.push({id:'p'+uid(),name:name.slice(0,40),amt,per,u:Date.now()});
    save();o.remove();render();
  };
  setTimeout(()=>o.querySelector('#fp_n').focus(),60);
}

/* ---------- subscriptions ---------- */
const PER={day:['Daily',365/12],week:['Weekly',52/12],month:['Monthly',1],year:['Yearly',1/12]};
const perMo=s=>s.amt*(PER[s.per]||PER.month)[1];
let selSub=null;
function subCardHTML(income){
  const subs=F().subs,m=subs.reduce((a,s)=>a+perMo(s),0);
  const sel=selSub?subs.find(x=>x.id===selSub):null;if(selSub&&!sel)selSub=null;
  const head=`<div class="fsh"><b class="lb">${ic('repeat',16)}Subscriptions</b><button class="chip on" data-fsubadd>+ Add</button></div>`;
  if(!subs.length)return `<div class="fsub glass">${head}<p class="fcap" style="margin:6px 2px 2px">Add what you pay regularly to see its daily, monthly and yearly cost.</p></div>`;
  const v=sel?perMo(sel):m,pct=income>0?Math.round(v/income*100):null,share=m>0?Math.round(perMo(sel||{amt:0,per:'month'})/m*100):0;
  const who=sel?`<div class="fsel"><div><small>Showing only</small><b>${esc(sel.name)}</b></div><div class="fselb"><button class="chip" data-fsubedit>Edit</button><button class="chip on" data-fsuball>Show all</button></div></div>`:'';
  const cap=pct!=null?`<p class="fcap" style="margin:8px 2px 4px"><b class="neg">${pct}%</b> of monthly income${sel&&subs.length>1?` · ${share}% of subscriptions`:''}</p>`:'';
  return `<div class="fsub glass">${head}${who}
  <div class="fsbig"><b class="neg">${M('−'+ETB(v))}</b><small>ETB every month${sel?' · '+esc(sel.name):' · all'}</small></div>
  <div class="fspr f4"><div><small>Per day</small><b>${M(ETB(v*12/365))}</b></div><div><small>1 month</small><b>${M(ETB0(v))}</b></div><div><small>6 months</small><b>${M(ETB0(v*6))}</b></div><div><small>1 year</small><b>${M(ETB0(v*12))}</b></div></div>
  ${cap}
  <div class="fsl">${subs.slice().sort((a,b)=>perMo(b)-perMo(a)).map(s=>`<div class="fsr${s.id===selSub?' sel':''}" data-fsub="${s.id}"><div class="fm"><div class="ft">${esc(s.name)}</div><div class="fs">${PER[s.per][0]}${s.per==='month'?'':' · '+M(ETB(perMo(s)))+' / mo'}</div></div><div class="fa neg">${M('−'+ETB(s.amt))}</div></div>`).join('')}</div></div>`;
}
/* ---------- debt & credit: money you lent (credit) and money you borrowed (debt) ---------- */
const debtSum=a=>a.reduce((t,d)=>t+(+d.amt||0),0);
function debtCardHTML(){
  const ds=F().debts||[],cr=ds.filter(d=>d.dir==='lent'),db=ds.filter(d=>d.dir!=='lent');
  const toMe=debtSum(cr),me=debtSum(db),net=toMe-me;
  const row=d=>{const k=d.dir==='lent';return `<div class="dr" data-dedit="${d.id}">
    <div class="dav ${k?'in':'out'}">${esc((d.name||'?').trim()[0]||'?').toUpperCase()}</div>
    <div class="dm"><b>${esc(d.name)}</b>${d.note?`<small>${esc(d.note)}</small>`:''}</div>
    <div class="damt ${k?'in':'out'}">${M(ETB0(d.amt))}</div>
    <button class="dok" data-dsettle="${d.id}" aria-label="Paid back">✓</button></div>`};
  const list=(a,title,empty,k)=>`<div class="dlh"><span>${title}</span>${a.length?`<span>${a.length}</span>`:''}</div>
    ${a.length?a.map(row).join('')+`<div class="dtot"><span>Total</span><b class="${k}">${M('ETB '+ETB0(debtSum(a)))}</b></div>`:`<div class="dnone">${empty}</div>`}`;
  return `<div class="fsub glass dcard">
    <div class="dhead"><b>People &amp; money</b><button class="dadd" data-dadd>+ Add</button></div>
    <div class="dsum">
      <div class="in"><small>They owe me</small><b>${M(ETB0(toMe))}</b></div>
      <div class="out"><small>I owe</small><b>${M(ETB0(me))}</b></div>
    </div>
    ${ds.length?`<div class="dnet ${net>=0?'in':'out'}">${net===0?'You’re even':net>0?`You’re up <b>${M('ETB '+ETB0(net))}</b>`:`You’re down <b>${M('ETB '+ETB0(-net))}</b>`}</div>`:''}
    ${list(cr,'They owe me','No one owes you','in')}
    ${list(db,'I owe','You don’t owe anyone','out')}
    ${ds.length?'<div class="dtip">Tap ✓ when it’s paid back · tap a name to edit</div>':''}
  </div>`;
}
function debtAsk(x){
  let o=document.getElementById('finDebt');if(o)o.remove();
  o=document.createElement('div');o.id='finDebt';
  o.style.cssText='position:fixed;inset:0;z-index:70;background:rgba(80,40,50,.35);display:grid;place-items:center;padding:20px';
  const dir=x?(x.dir==='lent'?'lent':'borrow'):'lent';
  o.innerHTML=`<div class="glass" style="background:#fffaf3;padding:18px;width:min(380px,100%)"><b style="font-size:18px">${x?'Edit':'Add a person'}</b>
  <label>Who is it with?</label><input id="fd_n" value="${esc(x?x.name:'')}" placeholder="e.g. Abebe, my brother, the shop" autocomplete="off">
  <label>Amount (ETB)</label><input id="fd_a" value="${x?fmtIn(x.amt):''}" inputmode="decimal" placeholder="0.00" autocomplete="off">
  <label>What is it?</label>
  <div class="chips fchips" id="fd_dir" style="margin:4px 0 10px">
    <button type="button" class="chip ${dir==='lent'?'on':''}" data-v="lent">They owe me<br><small>I lent money</small></button>
    <button type="button" class="chip ${dir!=='lent'?'on':''}" data-v="borrow">I owe them<br><small>I borrowed money</small></button>
  </div>
  <label>Note (optional)</label><input id="fd_t" value="${esc(x&&x.note?x.note:'')}" placeholder="e.g. for rent, lunch money" autocomplete="off">
  <div class="btns" style="margin-top:14px"><button class="btn small" id="fd_c">Cancel</button>${x?'<button class="btn danger small" id="fd_d">Delete</button>':''}<button class="btn main small" id="fd_o">Save</button></div></div>`;
  document.body.append(o);
  let pick=dir;
  o.querySelectorAll('#fd_dir [data-v]').forEach(b=>b.onclick=()=>{pick=b.dataset.v;o.querySelectorAll('#fd_dir [data-v]').forEach(z=>z.classList.toggle('on',z===b))});
  o.querySelector('#fd_c').onclick=()=>o.remove();
  const d=o.querySelector('#fd_d');
  if(d)d.onclick=()=>{const f=F();f.del[x.id]=Date.now();f.debts=f.debts.filter(z=>z.id!==x.id);save();o.remove();render();flash('Deleted')};
  o.querySelector('#fd_o').onclick=()=>{
    const name=o.querySelector('#fd_n').value.trim(),amt=parseFloat(o.querySelector('#fd_a').value.replace(/,/g,'')),note=o.querySelector('#fd_t').value.trim().slice(0,40);
    if(!name){o.querySelector('#fd_n').focus();return}
    if(!isFinite(amt)||amt<=0){o.querySelector('#fd_a').focus();return}
    const f=F();
    if(x){Object.assign(x,{name:name.slice(0,40),amt,dir:pick,note,u:Date.now()})}
    else f.debts.push({id:'d'+uid(),name:name.slice(0,40),amt,dir:pick,note,u:Date.now()});
    save();o.remove();render();flash(pick==='lent'?'Saved: they owe you':'Saved: you owe them');
  };
  commaIn(o.querySelector('#fd_a'));
  setTimeout(()=>o.querySelector('#fd_n').focus(),60);
}
function finSubAsk(sub){
  let o=document.getElementById('finsub');if(o)o.remove();
  o=document.createElement('div');o.id='finsub';
  o.style.cssText='position:fixed;inset:0;z-index:70;background:rgba(80,40,50,.35);display:grid;place-items:center;padding:20px';
  o.innerHTML=`<div class="glass" style="background:#fffaf3;padding:18px;width:min(380px,100%)"><b style="font-size:18px">${sub?'Edit subscription':'New subscription'}</b>
  <label>Name</label><input id="fs_n" value="${esc(sub?sub.name:'')}" placeholder="e.g. Netflix, Spotify, gym" autocomplete="off">
  <label>Amount (ETB)</label><input id="fs_a" value="${sub?fmtIn(sub.amt):''}" inputmode="decimal" placeholder="0.00" autocomplete="off">
  <label>Billed</label><select id="fs_p">${Object.keys(PER).map(k=>`<option value="${k}" ${(sub?sub.per:'month')===k?'selected':''}>${PER[k][0]}</option>`).join('')}</select>
  <div class="btns" style="margin-top:14px"><button class="btn small" id="fs_c">Cancel</button>${sub?'<button class="btn danger small" id="fs_d">Delete</button>':''}<button class="btn main small" id="fs_o">Save</button></div></div>`;
  document.body.append(o);
  o.querySelector('#fs_c').onclick=()=>o.remove();
  const d=o.querySelector('#fs_d');
  if(d)d.onclick=()=>{const f=F();f.del[sub.id]=Date.now();f.subs=f.subs.filter(x=>x.id!==sub.id);save();o.remove();render()};
  o.querySelector('#fs_o').onclick=()=>{
    const name=o.querySelector('#fs_n').value.trim(),amt=parseFloat(o.querySelector('#fs_a').value.replace(/,/g,''));
    if(!name){o.querySelector('#fs_n').focus();return}
    if(!isFinite(amt)||amt<=0){o.querySelector('#fs_a').focus();return}
    const f=F(),per=o.querySelector('#fs_p').value;
    if(sub){Object.assign(sub,{name:name.slice(0,40),amt,per,u:Date.now()})}
    else f.subs.push({id:'s'+uid(),name:name.slice(0,40),amt,per,u:Date.now()});
    save();o.remove();render();
  };
  commaIn(o.querySelector('#fs_a'));
  setTimeout(()=>o.querySelector('#fs_n').focus(),60);
}

/* ---------- smart advisor (all numbers are estimates from your SMS history) ---------- */
const MED=a=>{const s=a.slice().sort((x,y)=>x-y),m=s.length>>1;return s.length%2?s[m]:(s[m-1]+s[m])/2};
const norm=w=>String(w||'').toLowerCase().replace(/[^a-z]+/g,' ').trim();
function detectRec(f){
  const t0=sod(Date.now()),g=new Map();
  f.tx.filter(t=>t.dir==='out'&&!isX(t)&&t.who&&t.ts>=t0-130*DAY).forEach(t=>{const k=norm(t.who);if(k.length<3)return;(g.get(k)||g.set(k,[]).get(k)).push(t)});
  const have=f.subs.map(s=>norm(s.name)),out=[];
  g.forEach((a,k)=>{
    if(a.length<2||have.some(h=>h&&(h.includes(k)||k.includes(h))))return;
    a.sort((x,y)=>x.ts-y.ts);
    const m=MED(a.map(x=>x.amt));if(a.some(x=>Math.abs(x.amt-m)>m*.2))return;
    const gaps=[];for(let i=1;i<a.length;i++)gaps.push((a[i].ts-a[i-1].ts)/DAY);
    const gap=MED(gaps),per=gap>=5&&gap<=9?'week':gap>=25&&gap<=36?'month':null;
    if(!per)return;
    const last=a[a.length-1];
    out.push({name:a[0].who,amt:m,per,last:last.ts,next:last.ts+(per==='week'?7:30)*DAY,n:a.length});
  });
  return out.sort((x,y)=>perMo(y)-perMo(x)).slice(0,6);
}
function advise(){
  const f=F(),now=Date.now(),t0=sod(now),B=banksBal(),d=new Date();
  const dim=new Date(d.getFullYear(),d.getMonth()+1,0).getDate(),left=dim-d.getDate();
  const ms=mstart(),pms=new Date(d.getFullYear(),d.getMonth()-1,1).getTime();
  const sum=(l,dir)=>l.filter(t=>t.dir===dir&&!isX(t)).reduce((a,t)=>a+t.amt,0);
  const first=f.tx.length?f.tx[f.tx.length-1].ts:now;
  const span=Math.max(1,Math.ceil((t0+DAY-sod(first))/DAY));
  const win=Math.min(30,span),l30=f.tx.filter(t=>t.ts>=t0+DAY-win*DAY);
  const dailyOut=sum(l30,'out')/win;
  const cur=f.tx.filter(t=>t.ts>=ms),spent=sum(cur,'out'),got=sum(cur,'in');
  const projSpend=spent+dailyOut*left;
  const w90=Math.min(90,span),l90=f.tx.filter(t=>t.ts>=t0+DAY-w90*DAY);
  const mIn=sum(l90,'in')/(w90/30),mOut=sum(l90,'out')/(w90/30);
  const save_=mIn>0?(mIn-mOut)/mIn:null;
  const prevSpent=sum(f.tx.filter(t=>t.ts>=pms&&t.ts<pms+d.getDate()*DAY),'out');
  const chg=(first<=pms+3*DAY&&prevSpent>0)?(spent-prevSpent)/prevSpent:null;
  const runway=B.n&&dailyOut>0?B.tot/dailyOut:null;
  const endBal=B.n?B.tot-dailyOut*left:null;
  const sm=f.subs.reduce((a,s)=>a+perMo(s),0),subPct=mIn>0?sm/mIn:null;
  const rec=detectRec(f);lastRec=rec;
  const pay=new Map();cur.filter(t=>t.dir==='out'&&!isX(t)).forEach(t=>{const k=t.who||'Other';pay.set(k,(pay.get(k)||0)+t.amt)});
  const top=[...pay].sort((a,b)=>b[1]-a[1]).slice(0,3);
  const enough=f.tx.length>=5&&span>=7;
  const tips=[];
  if(!enough)tips.push(['info','Import a few weeks of SMS for better forecasts.']);
  else{
    if(runway!=null){
      if(runway<10)tips.push(['warn',`Balance lasts ~${Math.floor(runway)} days at this pace. Cut extras.`]);
      else if(runway<30)tips.push(['info',`Balance lasts ~${Math.floor(runway)} days at this pace.`]);
      else tips.push(['good',`Balance lasts ~${Math.floor(runway)} days. Comfortable.`]);
    }
    if(save_!=null){
      if(save_<0)tips.push(['warn',`You spend ~ETB ${ETB0(mOut-mIn)} more than you earn each month.`]);
      else if(save_<.1)tips.push(['info',`You keep ~${Math.round(save_*100)}% of income. Aim for 10–20%.`]);
      else tips.push(['good',`You keep ~${Math.round(save_*100)}% of income. Nice.`]);
    }
    if(chg!=null&&chg>.2)tips.push(['warn',`Spending is up ${Math.round(chg*100)}% vs. this point last month.`]);
    else if(chg!=null&&chg<-.1)tips.push(['good',`Spending is down ${Math.round(-chg*100)}% vs. this point last month.`]);
    if(top.length&&spent>0&&top[0][1]/spent>.35&&top[0][0]!=='Other')tips.push(['info',`${Math.round(top[0][1]/spent*100)}% of this month’s spending went to ${top[0][0]}.`]);
  }
  if(f.subs.length){
    const big=f.subs.slice().sort((a,b)=>perMo(b)-perMo(a))[0];
    if(subPct!=null&&subPct>.15)tips.push(['warn',`Subscriptions take ~${Math.round(subPct*100)}% of income.`]);
    else if(subPct!=null&&subPct>.08)tips.push(['info',`Subscriptions take ~${Math.round(subPct*100)}% of income.`]);
    tips.push(['info',`Biggest subscription: ${big.name}, ETB ${ETB0(perMo(big)*12)}/year.`]);
  }
  if(rec.length)tips.push(['info',`${rec.length} possible subscription${rec.length>1?'s':''} found — see Subscriptions.`]);
  return{B,dailyOut,spent,got,projSpend,runway,endBal,mIn,mOut,sm,rec,top,tips,left,subPct,enough};
}

/* ---------- 60 / 40 plan: 60% to spend (daily budget), 40% locked as backup ---------- */
const pctGet=()=>{const v=+S.settings.finPct;return v>=10&&v<=100?Math.round(v):60};
const dKey=t=>{const d=new Date(t);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
const dParse=v=>{const m=/^(\d{4})-(\d\d)-(\d\d)$/.exec(v||'');return m?new Date(+m[1],+m[2]-1,+m[3]).getTime():null};
const monthEndDay=()=>{const d=new Date();return new Date(d.getFullYear(),d.getMonth()+1,0).getTime()};
const dLabel=t=>new Date(t).toLocaleDateString(undefined,{month:'short',day:'numeric'});
function planInfo(A){
  const f=F(),B=A.B,now=Date.now(),t0=sod(now),pc=pctGet(),k=pc/100;
  const zero=!!(f.zero&&f.zero.on);
  const base=zero?0:(B.n?B.tot:null);
  if(base==null||(!zero&&!(base>0)))return null;
  /* the days you picked (Plan window); default = today → end of this month */
  let sd=dParse(S.settings.finStart),ed=dParse(S.settings.finEnd),ended=false;
  if(sd!=null&&ed!=null&&sd<=ed&&ed<t0){   /* plan finished: the next monthly plan starts the day after, same length rule */
    let n=0;while(ed<t0&&n++<60){const s0=new Date(ed+DAY),s1=new Date(s0.getFullYear(),s0.getMonth(),s0.getDate());sd=s1.getTime();ed=new Date(s1.getFullYear(),s1.getMonth()+1,s1.getDate()-1).getTime()}
    S.settings.finStart=dKey(sd);S.settings.finEnd=dKey(ed);try{save()}catch(_){}
  }
  if(ed==null||ed<t0){ed=monthEndDay();sd=null}
  if(sd==null||sd>ed)sd=t0;
  const endDay=sod(ed),startDay=sod(sd),started=t0>=startDay,eff=Math.max(t0,startDay);
  const wiList=f.wi,wi=wiList.reduce((a,x)=>a+x.amt,0),total=base+wi;
  const inn=(from,to)=>f.tx.filter(t=>t.dir==='in'&&!isX(t)&&t.ts>=from&&(to==null||t.ts<to)).reduce((a,t)=>a+t.amt,0);
  const out=(from,to)=>f.tx.filter(t=>t.dir==='out'&&!isX(t)&&t.ts>=from&&(to==null||t.ts<to)).reduce((a,t)=>a+t.amt,0);
  /* simple split of what you have NOW: spend pool = k x total, backup = the rest; the daily number is the spend pool / days left */
  const bal=base+wi;
  const dleft=d=>Math.max(1,Math.round((endDay-d)/DAY)+1);
  const daysLeft=dleft(eff),days=dleft(startDay);
  /* budget: Max = the spend share of what you have; Custom = the amount you set for this plan (or per day) */
  const bud=budGet(),custom=bud.m==='custom'&&bud.amt>0&&!zero;
  const budTotal=custom?(bud.per==='day'?bud.amt*days:bud.amt):null;
  const spentBefore=custom&&started?out(startDay,t0):0;
  const remaining=custom?Math.max(0,budTotal-spentBefore):Math.max(0,k*bal),pool0=remaining;
  const overBal=custom&&remaining>bal+0.5;
  const spentToday=zero||!started?0:out(t0),netToday=zero||!started?0:spentToday-inn(t0,t0+DAY);
  const allow=remaining/daysLeft;   /* spend pool / days left, exactly as shown in the two boxes */
  const rows=[];
  if(!zero&&started){let cum=0;
    for(let d=t0;d>=startDay&&rows.length<62;d-=DAY){const net=out(d,d+DAY)-inn(d,d+DAY);cum+=net;rows.push({d,plan:d===t0?allow:(custom?Math.max(0,budTotal-out(startDay,d)):Math.max(0,k*(bal+cum)))/dleft(d),spent:net})}}
  const tomorrow=started&&daysLeft>1?remaining/(daysLeft-1):null;
  const lasts=A.dailyOut>0?remaining/A.dailyOut:null;
  return{custom,budTotal,overBal,bud,zero,pc,k,total,base,wi,wiList,spendable:pool0,tot0:bal,reserve:custom?Math.max(0,bal-remaining):bal*(1-k),remaining,daysLeft,days,startDay,endDay,started,ended,allow,spentToday,netToday,leftToday:allow-netToday,lasts,pace:A.dailyOut,rows,tomorrow};
}
let wiOpen=false,logOpen=false;
function planHTML(A){
  const P=planInfo(A),pc=pctGet();
  const pill=`<button class="fpill ok fpp" data-fplanset aria-label="Plan settings">${pc} / ${100-pc}</button>`;
  const P0=planInfo(A),sdt=P0?new Date(P0.startDay):null,edt=P0?new Date(P0.endDay):null;
  const rng=P0?(sdt.getMonth()===edt.getMonth()?dLabel(P0.startDay)+' – '+edt.getDate():dLabel(P0.startDay)+' – '+dLabel(P0.endDay)):'';
  const bud=budGet(),budLbl=bud.m==='custom'&&bud.amt>0?(bud.per==='day'?ETB0(bud.amt)+'/day':ETB0(bud.amt)):'Max';
  const bpill=`<button class="fpill fpp bud" data-fbudget aria-label="Budget">${ic('activity',12)} ${esc(budLbl)}</button>`;
  const head=`<div class="fsh"><b class="lb">${ic('dollar',16)}Plan</b><span class="fpg">${P0?`<button class="fpill fpp dt" data-fplandate>${esc(rng)}</button>`:''}${bpill}${P0&&P0.custom?'':pill}</span></div>`;
  if(!P)return `<div class="fsub glass">${head}<p class="fcap" style="margin:6px 2px 2px">Import your bank SMS first.</p></div>`;
  const sub=P.started?`${esc(dLabel(P.startDay))} – ${esc(dLabel(P.endDay))} · ${P.daysLeft} day${P.daysLeft===1?'':'s'} left`:`Starts ${esc(dLabel(P.startDay))} · ${esc(dLabel(P.endDay))} · ${P.days} days`;
  const usedPct=P.allow>0?Math.max(0,Math.min(100,Math.round(P.netToday/P.allow*100))):(P.netToday>0?100:0);
  const logRows=P.rows.map((r,i)=>{const diff=r.plan-r.spent;return `<div class="fdr${i===0?' now':''}"><span>${i===0?'Today':dLabel(r.d)}</span><span>${M(ETB0(r.plan))}</span><span class="${r.spent>r.plan+.5?'neg':''}">${M((r.spent<0?'−':'')+ETB0(Math.abs(r.spent)))}</span><span class="${diff<0?'neg':'pos'}">${M((diff<0?'−':'+')+ETB0(Math.abs(diff)))}</span></div>`}).join('');
  return `<div class="fsub glass">${head}
  <div class="fsbig"><b>${M(ETB0(P.allow))}</b><small>/ day</small></div>
  <div class="fsd">${sub}</div>
  ${P.started?`<div class="fbar"><i class="${P.leftToday<0?'over':''}" style="width:${usedPct}%"></i></div>
  <div class="fsd2"><span>Today net <b class="${P.leftToday<0?'neg':''}">${M((P.netToday<0?'−':'')+ETB0(Math.abs(P.netToday)))}</b> / ${M(ETB0(P.allow))}</span>${P.tomorrow!=null?`<span>Tomorrow <b>${M(ETB0(P.tomorrow))}</b></span>`:''}</div>`:''}
  <div class="fspr two"><div><small>${P.custom?'Budget left':'Spend left'}</small><b class="${P.remaining<=0?'neg':''}">${M(ETB0(P.remaining))}</b></div><div><small>${P.custom?'Not in budget':'Backup'}</small><b class="pos">${M(ETB0(P.reserve))}</b></div></div>
  ${P.custom?`<div class="fsd" style="margin:6px 2px 0">Custom budget ${M(ETB0(P.budTotal))} for ${P.days} day${P.days===1?'':'s'}${P.bud.per==='day'?' ('+M(ETB0(P.bud.amt))+'/day)':''}</div>`:''}
  ${P.overBal?`<div class="fbwarn">Your budget is more than the money in your banks right now.</div>`:''}
  <div class="fwm"><button class="fwt" data-fwtog>${wiOpen?'▾':'▸'} What if +${P.wi>0?' · '+M(ETB0(P.wi)):''}</button>${wiOpen?`<div class="fwq">${[5000,10000,20000].map(v=>`<button class="fq" data-fwq="${v}">+${ETB0(v)}</button>`).join('')}<button class="fq oth" data-fwi>Other</button><button class="fzc${P.zero?' on':''}" data-fzero>${P.zero?'From 0 ✓':'From 0'}</button></div>`:''}
    ${wiOpen&&P.wiList.length?`<div class="fwic">${P.wiList.map(x=>`<span class="fwc">+${M(ETB0(x.amt))}<button data-fwix="${x.id}" aria-label="Remove +${ETB0(x.amt)}">×</button></span>`).join('')}</div>`:''}</div></div>`;
}
const budGet=()=>{const b=S.settings.finBud;return b&&typeof b==='object'?{m:b.m==='custom'?'custom':'max',amt:+b.amt||0,per:b.per==='day'?'day':'plan'}:{m:'max',amt:0,per:'plan'}};
function finBudgetAsk(){
  let o=document.getElementById('finbud');if(o)o.remove();
  const A=advise(),P=planInfo(A),b=budGet();let m=b.m,per=b.per;
  const days=P?P.days:30,maxPool=P?(P.custom?Math.max(0,pctGet()/100*P.tot0):P.remaining):0;
  o=document.createElement('div');o.id='finbud';
  o.style.cssText='position:fixed;inset:0;z-index:70;background:rgba(80,40,50,.35);display:grid;place-items:center;padding:20px';
  o.innerHTML=`<div class="glass fpw" style="width:min(380px,100%)"><b style="font-size:18px">Budget</b>
    <div class="hint" style="margin-top:4px">How much can you spend in this plan (${days} day${days===1?'':'s'})?</div>
    <div class="fbud"><button data-bm="max" class="${m==='max'?'on':''}"><b>Max</b><small>Everything you can spend: ${pctGet()}% of your balance${P?' · '+M(ETB0(maxPool)):''}</small></button>
    <button data-bm="custom" class="${m==='custom'?'on':''}"><b>Custom</b><small>Set your own limit and stay under it</small></button></div>
    <div id="fb_c" style="${m==='custom'?'':'display:none'}">
      <label>My budget (ETB)</label><input id="fb_a" inputmode="decimal" placeholder="e.g. 15,000" autocomplete="off" value="${b.amt?fmtIn(b.amt):''}">
      <div class="fbper"><button class="fq ${per==='plan'?'on':''}" data-bp="plan">For the whole plan</button><button class="fq ${per==='day'?'on':''}" data-bp="day">Per day</button></div>
      <div class="fbprev" id="fb_p"></div>
    </div>
    <div class="btns" style="margin-top:14px"><button class="btn small" id="fb_x">Cancel</button><button class="btn main small" id="fb_ok">Save</button></div></div>`;
  document.body.append(o);
  const A_=o.querySelector('#fb_a'),Pv=o.querySelector('#fb_p');commaIn(A_);
  const prev=()=>{const v=numVal(A_);if(!(v>0)){Pv.innerHTML='Type an amount.';return}
    const tot=per==='day'?v*days:v,pd=per==='day'?v:v/days;
    Pv.innerHTML=`<b>ETB ${ETB0(tot)}</b> for ${days} days ≈ <b>ETB ${ETB0(pd)}</b> a day${P&&tot>P.tot0+.5?'<br><span class="neg">More than you have in your banks now.</span>':''}`};
  prev();A_.oninput=prev;
  o.addEventListener('click',e=>{
    if(e.target===o){o.remove();return}
    const bm=e.target.closest('[data-bm]');if(bm){m=bm.dataset.bm;o.querySelectorAll('[data-bm]').forEach(x=>x.classList.toggle('on',x===bm));o.querySelector('#fb_c').style.display=m==='custom'?'':'none';if(m==='custom')setTimeout(()=>A_.focus(),50);return}
    const bp=e.target.closest('[data-bp]');if(bp){per=bp.dataset.bp;o.querySelectorAll('[data-bp]').forEach(x=>x.classList.toggle('on',x===bp));prev();return}
    if(e.target.id==='fb_x'){o.remove();return}
    if(e.target.id==='fb_ok'){
      if(m==='custom'){const v=numVal(A_);if(!(v>0)){A_.focus();return}S.settings.finBud={m:'custom',amt:Math.round(v*100)/100,per,u:Date.now()}}
      else S.settings.finBud={m:'max',amt:b.amt,per:b.per,u:Date.now()};
      save();o.remove();render();flash(m==='custom'?'Custom budget set':'Budget: Max');
    }
  });
}
function finPlanAsk(mode){
  let o=document.getElementById('finplan');if(o)o.remove();
  const P=planInfo(advise()),now=sod(Date.now());
  let pc=pctGet(),st=P?P.startDay:now,en=P?P.endDay:monthEndDay();
  o=document.createElement('div');o.id='finplan';
  o.style.cssText='position:fixed;inset:0;z-index:70;background:rgba(80,40,50,.35);display:grid;place-items:center;padding:20px';
  const chips=()=>[50,60,70,80].map(v=>`<button class="fq pc${pc===v?' on':''}" data-pp="${v}">${v}</button>`).join('');
  o.innerHTML=`<div class="glass fpw"><b style="font-size:18px">Plan</b>
  ${mode==='days'?`<div class="fpl">Plan days</div>
  <div class="fpd"><input type="date" id="pp_s" value="${dKey(st)}"><span>→</span><input type="date" id="pp_e" value="${dKey(en)}"></div>
  <div class="fpcr" style="margin-top:8px"><button class="fq pc" id="pp_m">This month</button></div>
  <div class="fpl" style="font-weight:600">When it ends, the next month starts by itself.</div>`:`<div class="fpl">Spend <span id="pp_b">${100-pc}% backup</span></div>
  <div class="fpcr" id="pp_c">${chips()}<input id="pp_n" class="fpn" inputmode="numeric" placeholder="%" value="${[50,60,70,80].includes(pc)?'':pc}" maxlength="3"></div>`}
  <div class="btns" style="margin-top:14px"><button class="btn small" id="pp_x">Cancel</button><button class="btn main small" id="pp_ok">Start</button></div></div>`;
  document.body.append(o);
  const set=v=>{pc=v;const bb=o.querySelector('#pp_b');if(bb)bb.textContent=(100-pc)+'% backup';const cc=o.querySelector('#pp_c');if(cc)cc.querySelectorAll('[data-pp]').forEach(b=>b.classList.toggle('on',+b.dataset.pp===pc))};
  o.addEventListener('click',e=>{if(e.target===o)o.remove();const b=e.target.closest('[data-pp]');if(b){o.querySelector('#pp_n').value='';set(+b.dataset.pp)}});
  const pn=o.querySelector('#pp_n');if(pn)pn.oninput=e=>{const v=parseInt(e.target.value,10);if(v>=10&&v<=100)set(v)};
  const pm=o.querySelector('#pp_m');if(pm)pm.onclick=()=>{const d=new Date();o.querySelector('#pp_s').value=dKey(new Date(d.getFullYear(),d.getMonth(),1));o.querySelector('#pp_e').value=dKey(monthEndDay())};
  o.querySelector('#pp_x').onclick=()=>o.remove();
  o.querySelector('#pp_ok').onclick=()=>{
    if(mode!=='days'){S.settings.finPct=pc;save();o.remove();render();return}
    const s1=dParse(o.querySelector('#pp_s').value),e1=dParse(o.querySelector('#pp_e').value);
    if(s1==null||e1==null||e1<s1){flash('End must be after start');return}
    if(e1<now){flash('End day is already past');return}
    S.settings.finStart=dKey(s1);S.settings.finEnd=dKey(e1);save();o.remove();render();
  };
}

function finWhatIf(){
  const P=planInfo(advise());if(!P){flash('Import your bank SMS first');return}
  let o=document.getElementById('finwi');if(o)o.remove();
  o=document.createElement('div');o.id='finwi';
  o.style.cssText='position:fixed;inset:0;z-index:70;background:rgba(80,40,50,.35);display:grid;place-items:center;padding:20px';
  o.innerHTML=`<div class="glass" style="background:#fffaf3;padding:18px;width:min(380px,100%)"><b style="font-size:18px">What if I earn more?</b>
  <div class="hint" style="margin:4px 0 0">Pretend money: added to your balance for planning only. Remove it any time.</div>
  <label>Extra money (ETB)</label><input id="fw_a" inputmode="decimal" placeholder="e.g. 5000" autocomplete="off">
  <label>…or: I want to spend this much per day (ETB)</label><input id="fw_d" inputmode="decimal" placeholder="e.g. 800" autocomplete="off">
  <div class="fwp" id="fw_p"></div>
  <div class="btns" style="margin-top:14px"><button class="btn small" id="fw_c">Cancel</button><button class="btn main small" id="fw_o">Add</button></div></div>`;
  document.body.append(o);
  const A=o.querySelector('#fw_a'),D=o.querySelector('#fw_d'),Pv=o.querySelector('#fw_p');
  commaIn(A);commaIn(D);
  const num=el=>parseFloat(String(el.value).replace(/,/g,''));
  const row=(n,v,c)=>`<div><span>${n}</span><b class="${c||''}">${v}</b></div>`;
  const prev=()=>{
    const x=num(A),ok=isFinite(x)&&x>0,add=ok?x:0,tot=P.total+add,sp=tot*P.k,rem=P.remaining+add*P.k,day=(rem+P.spentToday)/P.daysLeft;
    Pv.innerHTML=row('Balance now',M(ETB0(P.total)))+(ok?row('Extra','+'+M(ETB0(add)),'pos')+row('New total',M(ETB0(tot))):'')+
      row('Spend '+P.pc+'%',M(ETB0(sp)))+row('Backup '+(100-P.pc)+'%',M(ETB0(tot*(1-P.k))),'pos')+row('Per day · '+P.daysLeft+' days','<u>'+M(ETB0(day))+'</u>');
  };
  prev();
  A.oninput=()=>{D.value='';prev()};
  D.oninput=()=>{const w=num(D);if(!isFinite(w)||w<=0){A.value='';prev();return}
    const need=(w*P.daysLeft-(P.remaining+P.spentToday))/P.k;
    if(need<=0){A.value='';prev()}
    else{A.value=fmtIn(Math.ceil(need));prev()}};
  o.querySelector('#fw_c').onclick=()=>o.remove();
  o.onclick=e=>{if(e.target===o)o.remove()};
  o.querySelector('#fw_o').onclick=()=>{
    const x=num(A);if(!isFinite(x)||x<=0){A.focus();return}
    F().wi.push({id:'w'+uid(),amt:Math.round(x*100)/100,u:Date.now()});save();o.remove();render();flash('What-if added — tap × to remove it');
  };
  setTimeout(()=>A.focus(),60);
}

/* ---------- screens ---------- */
function vHome(){
  const f=F(),B=banksBal(),s=stats(f.tx);
  const empty=!f.tx.length;
  return `<h1>${ic('dollar',26)}Finance</h1><p class="sub">${empty?bankNames(' · ')||'Add your banks':B.n+' of '+Object.keys(BANKS).length+' bank'+(Object.keys(BANKS).length===1?'':'s')+' · '+f.tx.length+' transactions'}</p>
  <div class="fmaster" data-fgo="banks" role="button" aria-label="Open banks">
    <div class="fmtop"><div class="fmt">Total balance</div><button class="feye" data-feye aria-label="Show or hide balance">${ic(hide?'eyeOff':'eye',18)}</button></div>
    <div class="fmb"><small>ETB</small>${B.n?(hide?DOTS:ETB(B.tot)):'—'}</div>
    <div class="fmr"><span>${ic('arrowDown',13)}${hide?'•••':'+'+ETB(s.i)}</span><span>${ic('arrowUp',13)}${hide?'•••':'−'+ETB(s.o)}</span><i>this month</i></div>
    <div class="fmf"><div class="fmh">Tap to open your banks</div><div class="fmd">${Object.keys(BANKS).map(k=>`<i class="fdot b-${k}">${esc((BANKS[k].l||BANKS[k].n[0]).toUpperCase())}</i>`).join('')}</div></div>
  </div>
  <div class="fact">${isAuto()?`<button class="chip" data-ffetch>${ic('save',14)}Fetch new SMS</button>${/android/i.test(navigator.userAgent)?'':`<button class="chip" data-fsend>${ic('send',14)}Send waiting SMS</button>`}`:''}<button class="chip" data-fpaste>${ic('save',14)}Paste SMS</button>${skipGet().length?`<button class="chip" data-fskip>Skipped (${skipGet().length})</button>`:''}</div>
  ${empty?`<p class="fcap" style="text-align:center">No messages yet — <a href="#" data-fsetup>set up automatic capture</a> (2 taps), or paste a bank SMS.</p>`:''}
  <div class="fplus glass" data-fgo="advice"><div class="pl">${ic('plus',22)}</div><div><b>Smart advisor</b><small>What you can spend today &amp; what to do</small></div></div>`;
}
function vBanks(){
  const B=banksBal();
  return `${backBtn('home','Master card')}<div class="fbhd"><div><h1>Your banks</h1><p class="sub">${B.n?'Total '+M('ETB '+ETB(B.tot)):'Tap a bank to see every transaction'}</p></div>
  <button class="fbm${bankEdit?' on':''}" data-fbedit>${bankEdit?'Done':'Manage'}</button></div>
  ${bankEdit?'<p class="fcap" style="margin:-4px 6px 10px">Tap ✕ to remove a bank, pick a colour, or add a bank at the bottom.</p>':''}
  <div class="fbcs">${cardsHTML()}</div>`;
}
function vBank(k){
  const f=F(),all=f.tx.filter(t=>t.bank===k),s=stats(all),b=latestBal(all);
  const list=dirF==='all'?all:all.filter(t=>t.dir===dirF);
  const B_=BANKS[k];
  return `${backBtn('banks','Your banks')}<div class="fbc hero" style="--c1:${B_.c[0]};--c2:${B_.c[1]};--fg:${B_.fg||'#fff'}"><div class="fbt"><div class="fbl">${esc(String(B_.l||B_.n[0]).toUpperCase())}</div><div class="fbn"><b>${esc(B_.n)}</b><small>${esc(B_.f||'')}</small></div></div>
  <div class="fbb"><small>Balance</small><b>${b==null?'—':M('ETB '+ETB(b))}</b></div><div class="fbf"><i>${all.length} transaction${all.length===1?'':'s'}</i></div></div>
  <div class="fsum glass"><div class="fs1"><small>Money in</small><b class="pos">${M('+'+ETB(s.i))}</b></div><div class="fs1"><small>Money out</small><b class="neg">${M('−'+ETB(s.o))}</b></div><div class="fs1"><small>Net · month</small><b>${M((s.i-s.o<0?'−':'')+ETB(Math.abs(s.i-s.o)))}</b></div></div>
  <div class="chips fchips">${[['all','All'],['in','In'],['out','Out']].map(([v,n])=>`<button class="chip ${dirF===v?'on':''}" data-fdir="${v}">${n}</button>`).join('')}</div>
  ${listHTML(list)}`;
}
let advTab='plan';
let repDay=null,weekOff=0;
function weekBars(){
  const f=F(),t0=sod(Date.now()),te=t0-weekOff*7*DAY,a=[];
  for(let i=6;i>=0;i--){const d0=te-i*DAY,l=f.tx.filter(t=>t.ts>=d0&&t.ts<d0+DAY&&!isX(t));a.push({d:d0,out:l.filter(t=>t.dir==='out'),inn:l.filter(t=>t.dir==='in')})}
  const sel=(repDay!=null&&repDay>=te-6*DAY&&repDay<=te)?repDay:te;
  const sum=l=>l.reduce((x,t)=>x+t.amt,0),net=x=>sum(x.out)-sum(x.inn),mx=Math.max(1,...a.map(x=>Math.abs(net(x))));
  const cur=a.find(x=>x.d===sel)||a[6],tot=sum(cur.out),inn=sum(cur.inn);
  const bars=`<div class="fwk">${a.map(x=>`<button class="${x.d===sel?'sel':''}${x.d===t0?' td':''}" data-fday="${x.d}" aria-label="${esc(dayLabel(x.d))}"><i class="${net(x)<0?'g':''}" style="height:${Math.max(4,Math.round(Math.abs(net(x))/mx*100))}%"></i><small>${'SMTWTFS'[new Date(x.d).getDay()]}<br><b>${new Date(x.d).getDate()}</b></small></button>`).join('')}</div>`;
  const xs=f.tx.filter(t=>t.ts>=cur.d&&t.ts<cur.d+DAY&&t.dir==='out'&&isX(t)),items=cur.out.slice().sort((p,q)=>q.ts-p.ts).map(t=>`<div class="fsr" style="cursor:default"><div class="fm"><div class="ft">${esc(t.who||'Money out')}</div><div class="fs">${fmtT(t.ts)}</div></div><div class="fa neg">${M('−'+ETB(t.amt))}</div></div>`).join('');
  const detail=`<div class="fday"><div class="fdh"><b>${esc(dayLabel(cur.d))}</b><span>${new Date(cur.d).toLocaleDateString('en-US',{month:'short',day:'numeric'})}</span></div>
    <div class="fspr" style="margin-top:6px"><div><small>Spent</small><b class="${tot?'neg':''}">${M(ETB0(tot))}</b></div><div><small>Received</small><b class="${inn?'pos':''}">${M(ETB0(inn))}</b></div><div><small>Net</small><b class="${inn-tot<0?'neg':inn-tot>0?'pos':''}">${M((inn-tot<0?'−':inn-tot>0?'+':'')+ETB0(Math.abs(inn-tot)))}</b></div></div>
    <p class="fcap" style="margin:6px 2px 0">${inn-tot<0?`Net spent today: <b class="neg">${M(ETB(tot-inn))}</b>`:inn-tot>0?`Net gained: <b class="pos">${M(ETB(inn-tot))}</b>`:'Break-even'} · ${cur.out.length} payment${cur.out.length===1?'':'s'}</p>
    ${items?`<div class="fsl" style="margin-top:4px">${items}</div><div class="fdt"><span>Spent</span><b class="neg">${M('−'+ETB(tot))}</b></div>`:`<p class="fcap" style="margin:8px 2px 0">Nothing spent on this day.</p>`}${xs.length?`<p class="fcap" style="margin:6px 2px 0">Not counted: ${xs.length} own transfer${xs.length>1?'s':''} (${M(ETB0(xs.reduce((a,t)=>a+t.amt,0)))}) between your banks.</p>`:''}</div>`;
  return `<div data-fswipe>${bars}${detail}</div>`;
}
/* ---------- Money coach: plain words, what to do today ---------- */
const CATS=[
  ['Food & drinks','#ff8a5b',/caf[eé]|coffee|kaldi|tomoca|restaurant|kitchen|food|burger|pizza|bakery|juice|bar\b|lounge|hotel|injera|shiro|habesha|chicken|grill|pastry/i],
  ['Groceries & shops','#f5b83d',/super\s?market|market|shop|mart\b|store|mall|boutique|minimarket|grocery|bole|shoa|queens|fresh\s*corner/i],
  ['Airtime & internet','#4dabf7',/air\s?time|recharge|package|data\s*(?:bundle|plan)|ethio\s*tel|safaricom|internet|wifi|mobile\s*card/i],
  ['Transport & fuel','#845ef7',/taxi|ride|feres|zay\b|uber|yango|bus|fuel|benzine|total\b|oil\s*libya|noc\b|parking|transport|ticket/i],
  ['Bills & rent','#e64980',/electric|\beeu\b|power|water|bill|dstv|canal|rent|school|tuition|fee\s*payment|insurance|loan|tax/i],
  ['Health','#20c997',/pharma|hospital|clinic|medic|lab\b|dental|health/i]
];
function catOf(t){
  const w=(t.who||'')+' '+(t.raw||'');
  for(const c of CATS)if(c[2].test(w))return c[0];
  if(/fee|charge|vat|commission/i.test(t.who||''))return 'Bank fees';
  if(t.who&&/^[A-Za-z]+(?:\s+[A-Za-z]+){1,3}$/.test(t.who.trim()))return 'Sent to people';
  return 'Other';
}
const CATC={'Bank fees':'#adb5bd','Sent to people':'#38d9a9','Other':'#ced4da'};CATS.forEach(c=>CATC[c[0]]=c[1]);
function coach(){
  const f=F(),A=advise(),P=planInfo(A),now=Date.now(),t0=sod(now),ms=mstart();
  const outs=f.tx.filter(t=>t.dir==='out'&&!isX(t)),ins=f.tx.filter(t=>t.dir==='in'&&!isX(t));
  const mOut=outs.filter(t=>t.ts>=ms),cats=new Map();
  mOut.forEach(t=>{const c=catOf(t);cats.set(c,(cats.get(c)||0)+t.amt)});
  const catList=[...cats].sort((a,b)=>b[1]-a[1]),catTot=catList.reduce((a,c)=>a+c[1],0);
  const pms=new Date(new Date(ms).getFullYear(),new Date(ms).getMonth()-1,1).getTime(),dayN=new Date().getDate();
  const prevCats=new Map();outs.filter(t=>t.ts>=pms&&t.ts<pms+dayN*DAY).forEach(t=>{const c=catOf(t);prevCats.set(c,(prevCats.get(c)||0)+t.amt)});
  const small=mOut.filter(t=>t.amt<=200),smallSum=small.reduce((a,t)=>a+t.amt,0);
  const avg7=outs.filter(t=>t.ts>=t0-6*DAY).reduce((a,t)=>a+t.amt,0)/7;
  let level='good',head='You are doing well',line='Keep going like this.';
  if(P){
    if(P.leftToday<0){level='bad';head='You spent more than today’s plan';line=`Today went ${M(ETB0(-P.leftToday))} over. Try to spend nothing more today.`}
    else if(A.runway!=null&&A.runway<P.daysLeft){level='warn';head='Money may run out early';line=`At this pace your money lasts ~${Math.floor(A.runway)} days, but your plan has ${P.daysLeft}.`}
    else if(avg7>P.allow*1.15){level='warn';head='Spending a bit fast';line=`Last 7 days: ~${M(ETB0(avg7))} a day. Your plan: ${M(ETB0(P.allow))} a day.`}
  }else if(!f.tx.length){level='info';head='Add your bank SMS to start';line='Your coach learns from your bank messages.'}
  const tips=[];
  if(P&&avg7>P.allow&&P.daysLeft>1)tips.push(`Spend about <b>${M(ETB0(avg7-P.allow))}</b> less per day to finish your plan on time.`);
  const topC=catList.filter(c=>c[0]!=='Other');
  if(topC.length&&catTot>0){const [c,v]=topC[0],pv=prevCats.get(c)||0;
    tips.push(pv>0&&v>pv*1.2?`<b>${esc(c)}</b> is up ${Math.round((v/pv-1)*100)}% vs. last month (${M(ETB0(v))} so far).`:`Most of your money goes to <b>${esc(c)}</b>: ${Math.round(v/catTot*100)}% this month.`)}
  if(small.length>=8)tips.push(`${small.length} small payments (under 200) add up to <b>${M(ETB0(smallSum))}</b> this month.`);
  const fees=cats.get('Bank fees');if(fees>50)tips.push(`You paid <b>${M(ETB0(fees))}</b> in fees. Fewer, bigger transfers cost less.`);
  if(A.mIn>0){const keep=A.mIn-A.mOut;tips.push(keep>0?`Put <b>${M(ETB0(Math.max(100,Math.round(A.mIn*.1/100)*100)))}</b> aside the day money comes in — that’s 10% of what you earn.`:`You spend ~<b>${M(ETB0(-keep))}</b> more than you earn each month. Cut your top category first.`)}
  A.rec.filter(r=>r.next-now<4*DAY&&r.next>now-DAY).slice(0,2).forEach(r=>tips.push(`<b>${esc(r.name)}</b> usually takes ~${M(ETB0(r.amt))} around ${esc(dayLabel(r.next))}.`));
  return{A,P,level,head,line,catList,catTot,tips:tips.slice(0,4),avg7};
}
function coachHTML(){
  const C=coach(),P=C.P,A=C.A;
  const big=P?`<div class="cbig"><small>You can still spend today</small><b class="${P.leftToday<0?'neg':''}">${M('ETB '+ETB0(Math.max(0,P.leftToday)))}</b><span>${P.leftToday<0?'Over by '+M(ETB0(-P.leftToday)):'of '+M(ETB0(P.allow))+' · '+P.daysLeft+' day'+(P.daysLeft===1?'':'s')+' left in your plan'}</span></div>`:'';
  const facts=[
    A.B.n?['In your banks',M('ETB '+ETB0(A.B.tot))]:null,
    A.runway!=null?['Lasts about',Math.floor(A.runway)+' days']:null,
    ['This month in',`<span class="pos">${M('+'+ETB0(A.got))}</span>`],
    ['This month out',`<span class="neg">${M('−'+ETB0(A.spent))}</span>`]
  ].filter(Boolean);
  const bars=C.catList.slice(0,6).map(([c,v])=>`<div class="ccat"><span><i style="background:${CATC[c]||'#ccc'}"></i>${esc(c)}</span><b>${M(ETB0(v))}</b><em><u style="width:${Math.max(3,Math.round(v/C.catTot*100))}%;background:${CATC[c]||'#ccc'}"></u></em></div>`).join('');
  return `<div class="fsub glass ccoach ${C.level}"><div class="chd"><i></i><div><b>${esc(C.head)}</b><small>${C.line}</small></div></div>${big}
    <div class="cfacts">${facts.map(([k,v])=>`<div><small>${k}</small><b>${v}</b></div>`).join('')}</div></div>
    ${C.tips.length?`<div class="fsub glass"><div class="fsh"><b class="lb">${ic('star',15)}What to do</b></div><ol class="ctips">${C.tips.map(t=>`<li>${t}</li>`).join('')}</ol></div>`:''}
    ${bars?`<div class="fsub glass"><div class="fsh"><b class="lb">${ic('activity',15)}Where your money goes</b><span class="fcap" style="margin:0">this month</span></div><div class="ccats">${bars}</div></div>`:''}`;
}

/* ---------- finance notifications (sent with push, so they arrive with Norie closed) ---------- */
const fnGet=()=>Object.assign({morning:true,evening:true,over:true,subs:true},S.settings.finNote||{});
const atLocal=(h,m,dayAdd)=>{const d=new Date();d.setDate(d.getDate()+(dayAdd||0));d.setHours(h,m,0,0);return d.getTime()};
/* a text progress bar for notifications (10 blocks) */
const finBar=p=>{const k=Math.round(Math.max(0,Math.min(100,p))/10);return '▰'.repeat(k)+'▱'.repeat(10-k)};
const pctOf=P=>P?(P.allow>0?Math.max(0,Math.min(100,Math.round(P.netToday/P.allow*100))):(P.netToday>0?100:0)):0;
/* numbers the Money card shows when a finance notification is tapped */
window.finSummary=function(){
  let C=null;try{C=coach()}catch(_){return null}
  const P=C&&C.P,A=C&&C.A;if(!P)return null;
  return{spent:P.spentToday,allow:P.allow,left:P.leftToday,pct:pctOf(P),days:P.daysLeft,tomorrow:P.tomorrow,runway:A&&A.runway!=null?A.runway:null,over:P.leftToday<0};
};
window.finPushJobs=function(){
  if(!F().tx.length)return[];
  const n=fnGet(),now=Date.now(),tz=new Date().getTimezoneOffset(),out=[];
  let C=null;try{C=coach()}catch(_){return[]}
  const P=C.P,A=C.A,next=(h,m)=>{let t=atLocal(h,m,0);if(t<=now)t=atLocal(h,m,1);return t};
  if(n.morning&&P){const at=next(8,0);out.push({id:'fin_am',stamp:at,at,nag:0,tz,title:'Today’s money plan',body:`Today’s quota: ETB ${ETB0(P.allow)}\n${finBar(0)} nothing spent yet\n${P.daysLeft} day${P.daysLeft===1?'':'s'} left in your plan${A.runway!=null?' · money lasts ~'+Math.floor(A.runway)+' days':''}\nTap for details`,rep:null})}
  if(n.evening){const at=next(20,0);out.push({id:'fin_pm',stamp:at,at,nag:0,tz,title:'Your day in money',body:P?`Spent today: ETB ${ETB0(P.spentToday)} of ETB ${ETB0(P.allow)}\n${finBar(pctOf(P))} ${pctOf(P)}% of today’s quota\n${P.leftToday>=0?'ETB '+ETB0(P.leftToday)+' still to spend today':'Over by ETB '+ETB0(-P.leftToday)}${P.tomorrow!=null?'\nTomorrow’s quota: ETB '+ETB0(P.tomorrow):''}\nTap for details`:'Tap to see what you spent today and tomorrow’s plan.',rep:null})}
  if(n.over&&P&&P.leftToday<0){const at=now+60000,st=sod(now);out.push({id:'fin_over',stamp:st,at,nag:0,tz,title:'Over today’s plan',body:`Over by ETB ${ETB0(-P.leftToday)} today\n${finBar(100)} today’s quota is used up\nSpend nothing more today to get back on track.\nTap for details`,rep:null})}
  if(n.subs)A.rec.filter(r=>r.next>now&&r.next-now<3*DAY).slice(0,3).forEach((r,i)=>{const d=new Date(r.next-DAY);d.setHours(9,0,0,0);const at=Math.max(now+60000,d.getTime());out.push({id:'fin_sub'+i,stamp:sod(r.next),at,nag:0,tz,title:'Payment coming up',body:`${r.name} usually takes ~ETB ${ETB0(r.amt)} around ${dayLabel(r.next)}.`,rep:null})});
  return out;
};
function finNoteHTML(){
  const n=fnGet(),row=(k,t,d)=>`<div class="grow" style="padding:8px 0;min-height:0"><span style="font-size:14px">${t}<br><small class="hint" style="margin:0">${d}</small></span><label class="sw"><input type="checkbox" data-fnote="${k}" ${n[k]?'checked':''}><i></i></label></div>`;
  return `<div class="hl" style="margin:12px 0 4px"><b>Money notifications</b> <span class="hint">(needs Push on in Alerts)</span></div>
    ${row('morning','Morning plan · 8:00','How much you can spend today')}${row('evening','Evening check · 20:00','A nudge to review your day')}${row('over','Over-budget warning','When today’s spending passes your plan')}${row('subs','Payment coming up','A day before a regular payment')}`;
}
document.addEventListener('change',e=>{const k=e.target&&e.target.dataset&&e.target.dataset.fnote;if(!k)return;const n=fnGet();n[k]=e.target.checked;S.settings.finNote=n;save();flash(e.target.checked?'On':'Off')});

function vAdvice(){
  const A=advise(),tabs=[['plan','Plan'],['report','Report'],['coach','Coach'],['subs','Bills']];
  const seg=`<div class="chips fchips fseg">${tabs.map(([k,n])=>`<button class="chip ${advTab===k?'on':''}" data-fadv="${k}">${n}</button>`).join('')}</div>`;
  let body='';
  if(advTab==='coach'){
    body=coachHTML();
  }else if(advTab==='plan'){
    body=`${planHTML(A)}${payCardHTML(A)}`;
  }else if(advTab==='report'){
    const net=A.got-A.spent,sr=A.mIn>0?Math.round((A.mIn-A.mOut)/A.mIn*100):null;
    const top=A.top.length?`<h2>Top spending</h2><div class="card glass">${A.top.map(([n,v])=>`<div class="frow"><div class="fm"><div class="ft">${esc(n)}</div></div><div class="fa neg">${M('−'+ETB(v))}</div></div>`).join('')}</div>`:'';
    body=`<div class="fsub glass"><div class="fsh"><b class="lb">This month</b>${sr!=null?`<span class="fpill ${sr<10?'bad':'ok'}">Saving ${sr}%</span>`:''}</div>
    <div class="fspr" style="margin-top:2px"><div><small>Money in</small><b class="pos">${M(ETB0(A.got))}</b></div><div><small>Money out</small><b class="neg">${M(ETB0(A.spent))}</b></div><div><small>Net</small><b class="${net<0?'neg':'pos'}">${M((net<0?'−':'')+ETB0(Math.abs(net)))}</b></div></div></div>
    <div class="fsub glass"><div class="fsh"><b class="lb">${weekOff===0?'Last 7 days':dLabel(sod(Date.now())-weekOff*7*DAY-6*DAY)+' – '+dLabel(sod(Date.now())-weekOff*7*DAY)}</b><span class="fpg"><button class="fpill fpp" data-fwk="1" aria-label="Previous week">‹</button><button class="fpill fpp" data-fwk="-1" aria-label="Next week"${weekOff===0?' disabled style="opacity:.35"':''}>›</button></span></div>${weekBars()}
    ${A.endBal!=null?`<p class="fcap" style="margin:8px 2px 2px">Month-end balance at this pace: <b class="${A.endBal<0?'neg':''}">${M('ETB '+ETB0(A.endBal))}</b></p>`:''}</div>
    ${top}
    <div class="card glass" style="margin-top:12px">${A.tips.slice(0,3).map(t=>`<div class="tip ${t[0]}"><i></i><span>${esc(MT(t[1]))}</span></div>`).join('')}</div>`;
  }else{
    const rec=A.rec.length?`<h2>Looks recurring</h2><div class="card glass">${A.rec.map((r,i)=>`<div class="frow"><div class="fm"><div class="ft">${esc(r.name)}</div><div class="fs">~ETB ${M(ETB(r.amt))} ${r.per==='week'?'weekly':'monthly'} · next ~${fmtD(r.next)}</div></div><button class="chip on" data-fadd="${i}">+ Add</button></div>`).join('')}</div>`:'';
    body=`${subCardHTML(payTot()>0?payTot():A.mIn)}${debtCardHTML()}${rec}`;
  }
  return `${backBtn('home','Master card')}<h1>${ic('activity',26)}Smart advisor</h1><p class="sub">Your money, explained simply</p>${seg}${body}
  <p class="fcap" style="margin:12px 8px 0;text-align:center">Estimates from your SMS, not financial advice.</p>`;
}
window.vFinance=function(){
  if(mode==='advice')return vAdvice();
  if(BANKS[mode])return vBank(mode);
  if(mode!=='home'&&mode!=='banks'&&mode!=='advice')mode='banks';
  if(mode==='banks')return vBanks();
  return vHome();
};

/* tab + render hooks (no edit to render() needed) */
TABS.splice(2,0,['finance','dollar','Finance']);
const _render=render;
render=function(){
  applyBanks();bankCSS();
  if(tab!=='finance'){if(!hide)lockNow();const r=_render();if(tab==='settings')tgEnhance();return r}
  bar();ORc=null;RBc=null;
  $('#app').innerHTML=vFinance();
  $('#fab').style.display='none';
  if(typeof syncNorie==='function')syncNorie();
};

/* ---------- cloud inbox pull (automatic, no refresh button) ---------- */
const stGet=()=>{try{return localStorage.getItem('petal.finsms')}catch(_){return null}};
const stSet=v=>{try{localStorage.setItem('petal.finsms',v)}catch(_){}};
let pulling=false,lastPull=0;
async function finPull(manual){
  if(pulling||!hasCloud()||!navigator.onLine)return 0;
  if(!manual&&Date.now()-lastPull<3000)return 0;
  pulling=true;lastPull=Date.now();
  try{
    const r=await gasCall({action:'smspull'});
    if(!r||r.status==='error'||!Array.isArray(r.items)){stSet('old');return 0}
    stSet('ok');
    const allIds=r.items.map(x=>x.id),setupPing=r.items.some(x=>/^\s*Norie setup/.test(x.text||''));
    r.items=r.items.filter(x=>!/^\s*Norie setup/.test(x.text||''));
    if(setupPing)flash('Shortcut connected ✓');
    if(!r.items.length){if(allIds.length)gasCall({action:'smsack',ids:allIds}).catch(()=>{});return 0}
    r.items.filter(x=>!SENDER_OK(x.from)).forEach(x=>skipAdd('Sender “'+x.from+'” is not one of your banks ('+bankNames(' / ')+') — add it in Finance → Your banks',x,0));
    const n=ingest(r.items.filter(x=>SENDER_OK(x.from))).added;
    gasCall({action:'smsack',ids:allIds}).catch(()=>{});
    if(n){if(tab==='finance'&&!isTyping()&&!sheetOpen())render();flash('Finance: '+n+' new transaction'+(n>1?'s':''))}
    if(r.items.length>=100)setTimeout(()=>finPull(true),700);
    return n;
  }catch(_){return 0}finally{pulling=false}
}
document.addEventListener('change',e=>{if(e.target&&e.target.id==='fin_every'){S.settings.finEvery=+e.target.value;save();flash(+e.target.value?'Auto fetch: every '+(+e.target.value>=60?(+e.target.value/60)+' min':e.target.value+' s'):'Auto fetch off')}});
/* check the inbox every ~4 s while Norie is open (it used to ride on a 25 s throttle, so new bank messages took up to ~30 s to show) */
const everySec=()=>{const v=S.settings.finEvery;return v===0?0:(+v>0?+v:60)};
let lastAuto=0;
setInterval(()=>{const e=everySec();if(!e||document.hidden||!hasCloud()||pulling||Date.now()-lastAuto<e*1000)return;lastAuto=Date.now();finPull()},2000);
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')finPull(true)});
const _lg=loadFromGas;
loadFromGas=async function(force){const r=await _lg(force);finPull();return r};

/* ---------- paste / import SMS ---------- */
function splitMsgs(text,from){
  const out=[];
  text.replace(/\r/g,'').split(/\n\s*\n/).map(x=>x.trim()).filter(Boolean).forEach(ch=>{
    const ls=ch.split('\n').map(x=>x.trim()).filter(Boolean);
    if(ls.length>1&&ls.filter(l=>parse(l,from)).length>=2)out.push(...ls);else out.push(ch);
  });
  return out;
}
function finAsk(pre){
  let o=document.getElementById('finask');if(o)o.remove();
  o=document.createElement('div');o.id='finask';
  o.style.cssText='position:fixed;inset:0;z-index:70;background:rgba(80,40,50,.35);display:grid;place-items:center;padding:20px';
  o.innerHTML=`<div class="glass" style="background:#fffaf3;padding:18px;width:min(420px,100%)"><b style="font-size:18px">Import bank SMS</b>
  <div class="hint" style="margin:4px 0 0">Your banks: <b>${esc(bankNames(', '))}</b>. Add more in Finance → Your banks — the bank name or its link (e.g. awashbank) anywhere in the message is enough. If a message has neither, pick the bank below.</div>
  <textarea id="fa_t" style="margin-top:12px;min-height:140px" placeholder="Paste one message or your whole history. Put a blank line between messages.">${esc(pre||'')}</textarea>
  <label>Bank</label><select id="fa_b"><option value="">Auto-detect</option>${Object.keys(BANKS).map(k=>`<option value="${BANKS[k].n}">${BANKS[k].n}</option>`).join('')}</select>
  <div class="btns" style="margin-top:14px"><button class="btn small" id="fa_c">Cancel</button><button class="btn small" id="fa_p">Paste</button><button class="btn main small" id="fa_o">Import</button></div></div>`;
  document.body.append(o);
  o.querySelector('#fa_p').onclick=async()=>{
    let t='';try{t=await navigator.clipboard.readText()}catch(_){flash('Paste was blocked — tap the box and choose Paste');return}
    if(!t.trim()){flash('Nothing copied yet — copy the SMS first');return}
    const ta=o.querySelector('#fa_t');ta.value=(ta.value.trim()?ta.value.trim()+'\n\n':'')+t.trim();
    o.querySelector('#fa_o').click();
  };
  o.onclick=e=>{if(e.target===o)o.remove()};
  o.querySelector('#fa_c').onclick=()=>o.remove();
  o.querySelector('#fa_o').onclick=()=>{
    const text=o.querySelector('#fa_t').value,from=o.querySelector('#fa_b').value;
    const q=/#{5}/.test(text)?qParse(text):null;
    const msgs=q?[]:splitMsgs(text,from);
    if(!msgs.length&&!q)return;
    const r=ingest(q?q.map(m=>({from:from||m.from,text:m.text,ts:m.ts,manual:1})):msgs.map(m=>({from,text:m,manual:1})));
    o.remove();
    const bits=[];
    if(r.dup)bits.push(r.dup+' duplicate'+(r.dup>1?'s':'')+' skipped');
    if(r.bad)bits.push(r.bad+' not read ('+r.reason+')');
    flash(r.added?`Imported ${r.added} transaction${r.added>1?'s':''}${bits.length?' · '+bits.join(' · '):''}`:(bits.length?'Nothing new — '+bits.join(' · '):'Nothing to import'));
    if(tab==='finance')render();
  };
}

/* ---------- Private mode: import the phone's own queue file (no cloud) ---------- */
function qParse(text){
  /* tolerant: works even if the shortcut glued the date, sender and message together */
  return String(text||'').replace(/\r/g,'').split(/#{5,}/).map(c=>c.trim()).filter(Boolean).map(c=>{
    let ts=0,from='',body=c;
    const m=c.match(/^(\d{4}-\d\d-\d\d(?:[T ]\d\d:\d\d(?::\d\d)?(?:\.\d+)?(?:Z|[+-]\d\d:\d\d)?)?)\s*/);
    if(m){const t=Date.parse(m[1].replace(' ','T'));if(isFinite(t)){ts=t;body=c.slice(m[0].length)}}
    const g=body.match(/^(\+?\d{3,15}|[A-Za-z][A-Za-z0-9_.-]{1,15}?)(?=(?:Dear|Hello|Hi)\b)/);
    if(g){from=g[1];body=body.slice(g[0].length)}
    else{const L=body.split('\n'),l0=(L[0]||'').trim();
      if(L.length>=2&&l0&&l0.length<=30&&!/^(dear|hello|hi)\b/i.test(l0)&&!/\d{1,2}[:\/]\d\d/.test(l0)){from=l0;body=L.slice(1).join('\n')}}
    return{from,text:body.trim(),ts};
  }).filter(x=>x.text);
}
const qItems=text=>qParse(text).filter(x=>SENDER_OK(x.from));
function finReport(r){
  const bits=[];
  if(r.dup)bits.push(r.dup+' already had');
  if(r.bad)bits.push(r.bad+' not read');
  flash(r.added?`Imported ${r.added} new transaction${r.added>1?'s':''}${bits.length?' · '+bits.join(' · '):''}`:(bits.length?'Nothing new — '+bits.join(' · '):'No bank messages found'));
  if(tab==='finance'&&!isTyping()&&!sheetOpen())render();
}
async function finClipImport(){
  let t='';
  try{t=await navigator.clipboard.readText()}catch(_){flash('Paste was blocked — use “Paste SMS” instead');finAsk();return}
  const all=qParse(t),items=all.filter(x=>SENDER_OK(x.from));
  if(!items.length){
    const bad=[...new Set(all.map(x=>x.from||'(no sender)'))].slice(0,3).join(', ');
    flash(!t.trim()?'The clipboard is empty — Norie Read Queue did not copy anything':all.length?`Clipboard has ${all.length} message${all.length>1?'s':''} but none from your banks (${bankNames(' / ')}) (senders: ${bad})`:`Clipboard has ${t.length} characters but no messages ending in #####`);
    finAsk(t);return;
  }
  finReport(ingest(items.map(x=>({...x,manual:1}))));
}
const SNK='norie.fin.sendname';
function finSendWaiting(){
  const name='Norie send queue global';
  try{sessionStorage.setItem('finsend',String(Date.now()))}catch(_){}
  location.href='shortcuts://run-shortcut?name='+encodeURIComponent(name);
}
document.addEventListener('visibilitychange',()=>{
  if(document.visibilityState!=='visible')return;
  let w=0;try{w=+sessionStorage.getItem('finsend')||0;sessionStorage.removeItem('finsend')}catch(_){}
  if(w&&Date.now()-w<10*60000){setTimeout(()=>finPull(true).then(n=>flash(n?'Got '+n+' new transaction'+(n>1?'s':''):'Up to date ✓')),900);setTimeout(()=>finPull(true),4000)}
});
function finRunLocal(){
  try{sessionStorage.setItem('finwait','1')}catch(_){}
  location.href='shortcuts://run-shortcut?name='+encodeURIComponent(READ_NAME);
}
function finSkipped(){
  let o=document.getElementById('finskip');if(o)o.remove();
  o=document.createElement('div');o.id='finskip';
  o.style.cssText='position:fixed;inset:0;z-index:70;background:rgba(80,40,50,.35);display:grid;place-items:center;padding:20px';
  const a=skipGet();
  o.innerHTML=`<div class="glass" style="background:#fffaf3;padding:18px;width:min(400px,100%);max-height:80vh;overflow:auto"><b style="font-size:18px">Messages Norie skipped</b>
  <div class="hint" style="margin:6px 0 10px">These reached your account but were not added, and why.</div>
  ${a.length?a.map((x,i)=>`<div style="padding:9px 0;border-top:1px solid rgba(0,0,0,.08)"><div style="font-size:12.5px;font-weight:700;color:var(--pink)">${esc(x.w)}</div><div style="font-size:12.5px;margin:3px 0;word-break:break-word">${esc(x.t)}</div>${x.can?`<button class="btn small" data-skadd="${i}">Add anyway</button>`:''}</div>`).join(''):'<div class="hint">Nothing skipped.</div>'}
  <div class="btns" style="margin-top:12px">${a.length?'<button class="btn small" id="sk_clr">Clear</button>':''}<button class="btn main small" id="sk_c">Close</button></div></div>`;
  document.body.append(o);
  o.addEventListener('click',e=>{if(e.target===o)o.remove()});
  o.querySelector('#sk_c').onclick=()=>o.remove();
  const c=o.querySelector('#sk_clr');if(c)c.onclick=()=>{skipSet([]);o.remove();render()};
  o.querySelectorAll('[data-skadd]').forEach(b=>b.onclick=()=>{const l=skipGet(),x=l.splice(+b.dataset.skadd,1)[0];skipSet(l);const r=ingest([{text:x.t,from:x.f,ts:x.ts,force:1}]);flash(r.added?'Added ✓':'Could not add');o.remove();render();if(skipGet().length)finSkipped()});
}
function finReadyAsk(){
  let o=document.getElementById('finready');if(o)o.remove();
  o=document.createElement('div');o.id='finready';
  o.style.cssText='position:fixed;inset:0;z-index:70;background:rgba(80,40,50,.35);display:grid;place-items:center;padding:20px';
  o.innerHTML=`<div class="glass" style="background:#fffaf3;padding:18px;width:min(360px,100%);text-align:center"><b style="font-size:18px">Your messages are ready</b>
  <div class="hint" style="margin:6px 0 14px">Tap Import. If iPhone asks to allow Paste, choose <b>Allow</b>.</div>
  <div class="btns" style="justify-content:center"><button class="btn small" id="fr_c">Not now</button><button class="btn main small" id="fr_o">Import</button></div></div>`;
  document.body.append(o);
  o.querySelector('#fr_c').onclick=()=>o.remove();
  o.querySelector('#fr_o').onclick=async()=>{o.remove();await finClipImport()};
}
document.addEventListener('visibilitychange',()=>{
  if(document.visibilityState!=='visible')return;
  let w=null;try{w=sessionStorage.getItem('finwait');sessionStorage.removeItem('finwait')}catch(_){}
  if(w&&!isAuto())setTimeout(finReadyAsk,250);
});
window.finQItems=qItems;window.finQParse=qParse;window.finAdvise=advise;window.finPlan=planInfo;window.finClipImport=finClipImport;window.finSetMode=setMode;

/* ---------- settings: setup card ---------- */
const _vs=vSettings;
vSettings=function(){return _vs()+setupHTML()};
const SEND_NAME='Norie send queue global';
function setupHTML(){
  const st=stGet(),signedA=!!(window.NorieAccount&&window.NorieAccount.signedIn());
  const badge=!signedA?['Sign in','no']:st==='ok'?['Ready ✓','ok']:['Set up',''];
  const andr=/android/i.test(navigator.userAgent),key=getUserKey();
  const step=(n,t,d,b)=>`<div class="fss"><i>${n}</i><div><b>${t}</b>${d?`<small>${d}</small>`:''}</div>${b||''}</div>`;
  const ios=`
    ${step(1,'Add the shortcut','Then tap <b>Add Shortcut</b>.',`<a class="btn main small" id="fin_add" href="${SHORTCUT_LINK_SEND}" target="_blank" rel="noopener">Add</a>`)}
    ${step(2,'Connect it','Runs it once and saves your key. Tap <b>Allow</b> if asked.',`<button class="btn main small" id="fin_conn">Connect</button>`)}
    ${step(3,'Turn on automatic','When a message contains <b>ETB</b> → run <b>Norie send queue global</b>.',`<a class="btn small" href="shortcuts://">Open</a>`)}
    <details class="fmore"><summary>How to do step 3 (1 minute)</summary><ol class="fhow"><li>Tap <b>Open</b>, then <b>Automation</b> at the bottom.</li><li>Tap <b>+</b> → <b>Message</b>.</li><li>Message Contains: type <b>ETB</b>. Choose <b>Run Immediately</b> → <b>Next</b>.</li><li>Tap <b>Run Shortcut</b> → pick <b>Norie send queue global</b> → <b>Done</b>.</li></ol></details>
    <div class="hint" style="margin:2px 4px 0">Paid with no internet? The SMS waits on your phone — tap <b>Send waiting SMS</b> in Finance when you’re back online.</div>`;
  const android=`
    ${step(1,'Install Norie SMS','Free app made for Norie.',`<a class="btn main small" href="${ANDROID_APK}" rel="noopener">Get</a>`)}
    ${step(2,'Connect it','Opens the app with your key.',`<a class="btn main small" href="intent://setup?key=${encodeURIComponent(key)}#Intent;scheme=noriesms;package=et.norie.sms;end">Connect</a>`)}
    ${step(3,'Allow SMS','In the app: <b>Allow reading bank SMS</b>, then <b>Don’t let battery saver stop it</b>.')}`;
  const body=!signedA?`<p>Sign in so your bank SMS reach Norie by themselves.</p><div class="btns"><button class="btn main" id="sb_in" style="width:100%">Sign in</button></div>`
   :`<div class="chips fchips fseg" style="margin:0 0 10px"><button class="chip ${andr?'':'on'}" data-fos="ios">iPhone</button><button class="chip ${andr?'on':''}" data-fos="android">Android</button></div>
     <div data-fosb="ios" style="${andr?'display:none':''}">${ios}</div>
     <div data-fosb="android" style="${andr?'':'display:none'}">${android}</div>
     <div class="btns" style="margin-top:10px"><button class="btn small" id="fin_check">Check it works</button></div>
     <div class="hl" id="fin_msg" style="margin-top:6px">Banks: ${esc(bankNames(', '))}</div>`;
  return `<details class="glass setrow" id="finsetup">
   <summary><b class="lb">${ic('dollar')}Finance setup</b><span class="stb ${badge[1]}" id="st_fin">${badge[0]}</span></summary>
   <div class="setwrap">${body}
     <details class="fmore"><summary>Money notifications</summary>${finNoteHTML()}</details>
     ${signedA?`<details class="fmore"><summary>More options</summary>
       <div class="hl" style="margin:8px 0 4px"><b>Check for new SMS</b></div>
       <select id="fin_every" class="inp" style="width:100%">${[[15,'Every 15 seconds'],[60,'Every minute'],[300,'Every 5 minutes'],[0,'Only when I tap Fetch']].map(([v,n])=>`<option value="${v}"${everySec()===v?' selected':''}>${n}</option>`).join('')}</select>
       <div class="btns"><button class="btn small" data-fpaste>Paste an SMS</button><button class="btn small" id="fin_copyid">Copy my key</button></div>
     </details>`:''}
   </div>
  </details>`;
}
/* ---------- Telegram: find the Chat ID automatically ---------- */
function tgEnhance(){
  const c=document.getElementById('tgc');if(!c||document.getElementById('tg_find'))return;
  const d=document.createElement('div');
  d.innerHTML=`<div class="btns" style="margin-top:8px"><button class="btn small" id="tg_find">Find my Chat ID</button></div>
  <div class="hint" style="margin-top:6px">1) Create your own bot with @BotFather and paste its token above. 2) Open YOUR bot in Telegram and send it any message (e.g. /start). 3) Tap <b>Find my Chat ID</b> — it fills in the number and sends a test.</div>`;
  c.insertAdjacentElement('afterend',d);
}

/* ---------- clicks ---------- */
const copy=async(txt,msg)=>{try{await navigator.clipboard.writeText(txt);flash(msg)}catch(_){flash('Copy failed — select the text and copy it')}};
document.addEventListener('toggle',e=>{if(e.target&&e.target.matches&&e.target.matches('[data-flog]'))logOpen=e.target.open},true);
$('#app').addEventListener('click',async e=>{
  const T=e.target;
  if(T.closest('[data-feye]')){await toggleHide();return}
  if(T.closest('[data-fbedit]')){bankEdit=!bankEdit;render();return}
  if(T.closest('[data-fbadd]')){bankAddAsk();return}
  const brm=T.closest('[data-fbrm]');if(brm){bankRemove(brm.dataset.fbrm);return}
  const bcl=T.closest('[data-fbcol]');if(bcl){const [k,i]=bcl.dataset.fbcol.split('|'),bk=bkGet();if(+i<0)delete bk.col[k];else bk.col[k]=SWATCH[+i];bk.u=Date.now();applyBanks();save();const y=scrollY;render();scrollTo(0,y);return}
  const go=T.closest('[data-fgo]');
  if(go&&!go.dataset.fgo)return;
  if(go){if(go.dataset.fgo!=='banks')bankEdit=false;mode=go.dataset.fgo;dirF='all';render();scrollTo({top:0});return}
  const fd=T.closest('[data-fdir]');if(fd){dirF=fd.dataset.fdir;render();return}
  const fx=T.closest('[data-ftx]');
  if(fx){if(confirm('Delete this transaction?')){const f=F();f.del[fx.dataset.ftx]=Date.now();f.tx=f.tx.filter(t=>t.id!==fx.dataset.ftx);save();render()}return}
  if(T.closest('[data-fsetup]')){e.preventDefault();tab='settings';render();setTimeout(()=>{const d=document.getElementById('finsetup');if(d){d.open=true;d.scrollIntoView({block:'start'})}},60);return}
  if(T.closest('[data-fskip]')){finSkipped();return}
  if(T.closest('[data-dadd]')){debtAsk();return}
  const dse=T.closest('[data-dsettle]');if(dse){const f=F(),x=f.debts.find(z=>z.id===dse.dataset.dsettle);if(x){f.del[x.id]=Date.now();f.debts=f.debts.filter(z=>z.id!==x.id);save();render();flash(x.dir==='lent'?'Marked as paid back ✓':'Marked as paid ✓')}return}
  const dde=T.closest('[data-dedit]');if(dde){const x=F().debts.find(z=>z.id===dde.dataset.dedit);if(x)debtAsk(x);return}
  if(T.closest('[data-fsubadd]')){finSubAsk();return}
  const keep=fn=>{const y=scrollY;fn();render();scrollTo(0,y)};
  if(T.closest('[data-fwi]')){finWhatIf();return}
  if(T.closest('[data-fwtog]')){keep(()=>{wiOpen=!wiOpen});return}
  if(T.closest('[data-fplandate]')){finPlanAsk('days');return}
  if(T.closest('[data-fplanset]')){finPlanAsk('pct');return}
  if(T.closest('[data-fbudget]')){finBudgetAsk();return}
  const fwx=T.closest('[data-fwix]');if(fwx){const f=F();f.del[fwx.dataset.fwix]=Date.now();f.wi=f.wi.filter(x=>x.id!==fwx.dataset.fwix);save();const y=scrollY;render();scrollTo(0,y);return}
  const fad=T.closest('[data-fadv]');if(fad){advTab=fad.dataset.fadv;render();scrollTo({top:0});return}
  if(T.closest('[data-fpaytog]')){payOpen=!payOpen;try{localStorage.setItem('norie.fin.payopen',payOpen?'1':'0')}catch(_){}const y=scrollY;render();scrollTo(0,y);return}
  const fwk=T.closest('[data-fwk]');if(fwk){const n=weekOff+(+fwk.dataset.fwk);if(n>=0&&n<=26){keep(()=>{weekOff=n;repDay=null})}return}
  const fdy=T.closest('[data-fday]');if(fdy){keep(()=>{repDay=+fdy.dataset.fday});return}
  const fq=T.closest('[data-fwq]');if(fq){keep(()=>{F().wi.push({id:'w'+uid(),amt:+fq.dataset.fwq,u:Date.now()});save()});flash('Added +'+ETB0(+fq.dataset.fwq));return}
  if(T.closest('[data-ffetch]')){const b=T.closest('[data-ffetch]');b.disabled=true;const t0=Date.now();const n=await finPull(true);b.disabled=false;flash(n?'Got '+n+' new transaction'+(n>1?'s':''):'Up to date ✓ ('+((Date.now()-t0)/1000).toFixed(1)+'s)');return}
  if(T.closest('[data-fzero]')){const f=F();f.zero={on:!f.zero.on,u:Date.now()};save();render();flash(f.zero.on?'Starting from 0 — add an amount':'Back to your real balance');return}
  if(T.closest('[data-fpayadd]')){finPayAsk();return}
  const fpy=T.closest('[data-fpay]');if(fpy){finPayAsk(F().pay.find(z=>z.id===fpy.dataset.fpay));return}
  const fsb=T.closest('[data-fsub]');if(fsb){const id=fsb.dataset.fsub;keep(()=>{selSub=selSub===id?null:id});return}
  if(T.closest('[data-fsuball]')){keep(()=>{selSub=null});return}
  if(T.closest('[data-fsubedit]')){const x=F().subs.find(z=>z.id===selSub);if(x)finSubAsk(x);return}
  const fa=T.closest('[data-fadd]');
  if(fa){const r=lastRec[+fa.dataset.fadd];if(r){F().subs.push({id:'s'+uid(),name:String(r.name).slice(0,40),amt:r.amt,per:r.per,u:Date.now()});save();render();flash('Added to subscriptions')}return}
  if(T.closest('[data-frun]')){finRunLocal();return}
  if(T.closest('[data-fpaste]')){finAsk();return}
  const md=T.closest('[data-fmode]');if(md){setMode(md.dataset.fmode);return}
  const fos=T.closest('[data-fos]');if(fos){const w=fos.closest('.setwrap')||document;w.querySelectorAll('[data-fos]').forEach(b=>b.classList.toggle('on',b===fos));w.querySelectorAll('[data-fosb]').forEach(d=>d.style.display=d.dataset.fosb===fos.dataset.fos?'':'none');return}
  if(T.closest('[data-fsend]')){finSendWaiting();return}
  const fcp=T.closest('[data-fcopy]');if(fcp){copy(fcp.dataset.fcopy,'Copied');return}
  if(T.id==='fin_conn'){
    const k=getUserKey();try{await navigator.clipboard.writeText(k)}catch(_){}
    try{localStorage.setItem(SNK,SEND_NAME)}catch(_){}
    try{sessionStorage.setItem('finsend',String(Date.now()))}catch(_){}
    flash('Key copied — running the shortcut…');
    setTimeout(()=>{location.href='shortcuts://run-shortcut?name='+encodeURIComponent(SEND_NAME)+'&input=text&text='+encodeURIComponent('Norie setup ✓')},350);
    return}
  if(T.closest('#fin_add')){try{navigator.clipboard.writeText(getUserKey())}catch(_){}return}
  if(T.id==='fin_clip'){finClipImport();return}
  if(T.id==='fin_copyurl'){copy(S.settings.gasUrl||'','URL copied');return}
  if(T.id==='fin_copyrpc'){copy(RPC_URL,'URL copied');return}
  if(T.id==='fin_copyapi'){copy(API_KEY,'apikey copied');return}
  if(T.id==='fin_copyid'){copy(getUserKey(),'Key copied');return}
  if(T.closest('#fin_install')){try{navigator.clipboard.writeText(getUserKey())}catch(_){}flash('Key copied');return}
  if(T.id==='fin_reset'){
    if(!confirm('Make a brand-new private sync ID for this phone? Your tasks stay on this phone and are uploaded under the new ID. You will need to copy the setup code again.'))return;
    S.settings.syncId=newSyncId();save();render();
    if(getUserKey()!==S.settings.syncId)flash('Update index.html first (see instructions)');else flash('New private sync ID created');return;
  }
  if(T.id==='tg_find'){
    const tok=($('#tgt').value||'').trim(),st=document.getElementById('tgstat');
    const say=(m,ok)=>{if(!st)return flash(m);st.className='status '+(ok?'ok':'no');st.textContent=m};
    if(!/^\d{5,}:[\w-]{20,}$/.test(tok)){say('Paste your bot token first (from @BotFather).');return}
    say('Looking…',true);
    try{
      const r=await fetch('https://api.telegram.org/bot'+encodeURIComponent(tok)+'/getUpdates?limit=100'),j=await r.json();
      if(!j.ok){say(j.error_code===401?'That token isn’t valid — copy it again from @BotFather.':j.error_code===409?'This bot has a webhook set elsewhere — remove it, or type the Chat ID by hand.':'Telegram said: '+(j.description||'error'));return}
      const ch=[...j.result].reverse().map(u=>(u.message||u.edited_message||u.channel_post||(u.my_chat_member?{chat:u.my_chat_member.chat}:{})).chat).find(c=>c&&c.id);
      if(!ch){say('No message found yet. Open YOUR bot in Telegram, send it “hi”, then tap this again.');return}
      $('#tgc').value=String(ch.id);
      document.getElementById('tgsave').click();
    }catch(_){say('Couldn’t reach Telegram — check your internet.')}
    return;
  }
  if(T.id==='fin_check'){
    const out=document.getElementById('fin_msg');
    if(window.NorieAccount&&window.NorieAccount.diag&&(S.settings.gasUrl||'')===NorieAccount.SENT){
      out.textContent='Checking…';
      const d=await NorieAccount.diag(),b=document.getElementById('st_fin');
      let m,ok=false;
      if(!d.signedIn)m='✗ Not signed in. The app can’t receive anything until you sign in (Settings → Account).';
      else if(d.keyOk===false)m='✗ Signed in as '+d.email+', but the server does not accept your key ('+(d.err||'bad key')+'). Use Settings → Account → More → Copy shortcut key, and paste exactly that into p_secret in your “Norie SMS” shortcut.';
      else if(d.keyOk===null)m='✗ Could not reach the server — check your internet.';
      else{ok=true;await finPull(true);m='✓ Signed in as '+d.email+'. Key ends …'+d.keyTail+' (the p_secret in your shortcut must end the same way). '+(d.pending?d.pending+' message(s) were waiting and have been fetched.':'Inbox is empty: nothing has reached your account yet. If your shortcut just ran, its upload failed — open your “Norie SMS” shortcut, tap ▶ and read the result.');}
      out.textContent=m;if(b){b.textContent=ok?'Ready ✓':'Fix needed';b.className='stb '+(ok?'ok':'no')}
      return;
    }
    if(!hasCloud()){out.textContent='Set up Cloud Sync first (paste your Web App URL).';return}
    out.textContent='Checking…';
    await finPull(true);
    const s=stGet(),b=document.getElementById('st_fin');
    if(s==='ok'){out.textContent='Connected ✓ — the cloud script understands Finance. Send yourself a test bank SMS, or wait for the next real one.';if(b){b.textContent='Ready ✓';b.className='stb ok'}}
    else{out.textContent='The cloud script doesn’t know Finance yet. Add the code from finance-cloud.gs to Code.gs, then Deploy → Manage deployments → New version.';if(b){b.textContent='Update Code.gs';b.className='stb no'}}
    return;
  }
});

/* ---------- styles ---------- */
const css=document.createElement('style');
css.textContent=`
.bar{width:min(94vw,440px)}.bar button{font-size:10.5px}
.pos{color:#2f9e6a}.neg{color:var(--pink)}
.fback{border:0;font:inherit;font-size:13.5px;font-weight:700;color:var(--pink);background:rgba(255,255,255,.7);padding:7px 13px 7px 8px;border-radius:16px;display:inline-flex;align-items:center;gap:2px;cursor:pointer;margin:2px 0 6px;box-shadow:inset 0 1px 0 #fff}
.fmaster{position:relative;overflow:hidden;cursor:pointer;color:#fff;padding:22px 20px 16px;border-radius:28px;margin:4px 0 0;background:linear-gradient(135deg,#f4687f 0%,#ee7f8c 48%,#d9a53f 100%);box-shadow:0 16px 36px rgba(244,104,127,.34),inset 0 1.5px 0 rgba(255,255,255,.55);transition:transform .15s}
.fmaster:active{transform:scale(.985)}
.fmaster::before{content:"";position:absolute;right:-50px;top:-60px;width:190px;height:190px;border-radius:50%;background:rgba(255,255,255,.16)}
.fmaster::after{content:"";position:absolute;right:34px;bottom:-84px;width:160px;height:160px;border-radius:50%;background:rgba(255,255,255,.1)}
.fmaster>*{position:relative;z-index:1}
.fmtop{display:flex;align-items:center;justify-content:space-between}
.feye{border:0;color:#fff;background:rgba(255,255,255,.26);width:36px;height:36px;border-radius:50%;display:grid;place-items:center;cursor:pointer;padding:0;margin:-6px -6px 0 0}
.feye .ic{vertical-align:0}
.feye.dk{color:var(--muted);background:rgba(255,255,255,.7);margin:0;box-shadow:inset 0 1px 0 #fff}
.ftop{display:flex;align-items:center;gap:8px;margin:2px 0 6px}.ftop .fback{margin:0}
.fmt{font-size:12px;font-weight:700;letter-spacing:.9px;text-transform:uppercase;opacity:.92}
.fmb{font-size:38px;font-weight:800;letter-spacing:-1px;margin:6px 0 4px;font-variant-numeric:tabular-nums;display:flex;align-items:baseline;gap:8px}
.fmb small{font-size:14px;font-weight:700;opacity:.85;letter-spacing:0}
.fmr{display:flex;gap:14px;font-size:13px;font-weight:700;align-items:center;flex-wrap:wrap}
.fmr span{display:inline-flex;align-items:center;gap:4px;font-variant-numeric:tabular-nums}.fmr i{font-style:normal;font-weight:500;opacity:.88;font-size:12px}
.fmf{display:flex;align-items:center;justify-content:space-between;margin-top:18px}
.fmh{font-size:12px;font-weight:600;opacity:.92}
.fmd{display:flex;padding-left:7px}
.fdot{width:26px;height:26px;border-radius:50%;display:grid;place-items:center;font-size:12px;font-weight:800;color:#fff;border:2px solid rgba(255,255,255,.9);margin-left:-7px;font-style:normal}
.fact{display:flex;flex-wrap:wrap;gap:6px;justify-content:center;margin:12px 0 4px}
.fact .chip{font-size:12.5px;padding:7px 13px;display:inline-flex;align-items:center;gap:6px;color:var(--muted)}
.fplus{display:flex;align-items:center;gap:13px;padding:14px 16px;margin-top:10px;cursor:pointer;border:1.5px dashed rgba(200,150,46,.55);background:rgba(255,253,243,.5)}
.fplus .pl{flex:none;width:40px;height:40px;border-radius:50%;display:grid;place-items:center;color:#fff;background:linear-gradient(145deg,#ff9aab,var(--pink));box-shadow:0 6px 14px rgba(244,104,127,.35)}
.fplus b{font-size:15px}.fplus small{display:block;color:var(--muted);font-size:12px;margin-top:2px}
.fsum{display:flex;padding:12px 6px;margin:2px 0 8px}
.fs1{flex:1;text-align:center;min-width:0}.fs1 small{display:block;font-size:10.5px;font-weight:700;color:var(--muted);text-transform:uppercase;letter-spacing:.6px}
.fs1 b{font-size:15px;font-variant-numeric:tabular-nums}
.dcard{padding:14px}
.dhead{display:flex;justify-content:space-between;align-items:center;margin-bottom:10px}.dhead b{font-size:15px}
.dadd{border:0;border-radius:99px;padding:6px 12px;font:inherit;font-weight:800;font-size:12.5px;background:var(--ink,#3a2a30);color:#fff;cursor:pointer}
.dsum{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.dsum>div{border-radius:14px;padding:10px 12px}
.dsum .in{background:#e7f7ee}.dsum .out{background:#fdecee}
.dsum small{display:block;font-size:11.5px;font-weight:700;color:var(--muted)}
.dsum b{font-size:20px;font-variant-numeric:tabular-nums}.dsum .in b{color:#23875a}.dsum .out b{color:#c83a52}
.dnet{text-align:center;font-size:12.5px;color:var(--muted);margin:8px 0 2px}.dnet.in b{color:#23875a}.dnet.out b{color:#c83a52}
.dlh{display:flex;justify-content:space-between;font-size:11.5px;font-weight:800;text-transform:uppercase;letter-spacing:.5px;color:var(--muted);margin:14px 2px 4px}
.dr{display:flex;align-items:center;gap:10px;padding:8px 2px;border-bottom:1px solid rgba(80,40,50,.07);cursor:pointer}
.dav{width:32px;height:32px;flex:none;border-radius:50%;display:grid;place-items:center;font-weight:800;font-size:13px}
.dav.in{background:#e7f7ee;color:#23875a}.dav.out{background:#fdecee;color:#c83a52}
.dm{flex:1;min-width:0}.dm b{display:block;font-size:14px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.dm small{display:block;font-size:11.5px;color:var(--muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.damt{font-weight:800;font-size:14px;font-variant-numeric:tabular-nums}.damt.in{color:#23875a}.damt.out{color:#c83a52}
.dok{width:28px;height:28px;flex:none;border-radius:50%;border:1.5px solid rgba(80,40,50,.2);background:#fff;color:var(--muted);font-size:13px;cursor:pointer}
.dtot{display:flex;justify-content:space-between;padding:8px 2px 0;font-size:13px;color:var(--muted);font-weight:700}.dtot b.in{color:#23875a}.dtot b.out{color:#c83a52}
.dnone{font-size:12.5px;color:var(--muted);padding:4px 2px 2px}
.dtip{font-size:11px;color:var(--muted);text-align:center;margin-top:12px}
.fsub{padding:13px 14px 8px;margin:0 0 8px}
.fsh{display:flex;align-items:center;justify-content:space-between}.fsh .lb{font-size:14px}.fsh .lb .ic{color:var(--pink)}
.fsh .chip{padding:7px 12px;font-size:13px}
.fsbig{margin:8px 2px 2px;display:flex;align-items:baseline;gap:8px}.fsbig b{font-size:26px;letter-spacing:-.5px;font-variant-numeric:tabular-nums}.fsbig small{color:var(--muted);font-size:12px;font-weight:600}
.fspr{display:flex;gap:6px;margin-top:8px}
.fspr>div{flex:1;min-width:0;text-align:center;padding:9px 4px;border-radius:14px;background:rgba(255,255,255,.7)}
.fspr small{display:block;font-size:10.5px;font-weight:700;color:var(--muted);text-transform:uppercase;letter-spacing:.5px}
.fspr b{font-size:14px;font-variant-numeric:tabular-nums}
.fsl{margin-top:6px}.fsr{display:flex;align-items:center;gap:10px;padding:9px 2px;cursor:pointer;border-top:1px solid rgba(160,120,100,.12)}
.fchips{margin:6px 2px 2px;align-items:center}
.fsr.sel{background:rgba(244,104,127,.1);border-radius:12px;padding-left:8px;padding-right:8px;margin:0 -6px}
.fsel{display:flex;align-items:center;justify-content:space-between;gap:10px;margin:8px 0 0;padding:8px 10px;border-radius:14px;background:rgba(255,255,255,.7)}.fsel small{display:block;font-size:11px;color:var(--muted);font-weight:600}.fsel b{font-size:15px}.fselb{display:flex;gap:6px}
.fbar{height:8px;border-radius:8px;background:rgba(160,120,100,.18);overflow:hidden;margin:10px 2px 4px}.fbar i{display:block;height:100%;border-radius:8px;background:linear-gradient(90deg,#2f9e6a,var(--gold),var(--pink))}
.fseg{margin:6px 0 12px}.fseg .chip{flex:1;text-align:center;justify-content:center}
.fpill{font-size:12px;font-weight:700;padding:4px 10px;border-radius:12px}.fpill.ok{background:rgba(47,158,106,.14);color:#2f9e6a}.fpill.bad{background:rgba(244,104,127,.14);color:var(--pink)}
.fwk{display:flex;align-items:flex-end;gap:6px;height:118px;margin:10px 0 0}
.fwk button{flex:1;height:100%;display:flex;flex-direction:column;justify-content:flex-end;align-items:center;gap:4px;border:0;background:none;padding:0;font:inherit;cursor:pointer;border-radius:12px}
.fwk i{display:block;width:100%;border-radius:8px 8px 4px 4px;background:rgba(244,104,127,.3)}
.fwk i.g{background:rgba(46,160,110,.3)}.fwk button.sel i.g{background:linear-gradient(180deg,#7fd6ab,#2ea06e)}.fwk button.sel{background:rgba(244,104,127,.1)}.fwk button.sel i{background:linear-gradient(180deg,#ff9aab,var(--pink))}
.fwk small{font-size:10.5px;color:var(--muted);font-weight:600;line-height:1.25;text-align:center}.fwk small b{font-size:12.5px;color:var(--ink)}.fwk .td small b{color:var(--pink)}
.fzc{border:0;border-radius:12px;padding:6px 11px;background:rgba(0,0,0,.07);color:var(--muted);font:inherit;font-weight:700;font-size:12px;cursor:pointer}.fzc.on{background:var(--pink);color:#fff}.fwc button{width:26px!important;height:26px!important}
.fstl{list-style:none;padding:0;margin:10px 0;counter-reset:s}.fst{counter-increment:s;position:relative;display:flex;flex-direction:column;gap:8px;padding:10px 12px 10px 46px;margin-bottom:8px;border-radius:14px;background:rgba(255,255,255,.65);font-size:13.5px;line-height:1.45;color:var(--ink)}.fst::before{content:counter(s);position:absolute;left:12px;top:10px;width:24px;height:24px;border-radius:50%;background:var(--pink);color:#fff;font-weight:800;font-size:12px;display:grid;place-items:center}.fstb{display:flex;flex-wrap:wrap;gap:8px}.fstb .btn{flex:1 1 auto;min-width:96px}
.fwq{display:flex;gap:7px;margin:10px 0 2px}.fq{flex:1;min-height:40px;border:0;border-radius:14px;background:rgba(244,104,127,.13);color:var(--pink);font:inherit;font-weight:800;font-size:14px;cursor:pointer}.fq:active{transform:scale(.96)}.fq.oth{background:rgba(255,255,255,.8);color:var(--ink);box-shadow:inset 0 0 0 1px rgba(0,0,0,.08)}
.fwl{margin-top:8px;display:grid;gap:6px}.fwr{display:flex;align-items:center;gap:8px;padding:6px 6px 6px 12px;border-radius:14px;background:rgba(255,255,255,.75);font-size:13.5px}.fwr span{flex:1;color:var(--muted);font-weight:600}.fwr b{font-size:15px}.fwx{min-height:34px;padding:0 12px;border:0;border-radius:11px;background:rgba(244,104,127,.14);color:var(--pink);font:inherit;font-weight:700;font-size:12.5px;cursor:pointer}
.fz{display:flex;align-items:center;gap:10px;width:100%;min-height:44px;margin-top:8px;padding:0 12px;border:0;border-radius:14px;background:rgba(255,255,255,.7);font:inherit;font-weight:700;font-size:13.5px;color:var(--ink);text-align:left;cursor:pointer}.fz i{width:34px;height:20px;border-radius:12px;background:rgba(0,0,0,.18);position:relative;flex:none;transition:background .2s}.fz i::after{content:"";position:absolute;top:2px;left:2px;width:16px;height:16px;border-radius:50%;background:#fff;transition:transform .2s}.fz.on i{background:var(--pink)}.fz.on i::after{transform:translateX(14px)}
.fwp{margin-top:10px;padding:8px 10px;border-radius:14px;background:rgba(255,255,255,.7);display:grid;gap:5px}.fwp div{display:flex;justify-content:space-between;font-size:13.5px}.fwp span{color:var(--muted);font-weight:600}.fwp u{text-decoration:none;color:var(--pink);font-size:16px}.fwp div:last-child{border-top:1px dashed rgba(0,0,0,.12);padding-top:6px}
.fdt{display:flex;justify-content:space-between;padding:8px 4px 0;border-top:1px dashed rgba(0,0,0,.14);margin-top:4px;font-size:14px}.fdt span{color:var(--muted);font-weight:700}
.fday{margin-top:10px;padding:10px 11px;border-radius:16px;background:rgba(255,255,255,.65)}.fdh{display:flex;justify-content:space-between;align-items:baseline}.fdh b{font-size:15px}.fdh span{font-size:12px;color:var(--muted);font-weight:600}
.fspr.f4 b{font-size:13.5px}.fspr.f4>div{padding-left:2px;padding-right:2px}
.fpt{display:grid;grid-template-columns:1.4fr 1fr 1fr 1fr;gap:7px 6px;font-size:12px;align-items:center;margin:8px 0 6px}.fpt i{font-style:normal;font-size:10.5px;font-weight:700;letter-spacing:.4px;text-transform:uppercase;color:var(--muted);text-align:right}.fpt span{color:var(--muted);font-weight:600;font-size:12px}.fpt b{text-align:right;font-variant-numeric:tabular-nums;font-size:12.5px}
.fpg{display:flex;gap:6px;align-items:center}.fpill.dt{background:rgba(0,0,0,.07);color:var(--ink)}.fpp{border:0;cursor:pointer;font:inherit;font-weight:800;font-size:12.5px}.fsbig small{margin-left:4px}.fsd2{display:flex;justify-content:space-between;font-size:12.5px;color:var(--muted);margin:6px 2px 8px}.fsd2 b{color:var(--ink)}.fsd2 b.neg{color:var(--neg,#d6455d)}.fbar i.over{background:#e0566c}.fspr.two{grid-template-columns:1fr 1fr}
.fpw{background:#fffaf3;padding:18px;width:min(340px,100%)}.fpl{font-size:13px;font-weight:800;color:var(--muted);margin:12px 0 6px;display:flex;justify-content:space-between}.fpd{display:flex;align-items:center;gap:6px}.fpd input{flex:1;min-width:0;font:inherit;font-size:14px;padding:9px 8px;border-radius:12px;border:1px solid rgba(0,0,0,.1);background:#fff}.fpn{width:58px;font:inherit;font-size:13px;font-weight:700;text-align:center;border-radius:11px;border:1px solid rgba(0,0,0,.1);padding:6px;background:#fff}
.fsd{font-size:12.5px;color:var(--muted);margin:-2px 2px 8px}.fsd b{color:var(--ink)}.fsd b.neg{color:var(--neg,#d6455d)}
.fpcr{display:flex;align-items:center;gap:6px;margin:8px 0 2px}.fpcr small{color:var(--muted);font-size:12px;font-weight:700}.fq.pc{min-height:30px;flex:none;padding:0 11px;font-size:12.5px;border-radius:11px}.fq.pc.on{background:var(--pink);color:#fff}
.fdl{margin:8px 0 4px;border-radius:14px;background:rgba(255,255,255,.6);padding:4px 10px}.fdl summary{font-size:13px;font-weight:800;cursor:pointer;padding:6px 0;list-style:none}.fdl summary::-webkit-details-marker{display:none}
.fdr{display:grid;grid-template-columns:.9fr 1.1fr 1.1fr .8fr;gap:4px;font-size:11.5px;padding:5px 0;border-top:1px solid rgba(0,0,0,.06);color:var(--muted)}.fdr.now{font-weight:800;color:var(--ink)}.fdr span:last-child{text-align:right;font-weight:800}.fdr .neg{color:var(--neg,#d6455d)}.fdr .pos{color:#2f9e6a}
.fwm{margin:6px 0 2px}.fwt{border:0;background:none;font:inherit;font-size:12.5px;font-weight:700;color:var(--muted);padding:6px 2px;cursor:pointer}.fwm .fwq{margin:4px 0 2px}.fwm .fq{min-height:32px;font-size:12.5px;border-radius:11px}.fwm .fzc{padding:5px 9px}
.fwi{margin:8px 0 8px;padding:10px 11px;border-radius:16px;background:rgba(255,255,255,.65);border:1px dashed rgba(200,150,46,.5)}
.fwih{display:flex;align-items:center;justify-content:space-between}.fwih b{font-size:14px}
.fwic{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}.fwc{display:inline-flex;align-items:center;gap:6px;padding:5px 6px 5px 11px;border-radius:14px;background:rgba(47,158,106,.14);color:#2f9e6a;font-weight:700;font-size:13.5px}
.fwc button{border:0;background:rgba(47,158,106,.2);color:#2f9e6a;width:22px;height:22px;border-radius:50%;font-size:15px;line-height:1;padding:0;cursor:pointer}
.fcap{font-size:12px;color:var(--muted);margin:0 6px 6px}
.tip{display:flex;gap:10px;padding:11px 14px;font-size:14px;line-height:1.4;position:relative}
.tip+.tip::before{content:"";position:absolute;top:0;left:32px;right:0;height:1px;background:rgba(160,120,100,.14)}
.tip i{flex:none;width:8px;height:8px;border-radius:50%;margin-top:6px}
.tip.warn i{background:var(--pink)}.tip.good i{background:#2f9e6a}.tip.info i{background:var(--gold)}
.frow{display:flex;align-items:center;gap:11px;padding:11px 14px;cursor:pointer;position:relative}
.frow+.frow::before{content:"";position:absolute;top:0;left:57px;right:0;height:1px;background:rgba(160,120,100,.14)}
.fic{flex:none;width:32px;height:32px;border-radius:50%;display:grid;place-items:center}
.fic.in{background:rgba(47,158,106,.14);color:#2f9e6a}.fic.out{background:rgba(244,104,127,.14);color:var(--pink)}
.fm{flex:1;min-width:0}.ft{font-size:15px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.fs{font-size:12px;color:var(--muted);margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.fa{font-weight:700;font-size:15px;font-variant-numeric:tabular-nums;white-space:nowrap}
.fcard{display:flex;align-items:center;gap:13px;padding:15px 16px;margin-bottom:10px;cursor:pointer}
.fbadge{flex:none;width:46px;height:46px;border-radius:15px;display:grid;place-items:center;font-weight:800;font-size:20px;color:#fff}
.fci{flex:1;min-width:0}.fcn{font-weight:800;font-size:17px}.fcs{font-size:12px;color:var(--muted);margin-top:2px}
.fcm{font-size:12.5px;font-weight:700;margin-top:6px;display:flex;gap:10px;align-items:baseline;flex-wrap:wrap}.fcm i{font-style:normal;font-weight:500;color:var(--muted);font-size:11px}
.ccoach{padding:14px}.chd{display:flex;gap:10px;align-items:flex-start}.chd>i{flex:none;width:12px;height:12px;border-radius:50%;margin-top:5px;background:#2f9e6a;box-shadow:0 0 0 4px rgba(47,158,106,.15)}
.ccoach.warn .chd>i{background:#f0a020;box-shadow:0 0 0 4px rgba(240,160,32,.18)}.ccoach.bad .chd>i{background:var(--pink);box-shadow:0 0 0 4px rgba(244,104,127,.18)}.ccoach.info .chd>i{background:var(--gold)}
.chd b{display:block;font-size:16px}.chd small{display:block;color:var(--muted);font-size:13px;margin-top:2px;line-height:1.35}
.cbig{margin:12px 0 4px;padding:12px;border-radius:16px;background:rgba(255,255,255,.75);text-align:center}.cbig small{display:block;font-size:11px;font-weight:800;letter-spacing:.6px;text-transform:uppercase;color:var(--muted)}
.cbig b{display:block;font-size:28px;letter-spacing:-.6px;margin:2px 0;font-variant-numeric:tabular-nums}.cbig span{font-size:12px;color:var(--muted)}
.cfacts{display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-top:8px}.cfacts div{padding:8px 10px;border-radius:13px;background:rgba(255,255,255,.6)}.cfacts small{display:block;font-size:10.5px;font-weight:700;color:var(--muted);text-transform:uppercase;letter-spacing:.4px}.cfacts b{font-size:14px;font-variant-numeric:tabular-nums}
.ctips{margin:8px 0 4px;padding-left:20px;font-size:14px;line-height:1.45}.ctips li{margin:6px 0}.ctips li::marker{color:var(--pink);font-weight:800}.ctips b{color:var(--ink)}
.ccats{display:grid;gap:8px;margin:8px 0 4px}.ccat{display:grid;grid-template-columns:1fr auto;gap:3px 8px;font-size:13px}.ccat span{display:flex;align-items:center;gap:6px}.ccat span i{width:9px;height:9px;border-radius:3px}.ccat b{font-variant-numeric:tabular-nums}
.ccat em{grid-column:1/-1;height:6px;border-radius:6px;background:rgba(0,0,0,.06);overflow:hidden}.ccat u{display:block;height:100%;border-radius:6px}
.fss{display:flex;align-items:center;gap:10px;padding:10px 10px;border-radius:14px;background:rgba(255,255,255,.65);margin-bottom:7px}
.fss>i{flex:none;width:24px;height:24px;border-radius:50%;background:var(--pink);color:#fff;font-style:normal;font-weight:800;font-size:12px;display:grid;place-items:center}
.fss>div{flex:1;min-width:0}.fss>div>b{display:block;font-size:14px}.fss small b{color:var(--ink)}.fss small{display:block;font-size:12px;color:var(--muted);line-height:1.35;margin-top:1px}
.fss .btn{flex:none;min-width:72px;text-align:center;text-decoration:none;margin:0}
.fhow{margin:6px 0 2px;padding-left:20px;font-size:13px;line-height:1.5}.fhow li{margin:3px 0}
.fmore{margin-top:10px;border-radius:14px;background:rgba(255,255,255,.5);padding:8px 12px}.fmore summary{font-size:13px;font-weight:800;color:var(--muted);cursor:pointer}.fmore .hint{margin-top:6px}
/* themed bank cards */
.fbhd{display:flex;align-items:flex-start;justify-content:space-between;gap:10px}
.fbm{border:0;font:inherit;font-weight:800;font-size:13px;padding:8px 14px;border-radius:14px;background:rgba(255,255,255,.75);color:var(--pink);cursor:pointer;margin-top:6px;box-shadow:inset 0 1px 0 #fff}
.fbm.on{background:var(--pink);color:#fff}
.fbcs{display:grid;gap:12px}
.fbc{position:relative;overflow:hidden;color:var(--fg);padding:16px 18px 14px;border-radius:24px;cursor:pointer;background:linear-gradient(135deg,var(--c1),var(--c2));box-shadow:0 14px 28px -12px var(--c2),inset 0 1px 0 rgba(255,255,255,.35);transition:transform .15s}
.fbc:active{transform:scale(.985)}
.fbc::before{content:"";position:absolute;right:-40px;top:-60px;width:170px;height:170px;border-radius:50%;background:rgba(255,255,255,.14)}
.fbc::after{content:"";position:absolute;right:50px;bottom:-90px;width:150px;height:150px;border-radius:50%;background:rgba(255,255,255,.09)}
.fbc>*{position:relative;z-index:1}
.fbt{display:flex;align-items:center;gap:11px}
.fbl{flex:none;min-width:40px;height:40px;padding:0 6px;border-radius:13px;display:grid;place-items:center;font-weight:900;font-size:16px;background:rgba(255,255,255,.22);box-shadow:inset 0 1px 0 rgba(255,255,255,.4);letter-spacing:-.3px}
.fbn{flex:1;min-width:0}.fbn b{display:block;font-size:17px;font-weight:800;letter-spacing:-.2px}.fbn small{display:block;font-size:11.5px;opacity:.82;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.fbch{opacity:.7;transform:rotate(180deg);display:grid}
.fbx{border:0;width:34px;height:34px;border-radius:50%;display:grid;place-items:center;background:rgba(0,0,0,.25);color:#fff;cursor:pointer;padding:0}
.fbb{margin-top:16px}.fbb small{display:block;font-size:10.5px;font-weight:800;letter-spacing:.9px;text-transform:uppercase;opacity:.8}
.fbb b{font-size:26px;font-weight:800;letter-spacing:-.6px;font-variant-numeric:tabular-nums}
.fbf{display:flex;gap:12px;align-items:baseline;margin-top:6px;font-size:12.5px;font-weight:700;font-variant-numeric:tabular-nums}.fbf i{margin-left:auto;font-style:normal;font-weight:600;opacity:.8;font-size:11.5px}
.fbc.hero{cursor:default;margin:2px 0 10px}.fbc.hero:active{transform:none}
.fbsw{display:flex;flex-wrap:wrap;gap:7px;margin-top:12px;padding-top:10px;border-top:1px solid rgba(255,255,255,.25)}
.fbsw button{width:26px;height:26px;border-radius:50%;border:2px solid rgba(255,255,255,.85);padding:0;cursor:pointer}
.fbsw .fbrs{width:auto;border-radius:13px;padding:0 10px;background:rgba(255,255,255,.22);color:inherit;font:inherit;font-size:11.5px;font-weight:800}
.fbsw.on button{border-color:#fff;box-shadow:0 0 0 1px rgba(0,0,0,.12)}.fbsw.on button.sel{box-shadow:0 0 0 3px var(--pink)}
.fbadd{display:flex;align-items:center;gap:12px;width:100%;text-align:left;font:inherit;padding:14px 16px;border-radius:22px;border:1.5px dashed rgba(200,150,46,.55);background:rgba(255,253,243,.55);cursor:pointer;color:var(--ink)}
.fbadd span{flex:none;width:40px;height:40px;border-radius:50%;display:grid;place-items:center;color:#fff;background:linear-gradient(145deg,#ff9aab,var(--pink))}
.fbadd b{display:block;font-size:15px}.fbadd small{display:block;color:var(--muted);font-size:12px;margin-top:2px}
.fbsheet{background:#fffaf3;width:min(460px,100%);max-height:84vh;overflow:auto;padding:16px;border-radius:26px}
.fbsh{display:flex;align-items:center;justify-content:space-between;margin-bottom:10px}.fbsh b{font-size:18px}
.fbx2{border:0;width:32px;height:32px;border-radius:50%;background:rgba(0,0,0,.06);display:grid;place-items:center;cursor:pointer;padding:0;color:var(--muted)}
.fbgrid{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.fbpick{display:flex;align-items:center;gap:9px;padding:9px;border:0;border-radius:16px;background:rgba(255,255,255,.8);font:inherit;text-align:left;cursor:pointer;min-width:0;box-shadow:inset 0 0 0 1px rgba(0,0,0,.05)}
.fbpick i{flex:none;width:34px;height:34px;border-radius:11px;display:grid;place-items:center;font-style:normal;font-weight:900;font-size:12.5px}
.fbpick span{min-width:0}.fbpick b{display:block;font-size:14px}.fbpick small{display:block;font-size:10.5px;color:var(--muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.fbother{margin-top:12px;padding:10px 12px;border-radius:16px;background:rgba(255,255,255,.65)}.fbother summary{font-weight:800;font-size:13.5px;cursor:pointer;color:var(--pink)}
.fbother .fbsw{border-top:0;padding-top:0;margin-top:6px}
.fpill.bud{background:rgba(244,104,127,.13);color:var(--pink)}
.fbud{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:12px}
.fbud button{border:0;border-radius:16px;padding:12px 10px;background:rgba(255,255,255,.8);font:inherit;text-align:left;cursor:pointer;box-shadow:inset 0 0 0 1.5px rgba(0,0,0,.06)}
.fbud button b{display:block;font-size:15px}.fbud button small{display:block;font-size:11.5px;color:var(--muted);margin-top:2px;line-height:1.3}
.fbud button.on{box-shadow:inset 0 0 0 2px var(--pink);background:rgba(244,104,127,.08)}
.fbud button.on b{color:var(--pink)}
.fbper{display:flex;gap:6px;margin-top:8px}.fbper .fq{min-height:34px;font-size:13px}.fbper .fq.on{background:var(--pink);color:#fff}
.fbprev{margin-top:10px;padding:9px 11px;border-radius:14px;background:rgba(255,255,255,.7);font-size:13.5px}.fbprev b{color:var(--pink)}
.fbwarn{margin:6px 2px 4px;font-size:12px;color:var(--pink);font-weight:700}
.fcb{text-align:right}.fcb small{display:block;font-size:10.5px;text-transform:uppercase;font-weight:700;color:var(--muted);letter-spacing:.6px}.fcb b{font-size:15px;font-variant-numeric:tabular-nums}
`;
document.head.appendChild(css);

window.finParse=parse;window.finIngest=ingest;window.finRepair=repairAll;window.finState=F;
dedupeAll();
repairAll();
render();
finPull(true);
})();
