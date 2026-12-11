/* Norie Tasks Clean — load AFTER the main script (and after finance.js):  <script src="tasks-clean.js"></script>
   1) Long task text becomes a short, clean title in Today / Upcoming / Lists (the full text is never lost).
   2) Tapping a task opens a tidy report (title, facts, details, notes). "Edit" opens the normal editor.
   Titles are always saved exactly as you type them. */
(function(){
'use strict';

const LIM=46;
const FILL=/^(?:(?:please|pls|kindly)\s+)?(?:remind me (?:to|about|of)|don'?t forget(?: to)?|do not forget(?: to)?|remember to|i (?:need|have|want|must|should|gotta|got) to|(?:we|you) (?:need|have|must|should) to|need to|have to|gotta|must|reminder(?: to|:)?|to ?do:?|task:?)\s+/i;
const TAILW=/\s+(?:and|or|to|the|a|an|of|for|with|in|on|at|by|from|that|is|are|my|your|our|so|but|as)$/i;
const BOUND=/[.!?;:](?=\s|$)|\s[—–-]\s|,\s|\s(?:because|since|so that|which|but|however|also|and then|then|after that)\s/gi;

function cleanTitle(src){
  let s=String(src==null?'':src).replace(/\s+/g,' ').trim();
  if(!s)return '';
  if(s.length<=LIM)return s;
  const noFill=s.replace(FILL,'');
  if(noFill.length>=8)s=noFill;
  let head=null;
  for(const m of s.matchAll(BOUND)){const strong=/^(?:[.!?;:]|\s[—–-]\s)/.test(m[0]);if(m.index>=(strong?8:20)){head=s.slice(0,m.index);break}}
  if(head&&head.length<=LIM)s=head;
  if(s.length>LIM){
    let c=s.slice(0,LIM-1),i=c.lastIndexOf(' ');
    if(i>=20)c=c.slice(0,i);
    while(TAILW.test(c))c=c.replace(TAILW,'');
    s=c.replace(/[\s,;:\-–—]+$/,'')+'…';
  }
  s=s.replace(/[\s,;:\-–—]+$/,'');
  return s.charAt(0).toUpperCase()+s.slice(1);
}

/* split free text into tidy points */
function pts(text){
  const out=[];
  String(text||'').replace(/\r/g,'').split('\n').forEach(line=>{
    line.trim().replace(/([.!?;])\s+/g,'$1\n').replace(/\s[—–]\s|\s-\s/g,'\n').replace(/,\s+(?=(?:and|then|also|but|so|because|after|before|while)\b)/gi,'\n').split('\n').forEach(x=>out.push(x));
  });
  return out.map(x=>x.replace(/^[\s•\-*]+/,'').replace(/[,;\s]+$/,'').trim()).filter(x=>x.length>1).map(x=>x.charAt(0).toUpperCase()+x.slice(1));
}
const bul=a=>!a.length?'':a.length===1?`<p class="trp">${esc(a[0])}</p>`:`<ul class="trl">${a.map(x=>`<li>${esc(x)}</li>`).join('')}</ul>`;

/* ---------- 1) clean titles in every row ---------- */
const _row=rowHTML;
rowHTML=function(t,c){
  const ct=cleanTitle(t.title);
  return ct===t.title?_row(t,c):_row(Object.assign({},t,{title:ct}),c);
};

/* ---------- 2) tidy report on tap ---------- */
let cur=null;
function nagLabel(n){return n==null?'':n===0?'Once only':n>=60?(n/60)+' hour':'Every '+n+' min'}
function openReport(t){
  cur=t.id;
  let full=String(t.title||'').replace(/\s+/g,' ').trim(),notes=String(t.notes||'').trim();
  /* tasks saved by the earlier version: short title + full sentence as the first paragraph of Notes */
  const first=notes.split('\n\n')[0].replace(/\s+/g,' ').trim();
  if(first.length>full.length&&cleanTitle(first)===full){full=first;notes=notes.split('\n\n').slice(1).join('\n\n').trim()}
  const L=listOf(t.list);
  const late=t.due&&!t.done&&t.due<Date.now(),rp=t.repeat&&t.repeat!=='none';
  const facts=[
    t.due?['When',`<span class="${late?'late':''}">${esc(dayLabel(t.due))}, ${esc(fmtT(t.due))}${late?' · overdue':''}</span>`]:['When','<span class="mu">No date</span>'],
    ['List',`${listIc(L,14)} ${esc(L.name)}`],
    rp?['Repeats',esc(repLabel(t))]:null,
    t.prio?['Priority',`<span class="late">${t.prio===2?'Important':'Medium'}</span>`]:null,
    nagLabel(t.nag)?['Reminder',esc(nagLabel(t.nag))]:null,
    t.created?['Added',esc(fmtD(t.created))]:null,
    t.done?['Status','Done']:null
  ].filter(Boolean);
  const det=notes?`<div class="trs2">Notes</div><div class="trf">${esc(notes)}</div>`:'';
  let o=document.getElementById('trep');if(o)o.remove();
  o=document.createElement('div');o.id='trep';
  o.innerHTML=`<div class="trb" data-rx></div><div class="trc" role="dialog" aria-label="Task details"><div class="grab"></div>
    <div class="trt${full.length>70?' lg':''}">${esc(full||'Untitled')}</div>
    <div class="trk">${facts.map(([k,v])=>`<div><span>${k}</span><b>${v}</b></div>`).join('')}</div>
    ${det}
    <div class="btns"><button class="btn main" data-rdone>${t.done?'Reopen':(isRep(t)?'Done for today':'Mark done')}</button><button class="btn" data-redit>Edit</button><button class="btn danger" data-rdel>Delete</button></div></div>`;
  document.body.append(o);
  requestAnimationFrame(()=>o.classList.add('on'));
}
function closeReport(){const o=document.getElementById('trep');if(!o)return;o.classList.remove('on');setTimeout(()=>o.remove(),240);cur=null}

document.getElementById('app').addEventListener('click',e=>{
  const T=e.target;
  if(T.closest('[data-c]'))return;
  const r=T.closest('.row');if(!r||!r.dataset.id)return;
  const t=S.tasks.find(x=>x.id===r.dataset.id);if(!t)return;
  e.stopImmediatePropagation();
  openReport(t);
},true);

document.addEventListener('click',e=>{
  const o=document.getElementById('trep');if(!o||!o.contains(e.target))return;
  const T=e.target,t=S.tasks.find(x=>x.id===cur);
  if(T.closest('[data-rx]')){closeReport();return}
  if(!t)return;
  if(T.closest('[data-rdone]')){closeReport();complete(t.id);return}
  if(T.closest('[data-redit]')){closeReport();openSheet(t);return}
  if(T.closest('[data-rdel]')){if(confirm('Delete task?')){closeReport();dismissToast(t.id);S.tasks=S.tasks.filter(x=>x!==t);save();render()}return}
});
document.addEventListener('keydown',e=>{if(e.key==='Escape')closeReport()});

window.cleanTitle=cleanTitle;

/* ---------- 3) a cleaner Today screen ---------- */
const TDK='norie.today.done';
let showDone=(()=>{try{return localStorage.getItem(TDK)==='1'}catch(_){return false}})();
const TOK='norie.today.over';
let showOver=(()=>{try{return localStorage.getItem(TOK)==='1'}catch(_){return false}})();
const inWords=ms=>{const m=Math.round((ms-Date.now())/60000);if(m<=0)return'now';if(m<60)return'in '+m+' min';const h=Math.floor(m/60),r=m%60;return h<5&&r?`in ${h}h ${r}m`:'in '+h+'h'};
function tRow(t,kind){
  const L=listOf(t.list),rp=isRep(t),lk=isLocked(t),title=cleanTitle(t.title);
  const tm=t.due?(kind==='over'?(sod(t.due)===sod(Date.now()-DAY)?'Yesterday':dayLabel(t.due)):fmtT(t.due).replace(/\s?([AP]M)$/i,'<i>$1</i>')):'';
  const meta=[t.prio?`<span class="tpri q${t.prio}">${t.prio===2?'Important':'Medium'}</span>`:'',L&&S.lists.length>1?`<span>${listIc(L,11)}${esc(L.name)}</span>`:'',rp?`<span>${ic('repeat',11)}${esc(repLabel(t))}</span>`:'',t.snooze&&!t.done?`<span>${ic('bell',11)}snoozed to ${fmtT(t.snooze)}</span>`:''].filter(Boolean).join('');
  return `<div class="row tr2 ${kind} ${t.done?'done':''}${lk?' lk':''}" data-id="${t.id}">
    <div class="chk" data-c="${t.id}"></div>
    <div class="tb"><div class="t">${esc(title)}</div>${meta?`<div class="tm">${meta}</div>`:''}</div>
    ${tm?`<div class="tw">${tm}</div>`:''}</div>`;
}
vToday=function(){
  const now=Date.now(),t0=sod(now),open=S.tasks.filter(t=>!t.done);
  const over=open.filter(t=>t.due&&t.due<t0).sort(sortT);
  const today=open.filter(t=>t.due&&t.due>=t0&&t.due<t0+DAY).sort(sortT);
  const inbox=open.filter(t=>!t.due).sort((a,b)=>b.prio-a.prio);
  const doneToday=S.tasks.filter(t=>t.done&&t.doneAt>=t0).sort((a,b)=>b.doneAt-a.doneAt);
  const total=today.length+doneToday.length+over.length,left=today.length+over.length;
  const pct=total?Math.round(doneToday.length/total*100):0;
  const next=today.find(t=>t.due>=now-60000)||null;
  const date=new Date().toLocaleDateString([], {weekday:'long',month:'long',day:'numeric'});
  const sec=(key,title,arr,kind,extra='')=>arr.length?`<section class="tsec ${kind}"><div class="tsh"><b>${title}</b><span>${arr.length}</span>${extra}</div><div class="card glass tcard">${arr.map(x=>tRow(x,kind)).join('')}</div></section>`:'';
  const summary=!total?'Nothing planned for today':left===0?'All clear — nice work ✨':`${left} to go${over.length?` · <b class="late">${over.length} overdue</b>`:''}`;
  const nextCard=next?`<div class="tnext" data-id="${next.id}"><div class="tnl"><small>Up next · ${inWords(next.due)}</small><b>${esc(cleanTitle(next.title))}</b></div><div class="tnt">${fmtT(next.due)}</div></div>`:'';
  const doneSec=doneToday.length?`<section class="tsec done"><button class="tsh tdt" data-tdone><b>Completed</b><span>${doneToday.length}</span><em>${showDone?'Hide':'Show'}</em></button>${showDone?`<div class="card glass tcard">${doneToday.map(x=>tRow(x,'done')).join('')}</div>`:''}</section>`:'';
  const any=over.length||today.length||inbox.length||doneToday.length;
  return `<div class="cmp tday"><div class="hdr"><div><p class="hi">${timeWord()}</p><h1>${esc(myName())}</h1><p class="sub">${date}</p></div>
  <div class="mini-av${S.settings.avatar.type==='robot'?' ph':''}" data-hello title="Norie says hi">${S.settings.avatar.type==='robot'?'':avatarHTML()}</div></div>
  <div class="tprog glass"><div class="tpt"><span>${summary}</span><b>${total?pct+'%':''}</b></div><div class="tpb"><i style="width:${pct}%"></i></div>${nextCard}</div>
  ${any?`${over.length?`<section class="tsec over"><button class="tsh tdt" data-tover><b>Overdue</b><span>${over.length}</span><em>${showOver?'Hide':'Show'}</em></button>${showOver?`<div class="card glass tcard">${over.map(x=>tRow(x,'over')).join('')}</div>`:''}</section>`:''}${sec('today','Today',today,'today')}${sec('inbox','Anytime',inbox,'inbox')}${doneSec}`
   :`<div class="empty glass tempty">${ic('circlecheck',30)}<b>You're all caught up</b><span>Tap + to plan something.</span></div>`}</div>`;
};
document.getElementById('app').addEventListener('click',e=>{
  const bo=e.target.closest('[data-tover]');
  if(bo){e.stopImmediatePropagation();showOver=!showOver;try{localStorage.setItem(TOK,showOver?'1':'0')}catch(_){}render();return}
  const b=e.target.closest('[data-tdone]');
  if(b){e.stopImmediatePropagation();showDone=!showDone;try{localStorage.setItem(TDK,showDone?'1':'0')}catch(_){}render();return}
  const n=e.target.closest('.tnext');
  if(n){e.stopImmediatePropagation();const t=S.tasks.find(x=>x.id===n.dataset.id);if(t)openReport(t)}
},true);
if(tab==='today'&&!isTyping()&&!sheetOpen())render();   /* first paint happened before this file loaded */
setInterval(()=>{if(tab==='today'&&!document.hidden&&!isTyping()&&!sheetOpen()&&!document.getElementById('trep')){const n=document.querySelector('.tnext small');if(n)render()}},60000);

/* ---------- styles ---------- */
const css=document.createElement('style');
css.textContent=`
#trep{position:fixed;inset:0;z-index:40;pointer-events:none}
#trep .trb{position:absolute;inset:0;background:rgba(80,40,50,.3);opacity:0;transition:opacity .22s}
#trep.on{pointer-events:auto}#trep.on .trb{opacity:1}
#trep .trc{position:absolute;left:0;right:0;bottom:0;margin:0 auto;width:min(680px,100%);max-height:88vh;overflow-y:auto;-webkit-overflow-scrolling:touch;padding:18px 20px calc(env(safe-area-inset-bottom) + 20px);border-radius:30px 30px 0 0;background:rgba(255,250,243,.99);box-shadow:0 -10px 34px rgba(120,60,70,.18);transform:translate3d(0,105%,0);transition:transform .26s cubic-bezier(.2,.9,.25,1)}
#trep.on .trc{transform:translate3d(0,0,0)}
#trep .grab{width:42px;height:5px;border-radius:5px;background:rgba(120,90,90,.25);margin:0 auto 16px}
#trep .trt.lg{font-size:20px;line-height:1.3;letter-spacing:-.2px}
#trep .trt{font-size:24px;font-weight:800;line-height:1.2;letter-spacing:-.4px;margin:0 2px 14px;word-break:break-word}
#trep .trk{border-radius:18px;background:rgba(255,255,255,.7);box-shadow:inset 0 1px 0 #fff;padding:2px 14px}
#trep .trk>div{display:flex;justify-content:space-between;align-items:center;gap:14px;padding:11px 0;font-size:14.5px}
#trep .trk>div+div{border-top:1px solid rgba(160,120,100,.14)}
#trep .trk span{color:var(--muted);font-weight:600}#trep .trk b{font-weight:600;text-align:right;display:inline-flex;align-items:center;gap:5px}
#trep .late{color:var(--pink)}#trep .mu{color:var(--muted);font-weight:500}
#trep .trs2{font-size:11.5px;font-weight:700;letter-spacing:.8px;color:var(--gold);margin:18px 4px 6px;text-transform:uppercase}
#trep .trf{margin:0 4px;font-size:15.5px;line-height:1.55;white-space:pre-wrap;word-break:break-word}
#trep .trp{margin:0 4px;font-size:15px;line-height:1.5}
#trep .trl{margin:0;padding:0 4px 0 22px;font-size:15px;line-height:1.45}#trep .trl li{margin:5px 0;padding-left:2px}
#trep .trl li::marker{color:var(--pink)}
#trep .btns{margin-top:22px}

/* cleaner Today */
.tday .hdr{margin-bottom:4px}
.tprog{padding:14px 16px 12px;border-radius:22px;margin:6px 0 4px}
.tpt{display:flex;justify-content:space-between;align-items:baseline;font-size:14px;font-weight:600}
.tpt b{font-size:13px;color:var(--gold);font-weight:800}.tpt .late{color:var(--pink);font-weight:700}
.tpb{height:7px;border-radius:7px;background:rgba(200,150,46,.16);overflow:hidden;margin-top:9px}
.tpb i{display:block;height:100%;border-radius:7px;background:linear-gradient(90deg,#ff9aab,var(--pink),#e5b95a);transition:width .4s}
.tnext{display:flex;align-items:center;gap:12px;margin-top:12px;padding:11px 13px;border-radius:16px;background:linear-gradient(135deg,rgba(255,154,171,.18),rgba(229,185,90,.16));cursor:pointer}
.tnl{flex:1;min-width:0}.tnl small{display:block;font-size:11px;font-weight:800;letter-spacing:.6px;text-transform:uppercase;color:var(--pink)}
.tnl b{display:block;font-size:15.5px;margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.tnt{flex:none;font-size:13px;font-weight:800;color:var(--ink);background:rgba(255,255,255,.8);padding:6px 10px;border-radius:12px}
.tsec{margin-top:14px}
.tsh{display:flex;align-items:center;gap:8px;margin:0 6px 6px;font:inherit;border:0;background:none;padding:0;width:calc(100% - 12px);text-align:left;color:inherit}
.tsh b{font-size:12px;font-weight:800;letter-spacing:.9px;text-transform:uppercase;color:var(--gold)}
.tsh span{font-size:11px;font-weight:800;min-width:20px;height:20px;padding:0 6px;border-radius:10px;display:inline-grid;place-items:center;background:rgba(200,150,46,.14);color:var(--gold)}
.tsec.over .tsh b{color:var(--pink)}.tsec.over .tsh span{background:rgba(244,104,127,.14);color:var(--pink)}
.tsh em{margin-left:auto;font-style:normal;font-size:12px;font-weight:700;color:var(--muted)}
.tdt{cursor:pointer}
.tcard{padding:3px 0;border-radius:20px}
.cmp .row.tr2{padding:11px 14px;gap:12px;align-items:center}
.cmp .row.tr2+.row.tr2::before{left:48px}
.cmp .row.tr2 .chk{width:22px;height:22px;border-radius:50%}
.tr2 .tb{flex:1;min-width:0}
.cmp .tr2 .t{font-size:15px;font-weight:600;line-height:1.3;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.tm{display:flex;gap:9px;margin-top:3px;font-size:11.5px;color:var(--muted);white-space:nowrap;overflow:hidden}
.tm span{display:inline-flex;align-items:center;gap:3px}
.tpri.q2{color:var(--pink);font-weight:700}.tpri.q1{color:#b8892a;font-weight:700}
.tw{flex:none;font-size:13px;font-weight:700;color:var(--ink);font-variant-numeric:tabular-nums}
.tw i{font-style:normal;font-size:10px;margin-left:2px;color:var(--muted);font-weight:700}
.tr2.over .tw{color:var(--pink)}
.tr2.over .chk{border-color:var(--pink)}
.cmp .row.tr2.done{padding:8px 14px}
.cmp .row.tr2.done .chk{width:20px;height:20px}
.tempty{display:flex;flex-direction:column;align-items:center;gap:4px;padding:30px 16px;margin-top:14px;color:var(--muted)}
.tempty .ic{color:var(--pink)}.tempty b{color:var(--ink);font-size:16px;margin-top:6px}
`;
document.head.appendChild(css);
})();
