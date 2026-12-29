import { CLIENT_ID } from './config.js';
import { build, byCategory, counts, daysIn, groupOf, todayIso } from './model.js';
import { loadGoogle, signIn, signOut, signedIn, knownUser, sheetIdFrom, read } from './sheet.js';
import { blocks, level, sea } from './ocean.js';
import { dive } from './dive.js';
import { arrive, bubbles, frost } from './motion.js';
import { sampleRaw, DEMO_TODAY } from './sample.js';

let days=null, water=null, poured='';
let D=null, demo=false, loadedAt='', MONTHS=[];
const $=i=>document.getElementById(i), esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt()+';');
const rs=n=>'₹'+Math.round(n).toLocaleString('en-IN'), sum=(a,f)=>a.reduce((t,x)=>t+f(x),0);
const MON=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'], LONG=['January','February','March','April','May','June','July','August','September','October','November','December'];
const mi=m=>+m.slice(5,7)-1, short=m=>MON[mi(m)], long=m=>LONG[mi(m)], dim=m=>daysIn(+m.slice(0,4),mi(m)+1);
const P={cross:'<path d="M7 7l10 10M17 7L7 17"/>',home:'<path d="M4 11l8-7 8 7v9h-5v-6H9v6H4z"/>',list:'<path d="M5 6h14M5 12h14M5 18h9"/>',people:'<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.5-4 3-6 6.500-6s6 2 6.500 6M16 5a3.500 3.500 0 010 6.500M18 14.500c2 .8 3.200 2.700 3.500 5.500"/>',flag:'<path d="M5 21V4h13l-3 4.500 3 4.500H5"/>',menu:'<path d="M4 5h16v14H4zM9.500 5v14"/>',moon:'<path d="M20 14.500A8.500 8.500 0 019.500 4 8.500 8.500 0 1020 14.500z"/>',sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2.500M12 19.500V22M2 12h2.500M19.500 12H22M5 5l1.700 1.700M17.300 17.300L19 19M5 19l1.700-1.700M17.300 6.700L19 5"/>',
Food:'<path d="M4 9h16l-1.500 11h-13zM8 9l3-5M16 9l-3-5"/>',Transport:'<rect x="5" y="4" width="14" height="13" rx="3"/><path d="M5 11h14M8 17l-2 3M16 17l2 3"/>',Fun:'<path d="M4 7h16v3.500a1.500 1.500 0 000 3V17H4v-3.500a1.500 1.500 0 000-3zM14 7v10"/>','Personal + products':'<path d="M8 4l-5 3 2 4 2-1v10h10V10l2 1 2-4-5-3a4 4 0 01-8 0z"/>',Rent:'<path d="M4 11l8-7 8 7v9H4zM10 20v-6h4v6"/>',Utilities:'<path d="M13 3L5 13.500h6L10 21l8-10.500h-6z"/>',Subscriptions:'<path d="M4 12a8 8 0 0114-5l2 2M20 4v5h-5M20 12a8 8 0 01-14 5l-2-2M4 20v-5h5"/>'};
const ic=n=>`<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${P[n]||P.list}</svg>`;
const TABS=[['overview','Overview','home'],['spends','Spends','list'],['owed','Owed','people'],['plan','Plan','flag']];
const S={month:'',view:'overview',q:'',cat:'',day:0,open:'',all:false};
const GROUPS=[['day','Day to day'],['fixed','Fixed bills'],['one','Trips and one-offs']];
const inM=m=>D.rows.filter(r=>r.month===m),inB=m=>D.rows.filter(r=>r.month===m&&counts(r));
const byDay=m=>{const a=Array(dim(m)+1).fill(0);inB(m).forEach(r=>a[r.day]+=r.share);return a};
// Each day's full spend, and how much of it is in each group.
const fullDays=m=>{const a=Array.from({length:dim(m)+1},()=>({day:0,fixed:0,one:0,all:0}));inM(m).forEach(r=>{const d=a[r.day];d[groupOf(r)]+=r.share;d.all+=r.share});return a};
const running=a=>{const t={day:0,fixed:0,one:0,all:0};return a.map(d=>{for(const k in t)t[k]+=d[k];return{...t}})};
const cum=m=>{let t=0;return byDay(m).map(v=>t+=v)};
function stats(m){const n=dim(m),live=m===D.today.slice(0,7),now=live?+D.today.slice(8):n,spent=sum(inB(m),r=>r.share),limit=D.limitOf(m),left=limit-spent,days=n-now+1,end=live?spent/now*n:spent;return{n,limit,live,now,spent,left,days,avg:spent/now,end}}

