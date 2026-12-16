/* Core: helpers, encrypted storage, lock screen, Face ID. */
"use strict";
const $=(s,r=document)=>r.querySelector(s);
const $$=(s,r=document)=>[...r.querySelectorAll(s)];
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const ic=(n,c="")=>`<svg class="i ${c}" viewBox="0 0 24 24" aria-hidden="true">${ICONS[n]||ICONS["circle-dot"]}</svg>`;
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,8);
const nf=new Intl.NumberFormat("en-IN",{maximumFractionDigits:2});
const nf0=new Intl.NumberFormat("en-IN",{maximumFractionDigits:0});
const money=(n,dp)=>"₹"+(dp===0||Math.abs(n)>=1000?nf0:nf).format(Math.round((+n||0)*100)/100);
const moneyAbs=n=>money(Math.abs(n));
const p2=n=>String(n).padStart(2,"0");
const dstr=d=>d.getFullYear()+"-"+p2(d.getMonth()+1)+"-"+p2(d.getDate());
const today=()=>dstr(new Date());
const ymOf=s=>(s||"").slice(0,7);
const thisYM=()=>today().slice(0,7);
const parseD=s=>{const [y,m,d]=(s||today()).split("-").map(Number);return new Date(y,(m||1)-1,d||1)};
const MON=["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
const ymLabel=ym=>{const [y,m]=ym.split("-");return MON[m-1]+" "+y};
const ymShift=(ym,k)=>{const [y,m]=ym.split("-").map(Number);const d=new Date(y,m-1+k,1);return d.getFullYear()+"-"+p2(d.getMonth()+1)};
const dayLabel=s=>{const t=today();if(s===t)return "Today";const y=dstr(new Date(Date.now()-864e5));if(s===y)return "Yesterday";const d=parseD(s);return d.getDate()+" "+MON[d.getMonth()]+(d.getFullYear()!==new Date().getFullYear()?" "+d.getFullYear():"")};
const daysInMonth=ym=>{const [y,m]=ym.split("-").map(Number);return new Date(y,m,0).getDate()};
const sum=(a,f=x=>x)=>a.reduce((s,x)=>s+(+f(x)||0),0);
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));

/* ---------- bytes ---------- */
const enc=new TextEncoder(),dec=new TextDecoder();
const b64=u=>{u=new Uint8Array(u);let s="";for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode.apply(null,u.subarray(i,i+32768));return btoa(s)};
const unb64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
const rand=n=>crypto.getRandomValues(new Uint8Array(n));

/* ---------- crypto ---------- */
const KDF_ITER=600000;
async function kekFrom(secret,salt,iter){
  const base=await crypto.subtle.importKey("raw",enc.encode(secret),"PBKDF2",false,["deriveKey"]);
  return crypto.subtle.deriveKey({name:"PBKDF2",hash:"SHA-256",salt,iterations:iter},base,{name:"AES-GCM",length:256},false,["encrypt","decrypt"]);
}
async function kekFromBytes(bytes){
  const base=await crypto.subtle.importKey("raw",bytes,"HKDF",false,["deriveKey"]);
  return crypto.subtle.deriveKey({name:"HKDF",hash:"SHA-256",salt:enc.encode("kharcha-faceid-v1"),info:new Uint8Array()},base,{name:"AES-GCM",length:256},false,["encrypt","decrypt"]);
}
async function aesEnc(key,bytes){const iv=rand(12);const ct=await crypto.subtle.encrypt({name:"AES-GCM",iv},key,bytes);return {iv:b64(iv),ct:b64(ct)}}
async function aesDec(key,o){return new Uint8Array(await crypto.subtle.decrypt({name:"AES-GCM",iv:unb64(o.iv)},key,unb64(o.ct)))}
async function importDEK(raw){return crypto.subtle.importKey("raw",raw,{name:"AES-GCM"},false,["encrypt","decrypt"])}

