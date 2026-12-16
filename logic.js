/* Pure logic: bank SMS parsing, auto-categories, debt payoff planning. No DOM here. */
"use strict";
const MERCHANT_RULES=[
  ["food",/swiggy|zomato|domino|mcdonald|kfc|pizza|restaurant|eatsure|burger|biryani|dhaba|haldiram|subway|faasos|behrouz/i],
  ["groc",/blinkit|zepto|bigbasket|big basket|instamart|dmart|d-mart|grofers|jiomart|reliance fresh|reliance retail|ratnadeep|more retail|spencer|kirana|grocery|supermarket/i],
  ["transport",/uber|\bola\b|olacabs|rapido|irctc|metro|redbus|fastag|namma yatri|blusmart|parking|toll/i],
  ["fuel",/petrol|hpcl|bpcl|iocl|indian ?oil|shell|fuel|bharat petroleum|hindustan petroleum|nayara/i],
  ["shop",/amazon|flipkart|myntra|ajio|meesho|nykaa|tata ?cliq|decathlon|croma|reliance digital|lenskart|ikea|snapdeal/i],
  ["bills",/electricity|bescom|tata power|adani|bses|msedcl|tneb|uppcl|water bill|piped gas|mahanagar gas|indane|bharat ?gas|hp gas|billdesk|bill ?pay/i],
  ["mobile",/airtel|jio|vodafone|\bvi\b|bsnl|act fibernet|hathway|recharge|broadband|postpaid|prepaid/i],
  ["subs",/netflix|spotify|hotstar|prime ?video|youtube|apple\.com|apple services|google ?play|sonyliv|zee5|jiocinema|audible|chatgpt|openai|claude|anthropic/i],
  ["fun",/bookmyshow|pvr|inox|cinepolis|district|paytm insider|steam|playstation/i],
  ["health",/pharmacy|apollo|1mg|pharmeasy|netmeds|hospital|clinic|medplus|diagnostic|lab test|practo|chemist/i],
  ["edu",/udemy|coursera|byju|unacademy|school|college|tuition|\bfees?\b|vedantu|upgrad/i],
  ["travel",/makemytrip|goibibo|indigo|air ?india|vistara|akasa|\boyo\b|cleartrip|booking\.com|airbnb|spicejet|ixigo|yatra|easemytrip/i],
  ["invest",/zerodha|groww|upstox|\bsip\b|mutual fund|kuvera|\bppf\b|\bnps\b|angel one|coin by|indmoney|smallcase|recurring deposit|fixed deposit/i],
  ["emi",/\bemi\b|loan|bajaj fin|nach|ecs|home credit|tata capital|hdb fin|kreditbee|moneyview|navi/i],
  ["card",/credit card payment|card payment|cc payment|card bill|cred club|\bcred\b/i],
  ["cash",/\batm\b|cash withdrawal|cash wdl|withdrawn at|nfs/i],
  ["coffee",/starbucks|chaayos|third wave|blue tokai|\bcafe\b|cafe coffee|\bccd\b|tea|chai/i],
  ["fitness",/cult\.?fit|gym|fitness|decathlon sports/i],
  ["rent",/\brent\b|nobroker|housing\.com|society maintenance|maintenance charges/i],
];
function guessCategory(text,type,learned){
  const t=(text||"").toLowerCase();
  if(learned){const k=merchantKey(text);if(k&&learned[k])return learned[k]}
  if(type==="income"){
    if(/salary|sal for|payroll|\bsal\b/.test(t))return "salary";
    if(/refund|reversal|cashback|reversed/.test(t))return "refund";
    return "otherin";
  }
  for(const [id,re] of MERCHANT_RULES)if(re.test(t))return id;
  return "other";
}
function merchantKey(s){
  return (s||"").toLowerCase().replace(/[^a-z0-9]+/g," ").trim().split(" ").slice(0,2).join(" ");
}
const MONTHS={jan:1,feb:2,mar:3,apr:4,may:5,jun:6,jul:7,aug:8,sep:9,sept:9,oct:10,nov:11,dec:12};
function pad2(n){return String(n).padStart(2,"0")}
function normYear(y){y=+y;if(y<100)y+=2000;return y}
function validDate(y,m,d){
  if(!(m>=1&&m<=12&&d>=1&&d<=31&&y>=2000&&y<=2100))return null;
  const dt=new Date(y,m-1,d);if(dt.getMonth()!==m-1)return null;
  return y+"-"+pad2(m)+"-"+pad2(d);
}
function findDate(t){
  let m;
  if((m=t.match(/\b(20\d{2})[-\/.](\d{1,2})[-\/.](\d{1,2})\b/)))return validDate(+m[1],+m[2],+m[3]);
  if((m=t.match(/\b(\d{1,2})[-\/.\s]?(jan|feb|mar|apr|may|jun|jul|aug|sept?|oct|nov|dec)[a-z]*[-\/.,\s]{0,2}(\d{2,4})\b/i)))return validDate(normYear(m[3]),MONTHS[m[2].toLowerCase()],+m[1]);
  if((m=t.match(/\b(\d{1,2})[-\/.](\d{1,2})[-\/.](\d{2,4})\b/)))return validDate(normYear(m[3]),+m[2],+m[1]);
  return null;
}
const CUR="(?:rs\\.?|inr|₹|rupees)";
function toNum(s){const n=parseFloat(String(s).replace(/,/g,""));return isFinite(n)?n:null}
function findAmount(t){
  const pats=[
    new RegExp("(?:debited|credited|deducted|spent|paid|sent|received|withdrawn|transferred|txn of|transaction of|purchase of)\\s+(?:by|for|with|of|on)?\\s*"+CUR+"?\\s*([\\d,]+(?:\\.\\d{1,2})?)","i"),
    new RegExp(CUR+"\\s*([\\d,]+(?:\\.\\d{1,2})?)","i"),
    new RegExp("([\\d,]+(?:\\.\\d{1,2})?)\\s*"+CUR,"i"),
  ];
  for(const re of pats){const m=t.match(re);if(m){const n=toNum(m[1]);if(n&&n>0&&n<1e8)return n}}
  return null;
}
function cleanMerchant(s){
  s=(s||"").replace(/\b(upi|ref|refno|ref no|txn|imps|neft|rtgs|on|via|a\/c|ac|acct|account|xx\w*|x\d+|\*+\d+|vpa)\b.*$/i,"").replace(/[^A-Za-z0-9@&.' -]/g," ").replace(/\s+/g," ").trim();
  if(s.includes("@"))s=s.split("@")[0].replace(/[._-]+/g," ").replace(/\d{4,}/g,"").trim();
  if(s.length<2)return "";
  return s.slice(0,40).replace(/\b\w/g,c=>c.toUpperCase());
}
function findMerchant(t){
  const pats=[
    /\b(?:at|@)\s+([A-Za-z0-9][A-Za-z0-9&.' *_-]{1,40}?)(?=\s+(?:on|ref|upi|via|txn|avl|avail|using|for|dated|\d{1,2}[-\/])|[.,;]|$)/i,
    /\b(?:to|trf to|transfer to|towards|paid to|sent to)\s+(?:vpa\s+)?([A-Za-z0-9][A-Za-z0-9@&.' _-]{1,50}?)(?=\s+(?:on|ref|upi|via|txn|avl|avail|from|using|is|has|dated|\d{1,2}[-\/])|[.,;(]|$)/i,
    /\b(?:from|by)\s+(?:vpa\s+)?([A-Za-z0-9][A-Za-z0-9@&.' _-]{1,50}?)(?=\s+(?:on|ref|upi|via|txn|avl|avail|to|is|has|dated|\d{1,2}[-\/])|[.,;(]|$)/i,
    /\binfo:?\s*([A-Za-z0-9][A-Za-z0-9@&.' \/_-]{1,40})/i,
  ];
  for(const re of pats){const m=t.match(re);if(m){const c=cleanMerchant(m[1]);if(c&&!/^(your|a\/?c|ac|account|bank|card|the)\b/i.test(c))return c}}
  return "";
}
function findMethod(t){
  if(/\bupi\b|vpa|@ok|@ybl|@paytm|@ibl|@axl/i.test(t))return "UPI";
  if(/credit card|debit card|\bcard\b/i.test(t))return "Card";
  if(/\batm\b|cash/i.test(t))return "Cash";
  return "Bank";
}
function hashStr(s){let h=2166136261;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619)}return (h>>>0).toString(36)}
/* Parse one SMS. Returns null when it isn't a completed debit/credit. */
function parseSMS(raw,fallbackDate){
  if(!raw)return null;
  let t=String(raw).replace(/\s+/g," ").trim();
  if(t.length<12)return null;
  if(/\botp\b|one time password|verification code|will be debited|is due|due on|due date|payment due|reminder|request(ed)? (money|rs)|collect request|has requested|offer|cashback up to|win |pre-?approved|apply now|limit increased/i.test(t))return null;
  const body=t.replace(/(avl\.?\s*bal|avail(?:able)?\.?\s*bal(?:ance)?|a\/c bal|bal(?:ance)?\s*(?:is|:|-)?\s*(?:rs|inr)|available (?:credit )?limit|avl\.? ?lmt|total (?:amt|amount) due)[\s\S]*$/i,"");
  const lower=body.toLowerCase();
  const deb=/\b(debited|spent|sent|paid|withdrawn|deducted|purchase|txn of|transaction of|transferred to|dr\b)/.test(lower);
  const cred=/\b(credited|received|deposited|refund(ed)?|reversed|cr\b)/.test(lower);
  const credToMe=/(credited to your|credited in your|is credited|has been credited|a\/c\s*\S*\s*credited|account\s*\S*\s*credited|received (?:rs|inr|₹)|you(?:'ve| have) received)/.test(lower);
  let type=null;
  if(deb&&!(credToMe&&!/debited from your|is debited|has been debited/.test(lower)))type="expense";
  else if(cred)type="income";
  if(!type)return null;
  const amount=findAmount(body);
  if(!amount)return null;
  const date=findDate(body)||fallbackDate||null;
  const merchant=findMerchant(body);
  return {type,amount,date,merchant,method:findMethod(body),raw:t,hash:hashStr(t.toLowerCase())};
}
/* Split pasted text or the Shortcut's log file into separate messages. */
function splitSMS(text){
  const out=[];
  if(/##SMS##/.test(text)){
    for(const part of text.split(/##SMS##/)){
      const p=part.trim();if(!p)continue;
      const nl=p.indexOf("\n");
      let head=nl>=0?p.slice(0,nl):"",body=nl>=0?p.slice(nl+1):p;
      let d=findDate(head)||null;
      if(!d){const m=head.match(/(\d{1,2})\s+(\w{3})\w*\s+(\d{4})/);if(m&&MONTHS[m[2].toLowerCase()])d=validDate(+m[3],MONTHS[m[2].toLowerCase()],+m[1])}
      if(!d){body=p}
      out.push({text:body.trim(),date:d});
    }
  }else{
    for(const part of text.split(/\n\s*\n+/)){const p=part.trim();if(p)out.push({text:p,date:null})}
  }
  return out;
}
/* Debt payoff simulation. debts: [{id,name,balance,rate(annual %),minPay}] */
function payoffPlan(debts,extra,method){
  const ds=debts.filter(d=>d.balance>0.5).map(d=>({...d,bal:d.balance,rate:+d.rate||0,minPay:+d.minPay||0,paidMonth:null,interest:0}));
  if(!ds.length)return {months:0,interest:0,order:[],ok:true};
  const order=()=>ds.filter(d=>d.bal>0.005).sort(method==="avalanche"?(a,b)=>b.rate-a.rate||a.bal-b.bal:(a,b)=>a.bal-b.bal||b.rate-a.rate);
  const budget=ds.reduce((s,d)=>s+d.minPay,0)+Math.max(0,+extra||0);
  if(budget<=0)return {months:Infinity,interest:0,order:[],ok:false,reason:"nopay"};
  let month=0,totalInt=0;
  while(ds.some(d=>d.bal>0.005)&&month<600){
    month++;
    for(const d of ds)if(d.bal>0.005){const i=d.bal*d.rate/1200;d.bal+=i;d.interest+=i;totalInt+=i}
    let pool=budget;
    for(const d of ds)if(d.bal>0.005&&d.minPay>0){const p=Math.min(d.minPay,d.bal,pool);d.bal-=p;pool-=p}
    for(const d of order()){if(pool<=0.005)break;const p=Math.min(d.bal,pool);d.bal-=p;pool-=p}
    for(const d of ds)if(d.bal<=0.005&&d.paidMonth===null){d.bal=0;d.paidMonth=month}
    if(month>2&&ds.every(d=>d.bal<=0.005||d.bal*d.rate/1200>=budget))break;
  }
  const ok=ds.every(d=>d.bal<=0.005);
  return {ok,months:ok?month:Infinity,interest:totalInt,order:ds.filter(d=>d.paidMonth!==null).sort((a,b)=>a.paidMonth-b.paidMonth).map(d=>({id:d.id,name:d.name,month:d.paidMonth,interest:d.interest})),reason:ok?"":"slow"};
}
if(typeof module!=="undefined")module.exports={parseSMS,splitSMS,guessCategory,merchantKey,payoffPlan,findDate,hashStr};