const awayNote=m=>{const a=D.awayIn(m);return a.length?`Not in this total: ${a.map(b=>`${b.name} ${rs(b.amount)}`).join(', ')}. ${a.length===1?'It is':'They are'} paid from an account your Sheet doesn't see.`:''};
function hero(){
  for(const b of $('switch').children)b.setAttribute('aria-pressed',!!b.dataset.all===S.all);
  if(S.all)heroAll();else heroDay();
}
function heroAll(){
  const m=S.month,s=stats(m),p=prev(m),d=fullDays(m),t=running(d)[s.now],was=p&&running(fullDays(p))[s.live?Math.min(s.now,dim(p)):dim(p)].all;
  $('h1').innerHTML=`${s.live?'You have spent':'You spent'} <b>${rs(t.all)}</b> ${s.live?`so far in ${long(m)}`:`in ${long(m)}`}`;
  const gap=t.all-was;
  $('verdict').textContent=p?`That is ${rs(Math.abs(gap))} ${gap<0?'less':'more'} than ${long(p)}${s.live?` had reached by day ${Math.min(s.now,dim(p))}`:''}.`:'Your share of every spend, bills included.';
  $('facts').innerHTML=GROUPS.map(([k,n])=>`<div><dt><i class="sw g-${k}"></i>${n}</dt><dd>${rs(t[k])}</dd></div>`).join('');
  $('away').textContent=awayNote(m);
  // Measured against the biggest day without bills, so one rent day doesn't make the rest look empty.
  const usual=Math.max(...d.map(x=>x.fixed+x.one>0?0:x.all));
  calendar(m,s,d.map(x=>x.all),usual,d.map(x=>x.fixed+x.one>0),', includes a bill or one-off');
  $('key').textContent="The water shows each day's full spend in ₹. Coral days include a fixed bill or a one-off. Tap a day to see its spends.";
}
function heroDay(){
  $('away').textContent='';
  const m=S.month,s=stats(m),even=s.limit/s.n,d=byDay(m),out=s.end-s.limit;
  if(s.live){
    $('h1').innerHTML=s.left>0?`You can spend <b>${rs(Math.floor(s.left/s.days))}</b> a day until ${s.n} ${short(m)}`:`You are over by <b>${rs(-s.left)}</b> with ${s.days} ${s.days===1?'day':'days'} left`;
    $('verdict').textContent=out>0?`You've averaged ${rs(s.avg)} a day. Keep that up and ${long(m)} ends ${rs(out)} over.`:`You've averaged ${rs(s.avg)} a day. Keep that up and ${long(m)} ends ${rs(-out)} under.`;
  }else{
    $('h1').innerHTML=`${long(m)} ended <b>${rs(Math.abs(s.left))}</b> ${s.left<0?'over':'under'} your limit`;
    $('verdict').textContent=`You averaged ${rs(s.avg)} a day. The limit allowed ${rs(even)}.`;
  }
  $('facts').innerHTML=[['Spent',rs(s.spent)],['Limit',rs(s.limit)],s.live?['Left',rs(s.left)]:['Spends',inB(m).length]].map(([a,b])=>`<div><dt>${a}</dt><dd>${b}</dd></div>`).join('');
  calendar(m,s,d,even,d.map(v=>v>even),', over the daily share');
  $('key').textContent=`The water shows each day's spend in ₹. Gold days went over ${rs(even)}, an even share of the limit. Tap a day to see its spends.`;
}
function calendar(m,s,d,share,hot,why){
  const lead=(new Date(+m.slice(0,4),mi(m),1).getDay()+6)%7;
  const say=v=>v>=9999.5?+(v/1000).toFixed(1)+'k':Math.round(v).toLocaleString('en-IN');
  $('cal').innerHTML='<canvas aria-hidden="true"></canvas>'+['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].map(x=>`<span>${x}</span>`).join('')+'<span></span>'.repeat(lead)+d.slice(1).map((v,i)=>{const n=i+1;if(n>s.now)return`<div class="day next"><em>${n}</em></div>`;
    return`<button class="day${hot[n]?' over':''}" data-day="${n}" aria-label="${n} ${long(m)}, ${rs(v)} spent${hot[n]?why:''}"><em>${n}</em><b>${say(v)}</b></button>`}).join('');
  days?.stop();
  days=blocks($('cal'),[...$('cal').querySelectorAll('.day')].map((el,i)=>({el,level:level(d[i+1],share),over:hot[i+1],today:s.live&&i+1===s.now,next:i+1>s.now})),look,poured!==m+S.all);
  poured=m+S.all;
}

const row=(r,sub)=>`<li><button class="row" data-open="${r.id}" aria-expanded="${S.open===r.id}">${ic(r.category)}<span><strong>${esc(r.merchant)}</strong><small>${esc(sub||r.item||r.category)}</small></span><span class="r"><span class="num">${rs(r.share)}</span>${r.amount-r.share>=.5?`<small>of ${rs(r.amount)}</small>`:''}</span></button>${S.open===r.id?`<dl class="more">${[['Category',r.category],['Paid with',r.account],['Item',r.item||'Not filled in'],['Split',r.split>1?r.split+' ways':r.amount-r.share>=.5?"Friend's spend":'Just you'],['Monthly limit',r.bucket?`Not counted (${r.bucket})`:counts(r)?'Counted':'Not counted (fixed bill)']].map(([a,b])=>`<div><dt>${a}</dt><dd>${esc(b)}</dd></div>`).join('')}</dl>`:''}</li>`;
const dateOf=r=>`${r.day} ${short(r.month)}`;
function cats(m){
  const t={},caps=D.capsOf(m);inB(m).forEach(r=>t[r.category]=(t[r.category]||0)+r.share);
  const names=[...Object.keys(caps),...Object.keys(t).filter(c=>!(c in caps)).sort((a,b)=>t[b]-t[a])];
  if(!names.length)return'<li class="notice">Nothing spent yet this month.</li>';
  return names.map(c=>{const v=t[c]||0,cap=caps[c],o=cap!==undefined&&v>cap;return`<li><button class="cat${cap===undefined?' plain':''}" data-cat="${esc(c)}">${ic(c)}<span>${esc(c)}</span><span><span class="num">${rs(v)}</span>${cap===undefined?'':` <span class="soft">of ${rs(cap)}</span>`}</span>${cap===undefined?'':`<span class="bar${o?' o':''}"><i class="fillup" style="width:${cap?Math.min(100,v/cap*100):v?100:0}%"></i></span>`}${o?`<small class="bad" style="grid-column:2/-1">${rs(v-cap)} over</small>`:''}</button></li>`}).join('');
}
const capNote=m=>Object.keys(D.capsOf(m)).length?'':'<p class="notice">Add amounts in the Limits tab of your Sheet to see limits here.</p>';
const outside=m=>{const a=D.rows.filter(r=>r.month===m&&!counts(r)),t=a.filter(r=>r.bucket),f=a.filter(r=>!r.bucket);return`<h3>Not counted in the limit</h3><ul>${[['Fixed bills',f],['Trips and one-offs',t]].filter(x=>x[1].length).map(([n,l])=>`<li><div class="row two"><span>${n}</span><span class="num">${rs(sum(l,r=>r.share))}</span></div></li>`).join('')}</ul>`};
// Bills due in the next 31 days.
const soon=()=>{const e=new Date(+D.today.slice(0,4),mi(D.today),+D.today.slice(8)+31);return D.bills.filter(b=>b.date<=todayIso(e))};
const bills=()=>{const a=soon();return`<ul>${a.map(b=>`<li><div class="row when"><span class="soft">${+b.date.slice(8)} ${short(b.date)}</span><strong>${esc(b.name)}</strong><span class="num">${rs(b.amount)}</span></div></li>`).join('')}</ul>${a.length?'':'<p class="notice">No bills due in the next 31 days.</p>'}${D.undated?`<p class="notice">${D.undated} ${D.undated===1?'bill needs':'bills need'} a date in the Bills tab.</p>`:''}`};
const goals=()=>D.goals.length?D.goals.map(g=>{
  const k=g.by?(+g.by.slice(0,4)-+D.today.slice(0,4))*12+mi(g.by)-mi(D.today):0,left=g.want-(g.have||0);
  const say=g.have===null?'Fill in "Saved so far" in the Goals tab.':left<=0?'Done.':!g.by?`${rs(left)} to go.`:k<=0?`${rs(left)} short, and the date is up.`:`Needs ${rs(left/k)} a month to finish by ${long(g.by)} ${g.by.slice(0,4)}.`;
  return`<div class="goal"><div class="t"><strong>${esc(g.name)}</strong><span><span class="num">${g.have===null?'?':rs(g.have)}</span> <span class="soft">of ${rs(g.want)}</span></span></div><div class="bar"><i class="fillup" style="width:${Math.max(0,Math.min(100,(g.have||0)/g.want*100))}%"></i></div><p>${say}</p></div>`}).join(''):'<p class="notice">Add a goal in the Goals tab of your Sheet.</p>';
