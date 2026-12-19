/* Norie Push — real notifications while Norie is closed (Web Push with VAPID).
   Load AFTER cloud.js:  <script src="push.js"></script>
   - Settings → Alerts → "Push notifications" switch (needs the account sign-in).
   - Every upcoming reminder is sent to the server; the server pushes it on time, and again every "Nag me" minutes.
   - Android: ✓ Done / +1 hour / +1 day buttons right on the notification (the app does not open).
   - iPhone: Apple shows no buttons on web notifications, so tapping one opens a small Done / +1 hour / +1 day card. */
(function(){
'use strict';

const VAPID='BGdAitQkMF-pxH7XFjACeTqs7GCu5GD5SG7w8w0kqoWIOcwPrEsaQXNItM20CmZhyNWlvJpdZ7tfcAOB_lHc6kA';
const PK='norie.push',AK='norie.push.applied';
const NA=()=>window.NorieAccount;
const signed=()=>!!(NA()&&NA().signedIn());
const supported=()=>'serviceWorker' in navigator&&'PushManager' in window&&'Notification' in window;
const standalone=()=>{try{return navigator.standalone===true||matchMedia('(display-mode: standalone)').matches}catch(_){return false}};
const wantOn=()=>{try{return localStorage.getItem(PK)==='1'}catch(_){return false}};
const setWant=v=>{try{v?localStorage.setItem(PK,'1'):localStorage.removeItem(PK)}catch(_){}};
const isOn=()=>wantOn()&&supported()&&Notification.permission==='granted';
const u8=b=>{const s=atob(b.replace(/-/g,'+').replace(/_/g,'/')+'='.repeat((4-b.length%4)%4));return Uint8Array.from(s,c=>c.charCodeAt(0))};
const iosLike=/iPad|iPhone|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);

/* ---------- subscribe ---------- */
async function subscribe(){
  const reg=await navigator.serviceWorker.ready;
  let sub=await reg.pushManager.getSubscription();
  if(sub){
    const k=sub.options&&sub.options.applicationServerKey;
    if(k){const a=new Uint8Array(k),b=u8(VAPID);if(a.length!==b.length||a.some((x,i)=>x!==b[i])){await sub.unsubscribe();sub=null}}
  }
  if(!sub)sub=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:u8(VAPID)});
  const j=sub.toJSON();
  await NA().rpc('push_subscribe',{p_endpoint:j.endpoint,p_p256dh:j.keys.p256dh,p_auth:j.keys.auth,p_ua:navigator.userAgent.slice(0,200)});
  try{localStorage.setItem(PK+'.at',String(Date.now()))}catch(_){}
  return sub;
}
async function enable(){
  if(!supported()){
    flash(iosLike&&!standalone()?'On iPhone: Share → Add to Home Screen, then open Norie from the Home Screen icon':'This browser can’t do push notifications');
    return false;
  }
  if(!signed()){flash('Sign in first — push runs through your Norie account');NA()&&NA().open();return false}
  let p=Notification.permission;
  if(p!=='granted'){try{p=await Notification.requestPermission()}catch(_){}}
  if(p!=='granted'){flash(p==='denied'?'Notifications are blocked — allow them for Norie in your phone’s Settings':'Notifications not allowed');paint();return false}
  try{
    await subscribe();setWant(true);lastSig='';await syncJobs(true);
    flash('Push notifications on ✓');paint();return true;
  }catch(e){const m=String(e&&e.message||e);flash(/push_subscribe (404|400)/.test(m)?'Push isn’t set up on the server yet (database step) — almost there':/rpc/.test(m)?'Server said no ('+m.slice(-30)+') — sign out and in again, then retry':'Couldn’t turn on push: '+m.slice(0,60));paint();return false}
}
async function disable(){
  setWant(false);
  try{
    const reg=await navigator.serviceWorker.ready,sub=await reg.pushManager.getSubscription();
    if(sub){if(signed())await NA().rpc('push_unsubscribe',{p_endpoint:sub.endpoint}).catch(()=>{});await sub.unsubscribe()}
  }catch(_){}
  flash('Push notifications off');paint();
}

