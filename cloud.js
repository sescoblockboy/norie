/* Norie Account (Supabase) — load AFTER finance.js:  <script src="cloud.js"></script>
   Sign in with Google (or paste a sign-in code) -> tasks sync, bank-SMS inbox and Telegram reminders run on Supabase.
   It plugs into the existing cloud layer by replacing gasCall(), so the rest of the app is unchanged.
   Nothing here touches the Apps Script flow until the owner taps "Sign in" on this phone. */
(function(){
'use strict';

const SB_URL='https://medaaoiunclooqmmjrzq.supabase.co';
const SB_KEY='sb_publishable_Agv4PmjAqyrFtwYyCJTFbA_iY4ElXwv';   /* public by design — safe in the browser */
const ROOMS_URL='';        /* optional: an Apps Script URL used ONLY for live drawing rooms */
const SENT='supabase://norie';   /* stored in settings.gasUrl so hasCloud() is true everywhere */
const SK='norie.sb';

/* ---------- session ---------- */
const ld=()=>{try{return JSON.parse(localStorage.getItem(SK)||'null')}catch(_){return null}};
const sv=v=>{try{v?localStorage.setItem(SK,JSON.stringify(v)):localStorage.removeItem(SK)}catch(_){}};
let ses=ld();
const signedIn=()=>!!(ses&&ses.refresh_token);
const mk=(j,email)=>({access_token:j.access_token,refresh_token:j.refresh_token,expires_at:Math.floor(Date.now()/1000)+(+j.expires_in||3600),email:email||(j.user&&j.user.email)||(ses&&ses.email)||''});

async function raw(path,{method='GET',body,token,headers}={}){
  const h=Object.assign({apikey:SB_KEY,'Content-Type':'application/json'},headers||{});
  if(token)h.Authorization='Bearer '+token;
  const ctl=new AbortController(),to=setTimeout(()=>ctl.abort(),20000);
  try{
    const r=await fetch(SB_URL+path,{method,headers:h,body:body===undefined?undefined:JSON.stringify(body),signal:ctl.signal});
    const t=await r.text();let j=null;try{j=t?JSON.parse(t):null}catch(_){}
    return{ok:r.ok,status:r.status,json:j};
  }finally{clearTimeout(to)}
}
let refreshing=null;
async function refresh(){
  if(!ses||!ses.refresh_token)throw new Error('auth');
  if(refreshing)return refreshing;
  refreshing=(async()=>{
    const r=await raw('/auth/v1/token?grant_type=refresh_token',{method:'POST',body:{refresh_token:ses.refresh_token}});
    if(!r.ok||!r.json||!r.json.access_token){
      if(r.status===400||r.status===401||r.status===403){ses=null;sv(null);paintAcct()}
      throw new Error('auth');
    }
    ses=mk(r.json,ses.email);sv(ses);return ses;
  })();
  try{return await refreshing}finally{refreshing=null}
}
async function tok(){
  if(!ses)throw new Error('auth');
  if(ses.expires_at*1000-Date.now()<60000)await refresh();
  return ses.access_token;
}
/* authed call with one automatic retry after a token refresh */
async function api(path,opt={}){
  let r=await raw(path,Object.assign({},opt,{token:await tok()}));
  if(r.status===401){await refresh();r=await raw(path,Object.assign({},opt,{token:ses.access_token}))}
  return r;
}
const rpc=async(name,args)=>{const r=await api('/rest/v1/rpc/'+name,{method:'POST',body:args||{}});if(!r.ok)throw new Error('rpc '+name+' '+r.status);return r.json};

/* ---------- plug into the existing cloud layer ---------- */
const _g=gasCall;
gasCall=async function(body){
  const url=(S.settings.gasUrl||'').trim();
  if(url!==SENT)return _g(body);
  if(!navigator.onLine)throw new Error('off');
  if(!signedIn())throw new Error('auth');
  switch(body&&body.action){
    case 'save':{
      const p=body.payload||{};
      const r=await rpc('norie_save',{p_state:p,p_updated:p.updatedAt||Date.now(),p_base:+body.base||0});
      return Object.assign({},r,{cal:'Calendar sync is not on the account cloud yet — Telegram reminders work'});
    }
    case 'load':return rpc('norie_load',{p_since:body.since||0});
    case 'smspull':{
      const r=await api('/rest/v1/sms_inbox?select=id,sender,body,ts&order=created_at.asc&limit=100');
      if(!r.ok||!Array.isArray(r.json))return{status:'error'};
      const Q=window.finQParse||(t=>[{from:'',text:t,ts:0}]);
      return{status:'ok',items:r.json.map(x=>{
        const direct=x.sender||(+x.ts>0&&!/#{5,}/.test(x.body));   /* one SMS sent straight from the shortcut (p_text) */
        const p=direct?{from:x.sender||'',text:x.body,ts:+x.ts||0}:(Q(x.body)[0]||{from:'',text:x.body,ts:0});
        return{id:x.id,from:p.from||'',text:p.text,ts:p.ts||0};
      })};
    }
    case 'smsack':{
      const ids=(body.ids||[]).filter(i=>/^[0-9a-f-]{36}$/i.test(i));
      for(let i=0;i<ids.length;i+=40){
        await api('/rest/v1/sms_inbox?id=in.('+ids.slice(i,i+40).join(',')+')',{method:'DELETE'});
      }
      return{status:'ok'};
    }
    case 'testcal':return{status:'ok',cal:'Calendar sync is not on the account cloud yet'};
    case 'room':{
      const ru=ROOMS_URL||S.settings.gasUrlOld||S.settings.gasUrlKept||'';
      if(!ru)return{status:'error',message:'drawing rooms are not available on this account yet'};
      const res=await fetch(ru,{method:'POST',redirect:'follow',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify(Object.assign({userId:getUserKey()},body))});
      const t=await res.text();try{return JSON.parse(t)}catch(_){return{status:'ok'}}
    }
    default:return{status:'error',message:'unknown action'};
  }
};

/* ---------- sign in / out ---------- */
async function finishLogin(session,source){
  ses=session;sv(ses);
  try{const u=await raw('/auth/v1/user',{token:ses.access_token});if(u.ok&&u.json&&u.json.email){ses.email=u.json.email;sv(ses);
    if(!String(S.settings.name||'').trim()){const m=u.json.user_metadata||{},nm=String(m.full_name||m.name||u.json.email.split('@')[0]||'').trim().split(/\s+/)[0];if(nm)S.settings.name=nm.charAt(0).toUpperCase()+nm.slice(1)}}}catch(_){}
  let secret=null;
  try{secret=await rpc('norie_secret',{p_rotate:false})}catch(_){}
  /* second device: if this device already holds its own data and the account holds different data, ask how to combine */
  try{
    const r=await rpc('norie_load',{p_since:0});
    const has=x=>!!x&&((x.tasks||[]).length>0||((x.fin&&x.fin.tx)||[]).length>0||(x.drawProjects||[]).length>0);
    if(r&&r.status==='ok'&&r.payload&&has(r.payload)&&has(S)&&JSON.stringify([S.tasks,(S.fin||{}).tx])!==JSON.stringify([r.payload.tasks,(r.payload.fin||{}).tx])){
      const pick=await new Promise(res=>{
        const o=overlay('sbmerge',`<b style="font-size:18px">Use your account data?</b>
         <div class="hint" style="margin:6px 0 12px">This device has older data of its own. Your account already has tasks and messages saved.</div>
         <div class="btns" style="margin:0 0 10px"><button class="btn main" id="sm_a" style="width:100%">Use my account data</button></div>
         <div class="btns" style="margin:0"><button class="btn" id="sm_m" style="width:100%">Merge both</button></div>`);
        o.addEventListener('click',e=>{if(e.target===o)e.stopImmediatePropagation()},true);
        o.querySelector('#sm_a').onclick=()=>{o.remove();res('account')};
        o.querySelector('#sm_m').onclick=()=>{o.remove();res('merge')};
      });
      if(pick==='account'){
        const keep={gasUrl:S.settings.gasUrl,gasUrlOld:S.settings.gasUrlOld,gasUrlKept:S.settings.gasUrlKept};
        const rem=JSON.parse(JSON.stringify(r.payload));
        Object.keys(S).forEach(k=>{delete S[k]});
        Object.assign(S,rem);
        S.settings=Object.assign({},defaultState.settings,rem.settings||{},keep);
      }
    }
  }catch(_){}
  const s=S.settings;
  if(secret)s.syncId=secret;              /* the shortcut key = the account's secret key */
  if((s.gasUrl||'').trim()&&s.gasUrl!==SENT)s.gasUrlOld=s.gasUrl;
  s.gasUrl=SENT;
  setCloudAt(0);
  save();
  render();
  flash('Signed in'+(ses.email?' as '+ses.email:''));
  try{await loadFromGas(true)}catch(_){}
  paintAcct();
  setTimeout(()=>{try{window.NoriePush&&NoriePush.welcome(true)}catch(_){}},700);
}
const isStandalone=()=>{try{return navigator.standalone===true||matchMedia('(display-mode: standalone)').matches}catch(_){return false}};

function googleSignIn(){
  try{localStorage.setItem('norie.sb.pend',String(Date.now()))}catch(_){}
  const back=location.origin+location.pathname;
  location.href=SB_URL+'/auth/v1/authorize?provider=google&redirect_to='+encodeURIComponent(back);
}
async function codeSignIn(code){
  code=String(code||'').trim();
  if(!code)return false;
  const r=await raw('/auth/v1/token?grant_type=refresh_token',{method:'POST',body:{refresh_token:code}});
  if(!r.ok||!r.json||!r.json.access_token){flash('That code didn’t work — copy it again from the signed-in page');return false}
  await finishLogin(mk(r.json),'code');return true;
}
async function signOut(){
  try{if(ses)await raw('/auth/v1/logout',{method:'POST',token:ses.access_token})}catch(_){}
  ses=null;sv(null);
  const s=S.settings;
  if(s.gasUrl===SENT)s.gasUrl=s.gasUrlOld||'';
  if(s.gasUrlKept===SENT)delete s.gasUrlKept;
  delete s.gasUrlOld;
  save();render();flash('Signed out — your tasks stay on this phone');
}

/* coming back from Google: tokens arrive in the address bar */
/* sign-in debug note: what did we get back from Google, and where (shown at the bottom of Settings → Account) */
const CV='v6';
(function(){
  const keys=x=>[...new URLSearchParams(String(x||'').replace(/^[#?]/,'')).keys()].join(',');
  if(!location.hash&&!location.search)return;
  try{localStorage.setItem('norie.sb.dbg',JSON.stringify({t:Date.now(),sa:isStandalone(),h:keys(location.hash),q:keys(location.search),e:(new URLSearchParams(location.hash.replace(/^#/,'')||location.search.replace(/^\?/,''))).get('error_description')||''}))}catch(_){}
})();
function dbgLine(){
  let d=null;try{d=JSON.parse(localStorage.getItem('norie.sb.dbg')||'null')}catch(_){}
  const when=d?new Date(d.t).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'}):'';
  return 'cloud '+CV+' · '+(isStandalone()?'Home Screen app':'Safari')+(d?' · last return '+when+' ('+(d.sa?'app':'Safari')+') got: '+(d.h||d.q||'nothing')+(d.e?' · '+d.e:''):' · no return seen yet');
}
(function handleReturn(){
  const h=location.hash||'';
  if(!/access_token=|error_description=|error=/.test(h)&&!/[?&]error_description=/.test(location.search))return;
  const q=new URLSearchParams(h.replace(/^#/,'')||location.search.replace(/^\?/,''));
  try{history.replaceState(null,'',location.pathname);localStorage.removeItem('norie.sb.pend')}catch(_){}
  if(q.get('error_description')||q.get('error')){setTimeout(()=>flash('Sign-in failed: '+(q.get('error_description')||q.get('error'))),400);return}
  if(q.get('access_token')&&q.get('refresh_token')){
    const s=mk({access_token:q.get('access_token'),refresh_token:q.get('refresh_token'),expires_in:q.get('expires_in')});
    /* iPhone web page in Safari: the Home Screen app has separate storage, so offer to hand the sign-in over */
    if(/iPhone|iPad|iPod/.test(navigator.userAgent)&&!isStandalone()){try{localStorage.setItem('norie.sb.hand',JSON.stringify({rt:s.refresh_token,t:Date.now()}))}catch(_){}setTimeout(()=>showHandoff(s),300)}
    else setTimeout(()=>finishLogin(s,'google'),200);
  }
})();

/* link from the Home Screen app: ?signin=1 opened in Safari starts Google sign-in straight away */
if(/[?&]signin=1/.test(location.search)&&!isStandalone()){try{history.replaceState(null,'',location.pathname)}catch(_){}setTimeout(googleSignIn,300)}

/* Safari: if the hand-off box was closed too soon, bring it back (code stays for 15 minutes) */
setTimeout(()=>{
  if(isStandalone()||ses||document.getElementById('sbhand'))return;
  let h=null;try{h=JSON.parse(localStorage.getItem('norie.sb.hand')||'null')}catch(_){}
  if(h&&h.rt&&Date.now()-h.t<15*60000)showHandoff({refresh_token:h.rt});
},900);

/* if we left for Google and came back with no sign-in, say why instead of silently doing nothing */
setTimeout(()=>{
  let pend=0;try{pend=+localStorage.getItem('norie.sb.pend')||0;localStorage.removeItem('norie.sb.pend')}catch(_){}
  if(!pend||Date.now()-pend>15*60000||ses||document.getElementById('sbhand'))return;
  const o=overlay('sbwhy',`<b style="font-size:18px">Google sent you back, but you’re not signed in</b>
   <div class="hint" style="margin:8px 0 10px">This normally means one of these:<br>
   • Your Google account is not a <b>test user</b> (or the app is not published).<br>
   • Supabase → Authentication → URL Configuration is missing <b>${esc(location.origin)}/**</b> under Redirect URLs.<br>
   • You started from the Home Screen app: sign in from <b>Safari</b> instead (Settings → Account → Sign in shows the steps).</div>
   <div class="btns"><button class="btn small" id="sw_x">Close</button><button class="btn main small" id="sw_p">Paste &amp; sign in</button></div>`);
  o.querySelector('#sw_x').onclick=()=>o.remove();
  o.querySelector('#sw_p').onclick=()=>{o.remove();openSignIn()};
},1500);

/* ---------- screens ---------- */
function overlay(id,html){
  let o=document.getElementById(id);if(o)o.remove();
  o=document.createElement('div');o.id=id;
  o.style.cssText='position:fixed;inset:0;z-index:80;background:rgba(80,40,50,.35);display:grid;place-items:center;padding:20px';
  o.innerHTML=`<div class="glass" style="background:#fffaf3;padding:18px;width:min(400px,100%)">${html}</div>`;
  document.body.append(o);
  o.addEventListener('click',e=>{if(e.target===o)o.remove()});
  return o;
}
function openSignIn(){
  const sa=isStandalone(),link=location.origin+'/?signin=1';
  const trouble=`<details style="margin-top:14px"><summary style="font-size:13px;font-weight:700;color:var(--muted);cursor:pointer">Trouble signing in?</summary>
   <div class="hint" style="margin:8px 0 4px"><b>1.</b> Tap <b>Copy sign-in link</b>, open <b>Safari</b> and paste it in the address bar.</div>
   <div class="btns" style="margin:6px 0 10px"><button class="btn small" id="sb_l" style="width:100%">Copy sign-in link</button></div>
   <div class="hint" style="margin:0 0 4px"><b>2.</b> Sign in with Google, then tap <b>I use the Home Screen app</b>. That copies a code.</div>
   <div class="hint" style="margin:0 0 4px"><b>3.</b> Come back here and tap <b>Paste &amp; sign in</b>:</div>
   <div class="btns" style="margin:6px 0 0"><button class="btn small" id="sb_p" style="width:100%">Paste &amp; sign in</button></div>
   <input id="sb_c" placeholder="…or type the code here" autocomplete="off" autocapitalize="off" spellcheck="false" style="margin-top:10px">
   <div class="btns" style="margin-top:8px"><button class="btn main small" id="sb_o">Use code</button></div></details>`;
  const o=overlay('sbsign',sa?`<b style="font-size:18px">Sign in to Norie</b>
   <div class="btns" style="margin:14px 0 0"><button class="btn main" id="sb_g" style="width:100%">Sign in with Google</button></div>
   ${trouble}
   <div class="btns" style="margin-top:12px"><button class="btn small" id="sb_x">Cancel</button></div>`
  :`<b style="font-size:18px">Sign in to Norie</b>
   <div class="hint" style="margin:6px 0 12px">Your tasks sync between devices, Telegram reminders keep working when the app is closed, and bank messages arrive by themselves. Only you can see your data.</div>
   <div class="btns" style="margin:0"><button class="btn main" id="sb_g" style="width:100%">Sign in with Google</button></div>
   <div class="hint" style="margin:14px 0 4px">Already have a code from another device? Paste it:</div>
   <div class="btns" style="margin:8px 0 0"><button class="btn" id="sb_p" style="width:100%">Paste &amp; sign in</button></div>
   <input id="sb_c" placeholder="…or type the code here" autocomplete="off" autocapitalize="off" spellcheck="false" style="margin-top:10px">
   <div class="btns" style="margin-top:12px"><button class="btn small" id="sb_x">Cancel</button><button class="btn main small" id="sb_o">Use code</button></div>`);
  const L=o.querySelector('#sb_l');
  if(L)L.onclick=async()=>{try{await navigator.clipboard.writeText(link);flash('Link copied — paste it in Safari')}catch(_){L.insertAdjacentHTML('afterend','<div class="hl" style="word-break:break-all;font-size:12px;margin-top:8px">'+esc(link)+'</div>')}};
  o.querySelector('#sb_p').onclick=async()=>{
    let t='';try{t=await navigator.clipboard.readText()}catch(_){flash('Paste was blocked — type or paste the code below');return}
    const ok=await codeSignIn(t);if(ok)o.remove();
  };
  o.querySelector('#sb_x').onclick=()=>o.remove();
  const G=o.querySelector('#sb_g');if(G)G.onclick=googleSignIn;
  o.querySelector('#sb_o').onclick=async()=>{const ok=await codeSignIn(o.querySelector('#sb_c').value);if(ok)o.remove()};
}
function showHandoff(s){
  const o=overlay('sbhand',`<b style="font-size:18px">You’re signed in ✓</b>
   <div class="hint" style="margin:6px 0 12px">Where do you use Norie?</div>
   <div class="btns" style="margin:0 0 10px"><button class="btn main" id="sh_app" style="width:100%">I use the Home Screen app</button></div>
   <div class="hint" style="margin:0 0 12px">Copies a one-time code. Then open Norie from your Home Screen → Settings → Account → Sign in → <b>Paste &amp; sign in</b>.</div>
   <div class="btns" style="margin:0"><button class="btn" id="sh_here" style="width:100%">Use Norie here in Safari</button></div>`);
  o.addEventListener('click',e=>{if(e.target===o)e.stopImmediatePropagation()},true);   /* tapping outside must not close this box */
  o.querySelector('#sh_app').onclick=async()=>{
    try{await navigator.clipboard.writeText(s.refresh_token);o.remove();flash('Code copied — now open Norie from your Home Screen')}
    catch(_){o.querySelector('.hint').innerHTML='Copy failed. Select this code and copy it, then paste it in the Home Screen app:<div class="hl" style="word-break:break-all;font-size:12px;margin-top:8px">'+esc(s.refresh_token)+'</div>'}
    /* this tab is only a go-between: it keeps no sign-in, so it can never invalidate the app's session */
  };
  o.querySelector('#sh_here').onclick=()=>{o.remove();try{localStorage.removeItem('norie.sb.hand')}catch(_){}finishLogin(s,'google')};
}
function showCode(){
  if(!ses)return;
  const o=overlay('sbcode',`<b style="font-size:18px">Signed in ✓</b>
   <div class="hint" style="margin:6px 0 10px">Using Norie from your Home Screen? Copy this code, open the Home Screen app → Settings → Account → <b>Sign in</b>, and paste it. Keep it private.</div>
   <div class="hl" style="word-break:break-all;font-size:12px">${esc(ses.refresh_token)}</div>
   <div class="btns" style="margin-top:12px"><button class="btn small" id="sc_x">Close</button><button class="btn main small" id="sc_c">Copy sign-in code</button></div>`);
  o.querySelector('#sc_x').onclick=()=>o.remove();
  o.querySelector('#sc_c').onclick=async()=>{try{await navigator.clipboard.writeText(ses.refresh_token);flash('Code copied')}catch(_){flash('Select the code and copy it')}};
}

const _vs=vSettings;
/* Settings order: Account, Profile, Telegram, Finance & sync mode, then the rest. Tidies the account-mode cards. */
/* ---------- shared Telegram bot ---------- */
let tgSt=null;   /* {bot, linked} from the server */
async function tgInfo(){try{const j=await rpc('tg_info');if(j&&!j.error){tgSt=j}}catch(_){}return tgSt}
async function tgSend(text){try{return !!(await rpc('tg_send',{p_text:String(text||'')}))}catch(_){return false}}
const tgLinked=()=>!!(signedIn()&&tgSt&&tgSt.linked);
function tgPaint(){
  const b=document.getElementById('st_tg'),w=document.getElementById('tg_acct');if(!w)return;
  const on=tgSt&&tgSt.linked;
  if(b){b.className='stb '+(on?'ok':'');b.textContent=on?'Connected ✓':'Not connected'}
  w.innerHTML=on?`<p>Reminders arrive in your Telegram chat.</p><div class="btns"><button class="btn small" id="tg_test">Send test</button><button class="btn small" id="tg_un">Disconnect</button></div>`
   :(tgSt&&!tgSt.bot?`<p>The Norie bot is not set up yet.</p>`:`<p>Get your reminders in Telegram.</p><div class="btns"><button class="btn main" id="tg_conn" style="width:100%">Connect Telegram</button></div><div class="hint" style="margin-top:8px">Opens Telegram. Tap <b>Start</b>, then come back.</div>`);
}
function orderSettings(html){
  const box=document.createElement('div');box.innerHTML=html;
  const cards=[...box.children].filter(n=>n.matches&&n.matches('details.setrow'));
  const key=n=>{const t=(n.querySelector('summary')||{textContent:''}).textContent;
    return /Account/.test(t)?'acct':/Profile/.test(t)?'prof':/Telegram/.test(t)?'tg':/Finance/.test(t)?'fin':/Alerts/.test(t)?'alert':/Calendar/.test(t)?'cal':/Cloud Sync/.test(t)?'cloud':/Backup/.test(t)?'bak':'x'};
  const rank={acct:0,alert:1,fin:2,tg:3,prof:4,cal:5,cloud:6,bak:7,x:8};
  const on=signedIn();
  cards.forEach(n=>{
    const k=key(n);
    if(k==='cloud'){n.remove();return}                       /* the Apps Script URL box is not used with an account */
    if(k==='cal'){n.remove();return}
    if(k==='cal'&&on){
      const w=n.querySelector('.setwrap'),b=n.querySelector('summary .stb');
      if(b){b.id='st_cal_acct';b.className='stb';b.textContent='Not in account mode'}
      if(w)w.innerHTML='<p>Calendar alarms are not part of account sync yet. Your Telegram reminders still ring when Norie is closed.</p>';
    }
    if(k==='tg'&&on){
      const w=n.querySelector('.setwrap'),old=w?w.innerHTML:'';
      if(w){w.innerHTML='<div id="tg_acct"></div><details style="margin-top:10px"><summary class="hint" style="cursor:pointer">Use my own bot instead</summary><div style="margin-top:8px">'+old+'</div></details>'}
      setTimeout(()=>{tgPaint();tgInfo().then(tgPaint)},0);
    }
    if(k==='acct'&&!on)n.setAttribute('open','');
    n._k=k;
  });
  const live=cards.filter(n=>n.parentNode===box).sort((a,b)=>rank[a._k]-rank[b._k]);
  live.forEach(n=>box.appendChild(n));
  return box.innerHTML;
}
vSettings=function(){return orderSettings(_vs()+acctHTML())};
function acctHTML(){
  const on=signedIn(),key=on?(S.settings.syncId||''):'';
  const badge=on?['Signed in ✓','ok']:['Signed out',''];
  return `<details class="glass setrow" id="sbacct"><summary><b class="lb">${ic('user')}Account</b><span class="stb ${badge[1]}" id="st_acct">${badge[0]}</span></summary>
  <div class="setwrap">${on?`
    <p>Signed in${ses.email?' as <b>'+esc(ses.email)+'</b>':''}. Your tasks, Finance data and Telegram settings are saved to your private account.</p>
    <div class="btns"><button class="btn danger" id="sb_out" style="width:100%">Log out</button></div>
    <details style="margin-top:10px"><summary class="hint" style="cursor:pointer">More</summary>
      <div class="hl" style="margin-top:8px">Shortcut key (for the bank-SMS shortcut): <b style="word-break:break-all">${esc(key)}</b></div>
      <div class="btns"><button class="btn small" id="sb_ck">Copy shortcut key</button><button class="btn small" id="sb_cc">Copy sign-in code</button></div>
      <div class="hint" style="margin-top:6px">Bank SMS shortcut: POST to <b style="word-break:break-all">${esc(SB_URL)}/rest/v1/rpc/sms_ingest</b> with header <b>apikey</b> = the public key and JSON <b>p_secret</b> = your shortcut key, <b>p_q</b> = the queue text.</div>
      <div class="btns"><button class="btn small danger" id="sb_wipe">Delete my cloud data</button></div>
    </details>`
  :`<p>Sign in to sync your tasks between devices, keep Telegram reminders working when the app is closed, and get bank messages automatically.</p>
    <div class="btns"><button class="btn main" id="sb_in" style="width:100%">Sign in</button></div>
    <div class="hint" style="margin-top:8px">Not signed in: everything stays only on this phone.</div>`}
    <div class="hint" style="margin-top:10px;font-size:11px;opacity:.65;word-break:break-word">${esc(dbgLine())}</div>
  </div></details>`;
}
function paintAcct(){const b=document.getElementById('st_acct');if(b){b.textContent=signedIn()?'Signed in ✓':'Signed out';b.className='stb '+(signedIn()?'ok':'')}}

document.getElementById('app').addEventListener('click',async e=>{
  const T=e.target;
  if(T.id==='sb_in'){openSignIn();return}
  if(T.id==='sb_out'){if(confirm('Sign out on this phone? Your tasks stay here.'))await signOut();return}
  if(T.id==='tg_conn'){
    T.disabled=true;let j=null;try{j=await rpc('tg_code')}catch(_){}T.disabled=false;
    if(!j||!j.code||!j.bot){flash('Could not start — try again');return}
    const url='https://t.me/'+encodeURIComponent(j.bot)+'?start='+encodeURIComponent(j.code);
    flash('Opening Telegram…');
    /* the bot answers within a second or two; check again when the user comes back */
    const chk=async()=>{await tgInfo();tgPaint();if(tgLinked())flash('Telegram connected ✓')};
    document.addEventListener('visibilitychange',function f(){if(!document.hidden){document.removeEventListener('visibilitychange',f);setTimeout(chk,1200);setTimeout(chk,4000)}});
    location.href=url;return}
  if(T.id==='tg_test'){const ok=await tgSend('🔔 Norie here! This is a test reminder.');flash(ok?'Sent — check Telegram':'Could not send');return}
  if(T.id==='tg_un'){try{await rpc('tg_unlink')}catch(_){}await tgInfo();tgPaint();flash('Disconnected');return}
  if(T.id==='sb_ck'){try{await navigator.clipboard.writeText(S.settings.syncId||'');flash('Shortcut key copied')}catch(_){flash('Copy failed')}return}
  if(T.id==='sb_cc'){showCode();return}
  if(T.id==='sb_wipe'){
    if(!confirm('Delete ALL your data from the cloud (tasks, Finance, bank messages)? This phone keeps its own copy.'))return;
    try{await rpc('norie_wipe');flash('Cloud data deleted');await signOut()}catch(_){flash('Couldn’t delete — check your internet')}
    return;
  }
});

/* connection check for the Finance setup card: is the account signed in, is the key accepted by the server, how many messages are waiting */
async function diag(){
  const d={signedIn:signedIn(),email:(ses&&ses.email)||'',keyTail:'',keyOk:null,pending:null,err:''};
  if(!d.signedIn)return d;
  const key=S.settings.syncId||'';d.keyTail=key.slice(-4);
  try{const r=await raw('/rest/v1/rpc/sms_ingest',{method:'POST',body:{p_secret:key}});d.keyOk=!!(r.json&&r.json.status==='ok');if(r.json&&r.json.message)d.err=r.json.message}catch(e){d.err='no connection'}
  try{const r=await api('/rest/v1/sms_inbox?select=id&limit=100');if(r.ok&&Array.isArray(r.json))d.pending=r.json.length}catch(_){}
  return d;
}
window.NorieAccount={signedIn,open:openSignIn,signOut,SENT,diag,tgSend,tgLinked,tgInfo,rpc,email:()=>(ses&&ses.email)||''};
window.__sb={ses:()=>ses,codeSignIn,finishLogin};
if(signedIn())setTimeout(()=>{tgInfo()},2500);
/* Finance has no Private mode any more: a signed-in phone always uses the account cloud */
if(signedIn()&&(S.settings.gasUrl||'').trim()!==SENT){S.settings.gasUrl=SENT;try{save()}catch(_){}}
/* leaving the app with an unsent change: push to the account cloud right away (the old beacon only knows the Apps Script URL) */
const _fb=flushBeacon;
flushBeacon=function(){
  if((S.settings.gasUrl||'').trim()!==SENT)return _fb();
  if(!pushT||!signedIn())return;
  clearTimeout(pushT);pushT=null;
  const body=JSON.stringify({p_state:S,p_updated:S.updatedAt||Date.now()});
  if(body.length<60000&&ses&&ses.access_token&&(ses.expires_at||0)>Date.now()/1000+30){
    try{fetch(SB_URL+'/rest/v1/rpc/norie_save',{method:'POST',keepalive:true,headers:{apikey:SB_KEY,Authorization:'Bearer '+ses.access_token,'Content-Type':'application/json'},body});return}catch(_){}
  }
  syncToGas();
};

})();