const owed=()=>sum(D.friends,f=>f.total), nameOf=f=>f.who||'Name not filled in';

const legendAll=(m,p)=>GROUPS.map(([k,n])=>`<span><i class="sw g-${k}"></i>${n}</span>`).join('')+(p?`<span><i class="g"></i>${long(p)} total</span>`:'');
const paceAll=(m,p,s)=>{const c=running(fullDays(m)),pc=p&&running(fullDays(p));return`<section class="card wide"><div class="head"><h2>How the month added up</h2></div><div class="legend">${legendAll(m,p)}</div><div id="plot"></div>
<details class="tbl"><summary>Show as a table</summary><div class="scroll"><table><thead><tr><th>Day</th>${GROUPS.map(g=>`<th>${g[1]}</th>`).join('')}<th>Total</th>${p?`<th>${short(p)} total</th>`:''}</tr></thead><tbody>${c.slice(1).map((v,i)=>`<tr><td>${i+1}</td>${[...GROUPS.map(g=>g[0]),'all'].map(k=>`<td>${i+1<=s.now?rs(v[k]):''}</td>`).join('')}${p?`<td>${pc[i+1]?rs(pc[i+1].all):''}</td>`:''}</tr>`).join('')}</tbody></table></div></details></section>`};
function splitAll(m){
  const l=inM(m),total=sum(l,r=>r.share);
  if(!total)return'<section class="card"><div class="head"><h2>Where it all went</h2></div><p class="notice">Nothing spent yet this month.</p></section>';
  const part=GROUPS.map(([k,n])=>{const a=l.filter(r=>groupOf(r)===k),by={};a.forEach(r=>{const c=k==='one'?r.bucket:r.category;by[c]=(by[c]||0)+r.share});return{k,n,t:sum(a,r=>r.share),by:Object.entries(by).sort((x,y)=>y[1]-x[1])}}).filter(g=>g.t>0);
  return`<section class="card"><div class="head"><h2>Where it all went</h2><span class="num">${rs(total)}</span></div><div class="split" aria-hidden="true">${part.map(g=>`<i class="g-${g.k}" style="flex:${g.t}"></i>`).join('')}</div>${part.map(g=>`<h3 class="grp"><i class="sw g-${g.k}"></i>${g.n}<span class="soft">${g.t/total<.005?'under 1':Math.round(g.t/total*100)}%</span><span class="num">${rs(g.t)}</span></h3><ul>${g.by.map(([c,v])=>`<li>${g.k==='one'?`<div class="cat plain">${ic(c)}<span>${esc(c)}</span><span class="num">${rs(v)}</span></div>`:`<button class="cat plain" data-cat="${esc(c)}">${ic(c)}<span>${esc(c)}</span><span class="num">${rs(v)}</span></button>`}</li>`).join('')}</ul>`).join('')}</section>`;
}

