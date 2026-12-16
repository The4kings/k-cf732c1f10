/* Kharcha: screens, sheets and actions. */
"use strict";
const CATS=[
  ["food","Food & dining","utensils","#ff9a5a","#ff5f6d"],["groc","Groceries","shopping-basket","#7be495","#2fb67a"],
  ["transport","Transport","car","#5ac8fa","#3a7bfd"],["fuel","Fuel","fuel","#ffb347","#ff7b39"],
  ["shop","Shopping","shopping-bag","#ff7eb3","#d44a8a"],["bills","Bills & utilities","zap","#ffd54f","#f5a623"],
  ["rent","Rent & home","house","#a78bfa","#6d5bf0"],["mobile","Mobile & internet","smartphone","#64d2ff","#1e9bd7"],
  ["fun","Entertainment","clapperboard","#f472b6","#be4bdb"],["subs","Subscriptions","repeat","#c084fc","#7c3aed"],
  ["health","Health","heart-pulse","#ff8a8a","#e23b5a"],["edu","Education","graduation-cap","#60a5fa","#2563eb"],
  ["travel","Travel","plane","#2dd4bf","#0d9488"],["care","Personal care","sparkles","#f9a8d4","#ec4899"],
  ["gifts","Gifts","gift","#fb7185","#e11d48"],["family","Family","users","#fdba74","#ea580c"],
  ["coffee","Snacks & coffee","coffee","#d6a77a","#8b5a2b"],["fitness","Fitness","dumbbell","#a3e635","#65a30d"],
  ["pets","Pets","paw-print","#fdba74","#c2410c"],["emi","EMI & loans","landmark","#94a3b8","#475569"],
  ["card","Credit card bill","credit-card","#fca5a5","#dc2626"],["debtpay","Debt repayment","hand-coins","#fcd34d","#d97706"],
  ["invest","Savings & investing","trending-up","#3de7a0","#059669"],["cash","Cash withdrawal","banknote","#86efac","#16a34a"],
  ["other","Other","circle-dot","#a1a1aa","#52525b"],
  ["salary","Salary","briefcase","#3de7a0","#0ea5e9","inc"],["refund","Refund","rotate-ccw","#5ac8fa","#6366f1","inc"],
  ["gotback","Money returned","hand-heart","#a3e635","#16a34a","inc"],["otherin","Other income","wallet","#fde68a","#f59e0b","inc"],
].map(([id,name,icon,c1,c2,k])=>({id,name,icon,c1,c2,kind:k||"exp"}));
const CAT=Object.fromEntries(CATS.map(c=>[c.id,c]));
const cat=id=>CAT[id]||CAT.other;
const catIcon=(id,sm)=>{const c=cat(id);return `<div class="ci${sm?" sm":""}" style="background:linear-gradient(140deg,${c.c1},${c.c2});--g1:${c.c2}">${ic(c.icon)}</div>`};
const BUCKET_COLORS=["#3de7a0","#ffc24b","#5ac8fa","#a78bfa","#ff6b6b","#f472b6","#2dd4bf","#fdba74"];
const PLANS={
  debt:{name:"Debt-free plan",b:[["Needs",50,["rent","groc","bills","mobile","transport","fuel","health","edu","family","emi"]],["Debt payoff",20,["debtpay","card"]],["Wants",20,["food","shop","fun","subs","travel","care","gifts","coffee","fitness","pets","cash","other"]],["Savings",10,["invest"]]]},
  classic:{name:"50 / 30 / 20",b:[["Needs",50,["rent","groc","bills","mobile","transport","fuel","health","edu","family","emi","card","debtpay"]],["Wants",30,["food","shop","fun","subs","travel","care","gifts","coffee","fitness","pets","cash","other"]],["Savings",20,["invest"]]]},
};
const mkBuckets=k=>PLANS[k].b.map(([name,pct,cats],i)=>({id:uid(),name,pct,cats,color:BUCKET_COLORS[i]}));
const fresh=(name,salary)=>({v:1,settings:{name:name||"",salary:+salary||0,autoLock:3,lastBackup:0},txns:[],buckets:mkBuckets("debt"),debts:[],lent:[],recurring:[],learned:{},smsSeen:{}});
const S=()=>V.S;

/* ---------- derived ---------- */
const txIn=ym=>S().txns.filter(t=>ymOf(t.date)===ym);
const spentIn=ym=>sum(txIn(ym).filter(t=>t.type==="expense"),t=>t.amount);
const incomeIn=ym=>sum(txIn(ym).filter(t=>t.type==="income"),t=>t.amount);
const debtBal=d=>(+d.amount||0)+sum(d.entries.filter(e=>e.type==="add"),e=>e.amount)-sum(d.entries.filter(e=>e.type==="pay"),e=>e.amount);
const lentBal=l=>(+l.amount||0)+sum((l.more||[]),e=>e.amount)-sum(l.repay,e=>e.amount);
const openDebts=()=>S().debts.filter(d=>debtBal(d)>0.5);
const openLent=()=>S().lent.filter(l=>lentBal(l)>0.5);
const byCat=list=>{const m={};for(const t of list)m[t.cat]=(m[t.cat]||0)+t.amount;return Object.entries(m).sort((a,b)=>b[1]-a[1])};
const bucketOf=cid=>S().buckets.find(b=>b.cats.includes(cid));
function bucketSpend(ym){const ex=txIn(ym).filter(t=>t.type==="expense");const out=S().buckets.map(b=>({b,spent:sum(ex.filter(t=>b.cats.includes(t.cat)),t=>t.amount)}));const un=sum(ex.filter(t=>!bucketOf(t.cat)),t=>t.amount);return {out,un}}
const baseIncome=ym=>Math.max(S().settings.salary||0,incomeIn(ym));
function dueSoon(){
  const ym=thisYM(),d=new Date().getDate(),dim=daysInMonth(ym),list=[];
  for(const r of S().recurring)if(r.active!==false&&!(r.paid||{})[ym]){const day=Math.min(r.day,dim);list.push({kind:"bill",r,day,inDays:day-d})}
  for(const x of openDebts())if(x.dueDay){const day=Math.min(x.dueDay,dim);const paid=x.entries.some(e=>e.type==="pay"&&ymOf(e.date)===ym);if(!paid)list.push({kind:"debt",x,day,inDays:day-d})}
  return list.sort((a,b)=>a.day-b.day);
}

/* ---------- donut ---------- */
function donut(parts,center,sub){
  const r=60,C=2*Math.PI*r,tot=sum(parts,p=>p.v)||1;let off=0;
  const segs=parts.filter(p=>p.v>0).map(p=>{const len=Math.max(0,p.v/tot*C-(parts.length>1?3:0));const s=`<circle r="${r}" cx="75" cy="75" stroke="${p.c}" data-d="${len.toFixed(1)} ${C.toFixed(1)}" stroke-dasharray="0 ${C.toFixed(1)}" stroke-dashoffset="${(-off).toFixed(1)}"/>`;off+=p.v/tot*C;return s}).join("");
  return `<div class="donut"><svg viewBox="0 0 150 150"><circle r="${r}" cx="75" cy="75" stroke="rgba(255,255,255,.06)"/>${segs}</svg><div class="c"><div><b class="num">${esc(center)}</b><span>${esc(sub)}</span></div></div></div>`;
}
function animate(root){
  requestAnimationFrame(()=>requestAnimationFrame(()=>{
    $$(".donut circle[data-d]",root).forEach(c=>c.setAttribute("stroke-dasharray",c.dataset.d));
    $$("[data-w]",root).forEach(el=>el.style.width=el.dataset.w+"%");
    $$("[data-h]",root).forEach(el=>el.style.height=el.dataset.h+"%");
    $$("[data-count]",root).forEach(el=>countUp(el,+el.dataset.count));
  }));
}
function countUp(el,to){
  if(matchMedia("(prefers-reduced-motion: reduce)").matches){el.textContent=nf0.format(Math.round(to));return}
  const t0=performance.now(),dur=900;const f=t=>{const k=Math.min(1,(t-t0)/dur);const e=1-Math.pow(1-k,4);el.textContent=nf0.format(Math.round(to*e));if(k<1)requestAnimationFrame(f)};requestAnimationFrame(f);
}
const ringSvg=(pct,color)=>{const r=22,C=2*Math.PI*r;return `<div class="ring"><svg viewBox="0 0 52 52"><circle r="${r}" cx="26" cy="26" stroke="rgba(255,255,255,.08)"/><circle r="${r}" cx="26" cy="26" stroke="${color}" stroke-dasharray="${(clamp(pct,0,100)/100*C).toFixed(1)} ${C.toFixed(1)}"/></svg><b>${Math.round(pct)}%</b></div>`};