/* ---------- reminders → server ---------- */
function jobs(){
  const now=Date.now(),out=[],tz=new Date().getTimezoneOffset(),nagDef=+S.settings.nag||0;
  for(const t of S.tasks){
    if(t.done||!t.due)continue;
    const nag=t.nag??nagDef;
    let at;
    if(t.snooze)at=t.snooze;
    else if(!t.lastFired||t.lastFired<t.due-1000)at=t.due;
    else at=nag>0?t.lastFired+nag*60000:null;
    if(at==null)continue;
    if(!t.snooze&&t.due<now-36*3600e3)continue;          /* very old overdue tasks: no push storm */
    if(at>now+120*864e5)continue;
    const L=listOf(t.list),rep=t.repeat&&t.repeat!=='none';
    out.push({id:t.id,stamp:t.snooze||t.due,at,nag,tz,
      title:String(t.title||'Reminder').replace(/\s+/g,' ').trim().slice(0,90),
      body:(L?L.name+' · ':'')+dayLabel(t.due)+', '+fmtT(t.due)+(t.notes?' — '+String(t.notes).replace(/\s+/g,' ').slice(0,90):''),
      rep:rep?{r:t.repeat,d:t.days||[],w:t.wk||1}:null});
  }
  try{if(typeof window.finPushJobs==='function')out.push(...window.finPushJobs())}catch(_){}
  return out.sort((a,b)=>a.at-b.at).slice(0,300);
}
let lastSig='',syncing=false,syncT=null;
async function syncJobs(force){
  if(!isOn()||!signed()||!navigator.onLine||syncing)return;
  const j=jobs(),sig=JSON.stringify(j);
  if(!force&&sig===lastSig)return;
  syncing=true;
  try{await NA().rpc('push_sync',{p_jobs:j});lastSig=sig}catch(_){}
  finally{syncing=false}
}
setInterval(()=>{if(!isOn())return;const sig=JSON.stringify(jobs());if(sig!==lastSig){clearTimeout(syncT);syncT=setTimeout(syncJobs,1200)}},4000);
document.addEventListener('visibilitychange',()=>{if(document.hidden){clearTimeout(syncT);syncJobs()}else{takeActs();resubDaily()}});
addEventListener('online',()=>{syncJobs(true);takeActs()});

async function resubDaily(){
  if(!isOn()||!signed())return;
  let at=0;try{at=+localStorage.getItem(PK+'.at')||0}catch(_){}
  if(Date.now()-at<20*3600e3)return;
  try{await subscribe()}catch(_){}
}