// Each category keeps one colour in every month. Twelve colours can't all be told apart by eye, so the list beside
// the pie runs in the same order as the slices and carries every name and amount.
const hue=c=>{const all=[...new Set(D.rows.map(r=>r.category))].sort();return`var(--c${all.indexOf(c)%12+1})`};
const pct=p=>p<.01?'under 1%':Math.round(p*100)+'%';
function pie(m){
  const{total,list}=byCategory(D.rows,m);
  if(!total)return`<section class="card w"><h2>Every category in ${long(m)}</h2><p class="notice">Nothing spent yet this month.</p></section>`;
  let a=-Math.PI/2;const at=(r,t)=>(100+r*Math.cos(t)).toFixed(2)+' '+(100+r*Math.sin(t)).toFixed(2);
  const slices=list.map(({name,part})=>{const b=a+part*Math.PI*2,mid=(a+b)/2,d=part>.9999?'M100 6A94 94 0 1 1 99.99 6Z':`M100 100L${at(94,a)}A94 94 0 ${part>.5?1:0} 1 ${at(94,b)}Z`;a=b;
    return`<g data-slice="${esc(name)}" style="--dx:${(Math.cos(mid)*5).toFixed(1)}px;--dy:${(Math.sin(mid)*5).toFixed(1)}px"><path d="${d}" fill="${hue(name)}"/>${part>=.07?`<text x="${at(part>.9999?0:62,mid).split(' ')[0]}" y="${(+at(part>.9999?0:62,mid).split(' ')[1]+5).toFixed(1)}" text-anchor="middle">${pct(part)}</text>`:''}</g>`}).join('');
  return`<section class="card w"><div class="head"><h2>Every category in ${long(m)}</h2><span class="num">${rs(total)}</span></div><div class="pie"><svg viewBox="-6 -6 212 212" role="img" aria-label="Pie chart of ${rs(total)} across ${list.length} ${list.length===1?'category':'categories'}. The list beside it has every amount."><mask id="sweep"><circle class="sweep" cx="100" cy="100" r="54" pathLength="1" transform="rotate(-90 100 100)"/></mask><g mask="url(#sweep)">${slices}</g></svg><ul>${list.map(({name,amount,part})=>`<li><button class="slice" data-cat="${esc(name)}" data-slice="${esc(name)}"><i style="background:${hue(name)}"></i><span>${esc(name)}</span><span class="soft">${pct(part)}</span><span class="num">${rs(amount)}</span></button></li>`).join('')}</ul></div><p class="notice">Your share of every spend, bills and trips included.</p></section>`;
}

// To-dos live in this browser only: the page can read the Sheet but never write to it.
let typed='',demoTodos=[];
const todos={get(){if(demo)return demoTodos;try{const a=JSON.parse(localStorage.getItem('spend-todos')||'[]');return Array.isArray(a)?a:[]}catch(e){return[]}},
  set(a){if(demo)demoTodos=a;else try{localStorage.setItem('spend-todos',JSON.stringify(a))}catch(e){}}};
const todoList=()=>{const a=todos.get();return a.map((t,i)=>`<li><label class="todo"><input type="checkbox" data-todo="${i}"${t.done?' checked':''}><span>${esc(t.text)}</span></label><button class="gone" data-drop="${i}" aria-label="Delete ${esc(t.text)}">${ic('cross')}</button></li>`).join('')};
const todoSay=()=>{const a=todos.get(),n=a.filter(t=>!t.done).length;return!a.length?'Nothing here yet.':n?`${n} to go.`:'All done. Enjoy the calm.'};
const todoCard=()=>`<section class="card third" id="todos"><div class="head"><h2>To-do</h2><button class="link" id="sweepup"${todos.get().some(t=>t.done)?'':' hidden'}>Clear done</button></div><ul id="todolist">${todoList()}</ul><p class="notice" id="todosay" role="status">${todoSay()}</p><form class="add" id="addtodo"><input id="newtodo" maxlength="120" autocomplete="off" placeholder="Cancel a subscription" aria-label="New to-do" value="${esc(typed)}"><button>Add</button></form></section>`;
function retodo(list){todos.set(list);$('todolist').innerHTML=todoList();todoNote()}
function todoNote(){$('todosay').textContent=todoSay();$('sweepup').hidden=!todos.get().some(t=>t.done)}

const V={
overview(){const m=S.month,p=prev(m),s=stats(m);
return`<div class="grid">
${pie(m)}
${S.all?splitAll(m)+todoCard()+paceAll(m,p,s):`<section class="card"><div class="head"><h2>Category limits</h2></div><ul>${cats(m)}</ul>${capNote(m)}${outside(m)}</section>
${todoCard()}
<section class="card wide"><div class="head"><h2>Spending pace</h2></div><div class="legend"><span><i></i>${long(m)}</span>${s.live?'<span><i class="d"></i>If you keep this pace</span>':''}${p?`<span><i class="g"></i>${long(p)}</span>`:''}</div><div id="plot"></div>
<details class="tbl"><summary>Show as a table</summary><div class="scroll"><table><thead><tr><th>Day</th><th>${short(m)} total</th>${p?`<th>${short(p)} total</th>`:''}</tr></thead><tbody>${cum(m).slice(1).map((v,i)=>`<tr><td>${i+1}</td><td>${i+1<=s.now?rs(v):''}</td>${p?`<td>${cum(p)[i+1]===undefined?'':rs(cum(p)[i+1])}</td>`:''}</tr>`).join('')}</tbody></table></div></details></section>`}
<section class="card w"><div class="head"><h2>Latest spends</h2><button class="link" data-go="spends">See all</button></div><ul>${D.rows.filter(r=>r.month===m).sort((a,b)=>b.day-a.day).slice(0,5).map(r=>row(r,dateOf(r)+(r.item?', '+r.item:''))).join('')}</ul></section>
<section class="card"><div class="head"><h2>Coming up</h2><span class="num">${rs(sum(soon(),b=>b.amount))}</span></div>${bills()}</section>
<section class="card third"><div class="head"><h2>Friends owe you</h2><button class="link" data-go="owed">See why</button></div><p class="big">${rs(owed())}</p><ul style="margin-top:8px">${D.friends.slice(0,5).map(f=>`<li><div class="row two"><strong>${esc(nameOf(f))}</strong><span class="num">${rs(f.total)}</span></div></li>`).join('')}</ul></section>
<section class="card wide"><div class="head"><h2>Goals</h2><button class="link" data-go="plan">See plan</button></div>${goals()}</section></div>`},
spends(){return`<section class="card full"><div class="head"><h2>Spends in ${long(S.month)}</h2></div><div class="filters"><input id="q" type="search" placeholder="Search shop or item" aria-label="Search shop or item" value="${esc(S.q)}"><select id="cat" aria-label="Category"><option value="">All categories</option>${[...new Set(D.rows.filter(r=>r.month===S.month).map(r=>r.category).concat(S.cat||[]))].sort().map(c=>`<option${S.cat===c?' selected':''}>${esc(c)}</option>`).join('')}</select>${S.day?`<button id="clr">Show all days</button>`:''}</div><div id="rows"></div></section>`},
owed(){return`<div class="grid"><section class="card full"><h2>Friends owe you</h2><p class="big" style="margin-top:8px">${rs(owed())}</p>${D.friends.some(f=>!f.who)?'<p class="notice">Type names in the Friend name column of Transactions to see who owes what. Tick Reimbursed when they pay.</p>':''}</section>${D.friends.map(f=>`<section class="card third"><div class="head"><h2>${esc(nameOf(f))}</h2><span class="num">${rs(f.total)}</span></div><ul>${f.items.map(x=>`<li><div class="row when"><span class="soft">${+x.date.slice(8)} ${short(x.date)}</span><strong>${esc(x.what)}</strong><span class="num">${rs(x.amount)}</span></div></li>`).join('')}</ul></section>`).join('')}</div>`},
plan(){return`<div class="grid"><section class="card w"><div class="head"><h2>Goals</h2></div>${goals()}</section><section class="card"><div class="head"><h2>Coming up</h2><span class="num">${rs(sum(soon(),b=>b.amount))}</span></div>${bills()}</section></div>`}};
const prev=m=>MONTHS[MONTHS.indexOf(m)-1];