/* ---------- IndexedDB ---------- */
const DB={db:null,mem:new Map(),
  open(){return new Promise(res=>{
    try{const r=indexedDB.open("kharcha",1);
      r.onupgradeneeded=()=>r.result.createObjectStore("kv");
      r.onsuccess=()=>{this.db=r.result;res(true)};r.onerror=()=>res(false);r.onblocked=()=>res(false);
    }catch(e){res(false)}})},
  tx(mode,fn){return new Promise((res,rej)=>{const t=this.db.transaction("kv",mode);const st=t.objectStore("kv");const r=fn(st);t.oncomplete=()=>res(r&&r.result);t.onerror=()=>rej(t.error);t.onabort=()=>rej(t.error)})},
  async get(k){if(!this.db)return this.mem.get(k);return this.tx("readonly",s=>s.get(k))},
  async set(k,v){if(!this.db){this.mem.set(k,v);return}return this.tx("readwrite",s=>s.put(v,k))},
  async clear(){if(!this.db){this.mem.clear();return}return this.tx("readwrite",s=>s.clear())},
};

/* ---------- vault (encrypted state) ---------- */
const V={meta:null,dek:null,dekRaw:null,S:null,timer:null,saving:Promise.resolve()};
async function loadMeta(){V.meta=await DB.get("meta")||null;return V.meta}
async function saveMeta(){await DB.set("meta",V.meta)}
async function createVault(pin,initial){
  const dekRaw=rand(32),salt=rand(16);
  const kek=await kekFrom(pin,salt,KDF_ITER);
  V.meta={v:1,salt:b64(salt),iter:KDF_ITER,wrap:await aesEnc(kek,dekRaw),prf:null,fails:0,lockUntil:0,created:Date.now()};
  V.dekRaw=dekRaw;V.dek=await importDEK(dekRaw);V.S=initial;
  await saveMeta();await persistNow();
}
async function unlockWithPin(pin){
  const m=V.meta;const kek=await kekFrom(pin,unb64(m.salt),m.iter);
  let raw;try{raw=await aesDec(kek,m.wrap)}catch(e){return false}
  await openVault(raw);return true;
}
async function openVault(raw){
  V.dekRaw=raw;V.dek=await importDEK(raw);
  const blob=await DB.get("vault");
  V.S=blob?JSON.parse(dec.decode(await aesDec(V.dek,blob))):null;
}
async function changePin(pin){
  const salt=rand(16);const kek=await kekFrom(pin,salt,KDF_ITER);
  V.meta.salt=b64(salt);V.meta.iter=KDF_ITER;V.meta.wrap=await aesEnc(kek,V.dekRaw);await saveMeta();
}
function persist(){clearTimeout(V.timer);V.timer=setTimeout(persistNow,350)}
function persistNow(){clearTimeout(V.timer);if(!V.dek||!V.S)return V.saving;const dek=V.dek,data=enc.encode(JSON.stringify(V.S));
  V.saving=V.saving.then(async()=>{await DB.set("vault",await aesEnc(dek,data))}).catch(e=>{console.error(e);toast("Couldn't save. Make a backup soon.","triangle-alert")});return V.saving}
function wipeMemory(){if(V.dekRaw)V.dekRaw.fill(0);V.dek=null;V.dekRaw=null;V.S=null}

/* Encrypted backup file, protected by a password the user picks. */
async function makeBackup(password){
  const salt=rand(16);const key=await kekFrom(password,salt,KDF_ITER);
  const body=await aesEnc(key,enc.encode(JSON.stringify(V.S)));
  return JSON.stringify({app:"kharcha",kind:"encrypted-backup",v:1,kdf:"PBKDF2-SHA256",iter:KDF_ITER,salt:b64(salt),cipher:"AES-256-GCM",iv:body.iv,data:body.ct,made:new Date().toISOString()});
}
async function readBackup(text,password){
  let o;try{o=JSON.parse(text)}catch(e){throw new Error("This isn't a Kharcha backup file.")}
  if(o.app!=="kharcha"||!o.data)throw new Error("This isn't a Kharcha backup file.");
  const it=clamp(+o.iter||KDF_ITER,100000,5000000);
  const key=await kekFrom(password,unb64(o.salt),it);
  try{return JSON.parse(dec.decode(await aesDec(key,{iv:o.iv,ct:o.data})))}catch(e){throw new Error("Wrong password, or the file is damaged.")}
}