/* ---------- Done / +1 hour / +1 day ---------- */
const appliedGet=()=>{try{return JSON.parse(localStorage.getItem(AK)||'[]')}catch(_){return[]}};
const appliedAdd=id=>{const a=appliedGet();a.unshift(id);try{localStorage.setItem(AK,JSON.stringify(a.slice(0,300)))}catch(_){}};
function doAct(task,kind,at){   /* kind: done | 60 | 1440 */
  const t=S.tasks.find(x=>x.id===task);if(!t||t.done)return false;
  if(kind==='done'){if(isLocked(t))return false;complete(t.id);return true}
  const mins=+kind||60;
  t.snooze=Math.max(Date.now()+60000,(at||Date.now())+mins*60000);
  if(typeof dismissToast==='function')dismissToast(t.id);
  save();render();return true;
}
function applyAct(a){
  const id=a.id;if(!id||appliedGet().includes(id))return false;
  appliedAdd(id);
  const task=a.t||a.task_id,stamp=+(a.s!=null?a.s:a.stamp)||0;
  const kind=a.a?(a.a==='done'?'done':a.a==='d1'?1440:60):(a.act==='done'?'done':(+a.mins||60));
  const t=S.tasks.find(x=>x.id===task);
  if(!t||t.done)return false;
  if(stamp&&t.due&&t.due>stamp+1000&&!(t.snooze&&t.snooze>=stamp))return false;   /* old notification for an earlier occurrence */
  return doAct(task,kind,+a.at||Date.now());
}
function idbAll(){
  return new Promise(res=>{
    try{
      const r=indexedDB.open('norie-push',1);
      r.onupgradeneeded=()=>{r.result.createObjectStore('out',{keyPath:'id'});r.result.createObjectStore('local',{keyPath:'id'})};
      r.onerror=()=>res([]);
      r.onsuccess=()=>{try{const tx=r.result.transaction('local','readwrite'),s=tx.objectStore('local'),q=s.getAll();q.onsuccess=()=>{const v=q.result||[];s.clear();res(v)};q.onerror=()=>res([])}catch(_){res([])}};
    }catch(_){res([])}
  });
}
let taking=false;
async function takeActs(){
  if(taking)return;taking=true;let n=0;
  try{
    for(const a of await idbAll())if(applyAct(a))n++;
    if(signed()&&navigator.onLine&&(wantOn()||n)){
      try{const r=await NA().rpc('push_acts_take');if(Array.isArray(r))for(const a of r)if(applyAct(a))n++}catch(_){}
    }
    if(navigator.serviceWorker&&navigator.serviceWorker.controller)navigator.serviceWorker.controller.postMessage('norie-flush');
  }finally{taking=false}
  if(n)flash(n===1?'Updated from your notification ✓':n+' tasks updated from notifications ✓');
}
if(navigator.serviceWorker){
  navigator.serviceWorker.addEventListener('message',e=>{
    const d=e.data||{};
    if(d.type==='norie-act'){idbAll().then(l=>{let n=0;[...l,d.act].forEach(a=>{if(applyAct(a))n++});if(n)flash('Updated from your notification ✓')})}
    if(d.type==='norie-open'&&d.id)quick(d.id);
    if(d.type==='norie-resub'&&isOn())subscribe().catch(()=>{});
  });
}