function rows(){
  const q=S.q.trim().toLowerCase(),a=D.rows.filter(r=>r.month===S.month&&(!S.cat||r.category===S.cat)&&(!S.day||r.day===S.day)&&(!q||(r.merchant+' '+r.item).toLowerCase().includes(q)));
  const days=[...new Set(a.map(r=>r.day))].sort((x,y)=>y-x);
  $('rows').innerHTML=days.length?days.map(d=>{const l=a.filter(r=>r.day===d);return`<div class="dayhead"><span>${d} ${short(S.month)}</span><span class="num">${rs(sum(l,r=>r.share))}</span></div><ul>${l.map(r=>row(r)).join('')}</ul>`}).join(''):`<p class="empty">${S.day&&!q&&!S.cat?`Nothing spent on ${S.day} ${short(S.month)}.`:'No spends match. Clear the search or pick another category.'}</p>`;
}

// A round step that gives at most five gridlines above zero.
const stepFor=v=>[1000,2000,5000,10000,20000,50000,100000,200000,500000].find(s=>v/s<=5)||1e6;
function hover(el,{L,R,T,H,B,W,days,x},say){
  const svg=el.firstChild,tip=$('tip'),hair=$('hair');
  svg.onpointermove=svg.onpointerdown=e=>{const d=Math.max(1,Math.min(days,Math.round((e.clientX-svg.getBoundingClientRect().left-L)/(W-L-R)*(days-1))+1));
    hair.setAttribute('x1',x(d));hair.setAttribute('x2',x(d));hair.setAttribute('visibility','visible');
    tip.innerHTML=`Day ${d}`+say(d);
    tip.hidden=false;tip.style.left=Math.max(0,Math.min(W-tip.offsetWidth,x(d)+(x(d)>W/2?-tip.offsetWidth-10:10)))+'px'};
  svg.onpointerleave=()=>{tip.hidden=true;hair.setAttribute('visibility','hidden')};
}
function plotAll(){
  const el=$('plot'),W=el.clientWidth;if(!W)return;
  const H=W>520?400:270,L=52,R=60,T=22,B=26,m=S.month,p=prev(m),s=stats(m),c=running(fullDays(m)),pc=p&&running(fullDays(p)),days=Math.max(s.n,p?dim(p):0);
  const most=Math.max(c[s.now].all,p?pc.at(-1).all:0,1)*1.06,step=stepFor(most),top=Math.ceil(most/step)*step,x=d=>L+(d-1)/(days-1)*(W-L-R),y=v=>H-B-v/top*(H-T-B),at=(d,v)=>x(d).toFixed(1)+' '+y(v).toFixed(1);
  let g='';for(let v=0;v<=top;v+=step)g+=`<line x1="${L}" x2="${W-R}" y1="${y(v)}" y2="${y(v)}" stroke="var(--rule)"/><text x="${L-8}" y="${y(v)+4}" text-anchor="end">${v.toLocaleString('en-IN')}</text>`;
  [1,8,15,22,days].forEach(d=>g+=`<text x="${x(d)}" y="${H-6}" text-anchor="${d===1?'start':d===days?'end':'middle'}">${d}</text>`);
  const seen=Array.from({length:s.now},(_,i)=>i+1),base=Array(s.now+1).fill(0);
  GROUPS.forEach(([k])=>{const low=[...base];seen.forEach(d=>base[d]+=c[d][k]);if(c[s.now][k]>0)g+=`<path class="fill g-${k}" d="M${seen.map(d=>at(d,base[d])).join('L')}L${[...seen].reverse().map(d=>at(d,low[d])).join('L')}Z"/>`});
  if(p)g+=`<path d="M${pc.slice(1).map((v,i)=>at(i+1,v.all)).join('L')}" fill="none" stroke="var(--ghost)" stroke-width="2" stroke-linejoin="round"/>`+(s.now<days-6||Math.abs(y(pc.at(-1).all)-y(c[s.now].all))>15?`<text x="${x(days)+8}" y="${y(pc.at(-1).all)+4}">${rs(pc.at(-1).all)}</text>`:'');
  const end=c[s.now].all,flip=x(s.now)>W-R-70&&s.now<days;
  g+=`<circle cx="${x(s.now)}" cy="${y(end)}" r="5" fill="var(--ink)" stroke="var(--solid)" stroke-width="2"/><text class="v" x="${x(s.now)+(flip?0:8)}" y="${y(end)+(flip?-12:p&&s.now<days?-14:4)}"${flip?' text-anchor="end"':''}>${rs(end)}</text><line id="hair" y1="${T}" y2="${H-B}" stroke="var(--ink)" visibility="hidden"/>`;
  el.innerHTML=`<svg style="height:${H}px" viewBox="0 0 ${W} ${H}" role="img" aria-label="Full running total for ${long(m)}: ${rs(end)} by day ${s.now}. ${GROUPS.map(([k,n])=>`${n} ${rs(c[s.now][k])}`).join(', ')}">${g}</svg><div id="tip" hidden></div>`;
  hover(el,{L,R,T,H,B,W,days,x},d=>(d<=s.now?GROUPS.map(([k,n])=>`<br>${n} ${rs(c[d][k])}`).join('')+`<br><b>Total ${rs(c[d].all)}</b>`:'')+(p&&pc[d]?`<br>${short(p)} total ${rs(pc[d].all)}`:''));
}
function plot(){
  if($('plot')&&S.all)return plotAll();
  const el=$('plot');if(!el)return;const W=el.clientWidth;if(!W)return;
  const H=270,L=46,R=56,T=22,B=26,m=S.month,p=prev(m),s=stats(m),c=cum(m),pc=p&&cum(p),days=Math.max(s.n,p?dim(p):0);
  const top=Math.ceil(Math.max(s.limit,s.end,p?pc.at(-1):0)*1.06/2000)*2000,x=d=>L+(d-1)/(days-1)*(W-L-R),y=v=>H-B-v/top*(H-T-B);
  const path=(a,n)=>a.slice(1,n+1).map((v,i)=>(i?'L':'M')+x(i+1).toFixed(1)+' '+y(v).toFixed(1)).join('');
  let g='';for(let v=0;v<=top;v+=2000)g+=`<line x1="${L}" x2="${W-R}" y1="${y(v)}" y2="${y(v)}" stroke="var(--rule)"/><text x="${L-8}" y="${y(v)+4}" text-anchor="end">${v.toLocaleString('en-IN')}</text>`;
  [1,8,15,22,days].forEach(d=>g+=`<text x="${x(d)}" y="${H-6}" text-anchor="${d===1?'start':d===days?'end':'middle'}">${d}</text>`);
  g+=`<line x1="${L}" x2="${W-R}" y1="${y(s.limit)}" y2="${y(s.limit)}" stroke="var(--soft)" stroke-width="1.5" stroke-dasharray="6 4"/><text x="${L+4}" y="${y(s.limit)-7}">Limit ${rs(s.limit)}</text>`;
  if(p)g+=`<path d="${path(pc,dim(p))}" fill="none" stroke="var(--ghost)" stroke-width="2" stroke-linejoin="round"/>`+(!s.live||Math.abs(y(pc.at(-1))-y(s.end))>15?`<text x="${x(days)+8}" y="${y(pc.at(-1))+4}">${rs(pc.at(-1))}</text>`:'');
  g+=`<path d="${path(c,s.now)}L${x(s.now)} ${y(0)}L${x(1)} ${y(0)}Z" fill="var(--mark)" opacity=".1"/><path d="${path(c,s.now)}" fill="none" stroke="var(--mark)" stroke-width="2" stroke-linejoin="round"/>`;
  if(s.live)g+=`<path d="M${x(s.now)} ${y(s.spent)}L${x(s.n)} ${y(s.end)}" stroke="var(--mark)" stroke-width="3" stroke-dasharray=".1 6" stroke-linecap="round"/><text class="v" x="${x(days)+8}" y="${y(s.end)+4}">${rs(s.end)}</text>`;
  g+=`<circle cx="${x(s.now)}" cy="${y(s.spent)}" r="5" fill="var(--mark)" stroke="var(--solid)" stroke-width="2"/><text class="v" x="${x(s.now)+8}" y="${y(s.spent)+(s.live?20:4)}">${rs(s.spent)}</text><line id="hair" y1="${T}" y2="${H-B}" stroke="var(--ink)" visibility="hidden"/>`;
  el.innerHTML=`<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Running total for ${long(m)}: ${rs(s.spent)} by day ${s.now}, against a limit of ${rs(s.limit)}">${g}</svg><div id="tip" hidden></div>`;
  hover(el,{L,R,T,H,B,W,days,x},d=>(d<=s.now?`<br>${short(m)} ${rs(c[d])}`:s.live&&d<=s.n?`<br>At this pace ${rs(s.avg*d)}`:'')+(p&&pc[d]!==undefined?`<br>${short(p)} ${rs(pc[d])}`:''));
}
const ro=new ResizeObserver(()=>plot());