/* ---------- Face ID (WebAuthn passkey + PRF) ---------- */
const FaceID={
  async available(){try{return !!(window.PublicKeyCredential&&await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable())}catch(e){return false}},
  async enroll(){
    const prfSalt=rand(32);
    const cred=await navigator.credentials.create({publicKey:{
      challenge:rand(32),rp:{name:"Kharcha",id:location.hostname},
      user:{id:rand(16),name:"Kharcha lock",displayName:"Kharcha app lock"},
      pubKeyCredParams:[{type:"public-key",alg:-7},{type:"public-key",alg:-257}],
      authenticatorSelection:{authenticatorAttachment:"platform",userVerification:"required",residentKey:"preferred"},
      timeout:60000,extensions:{prf:{eval:{first:prfSalt}}}}});
    const ext=cred.getClientExtensionResults?cred.getClientExtensionResults():{};
    const rec={credId:b64(cred.rawId),salt:b64(prfSalt)};
    let out=ext.prf&&ext.prf.results&&ext.prf.results.first;
    if(!out){if(ext.prf&&ext.prf.enabled===false)throw new Error("noprf");return {pending:rec}}
    await this.save(rec,out);return {done:true};
  },
  async assert(rec){
    const a=await navigator.credentials.get({publicKey:{challenge:rand(32),rpId:location.hostname,
      allowCredentials:[{type:"public-key",id:unb64(rec.credId),transports:["internal","hybrid"]}],
      userVerification:"required",timeout:60000,extensions:{prf:{eval:{first:unb64(rec.salt)}}}}});
    const ext=a.getClientExtensionResults?a.getClientExtensionResults():{};
    const out=ext.prf&&ext.prf.results&&ext.prf.results.first;
    if(!out)throw new Error("noprf");
    return new Uint8Array(out);
  },
  async save(rec,out){const k=await kekFromBytes(new Uint8Array(out));V.meta.prf={...rec,wrap:await aesEnc(k,V.dekRaw)};await saveMeta()},
  async unlock(){const rec=V.meta.prf;const out=await this.assert(rec);const k=await kekFromBytes(out);const raw=await aesDec(k,rec.wrap);await openVault(raw)},
};

/* ---------- toast ---------- */
let toastT;
function toast(msg,icon="check"){const t=$("#toast");t.innerHTML=ic(icon)+`<span>${esc(msg)}</span>`;t.classList.add("on");clearTimeout(toastT);toastT=setTimeout(()=>t.classList.remove("on"),2600)}