/* ---------- quick card (tapping a notification, and the iPhone way of using the buttons) ---------- */
/* tapping a finance notification: a small Money card with the day's numbers, animated */
const fn0=v=>Math.round(Number(v)||0).toLocaleString('en-US');
function finCard(id){
  const s=typeof window.finSummary==='function'?window.finSummary():null;
  let o=document.getElementById('pushq');if(o)o.remove();
  o=document.createElement('div');o.id='pushq';
  const head=String(id).startsWith('fin_over')?'Over today’s plan':String(id).startsWith('fin_am')?'Today’s money plan':'Money today';
  if(!s){
    o.innerHTML=`<div class="pq glass"><div class="pqh">${ic('bell',16)}<span>Money</span></div>
      <div class="pqt">Your money</div><div class="pqs">Open Finance to see today’s numbers.</div>
      <button class="pqb main" data-q="open">Open Finance</button><button class="pqx" data-q="close">Close</button></div>`;
  }else{
    const tone=s.over?'bad':s.pct>=80?'warn':'good';
    o.innerHTML=`<div class="pq glass fq ${tone}"><div class="pqh">${ic('bell',16)}<span>${esc(head)}</span></div>
      <div class="fqbig"><b data-count="${Math.round(s.spent)||0}">0</b><small>ETB spent today</small></div>
      <div class="fqbar"><i data-w="${s.pct}"></i></div>
      <div class="fqpct"><span>${s.pct}% of today’s quota</span><span>${s.over?'Over by ETB '+fn0(-s.left):'ETB '+fn0(s.left)+' left'}</span></div>
      <div class="fqgrid">
        <div><small>Today’s quota</small><b>ETB ${fn0(s.allow)}</b></div>
        <div><small>Days left in plan</small><b>${s.days}</b></div>
        ${s.tomorrow!=null?`<div><small>Tomorrow’s quota</small><b>ETB ${fn0(s.tomorrow)}</b></div>`:''}
        ${s.runway!=null?`<div><small>Money lasts</small><b>~${Math.floor(s.runway)} days</b></div>`:''}
      </div>
      <button class="pqb main" data-q="open">Open Finance</button><button class="pqx" data-q="close">Close</button></div>`;
  }
  document.body.append(o);
  o.onclick=e=>{
    if(e.target===o){o.remove();return}
    const b=e.target.closest('[data-q]');if(!b)return;
    o.remove();
    if(b.dataset.q==='open'){tab='finance';curList=null;render();scrollTo({top:0})}
  };
  if(s){
    const c=o.querySelector('[data-count]'),bar=o.querySelector('.fqbar i'),target=+c.dataset.count,t0=performance.now(),reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
    const step=t=>{const k=reduce?1:Math.min(1,(t-t0)/900),e2=1-Math.pow(1-k,3);c.textContent=fn0(target*e2);if(k<1)requestAnimationFrame(step)};
    requestAnimationFrame(step);
    setTimeout(()=>{bar.style.width=bar.dataset.w+'%'},120);
  }
}
function quick(id){
  if(String(id).startsWith('fin_')){finCard(id);return}
  const t=S.tasks.find(x=>x.id===id);
  if(!t){return}
  let o=document.getElementById('pushq');if(o)o.remove();
  o=document.createElement('div');o.id='pushq';
  o.innerHTML=`<div class="pq glass"><div class="pqh">${ic('bell',16)}<span>Reminder</span></div>
    <div class="pqt">${esc(t.title)}</div>
    <div class="pqs">${esc(listOf(t.list).name)}${t.due?' · '+esc(dayLabel(t.due))+', '+esc(fmtT(t.due)):''}</div>
    ${t.done?'<div class="pqs" style="color:#2f9e6a;font-weight:700">Already done ✓</div>':`<button class="pqb main" data-q="done">${ic('check',18)}Done</button>
    <div class="pqr"><button class="pqb" data-q="60">+1 hour</button><button class="pqb" data-q="1440">+1 day</button></div>`}
    <button class="pqx" data-q="open">Open task</button></div>`;
  document.body.append(o);
  o.onclick=e=>{
    if(e.target===o){o.remove();return}
    const b=e.target.closest('[data-q]');if(!b)return;
    const q=b.dataset.q;o.remove();
    if(q==='open'){tab='today';curList=null;render();openSheet(t);return}
    if(doAct(t.id,q==='done'?'done':+q))flash(q==='done'?'Done ✓':'Snoozed '+(q==='60'?'1 hour':'1 day'));
    syncJobs();
  };
}
(function fromUrl(){
  const q=new URLSearchParams(location.search),id=q.get('n');
  if(!id)return;
  try{history.replaceState(null,'',location.pathname)}catch(_){}
  setTimeout(()=>quick(id),350);
})();