// Every tab turns deep-sea violet while the switch is on Everything.
function depth(){$('sample').hidden=!demo||!D;$('ocean').dataset.life=D&&S.view==='overview'?'1':'';document.documentElement.toggleAttribute('data-deep',!!D&&S.all);days?.repaint();water?.repaint()}
function draw(){
  if(!D)return gate();
  depth();
  $('gate').hidden=true;$('view').hidden=$('tabs').hidden=false;
  $('hero').hidden=S.view!=='overview';
  $('month').hidden=S.view==='owed'||S.view==='plan';
  if(!$('tabs').firstChild)$('tabs').innerHTML=TABS.map(([k,n,i])=>`<button data-go="${k}" title="${n}">${ic(i)}<span>${n}</span></button>`).join('')+`<button id="fold">${ic('menu')}<span>Close menu</span></button>`;
  for(const b of $('tabs').children)b.dataset.go===S.view?b.setAttribute('aria-current','page'):b.removeAttribute('aria-current');
  document.body.classList.add('in');fold();
  hero();ro.disconnect();$('view').innerHTML=V[S.view]()+foot();
  if(S.view==='spends')rows();
  if(S.view==='overview'){plot();ro.observe($('plot'))}
  frost($('view').querySelectorAll('.card'));
  // Only a new view, month or mode makes an entrance; opening a row or adding a to-do doesn't replay it.
  const now=[S.view,S.month,S.all,loadedAt,demo].join();if(now===shown)return;shown=now;
  const hot=S.view==='overview'?[...document.querySelectorAll('#hero>div')]:[];
  arrive([...hot,...$('view').querySelectorAll('.card')],'h1 b,.facts dd,.head .num,.big,.cat .num,.goal .num',$('dive').hidden?0:240);
}
let shown='';
// The side menu: open on wide screens, icons only on narrow ones, unless you chose.
const roomy=matchMedia('(min-width:1150px)');
const folded=()=>{let v='';try{v=localStorage.getItem('spend-side')||''}catch(e){}return v?v==='closed':!roomy.matches};
function fold(){const f=folded(),b=$('fold');document.body.classList.toggle('folded',f);if(!b)return;b.setAttribute('aria-expanded',!f);b.title=f?'Open menu':'Close menu';b.lastElementChild.textContent=b.title}
roomy.addEventListener('change',fold);
const foot=()=>`${D.noFixed?'<p class="notice">The fixed bills list on the Summary tab couldn\'t be read, so rent and other bills are counted in your limit. Run setup again in the Sheet to fix it.</p>':''}${D.unread?`<p class="notice">${D.unread} ${D.unread===1?'row':'rows'} in Transactions couldn't be read (missing date or amount), so ${D.unread===1?'it is':'they are'} left out.</p>`:''}<div class="foot"><span>${demo?'You are looking at sample numbers.':`Read from your Sheet at ${loadedAt}.`}</span>${demo?'':'<button class="link" id="refresh">Refresh</button>'}<button class="link" id="out">${demo?'Close the demo':'Sign out'}</button><a class="link" href="privacy.html">Privacy policy</a></div>`;