/* ---------- views ---------- */
const UI={tab:"home",month:thisYM(),filter:"all",q:"",debtSeg:"owe"};
function txItem(t){
  const c=cat(t.cat);const sign=t.type==="income"?"+":"−";
  return `<div class="item" data-act="editTx" data-id="${esc(t.id)}">${catIcon(t.cat)}<div class="t"><b>${esc(t.merchant||t.note||c.name)}</b><span>${esc(c.name)}${t.method?" · "+esc(t.method):""}${t.note&&t.merchant?" · "+esc(t.note):""}</span></div><div class="a ${t.type==="income"?"pos":""}">${sign}${moneyAbs(t.amount)}</div></div>`;
}
function renderHome(){
  const s=S(),ym=thisYM(),spent=spentIn(ym),base=baseIncome(ym),left=base-spent;
  const dim=daysInMonth(ym),dleft=dim-new Date().getDate()+1,perDay=left>0?left/dleft:0;
  const pct=base?spent/base*100:0;
  const debt=sum(openDebts(),debtBal),lentOut=sum(openLent(),lentBal);
  const cats=byCat(txIn(ym).filter(t=>t.type==="expense"));
  const top=cats.slice(0,5),rest=sum(cats.slice(5),x=>x[1]);
  const parts=top.map(([id,v])=>({v,c:cat(id).c1,n:cat(id).name})).concat(rest?[{v:rest,c:"#52525b",n:"Everything else"}]:[]);
  const due=dueSoon().filter(x=>x.inDays<=7).slice(0,4);
  const recent=[...s.txns].sort((a,b)=>b.date.localeCompare(a.date)||b.created-a.created).slice(0,6);
  const needBackup=s.txns.length+s.debts.length>3&&Date.now()-(s.settings.lastBackup||0)>7*864e5;
  const prev=spentIn(ymShift(ym,-1)),dayNow=new Date().getDate(),prevSame=sum(txIn(ymShift(ym,-1)).filter(t=>t.type==="expense"&&+t.date.slice(8)<=dayNow),t=>t.amount);
  const h=new Date().getHours(),greet=h<12?"Good morning":h<17?"Good afternoon":"Good evening";
  return `<div class="top"><div><div class="sub">${esc(greet)}${s.settings.name?", "+esc(s.settings.name):""}</div><h1>${esc(ymLabel(ym))}</h1></div><button class="iconbtn" data-act="lockNow" aria-label="Lock app">${ic("lock")}</button></div>
  <div class="stagger">
  ${needBackup?`<div class="banner">${ic("database-backup")}<div>It's been a while since your last backup.</div><button class="btnsm" data-act="backup">Back up</button></div>`:""}
  <div class="card hero tap" data-act="go" data-tab="plan">
    <div class="lbl">Left to spend this month</div>
    <div class="big num ${left<0?"neg":""}"><span class="cur">${left<0?"−":""}₹</span><span data-count="${Math.abs(left)}">0</span></div>
    <div class="muted" style="font-size:13.5px">${base?`Spent ${money(spent)} of ${money(base)}`:`Spent ${money(spent)}. Add your salary to see what's left.`}</div>
    <div class="bar ${pct>100?"over":""}"><i data-w="${clamp(pct,0,100).toFixed(1)}"></i></div>
    <div class="row" style="font-size:13px"><span class="muted">${left>0?`About ${money(perDay,0)} a day for ${dleft} days`:base?"Over budget this month":"No salary set yet"}</span>${prevSame?`<span class="pill">${spent>prevSame?ic("arrow-up-right"):ic("arrow-down-left")}${Math.abs(Math.round((spent-prevSame)/prevSame*100))}% vs last month</span>`:""}</div>
  </div>
  <div class="split">
    <div class="card stat tap" data-act="go" data-tab="debts" data-seg="owe"><div class="k">${ic("landmark")} I owe</div><div class="v num neg">${money(debt,0)}</div><div class="s">${openDebts().length} open</div></div>
    <div class="card stat tap" data-act="go" data-tab="debts" data-seg="lent"><div class="k">${ic("hand-coins")} Owed to me</div><div class="v num pos">${money(lentOut,0)}</div><div class="s">${openLent().length} people</div></div>
  </div>
  <div class="card"><h3>Where it went <small>${esc(ymLabel(ym))}</small></h3>
    ${cats.length?`<div class="donutwrap">${donut(parts,money(spent,0),"spent")}<div class="legend">${parts.map(p=>`<div><i style="background:${p.c}"></i><span>${esc(p.n)}</span><b>${Math.round(p.v/(spent||1)*100)}%</b></div>`).join("")}</div></div>`
    :`<div class="empty">${ic("chart-pie")}<div>No spending yet this month.</div></div>`}
  </div>
  ${due.length?`<div class="card"><h3>Due soon <small>next 7 days</small></h3><div class="list">${due.map(x=>x.kind==="bill"?`<div class="item" data-act="payBill" data-id="${esc(x.r.id)}">${catIcon(x.r.cat,1)}<div class="t"><b>${esc(x.r.name)}</b><span>${x.inDays<0?`${-x.inDays} days late`:x.inDays===0?"Due today":`In ${x.inDays} days`} · tap when paid</span></div><div class="a">${money(x.r.amount)}</div></div>`:`<div class="item" data-act="debt" data-id="${esc(x.x.id)}">${catIcon(x.x.kind==="card"?"card":"debtpay",1)}<div class="t"><b>${esc(x.x.name)}</b><span>${x.inDays<0?`${-x.inDays} days late`:x.inDays===0?"Due today":`In ${x.inDays} days`}</span></div><div class="a">${x.x.minPay?money(x.x.minPay):""}</div></div>`).join("")}</div></div>`:""}
  <div class="card"><h3>Recent <small><button data-act="go" data-tab="activity" class="muted">See all</button></small></h3>
  ${recent.length?`<div class="list">${recent.map(txItem).join("")}</div>`:`<div class="empty">${ic("inbox")}<div>Nothing here yet. Tap + to add your first spend, or import bank texts from More.</div></div>`}</div>
  </div>`;
}
function renderActivity(){
  const ym=UI.month,q=UI.q.trim().toLowerCase();
  let list=txIn(ym);
  if(UI.filter==="income")list=list.filter(t=>t.type==="income");else if(UI.filter!=="all")list=list.filter(t=>t.cat===UI.filter);
  if(q)list=list.filter(t=>(t.merchant+" "+t.note+" "+cat(t.cat).name+" "+t.amount).toLowerCase().includes(q));
  list.sort((a,b)=>b.date.localeCompare(a.date)||b.created-a.created);
  const months=[...Array(6)].map((_,i)=>ymShift(ym,i-5)),vals=months.map(spentIn),mx=Math.max(...vals,1);
  const used=[...new Set(txIn(ym).filter(t=>t.type==="expense").map(t=>t.cat))];
  const groups={};for(const t of list)(groups[t.date]=groups[t.date]||[]).push(t);
  return `<div class="top"><div><div class="sub">Activity</div><h1>Spending</h1></div><div class="month"><button class="iconbtn" data-act="month" data-k="-1" aria-label="Previous month">${ic("chevron-left")}</button><b>${esc(ymLabel(ym))}</b><button class="iconbtn" data-act="month" data-k="1" aria-label="Next month">${ic("chevron-right")}</button></div></div>
  <div class="card"><h3>Last 6 months <small>${money(spentIn(ym),0)} spent · ${money(incomeIn(ym),0)} in</small></h3>
  <div class="cols">${months.map((m,i)=>`<div class="${m===ym?"cur":""}"><span class="num" style="color:var(--ink2)">${vals[i]?nf0.format(Math.round(vals[i]/1000))+"k":""}</span><i data-h="${(vals[i]/mx*100).toFixed(1)}"></i><span>${MON[+m.slice(5)-1]}</span></div>`).join("")}</div></div>
  <label class="search">${ic("search")}<input id="q" type="search" placeholder="Search shop, note or amount" value="${esc(UI.q)}" autocomplete="off"></label>
  <div class="chips"><button class="chip ${UI.filter==="all"?"on":""}" data-act="filter" data-k="all">All</button><button class="chip ${UI.filter==="income"?"on":""}" data-act="filter" data-k="income">Income</button>${used.map(id=>`<button class="chip ${UI.filter===id?"on":""}" data-act="filter" data-k="${id}">${esc(cat(id).name)}</button>`).join("")}</div>
  <div id="txlist">${Object.keys(groups).length?Object.entries(groups).map(([d,ts])=>`<div class="day"><span>${esc(dayLabel(d))}</span><span>${money(sum(ts.filter(t=>t.type==="expense"),t=>t.amount),0)}</span></div><div class="list stagger">${ts.map(txItem).join("")}</div>`).join(""):`<div class="empty">${ic("search")}<div>Nothing matches.</div></div>`}</div>`;
}
function renderPlan(){
  const s=S(),ym=thisYM(),sal=s.settings.salary||0,{out,un}=bucketSpend(ym);
  const tot=sum(s.buckets,b=>b.pct),free=100-tot;
  const parts=s.buckets.map(b=>({v:b.pct,c:b.color})).concat(free>0?[{v:free,c:"#2a2a30"}]:[]);
  return `<div class="top"><div><div class="sub">Salary plan</div><h1>Budget</h1></div><button class="iconbtn" data-act="editPlan" aria-label="Edit plan">${ic("pencil")}</button></div>
  <div class="stagger">
  <div class="card tap" data-act="salary"><div class="row"><div><div class="muted" style="font-size:13px">Monthly salary</div><div class="num" style="font-size:30px;font-weight:600;margin-top:4px">${sal?money(sal):"Tap to add"}</div></div><div class="pill">${ic("briefcase")} Edit</div></div></div>
  <div class="card"><h3>How your salary is split</h3>
  <div class="donutwrap">${donut(parts,tot+"%","planned")}<div class="legend">${s.buckets.map(b=>`<div><i style="background:${b.color}"></i><span>${esc(b.name)}</span><b>${b.pct}%</b></div>`).join("")}${free>0?`<div><i style="background:#2a2a30"></i><span>Not planned</span><b>${free}%</b></div>`:""}</div></div>
  ${tot>100?`<div class="note warnbox">Your plan adds up to ${tot}%. Bring it down to 100% in Edit.</div>`:""}</div>
  <div class="card"><h3>This month <small>${esc(ymLabel(ym))}</small></h3>
  ${out.map(({b,spent})=>{const alloc=sal*b.pct/100;const p=alloc?spent/alloc*100:0;const isSave=b.cats.includes("invest")&&b.cats.length<=2;
    return `<div class="bk" data-act="bucketTx" data-id="${esc(b.id)}"><div class="row"><b><span style="display:inline-block;width:9px;height:9px;border-radius:3px;background:${b.color};margin-right:8px"></span>${esc(b.name)}</b><span class="num">${money(spent,0)} <span class="dim">/ ${money(alloc,0)}</span></span></div>
    <div class="bar ${!isSave&&p>100?"over":""}"><i data-w="${clamp(p,0,100).toFixed(1)}" style="background:${!isSave&&p>100?"":b.color}"></i></div>
    <div class="meta"><span>${b.pct}% of salary</span><span class="${!isSave&&p>100?"neg":""}">${alloc?(isSave?(spent>=alloc?"Goal reached":`${money(alloc-spent,0)} to go`):(spent>alloc?`${money(spent-alloc,0)} over`:`${money(alloc-spent,0)} left`)):""}</span></div></div>`}).join("")}
  ${un?`<div class="bk"><div class="row"><b>Not in any part of the plan</b><span class="num">${money(un,0)}</span></div><div class="meta"><span>Add these categories to a part in Edit</span></div></div>`:""}
  ${!sal?`<div class="note">Add your monthly salary above to see how much each part gets.</div>`:""}</div>
  </div>`;
}
function renderDebts(){
  const owe=UI.debtSeg==="owe";
  const ds=owe?[...S().debts].sort((a,b)=>(debtBal(b)>0.5)-(debtBal(a)>0.5)||debtBal(b)-debtBal(a)):[...S().lent].sort((a,b)=>(lentBal(b)>0.5)-(lentBal(a)>0.5)||lentBal(b)-lentBal(a));
  const total=owe?sum(openDebts(),debtBal):sum(openLent(),lentBal);
  const orig=owe?sum(S().debts,d=>(+d.amount||0)+sum(d.entries.filter(e=>e.type==="add"),e=>e.amount)):sum(S().lent,l=>(+l.amount||0)+sum(l.more||[],e=>e.amount));
  const paidPct=orig?(orig-total)/orig*100:0;
  return `<div class="top"><div><div class="sub">${owe?"Money I owe":"Money others owe me"}</div><h1>${owe?"Debts":"Lent out"}</h1></div><button class="iconbtn" data-act="${owe?"addDebt":"addLent"}" aria-label="Add">${ic("plus")}</button></div>
  <div class="seg" data-seg="debts"><span class="knob"></span><button class="${owe?"on":""}" data-act="debtSeg" data-k="owe">I owe</button><button class="${!owe?"on":""}" data-act="debtSeg" data-k="lent">Owed to me</button></div>
  <div class="stagger">
  <div class="card hero" style="${owe?"background:radial-gradient(120% 90% at 0% 0%,rgba(255,107,107,.16),transparent 60%),var(--s1)":""}">
    <div class="lbl">${owe?"Total still to pay":"Total still to get back"}</div>
    <div class="big num ${owe?"neg":"pos"}"><span class="cur">₹</span><span data-count="${total}">0</span></div>
    <div class="bar"><i data-w="${clamp(paidPct,0,100).toFixed(1)}" style="${owe?"background:linear-gradient(90deg,#ffc24b,#3de7a0)":""}"></i></div>
    <div class="row" style="font-size:13px"><span class="muted">${Math.round(paidPct)}% ${owe?"paid off":"returned"} so far</span>${owe&&openDebts().length?`<button class="btnsm" data-act="planner">${"Payoff plan"}</button>`:""}</div>
  </div>
  <div class="card">${ds.length?`<div class="list">${ds.map(d=>{const bal=owe?debtBal(d):lentBal(d);const o=owe?(+d.amount||0)+sum(d.entries.filter(e=>e.type==="add"),e=>e.amount):(+d.amount||0)+sum(d.more||[],e=>e.amount);const p=o?(o-bal)/o*100:0;
    return `<div class="item" data-act="${owe?"debt":"lent"}" data-id="${esc(d.id)}">${ringSvg(p,bal<=0.5?"#3de7a0":owe?"#ffc24b":"#5ac8fa")}<div class="t"><b>${esc(d.name)}</b><span>${owe?esc(KINDS[d.kind]||"Debt")+(d.rate?` · ${d.rate}% a year`:"")+(d.dueDay?` · due on ${d.dueDay}`:""):(d.due?"Expected "+esc(dayLabel(d.due)):"Given "+esc(dayLabel(d.date)))}${d.note?" · "+esc(d.note):""}</span></div><div class="a ${bal<=0.5?"pos":""}">${bal<=0.5?"Settled":money(bal,0)}<small>${bal>0.5?"of "+money(o,0):""}</small></div></div>`}).join("")}</div>`
  :`<div class="empty">${ic(owe?"landmark":"hand-coins")}<div>${owe?"No debts added. Tap + to add who you owe, how much, and the interest.":"Nobody owes you money. Tap + when you lend someone money."}</div></div>`}</div></div>`;
}
const KINDS={person:"Friend or family",card:"Credit card",loan:"Loan",bnpl:"Pay later",other:"Other"};
function renderMore(){
  const rows=[
    ["sms","clipboard-paste","Import bank texts","Paste SMS or load the Shortcut file"],
    ["askClaude","sparkles","Ask Claude about my money","Send your data to the Claude app"],
    ["pdf","file-text","Export PDF report","Share with anyone"],
    ["recurring","repeat","Recurring bills","Rent, EMIs, subscriptions"],
    ["backup","database-backup","Backup & restore","Encrypted file you keep"],
    ["security","shield-check","Security","PIN, Face ID, auto-lock"],
    ["shortcutHelp","bot","Auto-log bank texts","Set up the iPhone Shortcut"],
    ["profile","settings","Profile","Name and salary"],
    ["about","circle-help","How your data is kept","Privacy and limits"],
  ];
  return `<div class="top"><div><div class="sub">Tools</div><h1>More</h1></div></div>
  <div class="card menu stagger">${rows.map(([a,i,t,s],k)=>`<button data-act="${a}">${catIconRaw(i,k)}<div class="t"><b>${esc(t)}</b><span>${esc(s)}</span></div>${ic("chevron-right")}</button>`).join("")}</div>
  <div class="card menu"><button data-act="eraseAll">${`<div class="ci sm" style="background:rgba(255,107,107,.15);color:var(--coral)">${ic("trash-2")}</div>`}<div class="t"><b class="neg">Erase everything</b><span>Deletes all data on this phone</span></div></button></div>
  <div class="dim" style="text-align:center;font-size:12px;margin-top:10px">Kharcha · all data stays on this phone, encrypted</div>`;
}
const GR=[["#3de7a0","#0ea5e9"],["#f472b6","#a855f7"],["#ffb347","#ff5f6d"],["#64d2ff","#3a7bfd"],["#a3e635","#16a34a"],["#fcd34d","#d97706"],["#2dd4bf","#0d9488"],["#94a3b8","#475569"],["#c084fc","#6d5bf0"]];
const catIconRaw=(i,k)=>{const g=GR[k%GR.length];return `<div class="ci sm" style="background:linear-gradient(140deg,${g[0]},${g[1]});--g1:${g[1]}">${ic(i)}</div>`};

const VIEWS={home:renderHome,activity:renderActivity,plan:renderPlan,debts:renderDebts,more:renderMore};
function render(tab=UI.tab,keepScroll){
  if(!V.S)return;
  const el=$("#v-"+tab);const y=el.scrollTop;
  el.innerHTML=VIEWS[tab]();
  if(keepScroll)el.scrollTop=y;
  $$(".seg",el).forEach(placeKnob);
  animate(el);
  if(tab==="activity"){const q=$("#q",el);q&&q.addEventListener("input",()=>{UI.q=q.value;const l=$("#txlist",el);const tmp=document.createElement("div");tmp.innerHTML=renderActivity();l.replaceWith($("#txlist",tmp))})}
}
function go(tab){
  if(tab===UI.tab){render(tab);$("#v-"+tab).scrollTo({top:0,behavior:"smooth"});return}
  UI.tab=tab;
  $$("#nav [data-tab]").forEach(b=>b.classList.toggle("on",b.dataset.tab===tab));
  render(tab);
  $$(".view").forEach(v=>v.classList.toggle("on",v.id==="v-"+tab));
}
const refresh=()=>{render(UI.tab,true)};
function placeKnob(seg){const on=$("button.on",seg),k=$(".knob",seg);if(!on||!k)return;k.style.left=on.offsetLeft+"px";k.style.width=on.offsetWidth+"px"}

/* ---------- sheets ---------- */
const sheets=[];
function sheet(title,body,mount){
  const el=document.createElement("div");el.className="sheet";el.setAttribute("role","dialog");el.setAttribute("aria-modal","true");
  el.innerHTML=`<div class="grab"><i></i></div><div class="hd"><h2>${esc(title)}</h2><button class="iconbtn" data-close aria-label="Close">${ic("x")}</button></div><div class="bd">${body}</div>`;
  document.body.appendChild(el);sheets.push(el);
  $("#scrim").classList.add("on");
  sheets.slice(0,-1).forEach(s=>s.style.transform="translateY(105%)");
  requestAnimationFrame(()=>requestAnimationFrame(()=>el.classList.add("on")));
  el.addEventListener("click",e=>{if(e.target.closest("[data-close]"))closeSheet()});
  dragToClose(el);
  $$(".seg",el).forEach(s=>setTimeout(()=>placeKnob(s),30));
  mount&&mount(el);
  return el;
}
function closeSheet(all){
  const el=sheets.pop();if(!el)return;
  el.classList.remove("on");el.style.transform="";setTimeout(()=>el.remove(),500);
  if(all){while(sheets.length){const s=sheets.pop();s.remove()}}
  const prev=sheets[sheets.length-1];
  if(prev){prev.style.transform="";if(prev._refresh)prev._refresh()}else $("#scrim").classList.remove("on");
}
function closeAll(){while(sheets.length)closeSheet()}
function dragToClose(el){
  let y0=null,dy=0;const zones=[$(".grab",el),$(".hd",el)];
  const down=e=>{if(e.target.closest("button"))return;y0=e.clientY;dy=0;el.classList.add("drag");el.setPointerCapture&&el.setPointerCapture(e.pointerId)};
  const move=e=>{if(y0===null)return;dy=Math.max(0,e.clientY-y0);el.style.transform=`translateY(${dy}px)`};
  const up=()=>{if(y0===null)return;y0=null;el.classList.remove("drag");if(dy>110)closeSheet();else el.style.transform="";};
  zones.forEach(z=>z.addEventListener("pointerdown",down));el.addEventListener("pointermove",move);el.addEventListener("pointerup",up);el.addEventListener("pointercancel",up);
}
const seg=(name,opts,val)=>`<div class="seg" data-name="${name}"><span class="knob"></span>${opts.map(([k,l])=>`<button type="button" class="${k===val?"on":""}" data-v="${k}">${esc(l)}</button>`).join("")}</div>`;
function bindSeg(root,cb){$$(".seg[data-name]",root).forEach(s=>s.addEventListener("click",e=>{const b=e.target.closest("button[data-v]");if(!b)return;$$("button",s).forEach(x=>x.classList.toggle("on",x===b));placeKnob(s);cb&&cb(s.dataset.name,b.dataset.v)}))}
const segVal=(root,name)=>{const b=$(`.seg[data-name="${name}"] button.on`,root);return b&&b.dataset.v};
const num=v=>{const n=parseFloat(String(v||"").replace(/[,₹\s]/g,""));return isFinite(n)?n:0};
function confirmSheet(title,text,okLabel,danger,cb){
  sheet(title,`<p class="muted" style="margin-top:0">${esc(text)}</p><div class="btns"><button class="btn ghost" data-close>Cancel</button><button class="btn ${danger?"danger":""}" id="ok">${esc(okLabel)}</button></div>`,el=>{$("#ok",el).onclick=()=>{closeSheet();cb()}});
}

/* ---------- add / edit transaction ---------- */
function txSheet(t,preset){
  const isNew=!t;t=t||{id:uid(),type:"expense",amount:"",cat:"food",date:today(),merchant:"",note:"",method:"UPI",created:Date.now(),...(preset||{})};
  const grid=type=>CATS.filter(c=>type==="income"?c.kind==="inc":c.kind!=="inc").map(c=>`<button type="button" data-c="${c.id}" class="${c.id===t.cat?"on":""}">${catIcon(c.id)}<span>${esc(c.name)}</span></button>`).join("");
  sheet(isNew?"Add":"Edit",`
    ${seg("type",[["expense","Spent"],["income","Received"]],t.type)}
    <div class="amount"><span>₹</span><input id="amt" inputmode="decimal" placeholder="0" value="${t.amount?esc(t.amount):""}" aria-label="Amount"></div>
    <div class="catgrid" id="cg">${grid(t.type)}</div>
    <div class="grid2"><label class="field"><span>Date</span><input class="input" id="dt" type="date" value="${esc(t.date)}"></label>
    <label class="field"><span>Paid by</span><select class="input" id="mt">${["UPI","Card","Cash","Bank"].map(m=>`<option ${m===t.method?"selected":""}>${m}</option>`).join("")}</select></label></div>
    <label class="field"><span>Shop or person</span><input class="input" id="mc" value="${esc(t.merchant)}" placeholder="Swiggy, landlord, Ramesh…" autocomplete="off"></label>
    <label class="field"><span>Note</span><input class="input" id="nt" value="${esc(t.note)}" placeholder="Optional" autocomplete="off"></label>
    <button class="btn grad" id="save">${ic("check")} Save</button>
    ${!isNew?`<button class="btn danger" id="del" style="margin-top:10px">${ic("trash-2")} Delete</button>`:""}`,el=>{
    let c=t.cat;
    bindSeg(el,(n,v)=>{if(n==="type"){c=v==="income"?"salary":"food";$("#cg",el).innerHTML=grid(v);$(`[data-c="${c}"]`,el).classList.add("on");$$("#cg button",el).forEach(b=>b.classList.toggle("on",b.dataset.c===c))}});
    $("#cg",el).addEventListener("click",e=>{const b=e.target.closest("[data-c]");if(!b)return;c=b.dataset.c;$$("#cg button",el).forEach(x=>x.classList.toggle("on",x===b))});
    $("#mc",el).addEventListener("change",()=>{if(!isNew)return;const g=guessCategory($("#mc",el).value,segVal(el,"type"),S().learned);if(g&&g!=="other"&&g!=="otherin"){c=g;$$("#cg button",el).forEach(x=>x.classList.toggle("on",x.dataset.c===c))}});
    if(isNew)setTimeout(()=>$("#amt",el).focus(),450);
    $("#save",el).onclick=()=>{
      const a=num($("#amt",el).value);if(!(a>0)){$("#amt",el).focus();toast("Type an amount first","triangle-alert");return}
      Object.assign(t,{type:segVal(el,"type"),amount:a,cat:c,date:$("#dt",el).value||today(),method:$("#mt",el).value,merchant:$("#mc",el).value.trim().slice(0,60),note:$("#nt",el).value.trim().slice(0,120)});
      if(t.merchant){const k=merchantKey(t.merchant);if(k)S().learned[k]=t.cat}
      if(isNew)S().txns.push(t);
      persist();closeSheet();refresh();toast(isNew?"Saved":"Updated");
    };
    const d=$("#del",el);d&&(d.onclick=()=>{S().txns=S().txns.filter(x=>x.id!==t.id);unlinkTx(t.id);persist();closeSheet();refresh();toast("Deleted","trash-2")});
  });
}
function unlinkTx(id){for(const d of S().debts)for(const e of d.entries)if(e.tx===id)e.tx=null;for(const r of S().recurring)for(const k in r.paid||{})if(r.paid[k]===id)delete r.paid[k]}

/* ---------- debts ---------- */
function debtForm(d){
  const isNew=!d;d=d||{id:uid(),name:"",kind:"person",amount:"",rate:"",minPay:"",dueDay:"",note:"",entries:[],created:Date.now(),date:today()};
  sheet(isNew?"Add a debt":"Edit debt",`
    <label class="field"><span>Who do you owe?</span><input class="input" id="n" value="${esc(d.name)}" placeholder="Name of person, card or bank" autocomplete="off"></label>
    <label class="field"><span>Type</span><select class="input" id="k">${Object.entries(KINDS).map(([k,l])=>`<option value="${k}" ${k===d.kind?"selected":""}>${l}</option>`).join("")}</select></label>
    <div class="grid2"><label class="field"><span>Amount owed now (₹)</span><input class="input" id="a" inputmode="decimal" value="${esc(d.amount)}"></label>
    <label class="field"><span>Interest (% a year)</span><input class="input" id="r" inputmode="decimal" value="${esc(d.rate)}" placeholder="0 if none"></label></div>
    <div class="grid2"><label class="field"><span>Monthly payment / EMI (₹)</span><input class="input" id="m" inputmode="decimal" value="${esc(d.minPay)}" placeholder="Optional"></label>
    <label class="field"><span>Due day of month</span><input class="input" id="dd" inputmode="numeric" value="${esc(d.dueDay)}" placeholder="1 to 31"></label></div>
    <label class="field"><span>Started on</span><input class="input" id="dt" type="date" value="${esc(d.date||today())}"></label>
    <label class="field"><span>Notes</span><textarea class="input" id="no" placeholder="Phone, account, what it was for…">${esc(d.note)}</textarea></label>
    <button class="btn grad" id="save">${ic("check")} Save</button>
    ${!isNew?`<button class="btn danger" id="del" style="margin-top:10px">${ic("trash-2")} Delete debt</button>`:""}`,el=>{
    $("#save",el).onclick=()=>{
      const n=$("#n",el).value.trim(),a=num($("#a",el).value);
      if(!n){toast("Add a name","triangle-alert");return}if(!(a>0)&&isNew){toast("Add the amount","triangle-alert");return}
      Object.assign(d,{name:n.slice(0,60),kind:$("#k",el).value,amount:a,rate:clamp(num($("#r",el).value),0,200),minPay:num($("#m",el).value),dueDay:clamp(Math.round(num($("#dd",el).value)),0,31)||"",date:$("#dt",el).value||today(),note:$("#no",el).value.trim().slice(0,500)});
      if(isNew)S().debts.push(d);persist();closeSheet();refresh();toast("Saved");
    };
    const x=$("#del",el);x&&(x.onclick=()=>confirmSheet("Delete this debt?",`${d.name} and its payment history will be removed. Spending entries made from payments stay.`,"Delete",1,()=>{S().debts=S().debts.filter(y=>y.id!==d.id);persist();closeAll();refresh();toast("Deleted","trash-2")}));
  });
}
function debtDetail(id){
  const d=S().debts.find(x=>x.id===id);if(!d)return;
  const body=()=>{const bal=debtBal(d);const ents=[...d.entries].sort((a,b)=>b.date.localeCompare(a.date));
    const monthlyInt=bal*(+d.rate||0)/1200;
    return `<div class="card hero" style="background:radial-gradient(120% 90% at 0% 0%,rgba(255,194,75,.16),transparent 60%),var(--s1)"><div class="lbl">Still to pay ${esc(d.name)}</div><div class="big num">${money(bal,0)}</div>
    <div class="muted" style="font-size:13px">${esc(KINDS[d.kind]||"")}${d.rate?` · ${d.rate}% a year, about ${money(monthlyInt,0)} interest a month`:""}${d.minPay?` · ${money(d.minPay,0)} a month`:""}${d.dueDay?` · due on ${d.dueDay}`:""}</div></div>
    ${d.note?`<div class="note">${esc(d.note)}</div>`:""}
    <div class="btns"><button class="btn grad" id="pay">${ic("check")} Paid some</button><button class="btn ghost" id="more">${ic("plus")} Borrowed more</button></div>
    <h3 style="margin:22px 2px 6px">History</h3>
    <div class="list">${ents.map(e=>`<div class="item" data-e="${esc(e.id)}">${catIcon(e.type==="pay"?"debtpay":"other",1)}<div class="t"><b>${e.type==="pay"?"Paid":"Borrowed more"}</b><span>${esc(dayLabel(e.date))}${e.note?" · "+esc(e.note):""}</span></div><div class="a ${e.type==="pay"?"pos":"neg"}">${e.type==="pay"?"−":"+"}${money(e.amount)}</div></div>`).join("")}
    <div class="item">${catIcon("other",1)}<div class="t"><b>Started</b><span>${esc(dayLabel(d.date||today()))}</span></div><div class="a">${money(d.amount)}</div></div></div>
    <button class="btn ghost" id="edit" style="margin-top:16px">${ic("pencil")} Edit details</button>`};
  const el=sheet(d.name,body(),mount);
  function mount(el){
    $("#pay",el).onclick=()=>entrySheet(d,"pay");$("#more",el).onclick=()=>entrySheet(d,"add");$("#edit",el).onclick=()=>debtForm(d);
    $$("[data-e]",el).forEach(r=>r.onclick=()=>{const e=d.entries.find(x=>x.id===r.dataset.e);confirmSheet("Remove this entry?",`${e.type==="pay"?"Payment":"Extra borrowing"} of ${money(e.amount)} on ${dayLabel(e.date)}.${e.tx?" Its spending entry will be removed too.":""}`,"Remove",1,()=>{d.entries=d.entries.filter(x=>x!==e);if(e.tx)S().txns=S().txns.filter(t=>t.id!==e.tx);persist();refresh();el._refresh()})});
  }
  el._refresh=()=>{$(".bd",el).innerHTML=body();mount(el)};
}
function entrySheet(d,type){
  sheet(type==="pay"?`Pay ${d.name}`:`Borrowed more from ${d.name}`,`
    <div class="amount"><span>₹</span><input id="amt" inputmode="decimal" placeholder="0" value="${type==="pay"&&d.minPay?esc(Math.min(d.minPay,debtBal(d))):""}"></div>
    <label class="field"><span>Date</span><input class="input" id="dt" type="date" value="${today()}"></label>
    <label class="field"><span>Note</span><input class="input" id="nt" placeholder="Optional" autocomplete="off"></label>
    ${type==="pay"?`<div class="toggle"><div><b style="font-weight:550">Also add to spending</b><div class="dim" style="font-size:12.5px">Counts in your Debt payoff budget</div></div><button class="sw on" id="sw" aria-label="Also add to spending"></button></div>`:""}
    <button class="btn grad" id="save">${ic("check")} Save</button>`,el=>{
    const sw=$("#sw",el);sw&&(sw.onclick=()=>sw.classList.toggle("on"));
    setTimeout(()=>$("#amt",el).focus(),450);
    $("#save",el).onclick=()=>{
      const a=num($("#amt",el).value);if(!(a>0)){toast("Type an amount","triangle-alert");return}
      const e={id:uid(),type,amount:a,date:$("#dt",el).value||today(),note:$("#nt",el).value.trim().slice(0,120),tx:null};
      if(type==="pay"&&sw&&sw.classList.contains("on")){const t={id:uid(),type:"expense",amount:a,cat:d.kind==="card"?"card":d.kind==="loan"?"emi":"debtpay",date:e.date,merchant:d.name,note:e.note||"Debt payment",method:"Bank",created:Date.now(),src:"debt"};S().txns.push(t);e.tx=t.id}
      d.entries.push(e);persist();closeSheet();refresh();
      toast(type==="pay"&&debtBal(d)<=0.5?`${d.name} is fully paid off!`:"Saved",type==="pay"&&debtBal(d)<=0.5?"sparkles":"check");
    };
  });
}
function planner(){
  const ds=openDebts().map(d=>({id:d.id,name:d.name,balance:debtBal(d),rate:+d.rate||0,minPay:+d.minPay||0}));
  const mins=sum(ds,d=>d.minPay);
  const body=extra=>{
    const a=payoffPlan(ds,extra,"avalanche"),s=payoffPlan(ds,extra,"snowball");
    const when=m=>{if(!isFinite(m))return "Never at this rate";const d=new Date();d.setMonth(d.getMonth()+m);return MON[d.getMonth()]+" "+d.getFullYear()};
    const card=(p,key,title,sub)=>`<div class="card ${key===pick(a,s)?"on":""}"><div class="muted" style="font-size:12.5px">${title}</div><div class="v">${isFinite(p.months)?p.months+" months":"—"}</div><div class="s">${when(p.months)}</div><div class="s" style="margin-top:6px">Interest ${money(p.interest,0)}</div><div class="s" style="margin-top:6px">${sub}</div></div>`;
    const best=pick(a,s)==="a"?a:s;
    return `<div class="note">You pay ${money(mins,0)} a month in minimums. Add an extra amount and see when you'd be debt-free.</div>
    <label class="field"><span>Extra each month: <b class="num" style="color:var(--ink)">${money(extra,0)}</b></span><input class="slider" id="ex" type="range" min="0" max="${Math.max(20000,Math.ceil(sum(ds,d=>d.balance)/12/1000)*1000)}" step="500" value="${extra}"></label>
    <div class="plan">${card(a,"a","Highest interest first","Saves the most interest")}${card(s,"s","Smallest debt first","Quick wins keep you going")}</div>
    ${isFinite(best.months)?`<h3 style="margin:16px 2px 4px">Pay off in this order</h3><div class="list">${best.order.map((o,i)=>`<div class="item"><div class="ci sm" style="background:var(--s3)"><b class="num" style="font-size:13px">${i+1}</b></div><div class="t"><b>${esc(o.name)}</b><span>Cleared in month ${o.month} · ${when(o.month)}</span></div></div>`).join("")}</div>`
    :`<div class="note warnbox">At this amount the interest grows faster than you pay. Add more each month, or set a monthly payment on each debt.</div>`}
    <div class="dim" style="font-size:12px;margin-top:10px">Estimate: interest is added monthly from the yearly rate. Debts with no rate or monthly payment are paid from the extra amount.</div>`};
  const pick=(a,s)=>a.interest<=s.interest+1?"a":"s";
  let extra=S().settings.extra||0;
  const el=sheet("Debt-free plan",body(extra),m);
  function m(el){const r=$("#ex",el);r.oninput=()=>{extra=+r.value;S().settings.extra=extra;persist();$(".bd",el).innerHTML=body(extra);m(el)}}
}

/* ---------- lent ---------- */
function lentForm(l){
  const isNew=!l;l=l||{id:uid(),name:"",amount:"",date:today(),due:"",note:"",repay:[],more:[],created:Date.now()};
  sheet(isNew?"Money I gave":"Edit",`
    <label class="field"><span>Who did you give it to?</span><input class="input" id="n" value="${esc(l.name)}" placeholder="Name" autocomplete="off"></label>
    <div class="grid2"><label class="field"><span>Amount (₹)</span><input class="input" id="a" inputmode="decimal" value="${esc(l.amount)}"></label>
    <label class="field"><span>Given on</span><input class="input" id="dt" type="date" value="${esc(l.date)}"></label></div>
    <label class="field"><span>Expected back by</span><input class="input" id="du" type="date" value="${esc(l.due)}"></label>
    <label class="field"><span>Notes</span><textarea class="input" id="no" placeholder="What it was for, how they'll pay…">${esc(l.note)}</textarea></label>
    <button class="btn grad" id="save">${ic("check")} Save</button>
    ${!isNew?`<button class="btn danger" id="del" style="margin-top:10px">${ic("trash-2")} Delete</button>`:""}`,el=>{
    $("#save",el).onclick=()=>{const n=$("#n",el).value.trim(),a=num($("#a",el).value);if(!n||!(a>0)){toast("Add a name and amount","triangle-alert");return}
      Object.assign(l,{name:n.slice(0,60),amount:a,date:$("#dt",el).value||today(),due:$("#du",el).value||"",note:$("#no",el).value.trim().slice(0,500)});
      if(isNew)S().lent.push(l);persist();closeSheet();refresh();toast("Saved")};
    const x=$("#del",el);x&&(x.onclick=()=>confirmSheet("Delete this?",`${l.name} and the returns you logged will be removed.`,"Delete",1,()=>{S().lent=S().lent.filter(y=>y.id!==l.id);persist();closeAll();refresh();toast("Deleted","trash-2")}));
  });
}
function lentDetail(id){
  const l=S().lent.find(x=>x.id===id);if(!l)return;
  const body=()=>{const bal=lentBal(l);const ents=[...l.repay.map(r=>({...r,k:"r"})),...(l.more||[]).map(r=>({...r,k:"m"}))].sort((a,b)=>b.date.localeCompare(a.date));
    return `<div class="card hero"><div class="lbl">${esc(l.name)} still owes you</div><div class="big num pos">${money(bal,0)}</div><div class="muted" style="font-size:13px">Gave ${money(l.amount,0)} on ${esc(dayLabel(l.date))}${l.due?` · expected by ${esc(dayLabel(l.due))}`:""}</div></div>
    ${l.note?`<div class="note">${esc(l.note)}</div>`:""}
    <div class="btns"><button class="btn grad" id="got">${ic("check")} Got some back</button><button class="btn ghost" id="gave">${ic("plus")} Gave more</button></div>
    <h3 style="margin:22px 2px 6px">History</h3><div class="list">${ents.map(e=>`<div class="item" data-e="${esc(e.id)}" data-k="${e.k}">${catIcon(e.k==="r"?"gotback":"other",1)}<div class="t"><b>${e.k==="r"?"Got back":"Gave more"}</b><span>${esc(dayLabel(e.date))}${e.note?" · "+esc(e.note):""}</span></div><div class="a ${e.k==="r"?"pos":""}">${e.k==="r"?"−":"+"}${money(e.amount)}</div></div>`).join("")||`<div class="empty">Nothing returned yet.</div>`}</div>
    <button class="btn ghost" id="edit" style="margin-top:16px">${ic("pencil")} Edit details</button>`};
  const el=sheet(l.name,body(),mount);
  function mount(el){
    const add=k=>sheet(k==="r"?`${l.name} paid back`:`Gave ${l.name} more`,`<div class="amount"><span>₹</span><input id="amt" inputmode="decimal" placeholder="0"></div><label class="field"><span>Date</span><input class="input" id="dt" type="date" value="${today()}"></label><label class="field"><span>Note</span><input class="input" id="nt" placeholder="Optional"></label><button class="btn grad" id="save">${ic("check")} Save</button>`,s=>{
      setTimeout(()=>$("#amt",s).focus(),450);
      $("#save",s).onclick=()=>{const a=num($("#amt",s).value);if(!(a>0))return toast("Type an amount","triangle-alert");const e={id:uid(),amount:a,date:$("#dt",s).value||today(),note:$("#nt",s).value.trim().slice(0,120)};(k==="r"?l.repay:(l.more=l.more||[])).push(e);persist();closeSheet();refresh();toast(k==="r"&&lentBal(l)<=0.5?`${l.name} has paid you back in full`:"Saved",k==="r"&&lentBal(l)<=0.5?"sparkles":"check")}});
    $("#got",el).onclick=()=>add("r");$("#gave",el).onclick=()=>add("m");$("#edit",el).onclick=()=>lentForm(l);
    $$("[data-e]",el).forEach(r=>r.onclick=()=>confirmSheet("Remove this entry?","It won't count any more.","Remove",1,()=>{if(r.dataset.k==="r")l.repay=l.repay.filter(x=>x.id!==r.dataset.e);else l.more=(l.more||[]).filter(x=>x.id!==r.dataset.e);persist();refresh();el._refresh()}));
  }
  el._refresh=()=>{$(".bd",el).innerHTML=body();mount(el)};
}

/* ---------- plan editing ---------- */
function salarySheet(){
  const s=S().settings;
  sheet("Monthly salary",`<div class="amount"><span>₹</span><input id="amt" inputmode="decimal" placeholder="0" value="${s.salary||""}"></div>
  <div class="note">Your plan splits this amount. If you get paid more in a month, the app uses the larger of this and what you logged as income.</div>
  <button class="btn grad" id="save">${ic("check")} Save</button>`,el=>{setTimeout(()=>$("#amt",el).focus(),450);$("#save",el).onclick=()=>{s.salary=num($("#amt",el).value);persist();closeSheet();refresh();toast("Salary saved")}});
}
function planSheet(){
  const work=JSON.parse(JSON.stringify(S().buckets));
  const body=()=>{const tot=sum(work,b=>b.pct);const sal=S().settings.salary||0;
    return `<div class="row" style="margin-bottom:10px"><span class="muted">Templates</span><span style="display:flex;gap:8px">${Object.entries(PLANS).map(([k,p])=>`<button class="btnsm ghost" data-tpl="${k}">${esc(p.name)}</button>`).join("")}</span></div>
    ${work.map((b,i)=>`<div class="card" style="padding:14px" data-b="${i}"><div class="row"><input class="input" data-f="name" value="${esc(b.name)}" style="padding:9px 12px;max-width:60%"><b class="num" style="font-size:20px">${b.pct}%</b></div>
    <input class="slider" type="range" min="0" max="100" step="1" value="${b.pct}" data-f="pct"><div class="row" style="font-size:12.5px"><span class="dim">${sal?money(sal*b.pct/100,0)+" a month":""}</span><button class="dim" data-del="${i}">Remove</button></div>
    <div class="chips" style="margin:8px -14px 0;padding-inline:14px">${CATS.filter(c=>c.kind!=="inc").map(c=>`<button type="button" class="chip ${b.cats.includes(c.id)?"on":""}" data-cat="${c.id}">${esc(c.name)}</button>`).join("")}</div></div>`).join("")}
    <button class="btn ghost" id="addb">${ic("plus")} Add a part</button>
    <div class="note ${tot!==100?"warnbox":""}" style="margin-top:14px">Total: <b>${tot}%</b>${tot<100?` · ${100-tot}% not planned yet`:tot>100?" · bring it down to 100%":" · all of your salary has a job"}</div>
    <button class="btn grad" id="save">${ic("check")} Save plan</button>`};
  const el=sheet("Edit plan",body(),mount);
  function mount(el){
    const bd=$(".bd",el);
    bd.oninput=e=>{const c=e.target.closest("[data-b]");if(!c)return;const b=work[+c.dataset.b];if(e.target.dataset.f==="name")b.name=e.target.value.slice(0,30);if(e.target.dataset.f==="pct"){b.pct=+e.target.value;$("b.num",c).textContent=b.pct+"%";const tot=sum(work,x=>x.pct);const n=$(".note:last-of-type",bd);n.className="note "+(tot!==100?"warnbox":"");n.innerHTML=`Total: <b>${tot}%</b>${tot<100?` · ${100-tot}% not planned yet`:tot>100?" · bring it down to 100%":" · all of your salary has a job"}`;n.style.marginTop="14px"}};
    bd.onclick=e=>{
      const t=e.target.closest("[data-tpl]");if(t){work.splice(0,work.length,...mkBuckets(t.dataset.tpl));redraw();return}
      const d=e.target.closest("[data-del]");if(d){work.splice(+d.dataset.del,1);redraw();return}
      const ch=e.target.closest("[data-cat]");if(ch){const b=work[+ch.closest("[data-b]").dataset.b];const id=ch.dataset.cat;
        if(b.cats.includes(id))b.cats=b.cats.filter(x=>x!==id);else{work.forEach(o=>o.cats=o.cats.filter(x=>x!==id));b.cats.push(id)}
        $$(`[data-cat="${id}"]`,bd).forEach(x=>x.classList.toggle("on",x.closest("[data-b]")===ch.closest("[data-b]")&&b.cats.includes(id)));return}
      if(e.target.closest("#addb")){work.push({id:uid(),name:"New part",pct:0,cats:[],color:BUCKET_COLORS[work.length%BUCKET_COLORS.length]});redraw();return}
      if(e.target.closest("#save")){const tot=sum(work,b=>b.pct);if(tot>100){toast("The plan is over 100%","triangle-alert");return}S().buckets=work;persist();closeSheet();refresh();toast("Plan saved")}
    };
    function redraw(){bd.innerHTML=body()}
  }
}
function bucketTx(id){
  const b=S().buckets.find(x=>x.id===id);if(!b)return;const ym=thisYM();
  const list=txIn(ym).filter(t=>t.type==="expense"&&b.cats.includes(t.cat)).sort((a,c)=>c.date.localeCompare(a.date));
  const cats=byCat(list);
  sheet(b.name+" · "+ymLabel(ym),`${cats.length?`<div class="list">${cats.map(([c,v])=>`<div class="item">${catIcon(c,1)}<div class="t"><b>${esc(cat(c).name)}</b></div><div class="a">${money(v,0)}</div></div>`).join("")}</div><h3 style="margin:18px 2px 4px">Entries</h3><div class="list">${list.map(txItem).join("")}</div>`:`<div class="empty">Nothing spent here yet this month.</div>`}`);
}

/* ---------- recurring ---------- */
function recurringSheet(){
  const body=()=>{const ym=thisYM();const rs=[...S().recurring].sort((a,b)=>a.day-b.day);
    return `<div class="note">Bills that repeat every month. Mark one paid and it's added to your spending.</div>
    <div class="list">${rs.map(r=>{const paid=(r.paid||{})[ym];return `<div class="item" data-r="${esc(r.id)}">${catIcon(r.cat)}<div class="t"><b>${esc(r.name)}</b><span>Every month on the ${r.day}${paid?" · paid this month":""}</span></div><div class="a">${money(r.amount)}<small>${paid?"Paid":"Tap to edit"}</small></div></div>`}).join("")||`<div class="empty">${ic("repeat")}<div>No recurring bills yet.</div></div>`}</div>
    <button class="btn grad" id="add" style="margin-top:14px">${ic("plus")} Add a recurring bill</button>`};
  const el=sheet("Recurring bills",body(),mount);
  function mount(el){$("#add",el).onclick=()=>recurForm();$$("[data-r]",el).forEach(x=>x.onclick=()=>recurForm(S().recurring.find(r=>r.id===x.dataset.r)))}
  el._refresh=()=>{$(".bd",el).innerHTML=body();mount(el)};
}
function recurForm(r){
  const isNew=!r;r=r||{id:uid(),name:"",amount:"",cat:"bills",day:1,paid:{},active:true};
  sheet(isNew?"New recurring bill":"Edit bill",`
    <label class="field"><span>Name</span><input class="input" id="n" value="${esc(r.name)}" placeholder="Rent, Netflix, phone EMI…"></label>
    <div class="grid2"><label class="field"><span>Amount (₹)</span><input class="input" id="a" inputmode="decimal" value="${esc(r.amount)}"></label>
    <label class="field"><span>Day of month</span><input class="input" id="d" inputmode="numeric" value="${esc(r.day)}"></label></div>
    <label class="field"><span>Category</span><select class="input" id="c">${CATS.filter(c=>c.kind!=="inc").map(c=>`<option value="${c.id}" ${c.id===r.cat?"selected":""}>${esc(c.name)}</option>`).join("")}</select></label>
    <button class="btn grad" id="save">${ic("check")} Save</button>
    ${!isNew?`<div class="btns"><button class="btn ghost" id="paid">${ic("check")} Paid this month</button><button class="btn danger" id="del">${ic("trash-2")} Delete</button></div>`:""}`,el=>{
    $("#save",el).onclick=()=>{const n=$("#n",el).value.trim(),a=num($("#a",el).value);if(!n||!(a>0))return toast("Add a name and amount","triangle-alert");
      Object.assign(r,{name:n.slice(0,60),amount:a,day:clamp(Math.round(num($("#d",el).value))||1,1,31),cat:$("#c",el).value});if(isNew)S().recurring.push(r);persist();closeSheet();refresh();toast("Saved")};
    const p=$("#paid",el);p&&(p.onclick=()=>{closeSheet();payBill(r.id)});
    const x=$("#del",el);x&&(x.onclick=()=>{S().recurring=S().recurring.filter(y=>y.id!==r.id);persist();closeSheet();refresh();toast("Deleted","trash-2")});
  });
}
function payBill(id){
  const r=S().recurring.find(x=>x.id===id);if(!r)return;const ym=thisYM();
  if((r.paid||{})[ym]){toast("Already marked paid this month");return}
  const t={id:uid(),type:"expense",amount:r.amount,cat:r.cat,date:today(),merchant:r.name,note:"Recurring bill",method:"Bank",created:Date.now(),src:"recurring"};
  S().txns.push(t);(r.paid=r.paid||{})[ym]=t.id;persist();refresh();toast(`${r.name} marked paid`);
}

/* ---------- SMS import ---------- */
function smsSheet(){
  sheet("Import bank texts",`
    <div class="note">iPhone apps can't read your messages, so bring them in here. Paste one or more bank texts below, or load the file your Shortcut keeps. Texts you've imported before are skipped.</div>
    <label class="field"><span>Bank texts</span><textarea class="input" id="tx" placeholder="Long-press a bank SMS, tap Copy, then paste here. Leave a blank line between texts."></textarea></label>
    <div class="btns"><button class="btn ghost" id="paste">${ic("clipboard-paste")} Paste</button><label class="btn ghost" style="cursor:pointer">${ic("upload")} Load file<input type="file" id="file" accept=".txt,text/plain" class="hide"></label></div>
    <button class="btn grad" id="go" style="margin-top:10px">${ic("wand-sparkles")} Read texts</button>
    <button class="btn" id="help" style="margin-top:10px;background:none;color:var(--ink2)">How to auto-save bank texts</button>`,el=>{
    $("#paste",el).onclick=async()=>{try{const t=await navigator.clipboard.readText();$("#tx",el).value=($("#tx",el).value?$("#tx",el).value+"\n\n":"")+t}catch(e){toast("Long-press the box and tap Paste","clipboard-paste")}};
    $("#file",el).onchange=async e=>{const f=e.target.files[0];if(!f)return;if(f.size>5e6)return toast("That file is too big","triangle-alert");$("#tx",el).value=await f.text();toast("File loaded")};
    $("#help",el).onclick=shortcutHelp;
    $("#go",el).onclick=()=>{
      const raw=$("#tx",el).value;if(!raw.trim())return toast("Paste some texts first","triangle-alert");
      const found=[];let dup=0,skip=0;
      for(const m of splitSMS(raw)){const p=parseSMS(m.text,m.date);if(!p){skip++;continue}if(S().smsSeen[p.hash]||found.some(f=>f.hash===p.hash)){dup++;continue}
        p.cat=guessCategory((p.merchant||"")+" "+p.raw,p.type,S().learned);p.date=p.date||today();p.pick=true;found.push(p)}
      reviewSheet(found,dup,skip,()=>{$("#tx",el).value=""});
    };
  });
}
function reviewSheet(found,dup,skip,done){
  const body=()=>`<div class="note">${found.length?`Found ${found.length} new transaction${found.length>1?"s":""}.`:"No new transactions found."}${dup?` ${dup} already imported.`:""}${skip?` ${skip} skipped (OTPs, reminders, offers or not a bank text).`:""} Tap a category to change it.</div>
    <div class="list parsed">${found.map((p,i)=>`<div class="item" data-i="${i}"><button class="cb ${p.pick?"on":""}" data-pick="${i}" aria-label="Include">${ic("check")}</button><button data-cat="${i}">${catIcon(p.cat,1)}</button><div class="t"><b>${esc(p.merchant||cat(p.cat).name)}</b><span>${esc(dayLabel(p.date))} · ${esc(p.method)} · ${esc(cat(p.cat).name)}</span></div><div class="a ${p.type==="income"?"pos":""}">${p.type==="income"?"+":"−"}${money(p.amount)}</div></div>`).join("")}</div>
    ${found.length?`<button class="btn grad" id="add" style="margin-top:14px">${ic("check")} Add ${found.filter(p=>p.pick).length} to spending</button>`:""}`;
  const el=sheet("Check before adding",body(),mount);
  function mount(el){const bd=$(".bd",el);bd.onclick=e=>{
    const pk=e.target.closest("[data-pick]");if(pk){const p=found[+pk.dataset.pick];p.pick=!p.pick;bd.innerHTML=body();return}
    const c=e.target.closest("[data-cat]");if(c){const p=found[+c.dataset.cat];catPicker(p.type,p.cat,id=>{p.cat=id;bd.innerHTML=body()});return}
    if(e.target.closest("#add")){let n=0;for(const p of found){S().smsSeen[p.hash]=1;if(!p.pick)continue;S().txns.push({id:uid(),type:p.type,amount:p.amount,cat:p.cat,date:p.date,merchant:p.merchant,note:"",method:p.method,created:Date.now(),src:"sms"});if(p.merchant){const k=merchantKey(p.merchant);if(k)S().learned[k]=p.cat}n++}
      persist();done&&done();closeAll();refresh();toast(`Added ${n} transaction${n===1?"":"s"}`)}
  }}
}
function catPicker(type,cur,cb){
  sheet("Category",`<div class="catgrid">${CATS.filter(c=>type==="income"?c.kind==="inc":c.kind!=="inc").map(c=>`<button data-c="${c.id}" class="${c.id===cur?"on":""}">${catIcon(c.id)}<span>${esc(c.name)}</span></button>`).join("")}</div>`,el=>{$(".catgrid",el).onclick=e=>{const b=e.target.closest("[data-c]");if(!b)return;closeSheet();cb(b.dataset.c)}});
}
function shortcutHelp(){
  sheet("Auto-save bank texts",`
  <div class="note">No iPhone app can read your messages. This Shortcut copies each bank text into a file the moment it arrives. Then you open Kharcha and load the file. It takes about 3 minutes to set up, once.</div>
  <ol class="steps">
    <li>Open the <b>Shortcuts</b> app, tap <b>Automation</b>, then <b>+</b> (or New Automation) and pick <b>Message</b>.</li>
    <li>At <b>Message Contains</b>, type <code>debited</code>. Leave Sender empty. Choose <b>Run Immediately</b>, then tap Next and <b>New Blank Automation</b>.</li>
    <li>Add the action <b>Text</b>. Type <code>##SMS##</code> and a space, insert the <b>Current Date</b> variable, start a new line, then insert <b>Shortcut Input</b>.</li>
    <li>Add the action <b>Append to Text File</b>. Set the file path to <code>Kharcha/bank-texts.txt</code> in iCloud Drive and turn on <b>Make New Line</b>. Tap Done.</li>
    <li>Make the same automation two more times with <code>credited</code> and <code>spent</code>. Add <code>sent</code> too if your bank's UPI texts say "Sent Rs".</li>
    <li>Whenever you like, open Kharcha › More › Import bank texts › <b>Load file</b>, and pick <b>bank-texts.txt</b> from iCloud Drive › Kharcha.</li>
  </ol>
  <div class="note">You review every text before it's added, and ones already imported are skipped, so loading the same file again is fine. The file holds only bank texts and stays in your own iCloud Drive. Menu names can differ a little between iOS versions.</div>`);
}

/* ---------- Ask Claude ---------- */
function claudeText(months){
  const s=S(),ym=thisYM(),from=ymShift(ym,-(months-1))+"-01";
  const L=[];const r=n=>"Rs "+nf0.format(Math.round(n));
  L.push(`# My money data from Kharcha (exported ${today()})`,"",`I keep this expense tracker on my phone. Please act as my personal finance helper and answer my questions using only this data. Amounts are Indian rupees. If something isn't in the data, say so.`,"");
  L.push("## This month ("+ymLabel(ym)+")",`- Monthly salary set: ${r(s.settings.salary||0)}`,`- Income logged: ${r(incomeIn(ym))}`,`- Spent so far: ${r(spentIn(ym))}`,`- Left to spend: ${r(baseIncome(ym)-spentIn(ym))}`,"");
  L.push("## Salary plan","| Part | % of salary | Monthly amount | Spent this month | Categories |","|---|---|---|---|---|");
  const {out,un}=bucketSpend(ym);for(const {b,spent} of out)L.push(`| ${b.name} | ${b.pct}% | ${r((s.settings.salary||0)*b.pct/100)} | ${r(spent)} | ${b.cats.map(c=>cat(c).name).join(", ")} |`);if(un)L.push(`| Not in plan | - | - | ${r(un)} | - |`);L.push("");
  L.push("## Debts I owe","| Name | Type | Still owed | Interest % a year | Monthly payment | Due day | Notes |","|---|---|---|---|---|---|---|");
  for(const d of s.debts)L.push(`| ${d.name} | ${KINDS[d.kind]||""} | ${r(debtBal(d))} | ${d.rate||0} | ${d.minPay?r(d.minPay):"-"} | ${d.dueDay||"-"} | ${(d.note||"").replace(/\|/g,"/").replace(/\n/g," ")} |`);
  L.push(`Total still owed: ${r(sum(openDebts(),debtBal))}`,"");
  L.push("## Money others owe me","| Name | Given on | Still owed to me | Expected back | Notes |","|---|---|---|---|---|");
  for(const l of s.lent)L.push(`| ${l.name} | ${l.date} | ${r(lentBal(l))} | ${l.due||"-"} | ${(l.note||"").replace(/\|/g,"/").replace(/\n/g," ")} |`);L.push("");
  if(s.recurring.length){L.push("## Recurring bills","| Name | Amount | Day | Category |","|---|---|---|---|");for(const x of s.recurring)L.push(`| ${x.name} | ${r(x.amount)} | ${x.day} | ${cat(x.cat).name} |`);L.push("")}
  L.push("## Spending by month and category");
  for(let i=months-1;i>=0;i--){const m=ymShift(ym,-i);const c=byCat(txIn(m).filter(t=>t.type==="expense"));if(!c.length)continue;L.push(`- ${ymLabel(m)}: total ${r(spentIn(m))}; `+c.map(([id,v])=>`${cat(id).name} ${r(v)}`).join(", "))}
  L.push("","## Transactions","date,type,amount,category,shop_or_person,method,note");
  for(const t of [...s.txns].filter(t=>t.date>=from).sort((a,b)=>a.date.localeCompare(b.date)))L.push([t.date,t.type,t.amount,cat(t.cat).name,t.merchant,t.method,t.note].map(v=>{v=String(v??"");return /[",\n]/.test(v)?'"'+v.replace(/"/g,'""')+'"':v}).join(","));
  L.push("","Start by asking me what I'd like to know.");
  return L.join("\n");
}
function askClaudeSheet(){
  let months=3;
  sheet("Ask Claude",`
  <div class="note">Claude can't open this app or your phone's storage. This makes a summary of your data and hands it to the Claude app with the iPhone share sheet. Nothing leaves your phone until you pick where it goes.</div>
  ${seg("m",[["1","This month"],["3","3 months"],["6","6 months"],["12","1 year"]],"3")}
  <button class="btn grad" id="share">${ic("share")} Share to Claude</button>
  <div class="btns"><button class="btn ghost" id="file">${ic("file-text")} As a file</button><button class="btn ghost" id="copy">${ic("copy")} Copy</button></div>
  <h3 style="margin:22px 2px 8px">Then ask things like</h3>
  <div class="list">${["Where did most of my money go this month?","Which debt should I pay off first?","How much can I safely spend per day until salary?","Who owes me money and since when?","Make me a plan to be debt-free in a year."].map(q=>`<div class="item"><div class="ci sm" style="background:var(--s3)">${ic("message-square-text")}</div><div class="t"><b style="white-space:normal">${esc(q)}</b></div></div>`).join("")}</div>
  <div class="note">In the share sheet, pick <b>Claude</b>. If it isn't listed, tap Copy here and paste it into a Claude chat.</div>`,el=>{
    bindSeg(el,(n,v)=>{months=+v});
    $("#share",el).onclick=async()=>{const text=claudeText(months);
      if(navigator.share){try{await navigator.share({title:"My money data",text});return}catch(e){if(e.name==="AbortError")return}}
      copy(text)};
    $("#file",el).onclick=async()=>{const text=claudeText(months);const f=new File([text],`kharcha-for-claude-${today()}.md`,{type:"text/markdown"});
      if(navigator.canShare&&navigator.canShare({files:[f]})){try{await navigator.share({files:[f],title:"My money data"});return}catch(e){if(e.name==="AbortError")return}}
      downloadBlob(f,f.name)};
    $("#copy",el).onclick=()=>copy(claudeText(months));
  });
}
async function copy(text){try{await navigator.clipboard.writeText(text);toast("Copied. Paste it into Claude.","copy")}catch(e){toast("Couldn't copy here","triangle-alert")}}
function downloadBlob(blob,name){const u=URL.createObjectURL(blob);const a=document.createElement("a");a.href=u;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),60000)}

/* ---------- PDF ---------- */
function pdfSheet(){
  let range="1";
  sheet("PDF report",`
  <div class="note">Makes a clean PDF with your summary, plan, debts, money lent and transactions. Only you decide who gets it.</div>
  ${seg("r",[["1","This month"],["3","3 months"],["6","6 months"],["12","1 year"]],"1")}
  <div class="toggle"><div><b style="font-weight:550">Include debts and money lent</b></div><button class="sw on" id="sd" aria-label="Include debts"></button></div>
  <div class="toggle"><div><b style="font-weight:550">Include every transaction</b></div><button class="sw on" id="st" aria-label="Include transactions"></button></div>
  <button class="btn grad" id="mk" style="margin-top:8px">${ic("share")} Make and share PDF</button>`,el=>{
    bindSeg(el,(n,v)=>{range=v});
    $$(".sw",el).forEach(s=>s.onclick=()=>s.classList.toggle("on"));
    $("#mk",el).onclick=async()=>{
      if(!window.jspdf){toast("PDF tool didn't load","triangle-alert");return}
      const blob=buildPDF(+range,$("#sd",el).classList.contains("on"),$("#st",el).classList.contains("on"));
      const name=`Kharcha-report-${today()}.pdf`;const f=new File([blob],name,{type:"application/pdf"});
      if(navigator.canShare&&navigator.canShare({files:[f]})){try{await navigator.share({files:[f],title:"Money report"});return}catch(e){if(e.name==="AbortError")return}}
      downloadBlob(f,name);
    };
  });
}
function buildPDF(months,withDebts,withTx){
  const {jsPDF}=window.jspdf;const doc=new jsPDF({unit:"pt",format:"a4"});
  const s=S(),ym=thisYM(),startYM=ymShift(ym,-(months-1)),from=startYM+"-01";
  const r=n=>"Rs "+nf0.format(Math.round(n));
  const W=doc.internal.pageSize.getWidth();
  doc.setFillColor(10,10,12);doc.rect(0,0,W,96,"F");
  doc.setTextColor(245,245,247);doc.setFont("helvetica","bold");doc.setFontSize(22);doc.text("Money report",40,48);
  doc.setFont("helvetica","normal");doc.setFontSize(10.5);doc.setTextColor(170,170,178);
  doc.text(`${s.settings.name?s.settings.name+" · ":""}${months===1?ymLabel(ym):ymLabel(startYM)+" to "+ymLabel(ym)} · made ${today()}`,40,70);
  const tx=s.txns.filter(t=>t.date>=from);const spent=sum(tx.filter(t=>t.type==="expense"),t=>t.amount),inc=sum(tx.filter(t=>t.type==="income"),t=>t.amount);
  const tiles=[["Income logged",r(inc)],["Spent",r(spent)],["Debts still owed",r(sum(openDebts(),debtBal))],["Owed to me",r(sum(openLent(),lentBal))]];
  let x=40;const tw=(W-80-30)/4;doc.setTextColor(20,20,24);
  tiles.forEach(([k,v])=>{doc.setFillColor(242,243,245);doc.roundedRect(x,116,tw,58,8,8,"F");doc.setFontSize(9);doc.setTextColor(110,110,118);doc.text(k,x+10,134);doc.setFontSize(14);doc.setFont("helvetica","bold");doc.setTextColor(20,20,24);doc.text(v,x+10,158);doc.setFont("helvetica","normal");x+=tw+10});
  const head={fillColor:[16,16,20],textColor:[245,245,247],fontStyle:"bold"};const base={styles:{fontSize:9.5,cellPadding:6},headStyles:head,alternateRowStyles:{fillColor:[247,247,249]},margin:{left:40,right:40}};
  const title=(t,y)=>{doc.setFontSize(13);doc.setFont("helvetica","bold");doc.setTextColor(20,20,24);doc.text(t,40,y);doc.setFont("helvetica","normal")};
  let y=204;
  const cats=byCat(tx.filter(t=>t.type==="expense"));
  title("Spending by category",y);
  doc.autoTable({...base,startY:y+10,head:[["Category","Amount","Share"]],body:cats.map(([id,v])=>[cat(id).name,r(v),Math.round(v/(spent||1)*100)+"%"]),columnStyles:{1:{halign:"right"},2:{halign:"right"}}});
  y=doc.lastAutoTable.finalY+28;
  const {out,un}=bucketSpend(ym);title(`Salary plan (${ymLabel(ym)})`,y);
  doc.autoTable({...base,startY:y+10,head:[["Part","% of salary","Planned","Spent","Difference"]],body:out.map(({b,spent})=>{const a=(s.settings.salary||0)*b.pct/100;return [b.name,b.pct+"%",r(a),r(spent),(a-spent>=0?"":"-")+r(Math.abs(a-spent))]}).concat(un?[["Not in plan","","",r(un),""]]:[]),columnStyles:{1:{halign:"right"},2:{halign:"right"},3:{halign:"right"},4:{halign:"right"}}});
  y=doc.lastAutoTable.finalY+28;
  if(withDebts){
    title("Debts I owe",y);
    doc.autoTable({...base,startY:y+10,head:[["Name","Type","Still owed","Interest","Monthly","Due day"]],body:s.debts.map(d=>[d.name,KINDS[d.kind]||"",r(debtBal(d)),(d.rate||0)+"%",d.minPay?r(d.minPay):"-",d.dueDay||"-"]),columnStyles:{2:{halign:"right"},3:{halign:"right"},4:{halign:"right"}}});
    y=doc.lastAutoTable.finalY+28;title("Money others owe me",y);
    doc.autoTable({...base,startY:y+10,head:[["Name","Given on","Given","Still owed","Expected back"]],body:s.lent.map(l=>[l.name,l.date,r((+l.amount||0)+sum(l.more||[],e=>e.amount)),r(lentBal(l)),l.due||"-"]),columnStyles:{2:{halign:"right"},3:{halign:"right"}}});
    y=doc.lastAutoTable.finalY+28;
  }
  if(withTx){
    title("Transactions",y);
    doc.autoTable({...base,startY:y+10,head:[["Date","Shop or person","Category","Paid by","Amount"]],body:[...tx].sort((a,b)=>a.date.localeCompare(b.date)).map(t=>[t.date,(t.merchant||t.note||"").slice(0,40),cat(t.cat).name,t.method||"",(t.type==="income"?"+":"-")+r(t.amount)]),columnStyles:{4:{halign:"right"}}});
  }
  const pages=doc.getNumberOfPages();for(let i=1;i<=pages;i++){doc.setPage(i);doc.setFontSize(8.5);doc.setTextColor(150,150,158);doc.text(`Kharcha · page ${i} of ${pages}`,40,doc.internal.pageSize.getHeight()-20)}
  return doc.output("blob");
}

/* ---------- backup ---------- */
function backupSheet(){
  let ready=null;
  sheet("Backup & restore",`
  <div class="note">Your data lives only on this phone. If the phone is lost or iPhone clears website storage, a backup file is the only way back. The file is encrypted with a password you choose here.</div>
  <label class="field"><span>Backup password (8+ characters)</span><input class="input" id="pw" type="password" autocomplete="new-password" placeholder="Something you'll remember"></label>
  <button class="btn grad" id="mk">${ic("database-backup")} Create backup</button>
  <button class="btn ghost hide" id="sh" style="margin-top:10px">${ic("share")} Save backup file</button>
  <div class="dim" style="font-size:12.5px;margin:8px 2px 0">Save it to Files › iCloud Drive or send it to yourself. ${S().settings.lastBackup?"Last backup: "+esc(dayLabel(dstr(new Date(S().settings.lastBackup)))):"No backup made yet."}</div>
  <h3 style="margin:26px 2px 8px">Restore</h3>
  <div class="note warnbox">Restoring replaces everything in the app with the backup.</div>
  <label class="btn ghost" style="cursor:pointer">${ic("upload")} Choose backup file<input type="file" id="rf" accept=".json,application/json,.kharcha" class="hide"></label>
  <div id="persist" class="dim" style="font-size:12.5px;margin-top:14px"></div>`,el=>{
    $("#mk",el).onclick=async()=>{const pw=$("#pw",el).value;if(pw.length<8)return toast("Use at least 8 characters","triangle-alert");
      $("#mk",el).textContent="Encrypting…";const txt=await makeBackup(pw);ready=new File([txt],`kharcha-backup-${today()}.json`,{type:"application/json"});
      $("#mk",el).innerHTML=ic("check")+" Backup ready";$("#sh",el).classList.remove("hide")};
    $("#sh",el).onclick=async()=>{if(!ready)return;let ok=false;
      if(navigator.canShare&&navigator.canShare({files:[ready]})){try{await navigator.share({files:[ready],title:"Kharcha backup"});ok=true}catch(e){if(e.name==="AbortError")return}}
      if(!ok)downloadBlob(ready,ready.name);S().settings.lastBackup=Date.now();persist();refresh();toast("Backup saved")};
    $("#rf",el).onchange=e=>{const f=e.target.files[0];if(!f)return;restoreSheet(f,data=>{V.S=normalize(data);persistNow();closeAll();refresh();toast("Backup restored")})};
    if(navigator.storage&&navigator.storage.persisted)navigator.storage.persisted().then(p=>{$("#persist",el).textContent=p?"iPhone has marked this app's storage as kept.":"iPhone may clear website storage if space runs low or the app goes unused for weeks, so keep backups."});
  });
}
function restoreSheet(file,onData){
  sheet("Restore backup",`<label class="field"><span>Password for ${esc(file.name)}</span><input class="input" id="pw" type="password" autocomplete="current-password"></label><button class="btn grad" id="go">${ic("upload")} Restore</button>`,el=>{
    $("#go",el).onclick=async()=>{const t=await file.text();$("#go",el).textContent="Decrypting…";try{const d=await readBackup(t,$("#pw",el).value);onData(d)}catch(e){$("#go",el).innerHTML=ic("upload")+" Restore";toast(e.message,"triangle-alert")}};
  });
}
function normalize(d){const f=fresh();const o={...f,...(d||{})};o.settings={...f.settings,...(o.settings||{})};for(const k of ["txns","buckets","debts","lent","recurring"])if(!Array.isArray(o[k]))o[k]=[];o.learned=o.learned||{};o.smsSeen=o.smsSeen||{};
  o.debts.forEach(x=>x.entries=x.entries||[]);o.lent.forEach(x=>{x.repay=x.repay||[];x.more=x.more||[]});o.txns=o.txns.filter(t=>t&&t.id&&+t.amount>0).map(t=>({...t,amount:+t.amount,created:t.created||0}));return o}

/* ---------- security ---------- */
async function securitySheet(){
  const fa=await FaceID.available();
  const body=()=>`<div class="note">Everything is encrypted on this phone with AES-256. Only your PIN${V.meta.prf?" or Face ID":""} can unlock it.</div>
  <div class="card menu">
    <button id="cp"><div class="ci sm" style="background:var(--s3)">${ic("lock")}</div><div class="t"><b>Change PIN</b><span>6 digits</span></div>${ic("chevron-right")}</button>
    <button id="fi"><div class="ci sm" style="background:var(--s3)">${ic("scan-face")}</div><div class="t"><b>${V.meta.prf?"Turn off Face ID":"Turn on Face ID"}</b><span>${fa?(V.meta.prf?"On":"Unlock without typing your PIN"):"Not available on this device"}</span></div>${ic("chevron-right")}</button>
  </div>
  <label class="field"><span>Lock after no use for</span><select class="input" id="al">${[[1,"1 minute"],[3,"3 minutes"],[5,"5 minutes"],[10,"10 minutes"]].map(([v,l])=>`<option value="${v}" ${S().settings.autoLock==v?"selected":""}>${l}</option>`).join("")}</select></label>
  <div class="dim" style="font-size:12.5px">It also locks when you leave the app for more than 10 seconds, and hides the screen in the app switcher. After 5 wrong PINs it makes you wait, longer each time.</div>`;
  const el=sheet("Security",body(),mount);
  function mount(el){
    $("#al",el).onchange=e=>{S().settings.autoLock=+e.target.value;persist();toast("Saved")};
    $("#cp",el).onclick=()=>{closeAll();Lock.show("change",async pin=>{await changePin(pin);Lock.hide();toast("PIN changed")})};
    $("#fi",el).onclick=async()=>{
      if(V.meta.prf){V.meta.prf=null;await saveMeta();toast("Face ID turned off");$(".bd",el).innerHTML=body();mount(el);return}
      if(!fa)return toast("Face ID isn't available here","triangle-alert");
      try{const r=await FaceID.enroll();
        if(r.pending){confirmFace(r.pending,()=>{$(".bd",el).innerHTML=body();mount(el)});return}
        toast("Face ID is on","scan-face");$(".bd",el).innerHTML=body();mount(el);
      }catch(e){toast(e&&e.message==="noprf"?"This iPhone can't unlock encrypted data with Face ID. Keep using your PIN.":"Face ID setup was cancelled","triangle-alert")}
    };
  }
}
function confirmFace(rec,after){
  sheet("One more look",`<p class="muted" style="margin-top:0">Look at your iPhone once more to link Face ID to your encrypted data.</p><button class="btn grad" id="go">${ic("scan-face")} Confirm with Face ID</button>`,el=>{
    $("#go",el).onclick=async()=>{try{const out=await FaceID.assert(rec);await FaceID.save(rec,out);closeSheet();toast("Face ID is on","scan-face");after()}catch(e){closeSheet();toast(e&&e.message==="noprf"?"This iPhone can't unlock encrypted data with Face ID. Keep using your PIN.":"Face ID didn't confirm","triangle-alert")}};
  });
}
function profileSheet(){
  const s=S().settings;
  sheet("Profile",`<label class="field"><span>Your name</span><input class="input" id="n" value="${esc(s.name)}" autocomplete="off"></label><label class="field"><span>Monthly salary (₹)</span><input class="input" id="a" inputmode="decimal" value="${s.salary||""}"></label><button class="btn grad" id="save">${ic("check")} Save</button>`,el=>{$("#save",el).onclick=()=>{s.name=$("#n",el).value.trim().slice(0,40);s.salary=num($("#a",el).value);persist();closeSheet();refresh();toast("Saved")}});
}
function aboutSheet(){
  sheet("How your data is kept",`<ol class="steps">
  <li><b>Only on this phone.</b> There's no account, no server and no cloud copy. The app makes no network requests with your data.</li>
  <li><b>Encrypted.</b> Everything is locked with AES-256-GCM. The key is made from your PIN (PBKDF2, 600,000 rounds), or from Face ID when you turn that on.</li>
  <li><b>Locks itself.</b> When you leave the app for more than 10 seconds, and after a few minutes of no use. The app switcher shows a blank screen. Wrong PINs make you wait longer each time.</li>
  <li><b>Leaves only when you share.</b> A PDF, a Claude summary or a backup goes only where you send it. Those copies aren't encrypted, except the backup.</li>
  </ol>
  <div class="note warnbox">If you forget your PIN, the data can't be opened by anyone, including you. Keep a backup with a password you'll remember. No app can promise zero risk: someone who knows your PIN and has your phone can see your data.</div>`);
}
function eraseAll(){confirmSheet("Erase everything?","All transactions, debts, plans and settings on this phone will be deleted. Make a backup first if you might want them.","Erase",1,()=>confirmSheet("Are you sure?","This can't be undone.","Yes, erase",1,async()=>{await DB.clear();wipeMemory();location.reload()}))}

/* ---------- actions ---------- */
const ACT={
  go:d=>{if(d.seg)UI.debtSeg=d.seg;go(d.tab)},
  month:d=>{UI.month=ymShift(UI.month,+d.k);UI.filter="all";render("activity")},
  filter:d=>{UI.filter=d.k;render("activity",true)},
  debtSeg:d=>{UI.debtSeg=d.k;render("debts")},
  editTx:d=>txSheet(S().txns.find(t=>t.id===d.id)),
  add:()=>UI.tab==="debts"?(UI.debtSeg==="owe"?debtForm():lentForm()):txSheet(),
  addDebt:()=>debtForm(),addLent:()=>lentForm(),debt:d=>debtDetail(d.id),lent:d=>lentDetail(d.id),planner,
  salary:salarySheet,editPlan:planSheet,bucketTx:d=>bucketTx(d.id),
  recurring:recurringSheet,payBill:d=>payBill(d.id),sms:smsSheet,shortcutHelp,askClaude:askClaudeSheet,pdf:pdfSheet,backup:backupSheet,security:securitySheet,profile:profileSheet,about:aboutSheet,eraseAll,
  lockNow:()=>lockApp(),
};
document.addEventListener("click",e=>{
  if(e.target.id==="scrim"){closeSheet();return}
  const b=e.target.closest("[data-act]");if(!b)return;
  const f=ACT[b.dataset.act];if(f){e.preventDefault();f(b.dataset)}
});

/* ---------- lock / start ---------- */
let idleT=null,hiddenAt=0;
function bumpIdle(){clearTimeout(idleT);if(!V.S)return;idleT=setTimeout(lockApp,(S().settings.autoLock||3)*60000)}
["pointerdown","keydown","scroll"].forEach(ev=>document.addEventListener(ev,bumpIdle,{passive:true,capture:true}));
async function lockApp(){
  if(!V.S)return;await persistNow();closeAll();
  $$(".view").forEach(v=>v.innerHTML="");wipeMemory();clearTimeout(idleT);
  Lock.show("unlock",onUnlocked);
}
/* Leaving the app: cover the screen at once (so the app switcher shows nothing) and save.
   Coming back after more than 10 seconds locks it. The short grace keeps the Files picker
   and share sheet from locking you out mid-task. */
document.addEventListener("visibilitychange",()=>{
  if(document.hidden){document.body.classList.add("covered");hiddenAt=Date.now();if(V.S)persistNow()}
  else{if(V.S&&Date.now()-hiddenAt>10000)lockApp();setTimeout(()=>document.body.classList.remove("covered"),60)}
});
window.addEventListener("pagehide",()=>{if(V.S){persistNow();wipeMemory()}});
window.addEventListener("pageshow",e=>{if(e.persisted&&!V.S&&V.meta){closeAll();$$(".view").forEach(v=>v.innerHTML="");Lock.show("unlock",onUnlocked)}});
function onUnlocked(){
  V.S=normalize(V.S);
  $("#nav").classList.remove("hide");
  UI.month=thisYM();
  $$(".view").forEach(v=>v.classList.toggle("on",v.id==="v-"+UI.tab));
  render(UI.tab);bumpIdle();
  if(navigator.storage&&navigator.storage.persist)navigator.storage.persist().catch(()=>{});
}
function onboarding(){
  document.body.classList.add("onb");
  const L=$("#lock");L.classList.remove("gone","hide");
  L.innerHTML=`<img class="logo" src="img/icon-192.png" alt=""><h1 style="text-align:center">Kharcha</h1><p class="muted" style="text-align:center;max-width:320px">Your money, debts and plans in one place. Everything stays on this phone, encrypted.</p>
  <div style="width:100%;max-width:360px;margin-top:18px">
  <label class="field"><span>What should I call you?</span><input class="input" id="on" autocomplete="off" placeholder="Your name"></label>
  <label class="field"><span>Monthly salary (₹)</span><input class="input" id="os" inputmode="decimal" placeholder="You can add it later"></label>
  <button class="btn grad" id="og">Next: create a PIN</button>
  <label class="btn" style="background:none;color:var(--ink2);margin-top:8px;cursor:pointer">Restore from a backup file<input type="file" id="orf" accept=".json,application/json" class="hide"></label></div>`;
  $("#og").onclick=()=>{const name=$("#on").value.trim().slice(0,40),sal=num($("#os").value);startCreate(fresh(name,sal))};
  $("#orf").onchange=e=>{const f=e.target.files[0];if(!f)return;restoreSheet(f,d=>{closeAll();startCreate(normalize(d))})};
}
function startCreate(initial){
  document.body.classList.remove("onb");
  Lock.show("create",async pin=>{await createVault(pin,initial);Lock.hide();onUnlocked();toast("You're all set")});
}
function standaloneHint(){
  const sa=matchMedia("(display-mode: standalone)").matches||navigator.standalone;
  if(sa||localStorage.getItem("hint"))return;
  if(!/iphone|ipad|ipod/i.test(navigator.userAgent))return;
  setTimeout(()=>{if(!V.S)return;sheet("Add to Home Screen",`<ol class="steps"><li>Tap the <b>Share</b> button in Safari.</li><li>Choose <b>Add to Home Screen</b>, then <b>Add</b>.</li><li>Open Kharcha from its new icon. Data you add in Safari stays in Safari, so add it to the Home Screen before you start.</li></ol><button class="btn" data-close>Got it</button>`);try{localStorage.setItem("hint","1")}catch(e){}},1200);
}
async function boot(){
  $("#nav").innerHTML=`<button data-tab="home" class="on">${ic("house")}Home</button><button data-tab="activity">${ic("list-ordered")}Activity</button><button class="add" data-act="add" aria-label="Add">${ic("plus")}</button><button data-tab="debts">${ic("hand-coins")}Debts</button><button data-tab="more">${ic("ellipsis")}More</button>`;
  $("#nav").addEventListener("click",e=>{const b=e.target.closest("[data-tab]");if(b){if(b.dataset.tab==="debts"&&UI.tab!=="debts")UI.debtSeg="owe";go(b.dataset.tab)}});
    const ok=await DB.open();
  if(!ok){$("#lock").innerHTML=`<h2>Storage isn't available</h2><p class="muted" style="text-align:center">This browser blocked saving data (Private Browsing does this). Open the app normally to use it.</p>`;return}
  await loadMeta();
  if(!V.meta||!(await DB.get("vault")))onboarding();
  else Lock.show("unlock",onUnlocked);
  standaloneHint();
  if("serviceWorker" in navigator&&location.protocol==="https:")navigator.serviceWorker.register("sw.js").catch(()=>{});
}
boot();