/* ---------- settings: the Alerts card ---------- */
function status(){
  if(!supported())return iosLike&&!standalone()?['Add to Home Screen first','no']:['Not supported here','no'];
  if(Notification.permission==='denied')return['Blocked in phone settings','no'];
  if(!signed())return['Sign in to use','no'];
  return isOn()?['On ✓','ok']:['Off',''];
}
function pushHTML(){
  const [txt,cls]=status(),on=isOn();
  return `<div class="pcard" id="pushcard">
    <div class="grow" style="padding:0;min-height:0"><span style="font-size:15px;font-weight:700">Push notifications</span><label class="sw"><input type="checkbox" id="push_sw" ${on?'checked':''}><i></i></label></div>
    <div class="hint" style="margin:6px 0 0"><b class="${cls==='ok'?'pos':cls==='no'?'neg':''}">${esc(txt)}</b> — reminders pop up on your lock screen even when Norie is closed.</div>
    ${on?`<div class="btns" style="margin-top:10px"><button class="btn small" id="push_test">Send test</button></div>`:''}
    <div class="hint" style="margin-top:8px">${iosLike?'iPhone: tap a reminder to get quick <b>Done · +1 hour · +1 day</b> buttons (Apple doesn’t allow buttons on the notification itself).':'Android: <b>✓ Done · +1 hour · +1 day</b> sit right on the notification, no need to open Norie.'}</div>
  </div>`;
}
const _vs=vSettings;
vSettings=function(){
  const html=_vs(),box=document.createElement('div');box.innerHTML=html;
  const al=[...box.querySelectorAll('details.setrow')].find(d=>/Alerts/.test((d.querySelector('summary')||{}).textContent||''));
  if(al){
    const b=al.querySelector('summary .stb');if(b){b.id='st_push';b.className='stb '+(isOn()?'ok':'');b.textContent=isOn()?'Push ✓':'In-app'}
    const w=al.querySelector('.setwrap');if(w){w.insertAdjacentHTML('afterbegin',pushHTML());const ns=w.querySelector('#notstat');if(ns)ns.textContent=isOn()?'Push is on: reminders reach you with Norie closed. Inside Norie they also show as a small window.':'Reminders show in a small window inside Norie. Turn on Push to get them with Norie closed.'}
    if(!isOn())al.setAttribute('open','');
    return box.innerHTML;
  }
  return html+`<details class="glass setrow" open><summary><b class="lb">${ic('bell')}Push</b></summary><div class="setwrap">${pushHTML()}</div></details>`;
};
function paint(){if(tab==='settings'&&!isTyping())render()}
document.getElementById('app').addEventListener('change',async e=>{
  if(e.target&&e.target.id==='push_sw'){e.target.disabled=true;e.target.checked?await enable():await disable();paint()}
});
document.getElementById('app').addEventListener('click',async e=>{
  if(e.target&&e.target.id==='push_test'){
    const b=e.target;b.disabled=true;
    try{await subscribe();await NA().rpc('push_test');
      const r=await fetch('/api/push?op=kick',{method:'POST'}).then(x=>x.json()).catch(()=>null);
      flash(r&&r.error?'Server not set up yet: '+r.error.slice(0,80):'Sent — it should pop up in a few seconds');
    }catch(_){flash('Couldn’t send — check your internet')}
    b.disabled=false;
  }
});

const css=document.createElement('style');
css.textContent=`
.pcard{padding:12px 13px;border-radius:16px;background:rgba(255,255,255,.72);margin:0 0 12px;box-shadow:inset 0 1px 0 #fff}
#pushq{position:fixed;inset:0;z-index:90;background:rgba(80,40,50,.35);display:grid;place-items:end center;padding:18px 16px calc(18px + env(safe-area-inset-bottom))}
.pq{background:#fffaf3;width:min(360px,100%);padding:14px 14px 8px;border-radius:22px;animation:pqup .22s ease-out}
@keyframes pqup{from{transform:translateY(30px);opacity:0}to{transform:none;opacity:1}}
.pqh{display:flex;align-items:center;gap:6px;font-size:12px;font-weight:800;letter-spacing:.8px;text-transform:uppercase;color:var(--pink)}
.pqt{font-size:17px;font-weight:800;margin:6px 0 2px;line-height:1.25}
.pqs{font-size:12.5px;color:var(--muted);margin-bottom:10px}
.pqb{width:100%;min-height:42px;border:0;border-radius:14px;font:inherit;font-size:14.5px;font-weight:800;cursor:pointer;background:rgba(244,104,127,.12);color:var(--pink);display:flex;align-items:center;justify-content:center;gap:8px}
.pqb.main{background:linear-gradient(135deg,#ff8fa2,var(--pink));color:#fff;box-shadow:0 8px 20px rgba(244,104,127,.35);margin-bottom:8px}
.pqb:active{transform:scale(.98)}
.pqr{display:flex;gap:8px}
.nwl{list-style:none;padding:0;margin:0;display:grid;gap:8px}.nwl li{display:flex;gap:8px;font-size:14px;align-items:flex-start}.nwl .ic{color:#2f9e6a;flex:none;margin-top:2px}
.fqbig{text-align:center;margin:2px 0 12px}
.fqbig b{display:block;font-size:36px;font-weight:900;letter-spacing:-.5px;color:#3a2a30;animation:fqpop .5s .05s both}
.fqbig small{font-size:12px;color:var(--muted);font-weight:700}
.fqbar{height:14px;border-radius:99px;background:rgba(80,40,50,.08);overflow:hidden}
.fqbar i{display:block;height:100%;width:0;border-radius:99px;background:linear-gradient(90deg,#8ee6a8,#2f9e6a);transition:width 1.1s cubic-bezier(.2,.8,.2,1);background-size:200% 100%;animation:fqshine 2.4s linear infinite}
.fq.warn .fqbar i{background:linear-gradient(90deg,#ffd23f,#f59f00)}
.fq.bad .fqbar i{background:linear-gradient(90deg,#ff8fa2,#e03131);animation:fqpulse 1.2s ease-in-out infinite}
.fqpct{display:flex;justify-content:space-between;font-size:12px;color:var(--muted);margin:6px 0 10px;font-weight:700}
.fqgrid{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:10px}
.fqgrid div{background:rgba(255,255,255,.75);border-radius:12px;padding:8px 10px;animation:fqin .4s both}
.fqgrid div:nth-child(2){animation-delay:.08s}.fqgrid div:nth-child(3){animation-delay:.16s}.fqgrid div:nth-child(4){animation-delay:.24s}
.fqgrid small{display:block;font-size:11px;color:var(--muted);font-weight:700}
.fqgrid b{font-size:14px;color:#3a2a30}
.fq.bad .fqbig b{color:#e03131}.fq.warn .fqbig b{color:#b7791f}.fq.good .fqbig b{color:#2f9e6a}
@keyframes fqpop{from{transform:scale(.6);opacity:0}to{transform:none;opacity:1}}
@keyframes fqin{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}
@keyframes fqshine{from{background-position:0 0}to{background-position:200% 0}}
@keyframes fqpulse{50%{box-shadow:0 0 0 6px rgba(224,49,49,.18)}}
@media (prefers-reduced-motion: reduce){.fq *{animation:none!important;transition:none!important}}
.pqx{width:100%;border:0;background:none;font:inherit;font-size:13px;font-weight:700;color:var(--muted);padding:9px 0 3px;cursor:pointer}
`;
document.head.appendChild(css);