/* Sign-in screen */
const saved=()=>{try{return localStorage.getItem('spend-sheet')||''}catch(e){return''}};
let sheetId=saved(), busy='', err='', tip='', auto=false;
function gate(){
  document.body.classList.remove('in');shown='';
  depth();
  $('gate').hidden=false;for(const i of['hero','view','tabs','month'])$(i).hidden=true;
  const need=!sheetId,ready=!!CLIENT_ID;
  $('gate').innerHTML=`<h1>See what you can spend today</h1><p>${ready?'Sign in with Google and this page reads your spend tracker Sheet. It can only read, and your numbers stay between your browser and Google.':'Google sign-in is not set up yet. You can look around with sample numbers.'}</p>${err?`<p class="err" role="alert">${esc(err)}</p>`:''}${tip?`<p>${esc(tip)}</p>`:''}${ready&&need?'<label for="link">Link to your Sheet<input id="link" type="url" inputmode="url" autocomplete="off" placeholder="https://docs.google.com/spreadsheets/d/..."></label>':''}<div class="act">${ready?`<button class="go" id="in"${busy&&!auto?' disabled':''}>${busy||'Sign in with Google'}</button>`:''}<button id="demo">Try sample numbers</button>${ready&&!need?'<button id="change">Use another Sheet</button>':''}</div><p class="fine"><a href="privacy.html">Privacy policy</a></p>`;
}
function show(raw,today){
  D=build(raw,today);
  MONTHS=[...new Set(D.rows.map(r=>r.month).filter(m=>m<=today.slice(0,7)).concat(today.slice(0,7)))].sort();
  if(!MONTHS.includes(S.month))S.month=today.slice(0,7);
  $('month').innerHTML=[...MONTHS].reverse().map(m=>`<option value="${m}"${m===S.month?' selected':''}>${long(m)} ${m.slice(0,4)}</option>`).join('');
  err=busy='';route();
}
// byItself: no tap started this, so the browser may block Google's window. That is not an error, just one tap to go.
async function load(byItself=false){
  auto=byItself;tip='';
  try{
    if(!signedIn()){if(!window.google?.accounts)await loadGoogle();const p=signIn();busy='Waiting for Google';if(!D)gate();await p}
    auto=false;busy='Reading your Sheet';if(!D)gate();
    const raw=await read(sheetId);
    try{localStorage.setItem('spend-sheet',sheetId)}catch(e){}
    demo=false;loadedAt=new Date().toLocaleTimeString('en-IN',{hour:'numeric',minute:'2-digit'});show(raw,todayIso());
  }catch(e){
    busy='';auto=false;
    if(byItself&&(e.kind==='blocked'||e.kind==='denied')){if(e.kind==='blocked')tip='To skip this tap next time, allow pop-ups for this page in your browser.';if(!D)gate();return}
    err=e.kind?e.message:'Something went wrong while reading the Sheet.';if(!e.kind)console.error(e);
    if(e.kind==='sheet'){sheetId='';try{localStorage.removeItem('spend-sheet')}catch(x){}}
    D=null;gate();
  }
}
function start(){
  const el=$('link');
  if(el){sheetId=sheetIdFrom(el.value);if(!sheetId){const v=el.value;err='Paste the full link of your Sheet, from the address bar.';gate();$('link').value=v;$('link').focus();return}}
  err='';load();
}
function leave(){if(!demo)signOut();D=null;demo=false;err='';S.q=S.cat=S.open='';S.day=0;S.all=false;gate();scrollTo(0,0)}