/* ---------- lock screen ---------- */
const Lock={pin:"",mode:"unlock",first:"",onDone:null,busy:false,
  show(mode,onDone){
    this.mode=mode;this.pin="";this.first="";this.onDone=onDone;
    const L=$("#lock");L.classList.remove("gone","hide");
    const title={unlock:"Enter your PIN",create:"Create a 6-digit PIN",confirm:"Type it once more",change:"Choose a new PIN"}[mode];
    const sub={unlock:"Your data is encrypted with it.",create:"It encrypts everything you save. Keep it safe: without it, the data can't be opened.",confirm:"So we know it's right.",change:"Your data stays encrypted with the new PIN."}[mode];
    const face=mode==="unlock"&&V.meta&&V.meta.prf;
    L.innerHTML=`<img class="logo" src="img/icon-192.png" alt="">
      <h2 id="lt">${esc(title)}</h2><div class="muted" id="ls" style="text-align:center;max-width:300px;font-size:14px">${esc(sub)}</div>
      <div class="dots" id="dots">${"<i></i>".repeat(6)}</div>
      <div class="pad">${[1,2,3,4,5,6,7,8,9].map(n=>`<button data-k="${n}">${n}</button>`).join("")}
      <button class="ghost" data-k="face" aria-label="Unlock with Face ID" ${face?"":"style=visibility:hidden"}>${ic("scan-face")}</button>
      <button data-k="0">0</button><button class="ghost" data-k="del" aria-label="Delete">${ic("delete")}</button></div>
      ${mode==="change"?`<button class="btnsm ghost" style="margin-top:22px" data-k="cancel">Cancel</button>`:""}`;
    L.onclick=e=>{const b=e.target.closest("[data-k]");if(b)this.key(b.dataset.k)};
    this.checkLockout();
  },
  hide(){const L=$("#lock");L.classList.add("gone");setTimeout(()=>{L.classList.add("hide");L.innerHTML=""},450)},
  draw(){$$("#dots i").forEach((d,i)=>d.classList.toggle("f",i<this.pin.length))},
  shake(msg){const d=$("#dots");d.classList.remove("shake");void d.offsetWidth;d.classList.add("shake");if(msg)$("#ls").textContent=msg;this.pin="";setTimeout(()=>this.draw(),300)},
  checkLockout(){
    if(this.mode!=="unlock"||!V.meta)return false;
    const left=Math.ceil(((V.meta.lockUntil||0)-Date.now())/1000);
    if(left>0){$("#ls").textContent=`Too many wrong tries. Try again in ${left>90?Math.ceil(left/60)+" min":left+" s"}.`;clearTimeout(this.lt);this.lt=setTimeout(()=>{if(!$("#lock").classList.contains("gone"))this.checkLockout()},1000);return true}
    return false;
  },
  async key(k){
    if(this.busy)return;
    if(k==="cancel"){this.hide();return}
    if(k==="face"){this.face();return}
    if(this.checkLockout())return;
    if(k==="del"){this.pin=this.pin.slice(0,-1);this.draw();return}
    if(this.pin.length>=6)return;
    this.pin+=k;this.draw();
    if(this.pin.length<6)return;
    const pin=this.pin;
    if(this.mode==="create"||this.mode==="change"){this.first=pin;this.mode=this.mode==="change"?"confirm2":"confirm";$("#lt").textContent="Type it once more";$("#ls").textContent="So we know it's right.";this.pin="";setTimeout(()=>this.draw(),180);return}
    if(this.mode==="confirm"||this.mode==="confirm2"){
      if(pin!==this.first){this.mode=this.mode==="confirm2"?"change":"create";$("#lt").textContent="PINs didn't match";this.shake("Start again with a new PIN.");return}
      if(/^(\d)\1{5}$|^123456$|^654321$|^000000$/.test(pin)){this.mode=this.mode==="confirm2"?"change":"create";$("#lt").textContent="Pick a harder PIN";this.shake("Avoid 123456 or the same digit six times.");return}
      this.busy=true;$("#ls").textContent="Encrypting…";const cb=this.onDone;try{await cb(pin)}finally{this.busy=false}return;
    }
    this.busy=true;$("#ls").textContent="Checking…";
    const ok=await unlockWithPin(pin).catch(()=>false);
    this.busy=false;
    if(ok){V.meta.fails=0;V.meta.lockUntil=0;await saveMeta();this.hide();this.onDone&&this.onDone();return}
    V.meta.fails=(V.meta.fails||0)+1;
    if(V.meta.fails>=5)V.meta.lockUntil=Date.now()+Math.min(3600,30*2**(V.meta.fails-5))*1000;
    await saveMeta();
    this.shake(V.meta.fails>=5?"":`Wrong PIN. ${Math.max(0,5-V.meta.fails)} tries before a wait.`);
    this.checkLockout();
  },
  async face(){
    if(!V.meta||!V.meta.prf||this.busy)return;
    this.busy=true;$("#ls").textContent="Looking for Face ID…";
    try{await FaceID.unlock();this.busy=false;V.meta.fails=0;await saveMeta();this.hide();this.onDone&&this.onDone()}
    catch(e){this.busy=false;$("#ls").textContent=e&&e.message==="noprf"?"Face ID unlock isn't supported here. Use your PIN.":"Face ID didn't unlock. Use your PIN."}
  },
};