/* ---------- after sign-in: one tap turns on everything important ---------- */
const WK='norie.welcomed';
function welcome(force){
  if(!signed())return;
  let done=false;try{done=localStorage.getItem(WK)==='1'}catch(_){}
  if(done&&!force)return;
  if(isOn()&&!force){try{localStorage.setItem(WK,'1')}catch(_){}return}
  let o=document.getElementById('nwel');if(o)o.remove();
  o=document.createElement('div');o.id='nwel';
  o.style.cssText='position:fixed;inset:0;z-index:95;background:rgba(80,40,50,.35);display:grid;place-items:center;padding:20px';
  const li=t=>`<li>${ic('check',14)}<span>${t}</span></li>`;
  o.innerHTML=`<div class="glass" style="background:#fffaf3;padding:18px;width:min(360px,100%);border-radius:24px">
    <b style="font-size:18px">You’re signed in ✓</b>
    <div class="hint" style="margin:4px 0 10px">One tap turns on everything that matters:</div>
    <ul class="nwl">${li('Reminders on your lock screen, even with Norie closed')}${li('Bank SMS fetched automatically')}${li('Morning money plan &amp; evening check')}${li('Warning when you spend over your plan')}</ul>
    <div class="btns" style="margin-top:12px"><button class="btn small" id="nw_x">Later</button><button class="btn main small" id="nw_ok">Turn everything on</button></div></div>`;
  document.body.append(o);
  const close=()=>{try{localStorage.setItem(WK,'1')}catch(_){}o.remove()};
  o.querySelector('#nw_x').onclick=close;
  o.querySelector('#nw_ok').onclick=async()=>{
    const st=S.settings;
    st.finNote=Object.assign({morning:true,evening:true,over:true,subs:true},st.finNote||{});
    if(!(+st.finEvery>0))st.finEvery=60;
    if(!(+st.nag>0))st.nag=10;
    save();close();
    await enable();
    render();
  };
}
window.NoriePush={enable,disable,isOn,syncJobs,takeActs,quick,welcome};
setTimeout(()=>welcome(false),3500);
setTimeout(()=>{if(isOn()){resubDaily();syncJobs(true)}takeActs()},2500);
})();