function go(v){S.open='';if(location.hash.slice(1)===v){S.view=v;draw()}else location.hash=v;scrollTo(0,0)}
const route=()=>{const h=location.hash.slice(1);S.view=Object.hasOwn(V,h)?h:'overview';draw()};
addEventListener('hashchange',route);
document.addEventListener('click',e=>{
  const g=e.target.closest('g[data-slice]');if(g){S.q='';S.day=0;S.cat=g.dataset.slice;return go('spends')}
  const b=e.target.closest('button');if(!b)return;const d=b.dataset;
  if(b.id==='in')start();
  else if(b.id==='demo'){demoTodos=[{text:'Ask Asha for the ticket money',done:true},{text:'Recharge phone before the 28th'},{text:'Move savings on the 1st'}];demo=true;S.month='';show(sampleRaw(),DEMO_TODAY)}
  else if(b.id==='change'){sheetId='';err='';gate();$('link').focus()}
  else if(b.id==='fold'){try{localStorage.setItem('spend-side',folded()?'open':'closed')}catch(x){}fold()}
  else if(b.id==='sweepup'){retodo(todos.get().filter(t=>!t.done));$('newtodo').focus()}
  else if(d.drop){retodo(todos.get().filter((_,i)=>i!==+d.drop));$('newtodo').focus()}
  else if(b.id==='refresh')load();
  else if(b.id==='out')leave();
  else if(d.all!==undefined){const all=!!d.all;if(all!==S.all){S.all=all;S.open='';for(const x of $('switch').children)x.setAttribute('aria-pressed',x===b);dive($('dive'),all,draw,[$('hero'),$('view')])}}
  else if(d.go){S.q=S.cat='';S.day=0;go(d.go)}
  else if(d.day){S.q=S.cat='';S.day=+d.day;go('spends')}
  else if(d.cat){S.q='';S.day=0;S.cat=d.cat;go('spends')}
  else if(d.open){S.open=S.open===d.open?'':d.open;S.view==='spends'?rows():draw();document.querySelector(`[data-open="${d.open}"]`)?.focus({preventScroll:true})}
  else if(b.id==='clr'){S.day=0;draw()}
  else if(b.id==='theme'){const t=dark()?'light':'dark';document.documentElement.dataset.theme=t;try{localStorage.setItem('spend-theme',t)}catch(x){}icon()}
});
document.addEventListener('submit',e=>{e.preventDefault();if(e.target.id!=='addtodo')return;const v=$('newtodo').value.trim();if(!v)return;typed='';$('newtodo').value='';retodo([...todos.get(),{text:v,done:false}])});
// A slice and its line in the list light up together, whichever one you point at.
for(const ev of['pointerover','focusin'])document.addEventListener(ev,e=>{if(e.pointerType==='touch')return;const s=e.target.closest?.('[data-slice]'),box=document.querySelector('.pie');if(!box)return;box.classList.toggle('on',!!s);box.querySelectorAll('[data-slice]').forEach(x=>x.classList.toggle('lit',!!s&&x.dataset.slice===s.dataset.slice))});
document.addEventListener('input',e=>{if(e.target.id==='newtodo')typed=e.target.value;if(e.target.id==='q'){S.q=e.target.value;rows()}});
document.addEventListener('change',e=>{
  const n=e.target.dataset?.todo;if(n!==undefined){const a=todos.get(),was=a.every(t=>t.done);a[n].done=e.target.checked;todos.set(a);todoNote();if(!was&&a.every(t=>t.done))bubbles($('todos'))}
  if(e.target.id==='cat'){S.cat=e.target.value;rows()}if(e.target.id==='month'){S.month=e.target.value;S.day=0;S.open='';draw()}});
const mq=matchMedia('(prefers-color-scheme:dark)'),dark=()=>{const t=document.documentElement.dataset.theme;return t?t==='dark':mq.matches};
const look=()=>(document.documentElement.hasAttribute('data-deep')?'deep-':'')+(dark()?'night':'day');
const icon=()=>{$('theme').innerHTML=ic(dark()?'sun':'moon');days?.repaint();water?.repaint();$('theme').setAttribute('aria-label',`Switch to ${dark()?'light':'dark'} mode`)};
mq.addEventListener('change',icon);new MutationObserver(icon).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});
document.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.id==='link')start()});
// Reopening the page: carry on without a tap where possible. Phones always block the window, so there it waits for the tap.
const resume=()=>!!CLIENT_ID&&!!sheetId&&(signedIn()||knownUser()&&matchMedia('(hover:hover)').matches);
water=sea($('ocean'),look);
// A highlight on each pane of glass that follows the mouse.
if(matchMedia('(hover:hover)').matches)addEventListener('pointermove',e=>{const g=e.target.closest?.('.card,.pane');if(!g)return;const r=g.getBoundingClientRect();g.style.setProperty('--mx',e.clientX-r.left+'px');g.style.setProperty('--my',e.clientY-r.top+'px')},{passive:true});
icon();if(resume())load(!signedIn());else gate();
// Load Google's script early, so the sign-in window opens straight from the tap.
if(CLIENT_ID)loadGoogle().catch(e=>{if(D||busy)return;err=e.message;gate()});
