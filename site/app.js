{
const $=i=>document.getElementById(i),esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const WD=["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"],MO=["January","February","March","April","May","June","July","August","September","October","November","December"];
const mem={get(k,d){try{return JSON.parse(localStorage.getItem("y2."+k))??d}catch{return d}},set(k,v){try{localStorage.setItem("y2."+k,JSON.stringify(v))}catch{}}};

/* ---------- which class ---------- */
// Only the classes this person may see: the database sends the live ones, and all of them to an admin. Until then: last time's list, or the home class.
const heard=mem.get("classes",[]);let CLASSES=Array.isArray(heard)&&heard.length&&heard.every(c=>c?.id&&Array.isArray(c.groups))?heard:[HOME];
const classOf=id=>CLASSES.find(c=>c.id===id)||BUILTIN.find(c=>c.id===id),own1=()=>CLASSES.find(c=>c.id===V.cls)||HOME,cls=()=>V.as&&classOf(V.as)||own1(),files=()=>FILES[cls().id]||NOFILES,home=()=>Object.hasOwn(FILES,cls().id),groups=()=>cls().groups;

/* ---------- dates: plain strings, Bucharest clock ---------- */
const D=d=>new Date(d+"T12:00:00Z"),iso=x=>x.toISOString().slice(0,10),add=(d,n)=>{const x=D(d);x.setUTCDate(x.getUTCDate()+n);return iso(x)};
const wd=d=>D(d).getUTCDay(),monday=d=>add(d,-((wd(d)+6)%7)),diff=(a,b)=>Math.round((D(b)-D(a))/864e5);
const roParts=t=>Object.fromEntries(new Intl.DateTimeFormat("en-GB",{timeZone:"Europe/Bucharest",year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",hourCycle:"h23"}).formatToParts(t).map(p=>[p.type,p.value]));
const today=()=>{const p=roParts(new Date());return `${p.year}-${p.month}-${p.day}`};
const long=d=>`${WD[wd(d)]} ${+d.slice(8)} ${MO[+d.slice(5,7)-1]}`,short=d=>`${WD[wd(d)].slice(0,3)} ${+d.slice(8)} ${MO[+d.slice(5,7)-1].slice(0,3)}`;
const mins=t=>+t.slice(0,2)*60+ +t.slice(3),km=(a,b)=>Math.hypot((a[0]-b[0])*111.2,(a[1]-b[1])*79.4);
const FIRST="2026-10-01",LAST="2027-06-30";
/* A school year is named by the year it starts in, and changes on 21 September, the day after the credit deadline. */
const AY=+FIRST.slice(0,4),ayOf=d=>+d.slice(0,4)-(d.slice(5)<"09-21"?1:0),nowAY=()=>ayOf(today()),stale=()=>nowAY()>AY,yearOf=c=>+(/-([1-6])$/.exec(c.id)||[])[1]||0;
const asks=()=>!!V.grp&&!V.as&&V.ay<nowAY()&&V.done!==V.ay; // someone who last chose a class in an earlier school year
const clamp=d=>d<FIRST?FIRST:d>LAST?LAST:d;
const isD=d=>/^\d{4}-\d\d-\d\d$/.test(d||"");
const dates=()=>{const o=data.settings.dates||{},r={...DATES,...files().DATES};for(const k in r)if(isD(o[k]))r[k]=o[k];return r};
const daysOff=()=>{const o={...HOL};for(const[d,n]of Object.entries(data.settings.off||{}))if(n)o[d]=String(n);else delete o[d];return o};
function status(d){
  const t=dates();
  if(d<FIRST||d>LAST)return{k:"off",n:"Outside the academic year"};
  const h=daysOff()[d];if(h)return{k:"off",n:h};
  if(d<t.wb)return{k:"class",n:"Semester 1 classes",sem:1};
  if(d<t.back)return{k:"off",n:"Winter break"};
  if(d<t.ex1)return{k:"class",n:"Semester 1 classes",sem:1};
  if(d<=t.ex1e)return{k:"exam",n:"Winter exam session, no classes"};
  if(d<t.s2)return{k:"off",n:"Break between semesters"};
  if(d<t.ex2)return{k:"class",n:"Semester 2 classes",sem:2};
  if(d<=t.ex2e)return{k:"exam",n:"Summer exam session, no classes"};
  return{k:"off",n:"Summer break"};
}
function weekNo(d){ // teaching weeks: week 1 is Monday 5 October, the winter break week is skipped
  const m=monday(d),t=dates(),s2=monday(t.s2);
  if(m>=s2&&m<t.ex2)return 1+diff(s2,m)/7;
  if(m<"2026-10-05"||m>=t.ex1||m==="2026-12-28")return 0;
  return 1+diff("2026-10-05",m)/7-(m>"2026-12-28"?1:0);
}
const parity=d=>{const n=weekNo(d);return n?((n%2===1)!==!!data.settings.main?.flip?"odd":"even"):""};

/* ---------- shared data ---------- */
const data={changes:{},exams:{},news:{},tasks:{},settings:{},roster:{},attendance:{}};
let db=null,mode="wait",edit=false,dl=null,lead=false,admin=null,accounts=null; // lead: leader of the class on screen. admin: every class
const toast=(t,undo)=>{const e=$("toast");e.textContent=t;if(undo){const b=document.createElement("button");b.textContent="Undo";b.onclick=()=>{e.hidden=true;undo()};e.append(" ",b)}e.hidden=false;clearTimeout(toast.t);toast.t=setTimeout(()=>e.hidden=true,undo?10000:4500)};
let saving=0;
async function save(col,id,obj){
  const old=data[col][id];
  if(obj)data[col][id]=obj;else delete data[col][id];
  render();
  if(mode==="local"){mem.set("data",data);return true}
  saving++;
  try{if(obj)await db.doc(col+"/"+id).set(obj);else await db.doc(col+"/"+id).delete();return true}
  catch(e){if(old)data[col][id]=old;else delete data[col][id];render();toast("Not saved. "+(e?.code==="invalid_argument"?"Only the owner and editors can change this.":"Check your connection and try again."))}
  finally{saving--}
}
const newId=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
function listen(cols){for(const c of cols)db.collection(c).onSnapshot(s=>{data[c]=Object.fromEntries(s.docs.map(x=>[x.id,x.data()]));render()},()=>toast("Live changes stopped. Reload the page to see the latest."))}
async function connect(){
  if(window.SITE)return site();
  if(!window.claude?.use){mode="local";edit=lead=true;const d=mem.get("data",null);if(d)Object.assign(data,d);render();return}
  window.claude.use("downloads").then(x=>{dl=x;render()});
  const [d,u]=await Promise.all([window.claude.use("db"),window.claude.use("user")]);
  db=d;mode=db?"db":"none";
  if(db){edit=lead=!!(await u?.canEdit().catch(()=>false));listen(["changes","exams","news","settings"]);if(edit)listen(["tasks","roster","attendance"])}
  render();
}

/* ---------- public site: small REST store, leader sign-in ---------- */
let auth=mem.get("auth",null),timer=0;
const api=(p,o={})=>fetch(SITE.url+p,{...o,headers:{apikey:SITE.key,"Content-Type":"application/json",...(auth?{Authorization:"Bearer "+auth.t}:{}),...o.headers}});
async function authCall(path,body){
  const r=await fetch(SITE.url+"/auth/v1/"+path,{method:"POST",body:JSON.stringify(body),headers:{apikey:SITE.key,"Content-Type":"application/json"}}),j=await r.json().catch(()=>({}));
  if(!r.ok)throw{status:r.status,code:j.error_code||j.code};
  if(!j.access_token)throw{done:1};
  auth={t:j.access_token,r:j.refresh_token,x:Date.now()+(j.expires_in-90)*1000,m:j.user?.email||auth?.m||"",u:j.user?.id||auth?.u};mem.set("auth",auth);
}
const token=(body,kind)=>authCall("token?grant_type="+kind,body),signUp=v=>authCall("signup",{email:v.email,password:v.password});
/* Google sign-in: leave for Google with a one-time secret, come back with ?code= */
let google=false;
const b64=b=>btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g,"-").replace(/\//g,"_").replace(/=/g,"");
async function toGoogle(){
  const v=b64(crypto.getRandomValues(new Uint8Array(48))),c=b64(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(v)));mem.set("pkce",v);
  location.href=`${SITE.url}/auth/v1/authorize?provider=google&redirect_to=${encodeURIComponent(location.origin+location.pathname)}&code_challenge=${c}&code_challenge_method=s256`;
}
async function fromGoogle(){
  const q=new URLSearchParams(location.search),h=new URLSearchParams(location.hash.slice(1)),code=q.get("code"),v=mem.get("pkce",null);
  if(!code&&!q.get("error")&&!h.get("error"))return;
  mem.set("pkce",null);history.replaceState(null,"",location.pathname+(h.get("error")?"":location.hash));
  try{if(!code||!v)throw 0;await authCall("token?grant_type=pkce",{auth_code:code,code_verifier:v});return 1}catch{toast("Google sign-in did not work. Try again.")}
}
const gBtn=()=>google?`<button type="button" class="btn" data-act="google">Continue with Google</button>`:"";
/* a signed-in person's own choices, readable only by them */
const mine=()=>({cls:own1().id,ay:V.ay,done:V.done,grp:V.grp,hide:V.hide,own:V.own.map(({n,...o})=>o),hour:V.hour,list:V.list,name:V.name});
async function loadMe(){
  if(!auth?.u)return;const r=await api("/rest/v1/schedule_users?select=data");if(!r.ok)return;const d=(await r.json())[0]?.data;
  const fresh1=V.own.filter(o=>o.n);if(!d){if(V.grp)saveMe();return}
  if((+d.ay||2026)<V.ay&&V.grp){V.name||=text(d.name).slice(0,40);mem.set("name",V.name);return saveMe()} // the new year was already chosen on this device
  if(Array.isArray(d.own)||fresh1.length){V.own=[...(d.own||[]),...fresh1.filter(o=>!(d.own||[]).some(r=>r.id===o.id))].filter(o=>o&&typeof o.id==="string"&&isD(o.date)&&okT(o.s)&&okT(o.e)).map(({n,...o})=>o).slice(0,60);if(fresh1.length)setTimeout(saveMe)}
  V.ay=+d.ay||2026;V.done=+d.done||0;if(classOf(d.cls))V.cls=d.cls;if((classOf(V.cls)||HOME).groups.includes(d.grp)){V.grp=d.grp;V.pick=0}if(Array.isArray(d.hide))V.hide=d.hide.filter(k=>typeof k==="string"&&k.length<60).slice(0,100);if(okT(d.hour))V.hour=d.hour;V.list=d.list?1:0;if(typeof d.name==="string")V.name=d.name.slice(0,40);
  for(const[k,v]of Object.entries(mine()))mem.set(k,v);
}
async function saveMe(){if(!auth?.u)return;await fresh();if(auth)api("/rest/v1/schedule_users?on_conflict=uid",{method:"POST",headers:{Prefer:"resolution=merge-duplicates,return=minimal"},body:JSON.stringify({uid:auth.u,data:mine()})}).then(r=>{if(!r.ok)throw 0}).catch(()=>toast("Your choice is saved on this device only."))}
const pref=(k,v)=>{V[k]=v;mem.set(k,v);saveMe()};
let renewing;const fresh=()=>renewing||=renew().finally(()=>renewing=null);
async function renew(){if(auth&&Date.now()>auth.x)try{await token({refresh_token:auth.r},"refresh_token")}catch(e){if(e.status)signOut()}}
function signOut(){if(auth)api("/auth/v1/logout?scope=local",{method:"POST"}).catch(()=>{});auth=null;edit=lead=false;admin=accounts=null;leaveAs();V.own=[];mem.set("own",[]);V.name="";mem.set("name","");$("v-me").textContent="";mem.set("auth",null);CLASSES=[own1()];mem.set("classes",CLASSES);pull().catch(()=>{});for(const c of["tasks","roster","attendance"])data[c]={};render()}
async function pull(){
  await fresh();
  const cr=await api("/rest/v1/schedule_classes?select=id,name,short,groups&order=name").catch(()=>0),cl=cr&&cr.ok?await cr.json():[],was=JSON.stringify(CLASSES);if(cl.length){CLASSES=cl;mem.set("classes",cl)}
  const at=cls().id,r=await api("/rest/v1/schedule_docs?select=col,id,data&cls=eq."+at);if(!r.ok)throw{code:"unavailable"};
  const rows=await r.json(),n=Object.fromEntries(Object.keys(data).map(k=>[k,{}]));
  for(const x of rows)if(n[x.col])n[x.col][x.id]=x.data;
  let ld=false;if(auth){
    if(admin===null){const a=await api("/rest/v1/schedule_admins?select=uid");admin=a.ok&&(await a.json()).length>0}
    const l=await api(`/rest/v1/schedule_leaders?select=uid&cls=eq.${at}&uid=eq.${encodeURIComponent(auth.u||"")}`);ld=l.ok&&(await l.json()).length>0}
  const ed=ld||!!admin;
  if(at!==cls().id)return; // the person changed class meanwhile
  if(was!==JSON.stringify(CLASSES)||ed!==edit||ld!==lead||JSON.stringify(n)!==JSON.stringify(data)){Object.assign(data,n);edit=ed;lead=ld;if(!$("dlg").open)render()}
}
async function site(){
  mode=SITE.url?"site":"none";if(!SITE.url)return render();
  db={doc:p=>{const[col,id]=p.split("/"),ok=r=>{if(!r.ok)throw{code:r.status===401||r.status===403?"invalid_argument":"unavailable"}};return{
    async set(d){await fresh();ok(await api("/rest/v1/schedule_docs?on_conflict=cls,col,id",{method:"POST",headers:{Prefer:"resolution=merge-duplicates,return=minimal"},body:JSON.stringify({cls:cls().id,col,id,data:d})}))},
    async delete(){await fresh();ok(await api(`/rest/v1/schedule_docs?cls=eq.${cls().id}&col=eq.${col}&id=eq.${encodeURIComponent(id)}`,{method:"DELETE"}))}}}};
  render();const go=()=>document.hidden||saving?0:pull().catch(()=>{});
  api("/auth/v1/settings").then(r=>r.json()).then(s=>{google=!!s.external?.google;if(google&&!$("dlg").open)render()}).catch(()=>{});
  const back=await fromGoogle();
  await pull().catch(()=>toast("Class changes could not be loaded. The timetable below may be out of date."));
  if(auth)await loadMe().then(()=>pull()).catch(()=>{});if(back)welcome();
  clearInterval(timer);timer=setInterval(go,60000);document.addEventListener("visibilitychange",go);render();
}

/* ---------- schedule ---------- */
const V={cls:mem.get("cls",""),as:"",asg:"",ay:mem.get("ay",2026),done:mem.get("done",0),view:"day",day:null,week:null,grp:mem.get("grp",null),hide:mem.get("hide",[]),own:mem.get("own",[]),hour:mem.get("hour","20:00"),list:mem.get("list",0),exw:mem.get("exw",0),name:mem.get("name",""),tab:"home",ag:"",wg:"",aw:null,msg:null};
const grp=()=>edit&&V.view==="week"&&groups().includes(V.wg)?V.wg:groups().includes(V.as?V.asg:V.grp)?V.as?V.asg:V.grp:groups()[0];
const TYPES=["Lecture","Seminar","Practical","Appointment","Other"];
const okT=t=>/^\d\d:\d\d$/.test(t||"")?t:"",place=k=>PLACES[k]?k:"",spot=c=>c.place==="online"?{online:1,place:"",room:""}:{online:0,place:place(c.place),room:String(c.room||"")},spotOf=x=>x.online?"online":x.place;
const text=(v,d="")=>String(v||d);
function exams(all){
  const own=Object.entries(data.exams).filter(([,o])=>o.k==="add"&&isD(o.date)).map(([id])=>({id,own:1,date:"",title:"Exam",fmt:"",warn:"",info:"",subj:"",place:""}));
  return [...files().EXAMS,...own].filter(x=>data.exams[x.id]?.k!=="gone").map(x=>{const o=data.exams[x.id];return o?{...x,title:text(o.title,x.title),fmt:text(o.fmt,x.fmt),date:isD(o.date)?o.date:x.date,s:okT(o.s),e:okT(o.e),...spot(o),...(o.place!=="online"&&!place(o.place)?{place:x.place}:{}),warn:o.sure?"":x.warn,note:text(o.note),ed:1}:x}).filter(x=>all||!isHidden(x.subj,"Exam",x.id)).sort((a,b)=>(a.date+(a.s||"99")).localeCompare(b.date+(b.s||"99")));
}
const semester=(d=today())=>d<dates().s2?1:2; // each semester has its own timetable: nothing weekly carries over
/* what one person has taken out of their own schedule: "ana" (all of it), "ana|Practical", or the id of an added class */
const isHidden=(subj,type,id)=>!V.as&&(V.hide.includes(subj)||V.hide.includes(subj+"|"+type)||(!!id&&V.hide.includes(id)));
const WKS=["","odd","even","some"];
/* A weekly change counts from its own week on: {…, since: that Monday, prev: what it was before}. */
const verAt=(c,d)=>{while(c&&c.since&&d<c.since)c=c.prev;return c||null},clean=({since,prev,...o})=>o;
function evolve(id,next,date){
  const since=monday(date);let p=data.changes[id]||null;while(p&&p.since&&p.since>=since)p=p.prev||null;
  return p?.k==="add"&&!p.since&&p.date>=since?clean(next):{...clean(next),since,prev:p};
}
function tt(g,gone,d=today()){ // the normal week of one group, with the leader's every-week changes
  return files().TT.filter(t=>t.g.includes(g)).map(t=>[t,verAt(data.changes[t.sid],d)]).filter(([,c])=>(c?.k==="gone")===!!gone).map(([t,c])=>{const s=SUBJ[t.subj],x={...t,ot:t.type,title:s[0],color:s[1],prof:t.by||s[2]};
    return c?.k==="base"?{...x,wd:+c.wd||x.wd,s:okT(c.s)||x.s,e:okT(c.e)||x.e,title:text(c.title,x.title),type:text(c.type,x.type),...spot(c),note:text(c.note),wk:WKS.includes(c.wk)?c.wk:x.wk,base:1}:x});
}
const baseDoc=x=>({k:"base",wd:String(x.wd),s:x.s,e:x.e,title:x.title,type:x.type,place:spotOf(x),room:x.room||"",wk:x.wk.replace("?",""),note:x.note||""});
const dayChange=(x,c)=>{if(!c)return x;if(c.k==="note"){x.note=text(c.note);return x}x.note=text(c.note,x.note);if(c.k==="cancel")x.off=1;if(c.k!=="cancel"||c.to){x.s=okT(c.s)||x.s;x.e=okT(c.e)||x.e;Object.assign(x,spot(c));x.title=text(c.title,x.title);x.ed=1}return x};
/* An extra class can belong to a course that is already there: `subj` for a course of the class file, `like` for one the leader added. */
const subjOf=c=>files().SUBJ.includes(c.subj)?c.subj:"";
const kin=(x,same)=>{if(x.like)return{sid:x.like};if(!x.add||!x.subj)return null;const l=files().TT.filter(t=>t.subj===x.subj),g=l.filter(t=>x.g?.some(k=>k==="all"||t.g.includes(k)));return[...g,...l].find(t=>t.type===x.type)||(same?null:l[0]||null)};
const courses=()=>{const m=new Map(home()?files().SUBJ.map(k=>[k,SUBJ[k][0]]):[]);for(const[id,c]of Object.entries(data.changes))if(c.k==="add"&&c.type!=="Appointment"&&!subjOf(c)&&!c.like&&![...m.values()].some(t=>low(t)===low(text(c.title))))m.set(id,text(c.title,"Class"));return[...m].sort((a,b)=>a[1].localeCompare(b[1]))},low=t=>t.trim().toLowerCase();
const span=wk=>/^w\d/.test(wk||"")?wk.slice(1).split("-").map(Number):null;
const wkOn=(wk,d)=>{const w=span(wk),n=w&&weekNo(d);return w?n>=w[0]&&n<=w[1]:(wk!=="odd"&&wk!=="even")||parity(d)===wk};
function planned(d,g,all){ // what the normal weeks say for this day, before changes for one day. all: also the subjects this person has hidden
  const st=status(d),out=[],w=wd(d),put=x=>out.push({...x,date:d,od:d,bid:x.sid,ck:x.sid+"."+d});
  if(st.k==="class"&&st.sem===1)for(const t of tt(g,0,d))if(t.wd===w&&(all||!isHidden(t.subj,t.ot))&&wkOn(t.wk.replace("?",""),d))put(t);
  for(const[id,doc]of Object.entries(data.changes)){
    if(doc.k!=="add"||(!all&&!V.as&&(V.hide.includes(id)||V.hide.includes(doc.like))))continue;const c=verAt(doc,d),sj=c&&subjOf(c);if(sj&&!all&&isHidden(sj,c.type))continue;if(!c||!okT(c.s)||!okT(c.e)||(c.g!=="all"&&c.g!==g))continue;
    if(!(c.weekly?wd(c.date)===w&&d>=c.date&&d<=(c.until||LAST)&&st.k==="class"&&semester(d)===semester(c.date)&&wkOn(c.wk,d):c.date===d))continue;
    put({sid:id,add:1,weekly:!!c.weekly,s:c.s,e:c.e,title:text(c.title,"Class"),type:text(c.type,"Other"),...spot(c),note:text(c.note),color:sj?SUBJ[sj][1]:c.type==="Appointment"?"#cfeeea":"#ffd9b8",prof:sj?SUBJ[sj][2]:"",...(sj?{subj:sj,ot:c.type}:{}),like:text(c.like),wk:c.weekly&&WKS.includes(c.wk)?c.wk:"",g:[c.g]});
  }
  if(!all&&g===grp())for(const o of V.own)if(o.c===cls().id&&(o.weekly?wd(o.date)===w&&d>=o.date&&d<=(o.until||LAST)&&st.k==="class"&&semester(d)===semester(o.date)&&wkOn(o.wk,d):o.date===d))
    put({sid:"me-"+o.id,mine:1,weekly:!!o.weekly,s:o.s,e:o.e,title:text(o.title,"Class"),type:text(o.type,"Other"),...spot(o),note:text(o.note),color:"#e6dcff",prof:"",wk:o.weekly&&WKS.includes(o.wk)?o.wk:"",g:[g]});
  return out;
}
function classes(d,g=grp(),all){
  const out=planned(d,g,all).filter(x=>{const c=data.changes[x.ck];return!(c?.to&&c.to!==d)}).map(x=>dayChange(x,data.changes[x.ck]));
  for(const[ck,c]of Object.entries(data.changes)){ // classes moved here from another day
    if(c.to!==d)continue;const i=ck.lastIndexOf("."),sid=ck.slice(0,i),from=ck.slice(i+1);if(!isD(from)||from===d)continue;
    const x=planned(from,g,all).find(x=>x.sid===sid);if(x)out.push(dayChange({...x,date:d,sid:sid+"@"+from},c));
  }
  return out.sort((a,b)=>a.s.localeCompare(b.s));
}
const notesOn=(d,gs)=>Object.entries(data.news).filter(([,n])=>isD(n.day)&&(n.g==="all"||gs.includes(n.g))&&(n.day===d||(n.weekly&&d>n.day&&wd(d)===wd(n.day)&&semester(d)===semester(n.day)&&status(d).k==="class"))).map(([id,n])=>{const s=okT(n.s);return{id,g:n.g,text:text(n.text),date:d,s,e:s&&(okT(n.e)>s?n.e:hourAfter(s)),weekly:!!n.weekly}}).sort((a,b)=>a.s.localeCompare(b.s));
const hourAfter=s=>s<"23:00"?String(+s.slice(0,2)+1).padStart(2,"0")+s.slice(2):"23:59";
const items=(d,g=grp())=>[...classes(d,g),...exams().filter(x=>x.date===d).map(x=>({...x,exam:1,title:x.title+" exam",type:"Exam",color:"",prof:SUBJ[x.subj]?.[2]||""}))].sort((a,b)=>(a.s||"99").localeCompare(b.s||"99"));
const where=x=>x.online?"Online, from home":[x.room,x.place&&PLACES[x.place].n].filter(Boolean).join(", ")||"Place not known yet";
const time=x=>x.s?(x.e?`${x.s} to ${x.e}`:x.s):"Time not known yet";
const onMap=k=>!!PLACES[k]?.ll,gmap=k=>"https://www.google.com/maps/search/?api=1&query="+encodeURIComponent(PLACES[k].q);
const nextDay=d=>{for(let i=0;i<120;i++,d=add(d,1))if(items(d).some(x=>!x.off))return d;return null};
const wkText=x=>span(x.wk)?weeksOf(x.wk):x.wk==="some"?"Not every week":x.wk.endsWith("?")?`Week pattern to confirm`:x.wk?`${x.wk[0].toUpperCase()+x.wk.slice(1)} weeks`:"";
function clash(x){ // an exam against the group's own classes and other exams that day
  if(!x.s)return[];const s=mins(x.s),e=x.e?mins(x.e):s+1;
  return classes(x.date).filter(c=>!c.off&&mins(c.s)<e&&mins(c.e)>s);
}

/* ---------- real street map on canvas ---------- */
const BB=[26.094,44.4045],KX=.714,W=7200*KX,HH=4000,XY=ll=>[(ll[1]-BB[0])*1e5*KX,HH-(ll[0]-BB[1])*1e5];
let paths;
function build(){
  const mk=(list,close)=>{const p=new Path2D();for(const a of list){let x=a[0],y=a[1];p.moveTo(x*KX,HH-y);for(let i=2;i<a.length;i+=2){x+=a[i];y+=a[i+1];p.lineTo(x*KX,HH-y)}if(close)p.closePath()}return p};
  paths={a:mk(MAP.road.a),b:mk(MAP.road.b),c:mk(MAP.road.c),m:mk(MAP.road.m),water:mk(MAP.water,1),park:mk(MAP.park,1)};
}
function mapView(host,mini){
  host.innerHTML=`<canvas aria-label="Street map of Bucharest with the teaching places"></canvas><div class="pins"></div>`+(mini?"":`<div class="zoom"><button class="btn" id="zin" aria-label="Zoom in">+</button><button class="btn" id="zout" aria-label="Zoom out">−</button><button class="btn" id="zfit" aria-label="Show all places">⤢</button></div>`);
  const cv=host.querySelector("canvas"),pins=host.querySelector(".pins"),cx=cv.getContext("2d");
  let z=.1,ox=0,oy=0,keys=[],hot=[],raf=0,fitted=false;
  const size=()=>[host.clientWidth,host.clientHeight];
  function fit(ks=hot.length?hot:keys){
    const[w,h]=size();if(!w)return;
    const p=ks.map(k=>XY(PLACES[k].ll)),xs=p.map(a=>a[0]),ys=p.map(a=>a[1]);
    const x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys);
    z=Math.min((w-(w<500?110:190))/Math.max(x1-x0,1),(h-130)/Math.max(y1-y0,1),.42);z=Math.max(z,w/W,h/HH);
    ox=w/2-(x0+x1)/2*z;oy=h/2-(y0+y1)/2*z+16;fitted=true;draw();
  }
  function draw(){cancelAnimationFrame(raf);raf=requestAnimationFrame(paint)}
  function paint(){
    const[w,h]=size();if(!w)return;const r=Math.min(devicePixelRatio||1,2);
    if(cv.width!==Math.round(w*r)||cv.height!==Math.round(h*r)){cv.width=Math.round(w*r);cv.height=Math.round(h*r)}
    // stay over the mapped area
    z=Math.max(z,w/W,h/HH);ox=Math.min(0,Math.max(w-W*z,ox));oy=Math.min(0,Math.max(h-HH*z,oy));
    const cs=getComputedStyle(host),probe=draw.p||(draw.p=document.createElement("i"));if(!probe.isConnected)host.append(probe);
    const col=n=>{probe.style.color=`var(--m-${n})`;return getComputedStyle(probe).color};
    const C={land:col("land"),road:col("road"),big:col("big"),water:col("water"),park:col("park"),txt:col("txt")};
    cx.setTransform(r,0,0,r,0,0);cx.fillStyle=C.land;cx.fillRect(0,0,w,h);
    cx.setTransform(r*z,0,0,r*z,r*ox,r*oy);cx.lineCap=cx.lineJoin="round";
    cx.fillStyle=C.park;cx.fill(paths.park);cx.fillStyle=C.water;cx.fill(paths.water);
    const ln=(p,c,px)=>{cx.strokeStyle=c;cx.lineWidth=px/z;cx.stroke(p)},s=Math.max(1,Math.min(3.2,z*6));
    ln(paths.c,C.road,1.1*s);ln(paths.b,C.road,2.2*s);ln(paths.a,C.big,2.6*s);
    cx.setTransform(r,0,0,r,0,0);cx.fillStyle=C.txt;cx.strokeStyle=C.land;cx.lineWidth=3.5;cx.textAlign="center";cx.textBaseline="middle";
    const used=keys.map(k=>{const[a,b]=XY(PLACES[k].ll);return[a*z+ox,b*z+oy-20,92,48]});
    for(const[n,x,y,an,k]of MAP.names){
      if(k==="c"&&z<.3||k==="b"&&z<.16)continue;
      const X=x*KX*z+ox,Y=(HH-y)*z+oy;cx.font=(k==="p"||k==="w"?"italic ":"")+"500 13px Inter,sans-serif";
      const tw=cx.measureText(n).width,a=an*Math.PI/180,bw=Math.abs(Math.cos(a))*tw/2+8,bh=Math.abs(Math.sin(a))*tw/2+10;
      if(X<bw||Y<bh||X>w-bw||Y>h-bh||used.some(u=>Math.abs(u[0]-X)<u[2]+bw&&Math.abs(u[1]-Y)<u[3]+bh))continue;
      used.push([X,Y,bw,bh]);cx.save();cx.translate(X,Y);cx.rotate(a);cx.strokeText(n,0,0);cx.fillText(n,0,0);cx.restore();
    }
    [...pins.children].forEach((b,i)=>{const[a,c]=XY(PLACES[keys[i]].ll);b.style.transform=`translate(${a*z+ox}px,${c*z+oy}px)`;const s=b.querySelector("span"),q=a*z+ox,m=s.offsetWidth/2+6;s.style.marginLeft=(q>0&&q<w?Math.max(0,m-q)-Math.max(0,q+m-w):0)+"px"});
  }
  function set(ks,h){ks=ks.filter(onMap);h=h.filter(onMap);if(!ks.length)ks=["ior"];keys=ks;hot=h;pins.innerHTML=ks.map(k=>`<button class="pin ${PLACES[k].side} ${h.includes(k)?"":"dim"}" data-place="${k}" aria-label="${esc(PLACES[k].n)}"><i></i><span>${esc(PLACES[k].l||PLACES[k].n)}</span></button>`).join("");fitted?draw():0;fit()}
  const zoom=(f,x,y)=>{const n=Math.min(1.6,Math.max(.05,z*f));ox=x-(x-ox)*n/z;oy=y-(y-oy)*n/z;z=n;draw()};
  if(!mini){
    const pt=new Map();
    cv.addEventListener("pointerdown",e=>{cv.setPointerCapture(e.pointerId);pt.set(e.pointerId,[e.offsetX,e.offsetY])});
    cv.addEventListener("pointermove",e=>{
      if(!pt.has(e.pointerId))return;const o=pt.get(e.pointerId),n=[e.offsetX,e.offsetY];
      if(pt.size===1){ox+=n[0]-o[0];oy+=n[1]-o[1];draw()}
      else{const q=[...pt].find(p=>p[0]!==e.pointerId)[1],d0=Math.hypot(o[0]-q[0],o[1]-q[1]),d1=Math.hypot(n[0]-q[0],n[1]-q[1]);if(d0>5)zoom(d1/d0,(n[0]+q[0])/2,(n[1]+q[1])/2)}
      pt.set(e.pointerId,n)});
    for(const t of["pointerup","pointercancel"])cv.addEventListener(t,e=>pt.delete(e.pointerId));
    cv.addEventListener("wheel",e=>{e.preventDefault();zoom(Math.exp(-e.deltaY/400),e.offsetX,e.offsetY)},{passive:false});
    $("zin").onclick=()=>zoom(1.5,size()[0]/2,size()[1]/2);$("zout").onclick=()=>zoom(1/1.5,size()[0]/2,size()[1]/2);$("zfit").onclick=()=>fit(keys);
  }
  const mapSize=new ResizeObserver(()=>fit());mapSize.observe(host);
  return{set,draw,focus(k){const[w,h]=size(),[a,b]=XY(PLACES[k].ll);z=.7;ox=w/2-a*z;oy=h/2-b*z;draw()},dead(){mapSize.disconnect()}};
}

const optional=x=>{const o=y=>data.settings.opt?.[y.bid||y.sid]??!!y.el;if(x.exam){const l=files().TT.filter(t=>t.subj===x.subj);return l.length>0&&l.every(o)}if(x.mine)return false;const k=kin(x);return k&&data.settings.opt?.[x.bid||x.sid]===undefined?o(k):o(x)};
const optTag=x=>optional(x)?`<span class="tag">Optional</span>`:x.mine?`<span class="tag">Only in your schedule</span>`:"";
/* is attendance taken in this class? the leader says so for each class; practicals here always need it (70% rule) */
const needs=x=>{if(x.exam||x.mine||x.type==="Appointment")return"";const v=data.settings.att?.[x.bid||x.sid]??data.settings.att?.[kin(x,1)?.sid];return["yes","no","unknown"].includes(v)?v:home()&&x.type==="Practical"?"yes":"unknown"};
const NEED={yes:["ok","✓","Attendance is taken"],no:["","✕","No attendance"],unknown:["some","?","Attendance: not known yet"]};
const needTag=x=>{const n=NEED[needs(x)];return n&&!x.off?`<span class="tag ${n[0]}">${n[1]} ${n[2]}</span>`:""},needMark=x=>x.off?"":NEED[needs(x)]?.[1]||"";

/* ---------- views ---------- */
const KIND={Appointment:"Appointment",Lecture:"Lecture, all groups together",Seminar:"Seminar, small group",Practical:"Practical, only your group",Exam:"Exam"};
const dayNotes=(d,all)=>notesOn(d,[grp()]).filter(n=>all||!n.s).map(noteLine).join("");
const go=(k,main)=>PLACES[k]?.q?`<a class="btn ${main?"main":""}" href="${gmap(k)}" target="_blank" rel="noopener">Take me there</a>`:"";
const weeksOf=wk=>{const[a,b]=span(wk);return a===b?`Only in week ${a}`:`Only in weeks ${a} to ${b}`};
const plain=x=>x.wk==="some"?"Not every week. Ask your group leader.":x.wk.endsWith("?")?"Ask your group leader if it is on this week.":"";
const card=x=>`<article class="card ${x.exam?"ex":""} ${x.off?"gone":""}" style="${x.color?`--c:${x.color}`:""}"><button data-open="${x.exam?"exam":"class"}" data-id="${esc(x.exam?x.id:x.sid)}" data-date="${x.date}"><time>${x.s?esc(x.s):"Time?"}</time><span><b>${esc(x.title)}</b>${x.off?`<strong>Cancelled. Do not come.</strong>`:`<span class="rm">${x.online?"Online":esc(x.room||"Room not known yet")}</span><span>${x.online?"You can stay at home":x.place?esc(PLACES[x.place].n):"Place not known yet"}</span>${x.e?`<span>Ends at ${esc(x.e)}</span>`:""}${x.s?"":"<span>Time not known yet</span>"}${x.ed?"<strong>Changed by your group leader</strong>":""}${optTag(x)} ${needTag(x)}${x.wk&&plain(x)?`<em>${plain(x)}</em>`:""}${x.note?`<em data-u>${esc(x.note)}</em>`:""}`}</span></button></article>`;
const noteLine=n=>`<div class="dn"><span>${n.s?`<b>${n.s}</b> `:"<b>Note:</b> "}<span data-u>${esc(n.text)}</span></span>${edit?`<button class="btn small" data-form="note" data-id="${esc(n.id)}" data-date="${n.date}">Change</button>`:""}</div>`;
function dayList(l){ // classes in order, with the leader's notes at their hour
  const d=l[0]?.date,nt=d?notesOn(d,[grp()]).filter(n=>n.s):[],plus=(s,after)=>edit?`<button class="plus" data-form="note" data-date="${d}" data-s="${s}" aria-label="Add a note${after?` after ${esc(after)}`:" before the first class"}">+ Note</button>`:"";
  let h=plus(l.find(x=>x.s)?.s||"");
  for(const x of l){while(nt.length&&x.s&&nt[0].s<=x.s)h+=noteLine(nt.shift());h+=card(x)+plus(x.e||x.s||"",x.title)}
  return `<div class="cards">${h}${nt.map(noteLine).join("")}</div>`;
}
const newsBox=()=>Object.entries(data.news).filter(([,n])=>!n.day&&(n.g==="all"||n.g===grp())&&(!n.until||n.until>=today())).map(([id,n])=>`<div class="news"><p><b>From your group leader:</b><br><span data-u>${esc(n.text)}</span></p>${edit?`<button class="btn" data-act="unnews" data-id="${esc(id)}">Remove</button>`:""}</div>`).join("");
const inDays=n=>n===0?"today":n===1?"tomorrow":`in ${n} days`;
const goneBy=()=>`31 December ${(V.done||V.ay)+1}`;
function askYear(){ // once, when a new school year starts
  const c=own1(),y=yearOf(c),next=y&&y<6&&CLASSES.find(k=>k.id===c.id.replace(/\d$/,y+1)),n=nowAY(),fin=y===6;
  $("v-pick").innerHTML=LANG.menu("lang2")+`<p class="lead" style="margin:0">A new school year starts: ${n}-${n+1}</p><h1>${fin?"Did you finish Year VI?":next?`Are you in ${esc(next.short)} now?`:"Which class are you in now?"}</h1><div class="pickc">${fin?`<button class="btn main" data-act="fin">Yes, I finished</button>`:next?`<button class="btn main" data-cls="${esc(next.id)}">Yes, I am in ${esc(next.short)}</button>`:""}<button class="btn" data-cls="${esc(c.id)}">${fin||next?"No, ":""}I am still in ${esc(c.short)}</button><button class="btn" data-act="reclass">Another class</button></div><p class="lead">Then you choose your group. ${fin&&auth?`If you finished, your account is deleted after ${goneBy()}.`:"The classes you added or took out last year are cleared."}</p>`;
}
function vPick(){
  if(asks()&&!V.pick)return askYear();
  const many=CLASSES.length>1,acc=mode==="site"&&!auth?`<button class="btn" data-form="signin">I have an account</button>`:"";
  $("v-pick").innerHTML=LANG.menu("lang2")+(many&&(!V.cls||V.pick===2)?`<h1>Which class are you in?</h1><div class="pickc">${CLASSES.map(c=>`<button class="btn" data-cls="${esc(c.id)}">${esc(c.name)}</button>`).join("")}</div>${acc}`:
  `<h1>Which group are you in?</h1>${many?`<p class="lead">${esc(cls().name)} <button class="btn" data-act="reclass">Not my class</button></p>`:""}<div class="pick">${groups().map(g=>`<button data-grp="${esc(g)}">${esc(g)}</button>`).join("")}</div><p class="lead">You only choose once. You can change it later at the top.</p>${acc}`);
}
let mini;
function dayBody(d,l,main){
  const live=l.filter(x=>!x.off),f=live[0];
  return `${f?`<div class="start"><p>${f.online?"Your first class is online:":"Be here first:"}</p><div class="big">${f.s||"Time?"}</div><h3>${f.online?esc(f.title):f.place?esc(PLACES[f.place].n):"Place not known yet"}</h3><p>${[f.room||(f.exam?"Room not known yet":""),f.place&&PLACES[f.place].a].filter(Boolean).map(esc).join("<br>")}</p>${go(f.place,main)}</div>`:""}${l.length?`<div class="all"><h3>The whole day</h3>${dayList(l)}</div>`:""}`;
}
const empty=()=>!files().TT.length&&!exams(1).length&&!Object.values(data.changes).some(c=>c.k==="add");
function vDay(){
  const t=today(),tm=add(t,1),d=V.day||clamp(tm),l=items(d),live=l.filter(x=>!x.off),st=status(d),name=d===t?"Today":"Tomorrow";
  const nx=live.length?null:nextDay(add(d,1)),shown=live.length?l:nx?items(nx):[],ks=[...new Set(shown.filter(x=>!x.off&&onMap(x.place)).map(x=>x.place))],ex=exams().find(x=>x.date>t);
  const count=l=>{const n=l.filter(x=>!x.off),e=n.filter(x=>x.exam).length,a=n.filter(x=>x.type==="Appointment").length,c=n.length-e-a;return[e&&`${e} exam${e>1?"s":""}`,c&&`${c} class${c>1?"es":""}`,a&&`${a} appointment${a>1?"s":""}`].filter(Boolean).join(" and ")};
  const map=`<div class="where"><h3>Where it is</h3><div class="map mini" id="mini"></div><p class="attr">© OpenStreetMap contributors, Overture Maps</p></div>`;
  $("v-day").innerHTML=`${newsBox()}<div class="swap" role="group" aria-label="Day"><button class="btn" data-act="today" aria-pressed="${d===t}">Today</button><button class="btn" data-act="tomorrow" aria-pressed="${d!==t}">Tomorrow</button></div>
<article class="panel now"><header><h2>${name}</h2><span>${long(d)}</span></header><div class="in"><h1>${live.length?`You have ${count(l)}`:empty()?"Nothing here yet":st.k==="exam"?"No exam":st.k==="class"&&wd(d)%6?"No classes":"No school"}</h1>${live.length?"":`<p class="lead">${empty()?"The group leader of this class has not added the schedule yet.":`${st.k==="class"?"Free day":esc(st.n)}. You can stay at home.`}</p>`}${dayNotes(d,!l.length)}${l.length?dayBody(d,l,1)+(ks.length&&live.length?map:""):""}</div></article>
${nx?`<article class="panel next"><header><h2>${status(nx).k==="exam"?"Next exam day":"Next school day"}</h2><span>${long(nx)}, <b>${inDays(diff(t,nx))}</b></span></header><div class="in"><p class="lead">This is not ${name.toLowerCase()}. You have ${count(shown)} on ${long(nx)}.</p>${dayNotes(nx)}${dayBody(nx,shown)}${ks.length?map:""}</div></article>`:""}
<div class="two"><div class="note"><h2>Want a reminder on your phone?</h2><p>Every evening, your phone tells you what you have the next day.</p><div class="row"><label for="hour">Remind me at</label><select id="hour" class="fit">${["18:00","19:00","20:00","21:00","22:00"].map(h=>`<option ${h===V.hour?"selected":""}>${h}</option>`).join("")}</select>${!window.claude||dl?`<button class="btn main" data-act="ics">Yes, remind me</button>`:""}</div>${V.saved?`<ol class="steps"><li><span>Open the file you just got.</span></li><li><span>Tap <b>Add all</b>.</span></li><li><span>Finished!</span></li></ol><p>If your group leader changes a class, do this again.</p>`:""}</div>
${ex?`<div class="count"><p>Next exam</p><h2>${esc(ex.title)}</h2><div class="big">${inDays(diff(t,ex.date))}</div><p>${long(ex.date)}${ex.s?`, at ${ex.s}`:""}</p><a class="btn" href="#exams">See all exams</a></div>`:""}</div>${hidden()}`;
  mini?.dead();mini=null;if($("mini")){mini=mapView($("mini"),1);mini.set(ks,ks)}
}
const noteBlk=(n,css,cls="")=>`<button class="blk nb ${cls}" style="${css}" data-open="note" data-id="${esc(n.id)}" data-date="${n.date}" aria-label="${esc(`Note, ${long(n.date)}, ${n.s}: ${n.text}`)}"><span data-u>${esc(n.text)}</span></button>`;
/* short names and rooms for small boxes */
const nm=x=>BRIEF[x.subj]&&(x.exam?files().EXAMS.some(e=>e.id===x.id&&x.title===e.title+" exam"):x.title===SUBJ[x.subj][0])?BRIEF[x.subj]:x.title.replace(/ exam$/,""),at=x=>x.online?"Online":x.room&&!(x.place&&/amphitheatre|^main hall/i.test(x.room))?x.room.replace(/,? (lab|hall)(?= [A-Z]?\d)| building$/gi,""):x.place?PLACES[x.place].sh:"Place?";
/* only: {lo,hi} shows nothing but exams, between those hours */
const onDay=(d,only)=>only?items(d).filter(x=>x.exam):items(d);
function table(days,only){ // same layout as the class file: days down the side, hours along the top
  const all=days.map(d=>[...onDay(d,only),...(only?[]:notesOn(d,[grp()])).filter(n=>n.s).map(n=>({...n,nid:n.id}))].sort((a,b)=>(a.s||"99").localeCompare(b.s||"99"))),ts=all.flat().filter(x=>x.s),end=x=>x.e||`${String(Math.min(23,+x.s.slice(0,2)+1)).padStart(2,"0")}:${x.s.slice(3)}`;
  const lo=Math.min(only?only.lo:8,...ts.map(x=>+x.s.slice(0,2))),hi=Math.max(only?only.hi:20,...ts.map(x=>Math.ceil(mins(end(x))/60))),n=hi-lo,pc=m=>(m/60-lo)/n*100;
  const slim=x=>x.s&&mins(end(x))-mins(x.s)<=60,tiny=x=>`${x.off?"<strong>Off</strong>":""}<b>${esc(nm(x))}</b>${x.exam?"<u>Exam</u>":`<u>${esc(x.type)}</u><u>${needMark(x)}</u>`}<span>${esc(x.place&&at(x).length>14?PLACES[x.place].sh:at(x))}</span>${x.s.slice(3)!=="00"?`<span>${x.s}</span>`:""}${x.ed?"<strong>Changed</strong>":""}${x.note?`<span class="nt">Note</span>`:""}`;
  const block=x=>slim(x)?tiny(x):`${x.off?"<strong>Cancelled</strong>":""}<b>${esc(x.title)}</b>${x.exam?"":`<u>${esc(x.type)} ${needMark(x)}</u>`}${optional(x)&&!x.exam?"<span>Optional</span>":""}<span>${x.online?"Online":esc([x.room,x.place&&!/^IOR/.test(x.room)?PLACES[x.place].sh:""].filter(Boolean).join(", ")||"Place?")}</span>${x.s&&x.s.slice(3)!=="00"?`<span>${esc(time(x))}</span>`:""}${x.s?"":"<strong>Time not known yet</strong>"}${x.ed?"<strong>Changed</strong>":""}${!x.off&&x.wk&&!span(x.wk)?`<span>${x.wk==="odd"||x.wk==="even"?"Every 2 weeks":"Not every week"}</span>`:""}${x.note?`<span class="nt">Note</span>`:""}`;
  const btn=(x,css)=>x.nid?noteBlk(x,css):`<button class="blk ${slim(x)?"slim":""} ${optional(x)?"opt":""} ${x.s?"":"any"} ${x.exam?"ex":""} ${x.off?"gone":""}" style="${css};${x.color?`--c:${x.color}`:""}" data-open="${x.exam?"exam":"class"}" data-id="${esc(x.exam?x.id:x.sid)}" data-date="${x.date}" aria-label="${esc(`${x.title}, ${x.type}, ${long(x.date)}, ${time(x)}, ${where(x)}${x.off?", cancelled":NEED[needs(x)]?", "+NEED[needs(x)][2]:""}`)}">${block(x)}</button>`;
  return `<div class="tt ${edit&&!only?"mv":""}" data-lo="${lo}" data-n="${n}" tabindex="0" role="region" aria-label="${only?"Exams":"Timetable"}"><div class="ttin" style="--h:${n}"><div class="tr th"><div class="dy">Day</div><div class="gr">Group</div><div class="tk">${Array.from({length:n+1},(_,i)=>`<i style="left:${i/n*100}%">${lo+i}</i>`).join("")}</div></div>${days.map((d,i)=>{
    const l=all[i],st=status(d),lanes=[],pos=l.map(x=>{if(!x.s){lanes.push(1/0);return lanes.length-1}const s=mins(x.s);let k=lanes.findIndex(e=>e<=s);if(k<0)k=lanes.push(0)-1;lanes[k]=mins(end(x));return k}),h=100/(lanes.length||1);
    return `<div class="tr ${d===today()?"now":""}" style="--l:${lanes.length||.6}"><button class="dy" data-act="day" data-date="${d}"><b>${WD[wd(d)].slice(0,3)}</b>${+d.slice(8)} ${MO[+d.slice(5,7)-1].slice(0,3)}${!only&&notesOn(d,[grp()]).some(n=>!n.s)?`<span class="nt">Note</span>`:""}${(f=>f?`<em>from ${f.s}</em>`:"")(l.find(x=>x.s&&!x.off&&!x.nid))}</button><div class="gr">${grp()}</div><div class="tk" data-day="${d}">${l.length?l.map((x,j)=>btn(x,`top:${pos[j]*h}%;height:${h}%;`+(x.s?`left:${pc(mins(x.s))}%;width:${(mins(end(x))-mins(x.s))/60/n*100}%`:"left:0;width:100%"))).join(""):""}${l.some(x=>!x.nid)?"":`<p>${only?"No exam":st.k==="class"&&st.sem===2?"The new timetable is not out yet":st.k==="off"?`No school: ${esc(st.n)}`:st.k==="exam"?"Exam session, no classes":st.k==="class"&&wd(d)%6?"No classes":"No school"}</p>`}</div></div>`}).join("")}</div></div>`;
}
const phone=matchMedia("(max-width:860px)");phone.addEventListener("change",()=>{if(!$("dlg").open)render()});
function smallTable(days,only){ // the whole week on one phone screen: days along the top, hours down the side
  const all=days.map(d=>onDay(d,only)),end=x=>x.e||`${String(Math.min(23,+x.s.slice(0,2)+1)).padStart(2,"0")}:${x.s.slice(3)}`,hit=(x,l)=>l.some(y=>y!==x&&y.s&&!y.off&&mins(y.s)<mins(end(x))&&mins(end(y))>mins(x.s));
  const up=all.map(l=>l.filter(x=>x.exam&&(!x.s||hit(x,l)))),grid=all.map((l,i)=>l.filter(x=>!up[i].includes(x))),nts=days.map(d=>only?[]:notesOn(d,[grp()]).filter(n=>n.s)),ts=[...grid.flat(),...nts.flat()];
  const lo=Math.min(only?only.lo:8,...ts.map(x=>+x.s.slice(0,2))),hi=Math.max(only?only.hi:20,...ts.map(x=>Math.ceil(mins(end(x))/60))),n=hi-lo,HRS=n,pc=m=>(m/60-lo)/n*100;
  const ty={Practical:"PA",Appointment:"Appt"};
  const btn=(x,css,small)=>`<button class="blk ${optional(x)?"opt":""} ${x.exam?"ex":""} ${x.off?"gone":""}" style="${css}${x.color?`--c:${x.color}`:""}" data-open="${x.exam?"exam":"class"}" data-id="${esc(x.exam?x.id:x.sid)}" data-date="${x.date}" aria-label="${esc(`${x.title}, ${x.type}, ${long(x.date)}, ${time(x)}, ${where(x)}${x.off?", cancelled":NEED[needs(x)]?", "+NEED[needs(x)][2]:""}`)}"><b>${esc(nm(x))}</b>${x.off?"<strong>Off</strong>":small?`<span>Exam ${x.s||"time?"}</span>`:only?`<span>${x.s}</span>${mins(end(x))-mins(x.s)>60?`<span>${esc(at(x).replace(/ hall, .*/i," hall").replace(/^Hall /,""))}</span>`:""}`:((n,odd)=>`${n<120&&odd?"":`<u>${esc(ty[x.type]||x.type)} ${needMark(x)}</u>`}${n>60?`<span>${esc(at(x))}</span>`:""}${odd?`<span>${x.s}${n<120?" "+needMark(x):""}</span>`:""}`)(mins(end(x))-mins(x.s),x.s.slice(3)!=="00")}${x.note?`<i class="nt"></i>`:""}</button>`;
  return `<div class="st ${edit&&!only?"mv":""}" data-lo="${lo}" data-n="${n}" data-v="1" style="--d:${days.length};--h:${n};--x:${Math.max(...up.map(l=>l.length))}"><div class="sr sh"><i></i>${days.map(d=>`<button class="${d===today()?"now":""}" data-act="day" data-date="${d}"><b>${WD[wd(d)].slice(0,3)}</b>${+d.slice(8)} ${MO[+d.slice(5,7)-1].slice(0,3)}${!only&&notesOn(d,[grp()]).length?`<span class="nt" title="Note"></span>`:""}</button>`).join("")}</div>${up.some(l=>l.length)?`<div class="sr su"><i>Exam</i>${up.map(l=>`<div>${l.map(x=>btn(x,"",1)).join("")}</div>`).join("")}</div>`:""}<div class="sr sg"><i>${Array.from({length:n},(_,i)=>`<span style="top:${i/n*100}%">${lo+i}</span>`).join("")}</i>${days.map((d,i)=>{
    const l=grid[i],st=status(d),ends=[],pos=l.map(x=>{const s=mins(x.s);let k=ends.findIndex(e=>e<=s);if(k<0)k=ends.push(0)-1;ends[k]=mins(end(x));return k}),w=100/(ends.length||1);
    return `<div data-day="${d}">${l.length?l.map((x,j)=>btn(x,`top:${pc(mins(x.s))}%;height:${(mins(end(x))-mins(x.s))/60/n*100}%;left:${pos[j]*w}%;width:${w}%;`)).join(""):all[i].length||nts[i].length?"":`<p>${only?"No exam":st.k==="class"&&st.sem===2?"New timetable not out yet":st.k==="off"?`No school: ${esc(st.n)}`:st.k==="exam"?"Exam session, no classes":st.k==="class"&&wd(d)%6?"No classes":"No school"}</p>`}${nts[i].map(n=>{const busy=hit(n,l);return noteBlk(n,`top:${pc(mins(n.s))}%;height:${(mins(n.e)-mins(n.s))/60/HRS*100}%;${busy?"right:0;width:9px":"left:0;width:100%"}`,busy?"tab":"")}).join("")}</div>`}).join("")}</div></div>`;
}
const thisWeek=()=>{const t=today();return monday(clamp(wd(t)%6?t:add(t,2)))};
function vWeek(){
  const t=today(),m=V.week||thisWeek(),k=diff(thisWeek(),m)/7,n=weekNo(m),days=[0,1,2,3,4,5,6].map(i=>add(m,i)).filter((d,i)=>i<5||items(d).length);
  const addBtn=`<button class="btn main" data-form="add" data-date="${m<=t&&t<=add(m,6)?t:m}">${phone.matches?`<span aria-hidden="true">+</span>`:"Add a class or appointment"}</button>`.replace("<button",`<button aria-label="Add a class or appointment"`);
  const nav=phone.matches?`<div class="wkbar ${edit&&groups().length>1?"four":""}"><button class="btn" data-act="wk" data-n="-7">‹ Before</button><button class="btn" data-act="wk0" ${k?"":"disabled"}>This week</button><button class="btn" data-act="wk" data-n="7">After ›</button>${edit&&groups().length>1?`<select id="wg" aria-label="Group shown">${groups().map(g=>`<option ${g===grp()?"selected":""}>${esc(g)}</option>`).join("")}</select>`:""}</div>`:`${edit&&groups().length>1?`<div class="swap" role="group" aria-label="Group shown">${groups().map(g=>`<button class="btn" data-act="wgrp" data-id="${esc(g)}" aria-pressed="${g===grp()}">${esc(g)}</button>`).join("")}</div>`:""}<div class="swap"><button class="btn" data-act="wk" data-n="-7">‹ Before</button>${k?`<button class="btn" data-act="wk0">This week</button>`:""}<button class="btn" data-act="wk" data-n="7">After ›</button></div>
<div class="swap" role="group" aria-label="How to show the week"><button class="btn" data-act="look" data-id="" aria-pressed="${!V.list}">Table</button><button class="btn" data-act="look" data-id="1" aria-pressed="${!!V.list}">List</button><a class="btn" href="#year">Whole year</a>${edit?addBtn:""}</div>`,hint=edit?"<b>Hold a class to move it. Tap it to change it. Tap a day or an empty place to add a note.</b>":"Tap a class to see more.",nts=days.flatMap(d=>[...notesOn(d,[grp()]).filter(n=>phone.matches||!n.s).map(n=>[n.s,`${short(d)}${n.s?", "+n.s:""}:`,n.text]),...items(d).filter(x=>x.note&&!x.off).map(x=>[x.s,`${short(d)}, ${x.title}:`,x.note])].sort((a,b)=>a[0].localeCompare(b[0])).map(n=>`<p class="dn"><b>${esc(n[1])}</b> ${esc(n[2])}</p>`)).join("");
  $("v-week").innerHTML=`${phone.matches?`<div class="wkt"><h1>${k===0?"This week":k===1?"Next week":k===-1?"Last week":edit?short(m).slice(4)+" to "+short(add(m,6)).slice(4):`Week of ${long(m).replace("Monday ","")}`}</h1><div class="swap"><button class="btn" data-act="look" data-id="${V.list?"":1}">${V.list?"Table":"List"}</button>${edit?addBtn:""}</div></div>`:`<div><h1>${k===0?"This week":k===1?"Next week":k===-1?"Last week":`Week of ${long(m).replace("Monday ","")}`}</h1><p class="lead">${long(m).replace("Monday ","")} to ${long(add(m,6)).replace("Sunday ","")}</p></div>`}
${nav}${edit&&!phone.matches?`<p>${V.list?"<b>Tap a class to change or cancel it.</b>":hint.replace("Hold a class to move it. Tap it","Drag a class to move it. Click it").replace("Tap a day","Click a day")}</p>`:""}${phone.matches||V.list?"":nts}${V.list?`<div class="week" style="--n:${days.length}">${days.map(d=>{const l=items(d),st=status(d);return `<div class="day"><h2>${WD[wd(d)]}<small>${d===t?"Today":+d.slice(8)+" "+MO[+d.slice(5,7)-1]}</small></h2>${dayNotes(d,!l.length)}${l.length?dayList(l):`<p class="free">${st.k==="class"&&st.sem===2?"Not known yet. The new timetable is not out.":st.k==="off"?`No school. ${esc(st.n)}.`:st.k==="exam"?"Exam session, no classes.":st.k==="class"&&wd(d)%6?"No classes.":"No school."}</p>`}</div>`}).join("")}</div>`:phone.matches?smallTable(days)+`<p class="sm mut">PA means practical. ✓ attendance is taken, ✕ no attendance, ? not known yet. Dashed line: optional. ${hint}</p>${nts}`:table(days)+`<p class="sm mut">✓ attendance is taken, ✕ no attendance, ? not known yet</p>`}
${phone.matches?`<a class="btn" href="#year">See the whole year</a>`:""}${edit?`${(semester(m)===1?tt(grp(),1,m):[]).map(x=>`<p>Removed every week: ${esc(x.title)}, ${WD[x.wd]} ${x.s} <button class="btn" data-act="restore" data-id="${esc(x.sid)}">Put it back</button></p>`).join("")}`:""}${hidden()}
<details id="dt-week"><summary>Something looks wrong?</summary><p>Tell your group leader. Only the group leader can change the timetable.</p>${files().MISSING?`<p>${files().MISSING}</p>`:""}${edit&&n?`<p>This is school week ${n}, an ${parity(m)} week, counting from Monday 5 October. This only matters for classes that happen every 2 weeks. <button class="btn" data-act="flip">Swap the two weeks</button></p>`:""}</details>`;
}
const hidden=()=>`<div><button class="btn" data-act="mine">Choose my classes${V.hide.length?` (some are hidden)`:""}</button></div>`;
const PART={Lecture:"Lectures",Seminar:"Seminars",Practical:"Practicals",Exam:"Exams",Other:"Other"};
const parts=k=>[...new Set([...files().TT.filter(t=>t.subj===k).map(t=>t.type),...Object.values(data.changes).filter(c=>c.k==="add"&&subjOf(c)===k&&(c.g==="all"||c.g===grp())).map(c=>text(c.type,"Other")),...(files().EXAMS.some(e=>e.subj===k)?["Exam"]:[])])];
const mySubjects=()=>files().SUBJ.filter(k=>parts(k).length);
function flip(k){ // take one part of a subject out, or put it back
  const[subj,type]=k.split("|");let h=new Set(V.hide);
  if(!type&&!SUBJ[subj])h.has(k)?h.delete(k):h.add(k);
  else{const all=parts(subj),off=new Set(h.has(subj)?all:all.filter(t=>h.has(subj+"|"+t)));if(!type)off.size===all.length?off.clear():all.forEach(t=>off.add(t));else off.has(type)?off.delete(type):off.add(type);
    h.delete(subj);all.forEach(t=>h.delete(subj+"|"+t));if(off.size===all.length)h.add(subj);else off.forEach(t=>h.add(subj+"|"+t))}
  pref("hide",[...h]);
}
function openMine(){
  const el=k=>optional({exam:1,subj:k})?` <span class="tag">Optional</span>`:"",own=Object.entries(data.changes).filter(([id,c])=>c.k==="add"&&!subjOf(c)&&!data.changes[c.like]&&(c.weekly||V.hide.includes(id))&&(c.g==="all"||c.g===grp())),top=$("dlg").open?$("dlg").scrollTop:0,f=document.activeElement?.id;dlg=null;
  const chip=(k,l,on)=>`<button class="btn small" id="p-${esc(k)}" data-act="part" data-id="${esc(k)}" aria-pressed="${on}">${on?"✓ ":""}${esc(l)}</button>`;
  $("dlg").innerHTML=`<h2 id="dlgt">My classes</h2><p>Tap what you do <b>not</b> need, for example if you already passed it. Tap again to put it back. Only your own schedule changes.</p>
<ul class="plain mine">${mySubjects().map(k=>{const l=parts(k),on=l.filter(t=>!isHidden(k,t));return `<li><div class="head"><b class="${on.length?"":"off"}">${esc(SUBJ[k][0])}</b>${el(k)}<button class="btn small" id="p-${k}" data-act="part" data-id="${k}">${on.length?"Remove all":"Put back"}</button></div><div class="swap">${l.map(t=>chip(k+"|"+t,PART[t]||t,on.includes(t))).join("")}</div></li>`}).join("")}${own.map(([id,c])=>`<li><div class="head"><b class="${V.hide.includes(id)?"off":""}">${esc(c.title)}</b><button class="btn small" id="p-${esc(id)}" data-act="part" data-id="${esc(id)}">${V.hide.includes(id)?"Put back":"Remove"}</button></div></li>`).join("")}</ul>
<div class="tools"><h3 style="margin:0">Classes you repeat</h3><p>Add a class from another year or group. Only you see it.</p>${V.own.filter(o=>o.c===cls().id).map(o=>`<div class="head"><span><b>${esc(o.title)}</b><br><span class="mut sm">${o.weekly?`${WD[wd(o.date)]}${o.wk?", every 2 weeks":""}`:short(o.date)}, ${o.s} to ${o.e}</span></span><button class="btn small" data-form="mine" data-id="${esc(o.id)}">Change</button></div>`).join("")}<button class="btn" data-form="mine">Add a class for me</button></div>
<div class="foot"><button class="btn main" data-act="close">Done</button>${V.hide.length?`<button class="btn" data-act="allmine">Put everything back</button>`:""}</div>`;
  if(!$("dlg").open)$("dlg").showModal();$("dlg").scrollTop=top;if(f)$(f)?.focus({preventScroll:true});
}
const takeOut=(k,name)=>{const old=V.hide;close();flip(k);render();toast(`${name} removed from your schedule.`,()=>{pref("hide",old);render()})};
const how=s=>s.replace(/^MCQ/,"Multiple choice questions").replace(/MCQ/g,"multiple choice questions");
/* one table for each week that still has an exam, all with the same hours */
function exWeeks(left){
  const ts=left.filter(x=>x.s),h=x=>x.e?Math.ceil(mins(x.e)/60):+x.s.slice(0,2)+1,only={lo:Math.min(10,...ts.map(x=>+x.s.slice(0,2))),hi:Math.max(16,...ts.map(h))};
  return [...new Set(left.map(x=>monday(x.date)))].map(m=>{const days=[0,1,2,3,4,5,6].map(i=>add(m,i)).filter((d,i)=>i<5||onDay(d,1).length);
    return `<div class="exw"><h2>${m===monday(today())?"This week":`Week of ${long(m).replace("Monday ","")}`}</h2>${phone.matches?smallTable(days,only):table(days,only)}${left.filter(x=>monday(x.date)===m).map(x=>{const c=clash(x),w=[x.s?"":"the time is not known yet.",x.warn,c.length?`you also have ${c.map(k=>`${k.title} (${time(k)})`).join(" and ")} at that time. Ask your group leader.`:""].filter(Boolean);return w.length?`<p class="warn">${esc(x.title)}, ${short(x.date)}: ${esc(w.join(" Also, "))}</p>`:""}).join("")}</div>`}).join("")+'<p class="sm mut">Tap an exam to see more.</p>';
}
function vExams(){
  const t=today(),l=exams(),left=l.filter(x=>x.date>=t),past=l.filter(x=>x.date<t);
  const one=x=>{const c=clash(x),n=diff(t,x.date);return `<article class="exam"><div class="d">${+x.date.slice(8)}<small>${MO[+x.date.slice(5,7)-1]}</small></div><div><h2>${esc(x.title)}</h2><p class="when"><b>${WD[wd(x.date)]}${x.s?`, ${esc(time(x))}`:""}</b>${n>=0?` (${inDays(n)})`:""}</p>${x.s?"":`<p class="warn">Time not known yet.</p>`}<p><b>Where:</b> ${esc(where(x))}</p>${x.fmt?`<p><b>What:</b> ${esc(how(x.fmt))}</p>`:""}${x.info&&x.id!=="ro"?`<p>${esc(x.info)}</p>`:""}${x.warn?`<p class="warn">Careful: ${esc(x.warn)}</p>`:""}${c.length?`<p class="warn">Careful: you also have ${esc(c.map(k=>`${k.title} (${time(k)})`).join(" and "))} at that time. Ask your group leader.</p>`:""}${x.note?`<p><b>From your group leader:</b> <span data-u>${esc(x.note)}</span></p>`:""}<div class="row">${go(x.place)}<button class="btn" data-open="exam" data-id="${x.id}" data-date="${x.date}">More</button></div></div></article>`};
  $("v-exams").innerHTML=`<div><h1>${left.length?`You have ${left.length} exam${left.length>1?"s":""}`:"No more exams"}</h1>${left.length?`<p class="lead">The first one is ${inDays(diff(t,left[0].date))}.</p>`:""}</div>${left.length?`<div class="swap" role="group" aria-label="How to show the exams"><button class="btn" data-act="exlook" data-id="" aria-pressed="${!V.exw}">List</button><button class="btn" data-act="exlook" data-id="1" aria-pressed="${!!V.exw}">Week</button></div>`:""}${V.exw?exWeeks(left):`<div class="exams">${left.map(one).join("")}</div>`}<a class="btn" href="#year">See the whole year</a>${edit?`<div class="row"><button class="btn main" data-form="exam">Add an exam</button></div>${files().EXAMS.filter(x=>data.exams[x.id]?.k==="gone").map(x=>`<p>Removed: ${esc(x.title)} <button class="btn" data-act="unexam" data-id="${x.id}">Put it back</button></p>`).join("")}`:""}${hidden()}${past.length?`<details id="dt-past"><summary>Exams that are over (${past.length})</summary><div class="exams">${past.map(one).join("")}</div></details>`:""}
<details id="dt-ex"><summary>Something looks wrong?</summary><p>Ask your group leader first.${home()?` Then check the <a href="${SRC.ex}" target="_blank" rel="noopener">official exam timetable</a>.${files().EXNOTE||""}`:""}</p></details>`;
}
/* ---------- academic year ---------- */
function vYear(){
  const t=today(),st=status(t),dt=dates(),ms=[10,11,12,1,2,3,4,5,6].map(m=>`${m>9?AY:AY+1}-${String(m).padStart(2,"0")}`),ex=new Set(exams(1).map(x=>x.date)),nt={has:d=>notesOn(d,edit?groups():[grp()]).length>0},C={class:"classes",off:"no school",exam:"exam session"};
  const next=Object.entries(dt).filter(([,d])=>d>t).sort((a,b)=>a[1].localeCompare(b[1]))[0];
  const month=m=>{const f=m+"-01",l=[];for(let d=f;d.startsWith(m);d=add(d,1))l.push(d);
    return `<div class="mo"><h3>${MO[+m.slice(5)-1]} ${m.slice(0,4)}</h3><div class="mg">${[...LANG.week].map(x=>`<i>${x}</i>`).join("")}${l.map((d,i)=>{const s=status(d);return `<button class="k-${s.k} ${d===t?"tdy":""}" ${i?"":`style="grid-column:${(wd(d)+6)%7+1}"`} data-act="day" data-date="${d}" aria-label="${esc(`${long(d)}, ${daysOff()[d]||C[s.k]}${ex.has(d)?", exam":""}${nt.has(d)?", note":""}`)}">${+d.slice(8)}${ex.has(d)?`<span class="ed"></span>`:""}${nt.has(d)?`<span class="nd"></span>`:""}</button>`}).join("")}</div></div>`};
  $("v-year").innerHTML=`<div><h1>Academic year ${AY}-${AY+1}</h1><p class="lead">Today: ${esc(st.n)}.${next?` ${DL[next[0]]} on ${long(next[1])}, ${inDays(diff(t,next[1]))}.`:""}</p></div>
<ul class="key"><li><i class="k-class"></i>Classes</li><li><i class="k-off"></i>No school</li><li><i class="k-exam"></i>Exam session</li><li><span class="ed"></span>Your exam</li><li><span class="nd"></span>Note</li></ul>
<p>Tap a day to see what is on.</p>
<h2>Semester 1</h2><div class="yr">${ms.slice(0,4).map(month).join("")}</div><h2>Semester 2</h2><div class="yr">${ms.slice(4).map(month).join("")}</div>
<div class="two"><div class="box"><h2>Important dates</h2><ul class="plain">${Object.entries(dt).map(([k,d])=>`<li class="head"><span>${DL[k]}</span><b>${long(d)}</b></li>`).join("")}</ul>${edit?`<button class="btn" data-form="dates">Change school dates</button>`:""}</div><div class="box"><h2>Holidays and days off</h2><ul class="plain">${Object.entries(daysOff()).sort().map(([d,n])=>`<li class="head"><span>${esc(n)}</span><b>${long(d)}</b></li>`).join("")}</ul>${edit?`<button class="btn" data-form="off">Add a day off</button>`:""}</div></div>
<a class="btn" href="#week">Back to the week</a>`;
}
function openSlot(d,s){
  dlg=null;sheet=null;
  $("dlg").innerHTML=`<h2 id="dlgt">${short(d)}, ${s}</h2><p>What do you want to put here?</p><div class="acol"><button class="btn main" data-form="note" data-date="${d}" data-s="${s}">A note</button><button class="btn main" data-form="add" data-date="${d}" data-s="${s}">A class or appointment</button><button class="btn" data-act="close">Nothing</button></div>`;
  if(!$("dlg").open)$("dlg").showModal();
}
function openNote(id,d){
  const n=notesOn(d,edit?groups():[grp()]).find(n=>n.id===id);if(!n)return;dlg=null;sheet=null;
  $("dlg").innerHTML=`<h2 id="dlgt">Note</h2><p>${long(d)}${n.s?`, ${n.s} to ${n.e}`:""}${n.weekly?", every week":""}${edit?`<br>For ${n.g==="all"?"the whole class":esc(n.g)}`:""}</p><p class="dn" data-u>${esc(n.text)}</p><div class="row">${edit?`<button class="btn main" data-form="note" data-id="${esc(id)}" data-date="${d}">Change</button><button class="btn" data-act="unnote" data-id="${esc(id)}">Remove</button>`:""}<button class="btn" data-act="close">Close</button></div>`;
  if(!$("dlg").open)$("dlg").showModal();
}
function moveNote(n,d,s,e){
  const old=data.news[n.id],i=d=>(wd(d)+6)%7,put=o=>save("news",n.id,o);
  put({...old,day:add(old.day,i(d)-i(n.date)),s,e}).then(ok=>ok&&toast(`Note moved to ${short(d)}, ${s}.`,()=>put(old)));
}
function openDay(d){
  const gs=edit?groups():[grp()],l=items(d),st=status(d),nt=notesOn(d,gs);dlg=null;sheet=null;
  $("dlg").innerHTML=`<h2 id="dlgt">${long(d)}</h2><p>${esc(st.n)}, group ${esc(grp())}</p>
${nt.map(n=>`<div class="dn"><b>${n.s?n.s+", note":"Note"}${n.g==="all"?"":` for ${esc(n.g)}`}:</b> <span data-u>${esc(n.text)}</span>${edit?`<div class="row" style="margin-top:8px"><button class="btn small" data-form="note" data-id="${esc(n.id)}" data-date="${d}">Change</button><button class="btn small" data-act="unnote" data-id="${esc(n.id)}">Remove</button></div>`:""}</div>`).join("")}
${l.length?`<div>${l.map(x=>`<button class="ses" style="${x.exam?"--c:#b3261e":x.color?`--c:${x.color}`:""}" data-open="${x.exam?"exam":"class"}" data-id="${esc(x.exam?x.id:x.sid)}" data-date="${d}"><time>${x.s||"Time?"}</time><span><b class="${x.off?"off":""}">${esc(x.title)}</b><span>${esc([x.off?"Cancelled":x.type,where(x)].join(", "))}</span></span></button>`).join("")}</div>`:`<p class="free">Nothing on this day.</p>`}
${edit?`<div class="row tools"><b style="width:100%">Group leader</b><button class="btn main" data-form="note" data-date="${d}">Add a note</button><button class="btn" data-form="add" data-date="${d}">Add a class or appointment</button>${daysOff()[d]?`<button class="btn" data-act="unoff" data-id="${d}">There is school</button>`:st.k==="class"?`<button class="btn" data-form="off" data-date="${d}">Make it a day off</button>`:""}</div>`:""}
<div class="row">${V.view==="week"?"":`<button class="btn" data-act="seeweek" data-date="${d}">See this week</button>`}<button class="btn" data-act="close">Close</button></div>`;
  if(!$("dlg").open)$("dlg").showModal();$("dlg").scrollTop=0;
}

/* ---------- moving classes (leaders) ---------- */
const hm=m=>`${String(Math.floor(m/60)).padStart(2,"0")}:${String(m%60).padStart(2,"0")}`,ofGroups=x=>groups().filter(g=>x.g.includes(g)||x.g.includes("all"));
const forWhom=x=>{const l=ofGroups(x);return l.length===groups().length?"the whole class":l.join(", ")};
const marked=x=>ofGroups(x).some(g=>taken(data.attendance[attId(x,g)]));
async function change(list,msg){ // save one or more class changes at once, and offer to undo them
  const old=list.map(([id])=>[id,data.changes[id]||null]),ok=(await Promise.all(list.map(([id,o])=>save("changes",id,o)))).every(Boolean);
  if(ok&&msg)toast(msg,()=>change(old).then(()=>toast("Undone.")));
}
let mv=null,drag=null;
function askMove(x,d,s,e){
  if(marked(x))return toast("Attendance is already taken for this class, so it cannot be moved.");
  const hit=[...new Set([...ofGroups(x).flatMap(g=>classes(d,g,1).filter(c=>c.ck!==x.ck&&!c.off&&mins(c.s)<mins(e)&&mins(c.e)>mins(s))),...exams(1).filter(c=>c.date===d&&c.s&&mins(c.s)<mins(e)&&mins(c.e||hm(mins(c.s)+60))>mins(s))].map(c=>`${c.title}, ${c.s}`))],st=status(d),once=x.add&&!x.weekly;
  mv={x,d,s,e};dlg=null;
  $("dlg").innerHTML=`<h2 id="dlgt">Move ${esc(x.title)}?</h2><p>From ${short(x.date)}, ${x.s} to ${x.e}<br><b>To ${short(d)}, ${s} to ${e}</b></p><p>This is for ${esc(forWhom(x))}.</p>${st.k!=="class"?`<p class="warn">There are no normal classes that day: ${esc(st.n)}.</p>`:""}${hit.length?`<p class="warn">At that time there is already: ${esc(hit.join("; "))}.</p>`:""}
<div class="acol">${once?`<button class="btn main" data-act="mvone">Move it</button>`:`<button class="btn main" data-act="mvone">Only this week</button><button class="btn" data-act="mvall">Every week, from this week on</button>`}<button class="btn" data-act="close">Do not move</button></div>`;
  if(!$("dlg").open)$("dlg").showModal();
}
const dayDoc=(x,to,o)=>({k:"edit",...(to!==x.od?{to}:{}),s:x.s,e:x.e,title:x.title,place:spotOf(x),room:x.room||"",note:x.note||"",...o});
function doMove(all){
  const{x,d,s,e}=mv,own=x.add&&verAt(data.changes[x.bid],x.od),msg=`Moved to ${short(d)}, ${s}.`,wi=d=>(wd(d)+6)%7;close();
  if(own&&!own.weekly)return change([[x.bid,{...clean(own),date:d,s,e}]],msg);
  if(!all)return change([[x.ck,dayDoc(x,d,{s,e})]],msg);
  const t=!own&&tt(ofGroups(x)[0],0,x.od).find(t=>t.sid===x.bid),next=own?{...own,date:add(own.date,wi(d)-wi(own.date)),s,e}:{...baseDoc(t),wd:String(wd(d)),s,e};
  change([[x.bid,evolve(x.bid,next,x.od)],...(data.changes[x.ck]?[[x.ck,null]]:[])],msg.replace("Moved","Moved every week"));
}
function dragAt(ev){ // where the class would land: nearest day, steps of 30 minutes
  const{box,grab,dur}=drag;drag.at=ev;const v=!!box.dataset.v,lo=+box.dataset.lo,n=+box.dataset.n,gap=(r)=>v?Math.max(r.left-ev.clientX,ev.clientX-r.right,0):Math.max(r.top-ev.clientY,ev.clientY-r.bottom,0);
  let best=null;for(const t of box.querySelectorAll("[data-day]")){const r=t.getBoundingClientRect(),k=gap(r);if(!best||k<best.k)best={t,r,k}}
  const{t,r}=best,at=(v?(ev.clientY-r.top)/r.height:(ev.clientX-r.left)/r.width)*n*60-grab,m=Math.max(0,Math.min(n*60-dur,Math.round(at/30)*30));
  drag.to={d:t.dataset.day,s:hm(lo*60+m),e:hm(lo*60+m+dur)};
  const g=drag.ghost;if(g.parentNode!==t)t.append(g);g.style.cssText=v?`top:${m/n/.6}%;height:${dur/n/.6}%;left:0;right:0`:`left:${m/n/.6}%;width:${dur/n/.6}%;top:0;bottom:0`;
  const c=drag.chip;c.textContent=`${short(drag.to.d)}, ${drag.to.s} to ${drag.to.e}`;c.style.left=Math.max(100,Math.min(innerWidth-100,ev.clientX))+"px";c.style.top=Math.max(50,ev.clientY-58)+"px";
}
function dragOn(ev){
  const{el,box,x}=drag,v=!!box.dataset.v,r=el.parentNode.getBoundingClientRect();drag.on=true;drag.dur=mins(x.e)-mins(x.s);
  drag.grab=(v?(drag.y-r.top)/r.height:(drag.x0-r.left)/r.width)*box.dataset.n*60+box.dataset.lo*60-mins(x.s);
  drag.ghost=document.createElement("div");drag.ghost.className="ghost";drag.chip=document.createElement("div");drag.chip.className="chip";document.body.append(drag.chip);el.classList.add("lift");navigator.vibrate?.(15);dragAt(ev);
  const bar=v?80:0;drag.roll=setInterval(()=>{ // near the edge of the screen, scroll on
    const p=drag?.at;if(!p)return;const y=p.clientY<60?-14:p.clientY>innerHeight-bar-50?14:0,b=box.getBoundingClientRect(),x=p.clientX>b.right-40?14:p.clientX<b.left+40?-14:0;if(y)scrollBy(0,y);if(x&&!v)box.scrollBy(x,0);if(y||x)dragAt(p)},30);
}
function dragEnd(drop){
  const d=drag;drag=null;if(!d)return;clearTimeout(d.timer);clearInterval(d.roll);if(!d.on)return;
  d.ghost.remove();d.chip.remove();d.el.classList.remove("lift");
  const stop=e=>{e.stopPropagation();e.preventDefault()};addEventListener("click",stop,{capture:true,once:true});setTimeout(()=>removeEventListener("click",stop,true),60);
  if(drop&&d.to&&(d.to.d!==d.x.date||d.to.s!==d.x.s))(d.x.text!==undefined?moveNote:askMove)(d.x,d.to.d,d.to.s,d.to.e);else if(d.late)render();
}
document.addEventListener("pointerdown",ev=>{
  const el=ev.target.closest?.(".mv .sg .blk[data-open=class],.mv .tk .blk[data-open=class],.mv .blk[data-open=note]");if(drag){dragEnd();return}if(!el||!edit||ev.button||!ev.isPrimary)return;
  const x=el.dataset.open==="note"?notesOn(el.dataset.date,[grp()]).find(n=>n.id===el.dataset.id):classes(el.dataset.date).find(c=>c.sid===el.dataset.id);if(!x||x.off||x.mine)return;
  drag={el,x,box:el.closest(".mv"),pid:ev.pointerId,x0:ev.clientX,y:ev.clientY,touch:ev.pointerType!=="mouse"};
  if(drag.touch)drag.timer=setTimeout(()=>drag&&dragOn(ev),380);
});
document.addEventListener("pointermove",ev=>{
  if(!drag||ev.pointerId!==drag.pid)return;if(drag.on)return dragAt(ev);
  const far=Math.hypot(ev.clientX-drag.x0,ev.clientY-drag.y);if(drag.touch){if(far>10)dragEnd()}else if(far>6)dragOn(ev);
});
document.addEventListener("pointerup",ev=>{if(drag&&ev.pointerId===drag.pid)dragEnd(1)});
document.addEventListener("pointercancel",()=>dragEnd());
document.addEventListener("touchmove",e=>{if(drag?.on)e.preventDefault()},{passive:false});
document.addEventListener("contextmenu",e=>{if(drag?.touch)e.preventDefault()});
document.addEventListener("keydown",e=>{if(e.key==="Escape"&&drag?.on)dragEnd()});

let big;
const used=()=>Object.keys(PLACES).filter(k=>[...(semester()===1?groups().flatMap(g=>tt(g)):[]),...exams(1),...Object.values(data.changes)].some(x=>x.place===k));
function vMap(){
  if(!big)big=mapView($("bigmap"));
  const u=used().length?used():Object.keys(PLACES);if(vMap.u!==u.join()){vMap.u=u.join();big.set(u,u)}else big.draw();
  $("places").innerHTML=u.map(k=>{const p=PLACES[k],s=[...new Set((semester()===1?tt(grp()):[]).filter(t=>t.place===k&&!isHidden(t.subj,t.ot)).map(t=>t.title))];
    return `<li><h2>${esc(p.n)}</h2><p>${esc(p.a)}</p>${s.length?`<p><b>You have here:</b> ${esc(s.join(", "))}</p>`:""}<div class="row">${go(k,1)}${onMap(k)?`<button class="btn" data-place="${k}">Show on map</button>`:""}</div></li>`}).join("");
}
function message(d,gs){ // one group, or several together: a class is listed once, with its groups when it is not for everyone
  const all=[...merged(d,gs,1),...exams(1).filter(x=>x.date===d).map(x=>({...x,exam:1,title:x.title+" exam",type:"Exam"}))].sort((a,b)=>(a.s||"99").localeCompare(b.s||"99"));
  const l=all.filter(x=>!x.off),c=all.filter(x=>x.off),ks=[...new Set(l.map(x=>x.place).filter(Boolean))],only=x=>x.gs&&x.gs.length<gs.length?`Only ${x.gs.join(", ")}`:"";
  return `${long(d)} (${gs.length>1?"whole class":gs[0]})\n\n`+notesOn(d,gs).map(n=>`Note${n.g==="all"||gs.length===1?"":` for ${n.g}`}${n.s?`, ${n.s}`:""}: ${n.text}\n\n`).join("")+(l.length?l.map(x=>`${time(x)}\n${x.title}${x.exam?"":", "+x.type.toLowerCase()}${optional(x)?" (optional)":""}${only(x)?`\n${only(x)}`:""}\n${where(x)}${{yes:"\nAttendance is taken",no:"\nNo attendance"}[needs(x)]||""}${x.wk==="some"?"\n(not every week, please check)":""}${x.note?"\nNote: "+x.note:""}`).join("\n\n"):`No classes. ${status(d).k==="class"?"":status(d).n+"."}`)+(c.length?"\n\nCancelled: "+c.map(x=>`${x.title} at ${x.s}${only(x)?` (${x.gs.join(", ")})`:""}`).join(", "):"")+(ks.length?"\n\n"+ks.map(k=>`${PLACES[k].n}: ${PLACES[k].a}\n${gmap(k)}`).join("\n"):"");
}
const allTasks=()=>[...files().TASKS.filter(t=>!data.tasks[t.id]?.gone).map(t=>({...t,done:!!data.tasks[t.id]?.done})),...Object.entries(data.tasks).filter(([,t])=>t.title).map(([id,t])=>({id,own:1,title:String(t.title),due:/^\d{4}-\d\d-\d\d$/.test(t.due)?t.due:"",note:String(t.note||""),done:!!t.done}))].sort((a,b)=>a.done-b.done||(a.due||"9").localeCompare(b.due||"9"));
const DL={wb:"Winter break starts",back:"School starts again",ex1:"Winter exams start",ex1e:"Winter exams end",s2:"Semester 2 starts",ex2:"Summer exams start",ex2e:"Summer exams end"};
const dateLines=()=>Object.entries(dates()).map(([k,d])=>`${DL[k]}: <b>${long(d)}</b>`).join("<br>");
/* ---------- attendance: one record for each class, lab or seminar of each group ---------- */
const ICON={msg:"M4 5h16v11H9l-5 4zM8 9h8M8 12h5",bell:"M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 21h4",edit:"M4 20l1-5L16 4l4 4L9 19zM14 6l4 4",plus:"M4 6h16v14H4zM4 10h16M8 3v4M16 3v4M12 12.5v5M9.5 15h5",exam:"M5 3h10l4 4v14H5zM9 12h6M9 16h6",off:"M12 8a4 4 0 1 1 0 8 4 4 0 0 1 0-8zM12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.4 1.4M17.6 17.6L19 19M19 5l-1.4 1.4M6.4 17.6L5 19"};
const icon=(n,c="")=>`<span class="ico ${c}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ICON[n]}"/></svg></span>`;
const scope=()=>groups().includes(V.ag)?[V.ag]:groups(),attId=(x,g)=>`${x.date}_${g}_${x.sid}`; // the whole class, or one group
const someGroups=gs=>gs.length<groups().length?gs.join(", "):"";
const people=g=>Object.entries(data.roster).filter(([,r])=>r.g===g).map(([id,r])=>({id,name:text(r.name)})).sort((a,b)=>a.name.localeCompare(b.name));
const taken=a=>!!a&&(!!a.done||a.absent?.length>0);
const missing=(a,g)=>people(g).filter(p=>a?.absent?.includes(p.id));
const sessions=(d,g)=>classes(d,g,1).filter(x=>x.type!=="Appointment");
const merged=(d,gs,every)=>{const m=new Map();for(const g of gs)for(const x of every?classes(d,g,1):sessions(d,g))m.has(x.sid)?m.get(x.sid).gs.push(g):m.set(x.sid,{...x,gs:[g]});return[...m.values()].sort((a,b)=>a.s.localeCompare(b.s))};
const schoolDay=(d,gs)=>merged(d,gs,1).some(x=>!x.off)||exams(1).some(x=>x.date===d);
const nextFor=(d,gs)=>{for(let i=0;i<120;i++,d=add(d,1))if(schoolDay(d,gs))return d;return null};
const lastDay=gs=>{const t=clamp(today());for(let i=0,d=t;i<60&&d>=FIRST;i++,d=add(d,-1))if(merged(d,gs).some(x=>!x.off))return d;return t};
const attWeek=()=>V.aw||monday(lastDay(scope()));
const progress=x=>{const named=x.gs.filter(g=>people(g).length),need=named.length?named:x.gs,done=need.filter(g=>taken(data.attendance[attId(x,g)]));return{need,done,n:done.reduce((n,g)=>n+missing(data.attendance[attId(x,g)],g).length,0)}};
const untaken=gs=>{const t=today(),l=[];for(let i=6;i>=0;i--)l.push(...merged(add(t,-i),gs).filter(x=>{const p=progress(x);return!x.off&&needs(x)!=="no"&&p.done.length<p.need.length}));return l};
const sesRow=x=>{
  const p=progress(x),late=x.date>today(),g=someGroups(x.gs);
  const[c,t]=x.off?["","Cancelled"]:late?["","Not yet"]:!p.done.length?needs(x)==="no"?["","Not needed"]:["do","Take"]:p.done.length<p.need.length?["do",`${p.done.length} of ${p.need.length} groups`]:p.n?["some",`${p.n} absent`]:["ok","All here"];
  return `<button class="ses" ${x.off||late?"disabled":""} style="${x.color?`--c:${x.color}`:""}" data-act="att" data-id="${esc(x.sid)}" data-date="${x.date}" data-g="${esc(x.gs.join("|"))}" id="s-${esc(x.date+"_"+x.sid)}"><time>${x.s}</time><span><b class="${x.off?"off":""}">${esc(x.title)}</b><span>${esc([x.type,x.online?"online":x.room||(x.place?PLACES[x.place].sh:"")].filter(Boolean).join(", "))}</span>${g&&scope().length>1?`<span>Only ${esc(g)}</span>`:""}</span><i class="tag ${c}" style="font-style:normal">${t}</i></button>`};

let sheet=null;
function openAtt(sid,date,gs,keep){
  const x=merged(date,gs).find(c=>c.sid===sid);if(!x||!edit)return;gs=x.gs;
  const named=gs.filter(g=>people(g).length),all=named.flatMap(people);
  if(!named.length){openForm("roster",{g:gs[0],sid,date,gs});$("ferr").insertAdjacentHTML("beforebegin",`<p><b>Add the names of ${esc(gs[0])} first.</b> You only do this once.</p>`);return}
  const rec=g=>data.attendance[attId(x,g)],any=named.some(g=>taken(rec(g))),from=`data-sid="${esc(sid)}" data-date="${date}" data-gs="${esc(gs.join("|"))}"`;
  const prev=named.flatMap(g=>{const b=sessions(date,g).filter(c=>c.s<x.s&&taken(data.attendance[attId(c,g)])).pop();return b?missing(data.attendance[attId(b,g)],g).map(p=>p.id):[]});
  sheet={x,named,prev,absent:new Set(all.map(p=>p.id).filter(id=>keep?keep.includes(id):named.some(g=>rec(g)?.absent?.includes(id))))};dlg=null;
  $("dlg").innerHTML=`<h2 id="dlgt">${esc(x.title)}</h2><p>${esc(x.type)}, ${gs.length>1&&!someGroups(gs)?"whole class":`group${gs.length>1?"s":""} ${esc(gs.join(", "))}`}<br><b>${short(date)}, ${esc(time(x))}</b></p><p>Everyone is here until you tap a name.</p>
${prev.length&&!any?`<button class="btn" data-act="same">Same absent as the class before (${prev.length})</button>`:""}${all.length>25?`<input id="find" type="search" placeholder="Find a name" aria-label="Find a name" autocomplete="off">`:""}
${gs.map(g=>`<div class="wg"><div class="head">${gs.length>1?`<h3>${esc(g)}</h3>`:"<span></span>"}<button class="btn small" data-form="roster" data-g="${esc(g)}" ${from}>${people(g).length?"Edit names":"Add names"}</button></div><div class="who">${people(g).map(p=>`<button data-act="mark" data-id="${esc(p.id)}" aria-pressed="${sheet.absent.has(p.id)}">${esc(p.name)}</button>`).join("")}</div></div>`).join("")}
${any?`<button class="btn" data-act="unatt">Clear this attendance</button>`:""}
<div class="foot"><p class="warn" id="ferr" style="width:100%" hidden></p><button class="btn main" id="satt" data-act="saveatt"></button><button class="btn" data-act="close">Close</button></div>`;
  sheetFoot();if(!$("dlg").open)$("dlg").showModal();$("dlg").scrollTop=0;
}
function sheetFoot(){const n=sheet.absent.size;$("satt").textContent=n?`Save, ${n} absent`:"Save, everyone is here"}
async function saveAtt(clear){
  const s=sheet,x=s.x,b=$("satt");b.disabled=true;b.textContent="Saving…";
  const ok=(await Promise.all(s.named.map(g=>save("attendance",attId(x,g),clear?null:{date:x.date,title:x.title,type:x.type,s:x.s,g,absent:people(g).map(p=>p.id).filter(id=>s.absent.has(id)),done:true})))).every(Boolean);
  if(sheet!==s||!$("dlg").open)return;
  if(ok){close();toast(clear?"Attendance cleared.":"Attendance saved.");$("s-"+x.date+"_"+x.sid)?.focus({preventScroll:true})}
  else{b.disabled=false;sheetFoot();$("ferr").textContent="Not saved yet. Check your connection and tap Save again.";$("ferr").hidden=false}
}
const semDays=n=>{const t=dates();return n===2?[t.s2,add(t.ex2,-1)]:[FIRST,add(t.ex1,-1)]};
function students(g,sem=semester()){ // absences of one semester, and how close each person is to the 70% rule for practicals
  const[from,to]=semDays(sem),plan={},key=x=>x.title+"|"+x.type;
  for(let d=from;d<=to;d=add(d,1))for(const x of sessions(d,g))if(!x.off&&x.type==="Practical")plan[key(x)]=(plan[key(x)]||0)+1;
  const recs=Object.entries(data.attendance).filter(([id,a])=>id.startsWith(`${a.date}_${g}_`)&&a.date>=from&&a.date<=to&&taken(a)).map(([id,a])=>{const[sid,from]=id.slice(`${a.date}_${g}_`.length).split("@");return{...a,title:text(a.title),type:text(a.type,files().TT.find(c=>c.sid===sid)?.type),off:data.changes[sid+"."+(from||a.date)]?.k==="cancel"}}).filter(a=>!a.off).sort((a,b)=>b.date.localeCompare(a.date));
  return{rows:recs,recs:recs.map(a=>a.date+a.s+a.title),list:people(g).map(p=>{
    const m=recs.filter(a=>a.absent?.includes(p.id)),by={};for(const a of m)if(plan[key(a)])by[key(a)]=(by[key(a)]||0)+1;
    const lim=home()?Object.entries(by).map(([k,n])=>({name:k.split("|")[0],n,left:Math.floor(plan[k]*.3)-n})).sort((a,b)=>a.left-b.left):[];
    return{...p,g,m,lim}})};
}

/* ---------- recap of one semester ---------- */
const pct=(miss,all)=>all?Math.min(miss?99:100,Math.round((1-miss/all)*100))+"%":"No data";
function recap(sem,gs){
  const[from,to]=semDays(sem),t=today(),end=to<t?to:t,per=gs.map(g=>{const st=students(g,sem),ids=new Set(st.list.map(p=>p.id)),n=st.list.length;return{g,st,n,all:st.rows.length*n,miss:st.rows.reduce((k,a)=>k+(a.absent||[]).filter(i=>ids.has(i)).length,0),ids}});
  let held=0,done=0;for(let d=from;d<=end;d=add(d,1))for(const x of merged(d,gs))if(!x.off){const p=progress(x),ok=p.done.length===p.need.length;if(ok||needs(x)!=="no"){held++;if(ok)done++}}
  const by={};for(const p of per)for(const a of p.st.rows){const o=by[a.title+(a.type?", "+a.type.toLowerCase():"")]||={all:0,miss:0};o.all+=p.n;o.miss+=(a.absent||[]).filter(i=>p.ids.has(i)).length}
  const list=per.flatMap(p=>p.st.list),sum=k=>per.reduce((n,p)=>n+p[k],0);
  return{sem,gs,from,to,now:t<=to,held,done,per,all:sum("all"),miss:sum("miss"),n:list.length,
    subj:Object.entries(by).filter(x=>x[1].all).sort((a,b)=>b[1].miss/b[1].all-a[1].miss/a[1].all||a[0].localeCompare(b[0])),
    risk:list.flatMap(p=>p.lim.filter(l=>l.left<=0).map(l=>({...p,l}))).sort((a,b)=>a.l.left-b.l.left||a.name.localeCompare(b.name)),
    most:list.filter(p=>p.m.length).sort((a,b)=>b.m.length-a.m.length||a.name.localeCompare(b.name)),clean:list.filter(p=>!p.m.length).length};
}
const riskText=p=>`${p.l.name} practicals: ${p.l.n} missed, ${p.l.left<0?"over the limit":"at the limit"}`;
const recapText=r=>[`Attendance recap, semester ${r.sem}${r.now?" so far":""}`,`${cls().name}, ${r.gs.length>1?"whole class":r.gs[0]}`,"",`Average attendance: ${pct(r.miss,r.all)}`,`Classes with attendance taken: ${r.done} of ${r.held}`,...(r.gs.length>1?r.per.map(p=>`${p.g}: ${pct(p.miss,p.all)}`):[]),...(home()?["","Practicals, at or over the 30% limit:",...(r.risk.length?r.risk.map(p=>`${p.name} (${p.g}): ${riskText(p)}`):["Nobody"])]:[]),"","Absences:",...(r.most.length?r.most.map(p=>`${p.name} (${p.g}): ${p.m.length}`):["None"])].join("\n");
let shown=null;
function openRecap(sem){
  const gs=scope(),r=recap(sem,gs),many=gs.length>1,row=(l,v,bad)=>`<li class="head"><span>${l}</span><b class="${bad?"warn":""}">${v}</b></li>`;shown=r;dlg=null;sheet=null;
  $("dlg").innerHTML=`<h2 id="dlgt">Attendance recap</h2><p>${many?"Whole class":`Group ${esc(gs[0])}`}, ${short(r.from)} to ${short(r.to)}${r.now&&r.from<=today()?"<br><b>This semester is not over yet. These are the numbers so far.</b>":""}</p>
<div class="swap" role="group" aria-label="Semester">${[1,2].map(n=>`<button class="btn" data-act="recap" data-id="${n}" aria-pressed="${n===sem}">Semester ${n}</button>`).join("")}</div>
${r.all?`<div class="nums"><div><b>${pct(r.miss,r.all)}</b>average attendance</div><div><b>${r.done} of ${r.held}</b>classes with attendance taken</div><div><b>${r.clean} of ${r.n}</b>students never absent</div></div>
${r.done<r.held?`<p class="sm mut">The recap only counts classes where you took attendance.</p>`:""}
${many?`<h3>Groups</h3><ul class="plain">${r.per.map(p=>row(esc(p.g),p.n?pct(p.miss,p.all):"No names yet")).join("")}</ul>`:""}
${home()?`<h3>Practicals: at or over the limit</h3>${r.risk.length?`<ul class="plain">${r.risk.map(p=>`<li><b>${esc(p.name)}</b> <span class="mut sm">${esc(p.g)}</span><br><span class="warn">${esc(riskText(p))}</span></li>`).join("")}</ul>`:"<p>Nobody.</p>"}<p class="sm mut">Students need 70% of the practicals. The limit is counted from the timetable. Check with the secretariat before you tell someone.</p>`:""}
<h3>Attendance by class</h3><ul class="plain">${r.subj.map(([k,o])=>row(esc(k),pct(o.miss,o.all))).join("")}</ul>
<h3>Absences by student</h3>${r.most.length?`<ul class="plain">${r.most.map(p=>row(`${esc(p.name)} <span class="mut sm">${esc(p.g)}</span>`,p.m.length)).join("")}</ul>`:"<p>Nobody was absent.</p>"}`:`<p class="free">${r.from>today()?"This semester has not started yet.":"No attendance was taken in this semester."}</p>`}
<div class="foot">${r.all?`<button class="btn main" data-act="copyrecap">Copy the recap</button>`:""}<button class="btn" data-act="close">Close</button></div>`;
  if(!$("dlg").open)$("dlg").showModal();$("dlg").scrollTop=0;
}
function recapCard(gs){ // shows by itself from one week before a semester ends, until the next one is two weeks old
  const t=today(),d=dates(),n=t>=add(d.ex1,-7)&&t<add(d.s2,14)?1:t>=add(d.ex2,-7)?2:0;if(!n)return"";
  const r=recap(n,gs);
  return `<div class="box" id="recapbox"><div class="head"><h2>Semester ${n} attendance recap</h2><button class="btn main" data-act="recap" data-id="${n}">Open the recap</button></div><p>${r.now?`Classes end on ${long(r.to)}. `:""}${r.all?`Average attendance is <b>${pct(r.miss,r.all)}</b>.${home()?` At or over the limit for practicals: <b>${new Set(r.risk.map(p=>p.id)).size} of ${r.n}</b> students.`:""}`:"No attendance was taken in this semester."}</p></div>`;
}

/* ---------- the end of a school year ---------- */
function soon(){const n=nowAY();mini?.dead();mini=null;$("v-"+V.view).innerHTML=`${newsBox()}<h1>The new timetable is not here yet</h1><p class="lead">The classes of ${n}-${n+1} show here when the university publishes them.</p>`}
const endBox=()=>today()<`${AY+1}-06-01`||!Object.keys(data.attendance).length?"":`<div class="note" id="endbox"><h2>The school year ends soon</h2><p>Download the attendance list before <b>20 September ${AY+1}</b>. After that day, the names, the attendance, the notices and the changes are deleted for the new year, and the admin chooses the leaders again.</p><button class="btn main" data-act="attfile">Download the attendance list</button></div>`;
/* Tabs and UTF-16, so that Excel opens it in columns in every language. */
async function attFile(){
  const cell=v=>{v=String(v).replace(/[\t\r\n]+/g," ");return /^[=+\-@]/.test(v)?"'"+v:v},rows=[["Group","Student",...[1,2].flatMap(n=>[`Semester ${n}: classes with attendance`,`Semester ${n}: missed`]),"Missed classes"]];
  for(const g of groups()){const a=students(g,1),b=students(g,2);for(const p of a.list){const q=b.list.find(k=>k.id===p.id);rows.push([g,p.name,a.rows.length,p.m.length,b.rows.length,q.m.length,[...q.m,...p.m].reverse().map(x=>`${x.date} ${x.title}${x.type?` (${x.type.toLowerCase()})`:""}`).join("; ")])}}
  if(rows.length<2)return toast("There are no names yet.");
  const txt="\ufeff"+rows.map(l=>l.map(cell).join("\t")).join("\r\n"),name=`attendance-${cls().id}-${AY}-${AY+1}.csv`;
  if(window.claude){try{await dl.save({filename:name,data:txt})}catch(e){if(e?.code!=="declined")toast("The file could not be saved here.")}return}
  const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([Uint16Array.from(txt,c=>c.charCodeAt(0))],{type:"text/csv"}));a.download=name;a.click();toast("Look in your downloads.");
}
const byeBox=()=>!auth||yearOf(own1())!==6||(!V.done&&today()<`${V.ay+1}-06-01`)?"":`<div class="note" id="bye"><h2>${V.done?"You finished Year VI":"Your last year"}</h2><p>Your account is deleted after <b>${goneBy()}</b>, 3 months after the school year ends. ${V.done?"Are you repeating the year? Tell us, and it stays.":"If you repeat the year, choose it when the site asks you on 21 September, and it stays."}</p>${V.done?`<button class="btn" data-act="again">I am repeating Year VI</button>`:""}</div>`;

/* ---------- leader dashboard ---------- */
const taskRow=x=>`<div class="task ${x.done?"done":""}"><input type="checkbox" id="t-${esc(x.id)}" data-task="${esc(x.id)}" ${x.done?"checked":""}><label for="t-${esc(x.id)}"><b>${esc(x.title)}</b>${x.note?`<br><span class="mut">${esc(x.note)}</span>`:""}</label><div class="end ${!x.done&&x.due&&x.due<=add(today(),3)?"warn":"mut"}">${x.due?short(x.due):""}${V.tab==="todo"?` <button class="btn" data-act="untask" data-id="${esc(x.id)}">Delete</button>`:""}</div></div>`;
const leaderName=()=>text(data.roster.leader?.name);
function msgBox(gs){
  const t=today(),d=V.msg||nextFor(add(t,1),gs)||clamp(add(t,1)),txt=message(d,gs);
  return `<div class="box" id="msgbox"><h2>Message for ${gs.length>1?"the whole class":esc(gs[0])}</h2><div class="row"><label for="msgd">Day</label><input type="date" id="msgd" class="fit" value="${d}" min="${FIRST}" max="${LAST}"></div><textarea id="msgt" aria-label="Message text">${esc(txt)}</textarea><div class="row"><button class="btn main" data-act="copy">Copy message</button><a class="btn" id="wa" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(txt)}">Open in WhatsApp</a></div></div>`;
}
const allClasses=()=>{const m=new Map();if(semester()===1)for(const g of groups())for(const x of tt(g))if(!span(x.wk))m.set(x.sid,{...x,bid:x.sid});
  for(const[id,doc]of Object.entries(data.changes)){const c=doc.k==="add"&&verAt(doc,today());if(c&&c.weekly&&c.type!=="Appointment"&&semester(c.date)===semester())m.set(id,{...c,add:1,subj:subjOf(c),bid:id,wd:wd(c.date),g:[c.g]})}
  return[...m.values()].sort((a,b)=>a.wd-b.wd||a.s.localeCompare(b.s))};
const leaderTabs={
  home(open){
    const t=today(),gs=scope(),one=gs.length<groups().length?` data-g="${esc(gs[0])}"`:"",l=merged(t,gs),miss=untaken(gs).filter(x=>x.date<t).length,nx=nextFor(add(t,1),gs),notes=Object.entries(data.news).filter(([,n])=>!n.day&&(n.g==="all"||gs.includes(n.g))&&(!n.until||n.until>=t));
    return `${endBox()}${recapCard(gs)}<div class="two home"><div class="box"><h2>Today's classes</h2><p class="mut">${long(t)}, ${gs.length>1?"whole class":esc(gs[0])}${l.length?". Tap a class to take attendance.":""}</p>${l.length?`<div>${l.map(sesRow).join("")}</div>`:`<p>No classes today.${nx?` The next school day is ${long(nx)}.`:""}</p>`}${miss?`<p><b>${miss} class${miss>1?"es":""}</b> from the last 7 days still need${miss>1?"":"s"} attendance.</p>`:""}<button class="btn ${miss?"main":""}" data-act="tab" data-id="att">Open attendance</button></div><div class="acts"><button class="act" data-form="news"${one}>${icon("bell","a")}Post a notice</button><a class="act" href="#week"${one}>${icon("edit")}Change or cancel a class</a><button class="act" data-form="add"${one} data-date="${clamp(add(t,1))}">${icon("plus","t")}Add a class</button><button class="act" data-form="exam">${icon("exam","s")}Add an exam</button><button class="act" data-form="off">${icon("off","a")}Add a day off</button><button class="act" data-act="tab" data-id="settings">${icon("edit")}School dates and names</button></div>${msgBox(gs)}</div>
${notes.length?`<div class="box"><h2>Notices showing now</h2><ul class="plain">${notes.map(([id,n])=>`<li class="head"><span><b>${n.g==="all"?"Whole class":esc(n.g)}:</b> <span data-u>${esc(n.text)}</span></span><button class="btn small" data-act="unnews" data-id="${esc(id)}">Remove</button></li>`).join("")}</ul></div>`:""}
<div class="box"><div class="head"><h2>Next things to do</h2><button class="btn" data-act="tab" data-id="todo">See all (${open.length})</button></div>${open.length?`<div>${open.slice(0,3).map(taskRow).join("")}</div>`:"<p>Everything is done.</p>"}</div>`;
  },
  att(){
    const gs=scope(),many=gs.length>1,m=attWeek(),now=monday(lastDay(gs)),named=gs.filter(g=>people(g).length),none=gs.filter(g=>!people(g).length),days=[0,1,2,3,4,5,6].map(i=>add(m,i)).map(d=>[d,merged(d,gs)]).filter(x=>x[1].length);
    const all=named.map(students),st={n:new Set(all.flatMap(x=>x.recs)).size,list:all.flatMap(x=>x.list).sort((a,b)=>(a.lim[0]?.left??99)-(b.lim[0]?.left??99)||b.m.length-a.m.length||a.name.localeCompare(b.name))};
    return `${named.length?`<p class="lead">Tap a class, then tap who is absent.</p>`:""}${none.length?`<div class="note"><h2>${named.length?"Some groups have no names yet":"Add the names first"}</h2><p>Paste them once, one name per line. Then you mark who is absent with one tap.</p><div class="row">${none.map(g=>`<button class="btn main" data-form="roster" data-g="${esc(g)}">Add names of ${esc(g)}</button>`).join("")}</div></div>`:""}
<div class="head"><h2>${long(m).replace("Monday ","")} to ${long(add(m,6)).replace("Sunday ","")}</h2><div class="swap"><button class="btn" data-act="aweek" data-n="-7">‹ Before</button>${m!==now?`<button class="btn" data-act="aweek0">Latest</button>`:""}<button class="btn" data-act="aweek" data-n="7">After ›</button></div></div>
${days.length?`<div class="days">${days.map(([d,l])=>`<div class="box"><h3>${WD[wd(d)]}<small>${+d.slice(8)} ${MO[+d.slice(5,7)-1]}</small></h3><div>${l.map(sesRow).join("")}</div></div>`).join("")}</div>`:`<p class="free">No classes this week. ${esc(status(m).n)}.</p>`}
${named.length?`<div class="box"><div class="head"><h2>Students${many?"":` in ${esc(gs[0])}`} (${st.list.length})</h2><div class="swap"><button class="btn" data-act="recap" data-id="${semester()}">Semester recap</button><button class="btn" data-act="attfile">Download the list</button>${many?"":`<button class="btn" data-form="roster" data-g="${esc(gs[0])}">Edit names</button>`}</div></div><p class="mut">${st.n?`From ${st.n} class${st.n>1?"es":""} with attendance this semester.`:"No attendance taken yet this semester."}${home()?" Students need 70% of the practicals. The limit is counted from the timetable.":""}</p><div class="stu">${st.list.map(p=>{const w=p.lim[0],n=p.m.length,[c,t]=w&&w.left<0?["bad","Over the limit"]:w&&w.left===0?["bad","At the limit"]:n?["some",`${n} missed`]:["ok",st.n?"None missed":"No data"];
      return n?`<details id="dt-p-${esc(p.id)}"><summary><span>${esc(p.name)}${many?` <span class="mut sm">${esc(p.g)}</span>`:""}</span><i class="tag ${c}" style="font-style:normal">${t}</i></summary>${p.lim.map(l=>`<p class="${l.left<=0?"warn":""}">${esc(l.name)} practicals: ${l.n} missed, ${l.left<0?"over the 30% limit":l.left?`can miss ${l.left} more`:"cannot miss any more"}.</p>`).join("")}<ul style="margin-top:12px">${p.m.map(a=>`<li>${short(a.date)}, ${esc(a.title)}${a.type?`, ${esc(a.type.toLowerCase())}`:""}</li>`).join("")}</ul></details>`:`<div class="head" style="padding:6px 20px"><span>${esc(p.name)}${many?` <span class="mut sm">${esc(p.g)}</span>`:""}</span><i class="tag ${st.n?c:""}" style="font-style:normal">${t}</i></div>`}).join("")}</div></div>`:""}<p class="sm mut">Only group leaders can see names and absences.</p>`;
  },
  todo(open,tl){
    return `<div class="box"><div class="head"><h2>${open.length} left to do</h2><button class="btn main" data-form="task">Add to the list</button></div><div>${tl.map(taskRow).join("")}</div></div>
<div class="two"><div class="box"><h2>Every week</h2><ul class="plain">${["Each evening: send tomorrow's message to the class.",home()?"Monday: look for a new revision of the timetable on the <a href='"+SRC.page+"' target='_blank' rel='noopener'>faculty page</a>.":"Monday: look for a new timetable from your faculty.","After each class: take attendance, so nobody drops under 70% without knowing.","If someone was ill: remind them that the medical certificate is due within 3 working days.","When a professor changes a room or hour: change it here first, then post it."].map(x=>`<li>${x}</li>`).join("")}</ul></div>
${home()?`<div class="box"><h2>Faculty secretariat</h2><p>Monday 12:00 to 14:00<br>Wednesday 10:00 to 12:00<br>Thursday 12:00 to 14:00<br>Strada Gheorghe Petrașcu 67A<br><a href="mailto:medicina.generala@univ.utm.ro">medicina.generala@univ.utm.ro</a><br><a href="tel:+40213161646">+40 21 316 16 46</a></p><p class="sm mut">Rules quoted here: <a href="${SRC.ects}" target="_blank" rel="noopener">university regulation on student activity</a>, 2023 version.</p></div>`:""}</div>`;
  },
  settings(){
    const t=today();
    return `<div class="two"><div class="box"><h2>School dates</h2><p>${dateLines()}</p><button class="btn main" data-form="dates">Change school dates</button></div>
<div class="box"><h2>Days off</h2><ul class="plain">${Object.entries(daysOff()).sort().filter(([d])=>d>=t).map(([d,n])=>`<li class="head"><span>${long(d)}: ${esc(n)}</span><button class="btn" data-act="unoff" data-id="${d}">There is school</button></li>`).join("")}</ul><button class="btn main" data-form="off">Add a day off</button></div>
<div class="box"><h2>Attendance and optional classes</h2><p class="mut">Is attendance taken, and is the class optional? Students see both on each class. It counts for every week.</p><ul class="plain">${allClasses().map(x=>`<li class="nd2"><label for="q-${esc(x.bid)}"><b>${esc(x.title)}</b><br><span class="mut sm">${esc(`${x.type}, ${WD[x.wd].slice(0,3)} ${x.s}${x.g.length<groups().length&&!x.g.includes("all")?`, only ${x.g.join(", ")}`:""}`)}</span></label><select id="q-${esc(x.bid)}" data-need="${esc(x.bid)}">${[["yes","Yes"],["no","No"],["unknown","Not known"]].map(([v,l])=>`<option value="${v}" ${needs(x)===v?"selected":""}>${l}</option>`).join("")}</select><label class="row"><input type="checkbox" class="cb" data-opt="${esc(x.bid)}" id="o-${esc(x.bid)}" ${optional(x)?"checked":""}>Optional</label></li>`).join("")||"<li>No classes yet.</li>"}</ul></div>
<div class="box"><h2>Names</h2><p class="mut">Only group leaders can see them. They are used for attendance.</p><ul class="plain">${groups().map(g=>`<li class="head"><span><b>${esc(g)}</b>: ${people(g).length} names</span><button class="btn" data-form="roster" data-g="${esc(g)}">${people(g).length?"Edit names":"Add names"}</button></li>`).join("")}</ul></div>
${mode==="site"?`<div class="box"><h2>Your account</h2><p>Signed in as <b>${esc(auth?.m||"")}</b>.</p><button class="btn" data-act="signout">Sign out</button></div>`:""}
<div class="box"><h2>Colors</h2>${themeBtn()}</div></div>`;
  }};
function vLeader(){
  if(!edit){$("v-leader").innerHTML=`<h1>Group leader</h1><p class="lead">This page is for the group leader. Everyone can use the message below.</p>${mode==="site"?`<button class="btn main" data-form="signin">Sign in</button>`:""}<div style="max-width:640px">${msgBox([grp()])}</div>`;return}
  const tl=allTasks(),open=tl.filter(x=>!x.done),n=untaken(scope()).length,tab=leaderTabs[V.tab]?V.tab:"home";
  $("v-leader").innerHTML=`<div><h1>Leader dashboard</h1><p class="lead who1">${leaderName()?`<b>${esc(leaderName())}</b>, leader of ${esc(cls().name)} <button class="btn small" data-form="leader">Change</button>`:lead?`Leader of ${esc(cls().name)} <button class="btn small" data-form="leader">Add your name</button>`:`${esc(cls().name)}. No leader name yet. <button class="btn small" data-form="leader">Add it</button>`}</p></div><div class="tabs" role="group" aria-label="Dashboard">${[["home","Overview"],["att","Attendance",n],["todo","To do",open.length],["settings","Settings"]].map(([k,l,c])=>`<button data-act="tab" data-id="${k}" id="tab-${k}" aria-pressed="${k===tab}">${l}${c&&!phone.matches?`<i>${c}</i>`:""}</button>`).join("")}</div>${(tab==="home"||tab==="att")&&groups().length>1?`<div class="swap" role="group" aria-label="Who" data-who>${[["","Whole class"],...groups().map(g=>[g,g])].map(([k,l])=>`<button class="btn" data-act="agrp" data-id="${esc(k)}" aria-pressed="${k===(groups().includes(V.ag)?V.ag:"")}">${esc(l)}</button>`).join("")}</div>`:""}${leaderTabs[tab](open,tl)}`;
}

// Light unless the person chose dark here. The theme of the device does not count.
const dark=()=>document.documentElement.dataset.theme==="dark",themeBtn=()=>`<button class="btn" data-act="theme">${dark()?"Light mode":"Dark mode"}</button>`;
const account=()=>mode!=="site"?"":`<div class="note" id="account"><h2>Your account</h2>${auth?`<p>You are signed in as <b>${esc(auth.m||"")}</b>. Your group and choices are saved for all your devices.</p><button class="btn" data-act="signout">Sign out</button>`:`<p>You do not need one. With an account, your group and your choices are the same on your phone and your computer.</p><div class="row"><button class="btn main" data-form="signup">Make an account</button><button class="btn" data-form="signin">Sign in</button>${gBtn()}</div>`}</div>`;
/* ---------- my dashboard: one page for each person, the leader too ---------- */
const myName=()=>V.name||(lead&&!V.as?leaderName():""),face=()=>{const n=myName()||(auth?.m||"");return n?esc([...n][0].toUpperCase()):`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4a4 4 0 1 1 0 8 4 4 0 0 1 0-8zM4 21c0-4 3.5-6 8-6s8 2 8 6"/></svg>`};
function vMe(){
  const t=today(),p=roParts(new Date()),now=`${p.hour}:${p.minute}`,left=x=>!x.off&&(x.date>t||!x.s||(x.e||x.s)>now),live=d=>items(d).filter(left);
  let nd=null;for(let i=0,d=t;i<200&&!nd;i++,d=add(d,1))if(live(d).length)nd=d;
  const nx=nd&&live(nd)[0],sun=add(monday(t),6),wk=[];for(let d=t;d<=sun;d=add(d,1))wk.push(...live(d).filter(x=>!x.exam&&x.type!=="Appointment"));
  const ex=exams().filter(x=>x.date>t||(x.date===t&&left(x))),[from,to]=semDays(semester()),subs=new Map(),nt=[0,1,2,3,4,5,6].flatMap(i=>notesOn(add(t,i),[grp()]));
  for(let d=from;d<=to;d=add(d,1))for(const x of classes(d)){if(x.off||x.type==="Appointment")continue;
    if(!subs.has(x.title))subs.set(x.title,{x,pr:0,l:0,next:null});const s=subs.get(x.title),pr=x.type==="Practical";if(pr)s.pr++;if(left(x)&&x.date>=t){s.l++;s.next||=x}}
  const when=x=>`${x.date===t?"Today":x.date===add(t,1)?"Tomorrow":long(x.date)}${x.s?`, ${x.s}`:""}`,todo=edit?untaken(groups()).length:0;
  $("v-me").innerHTML=`<div class="me1"><span class="ava">${face()}</span><div><h1>${myName()?`Hello, ${esc(myName())}`:"My dashboard"}</h1><p class="lead">${esc(cls().name)}, group ${esc(grp())} <button class="btn small" id="myname" data-form="me">${V.name?"Change my name":"Add my name"}</button></p></div></div>
${auth||mode!=="site"?"":account()}${byeBox()}
<div class="nums"><div><b>${wk.length}</b>${wk.length===1?"class":"classes"} left this week</div><div><b>${ex.length}</b>${ex.length===1?"exam":"exams"} to come</div><div><b>${ex[0]?diff(t,ex[0].date)||"Today":"None"}</b>${ex[0]?diff(t,ex[0].date)?`${diff(t,ex[0].date)===1?"day":"days"} until ${esc(ex[0].title)}`:esc(ex[0].title)+" exam":"exam planned"}</div></div>
${admin&&!V.as?`<div class="box"><div class="head"><h2>You are the admin</h2><a class="btn main" href="#admin">Open the admin page</a></div><p>Every class, every leader dashboard and all accounts.</p></div>`:""}${edit?`<div class="box"><div class="head"><h2>${lead?"You are the group leader":`Leader dashboard of ${esc(cls().short)}`}</h2><a class="btn main" href="#leader">Open the leader dashboard</a></div><p>${todo?`<b>${todo}</b> ${todo===1?"class":"classes"} of the last 7 days still need${todo===1?"s":""} attendance.`:"Attendance is up to date for the last 7 days."}</p></div>`:""}
<div class="two"><div class="box"><h2>${nx?.exam?"My next exam":"My next class"}</h2>${nx?`<p class="lead"><b>${when(nx)}</b></p><h3>${esc(nx.title)}</h3><p>${esc(where(nx))}</p><div class="row">${go(nx.place)}<a class="btn" href="#week">See my week</a></div>`:"<p>Nothing planned yet.</p>"}</div>
<div class="box"><h2>Notes for the next 7 days</h2>${nt.length?nt.map(n=>`<p class="dn"><b>${short(n.date)}${n.s?", "+n.s:""}:</b> <span data-u>${esc(n.text)}</span></p>`).join(""):"<p>No notes from your group leader.</p>"}</div></div>
<div class="box"><div class="head"><h2>My courses, semester ${semester()}</h2><button class="btn" data-act="mine">Choose my classes</button></div>${subs.size?`<ul class="subs">${[...subs.entries()].sort((a,b)=>a[0].localeCompare(b[0])).map(([k,s])=>{const e=s.x.subj?ex.filter(e=>e.subj===s.x.subj):[];return `<li><b>${esc(k)}</b>${optTag(s.x)}<br>${s.next?`Next: ${when(s.next)}. ${s.l} ${s.l===1?"class":"classes"} left.`:"No more classes this semester."}${e.length?`<br>${e.map(e=>`${esc(e.title)} exam: ${long(e.date)}${e.s?`, ${e.s}`:""}`).join("<br>")}`:""}${home()&&s.pr&&!s.x.mine?`<br><span class="mut">You can miss ${Math.floor(s.pr*.3)} of the ${s.pr} practicals (70% rule).</span>`:""}</li>`}).join("")}</ul>`:`<p>${semester()===2?"The new timetable is not out yet.":"No classes yet."}</p>`}${V.hide.length?`<p class="sm mut">You took some classes out of your schedule. They are not counted here.</p>`:""}</div>
${auth&&mode==="site"?account():""}
<div class="box" id="looks"><h2>Settings</h2>${themeBtn()}</div>`;
}
function vGuide(){
  const t=today(),next=files().INSTAL.find(x=>x[0]>=t),fee=n=>FEES[n][1],mail=`<a href="mailto:medicina.generala@univ.utm.ro">medicina.generala@univ.utm.ro</a>`;
  const Q=[["ill","I am ill. What do I do?",`<ol class="steps"><li><span>Tell your group leader.</span></li><li><span>Get a medical certificate from the doctor.</span></li><li><span>Give it to the secretariat with a written request, <b>within 3 working days</b> after you are well.</span></li></ol><p>Late certificates are not accepted.</p>`],
  ["lab","I missed a practical. Is it bad?",`<p>You must go to <b>70%</b> of the practicals, or you cannot take the exam.</p><p>One practical a week means you can miss <b>4 at most</b> in a semester.</p><p>To do one again, ask the secretariat when. It costs ${fee(5)} each.</p>`],
  ["fail","I failed an exam. What now?",`<ol class="steps"><li><span>You can take it again in the next resit session.</span></li><li><span>Pay before the exam: ${fee(0)} in session I, ${fee(1)} in session II.</span></li><li><span>Email the receipt to ${mail} before the exam.</span></li></ol><p>For an exam from another year, it costs ${fee(2)}. Without the receipt, you cannot take the exam.</p>`],
  ["better","I passed, but I want a better mark",`<p>You can try again in up to 4 subjects a year. It costs ${fee(4)} each.</p>`],
  ["pay","When do I pay for school?",`<table class="fees">${files().INSTAL.map(x=>`<tr class="${x[0]<t?"past":""}"><td>${x[1]}${x[0]<t?" (date passed)":""}</td><td>${+x[0].slice(8)} ${MO[+x[0].slice(5,7)-1]}</td></tr>`).join("")}</table><p>${esc(cls().short)} costs <b>${files().COST[0]} €</b> for the year if you are from the EU, and <b>${files().COST[1]} €</b> if you are not.</p><p>If you pay late, you pay a little more every day. If you have not paid what is due, you cannot take the exams.</p>`],
  ["pass",`How do I get into ${files().UP[0]}?`,`<p>You need <b>${files().UP[1]} credits</b> in total by <b>20 September</b>. You get credits when you pass an exam.</p><p>Physical Education and optional subjects do not count.</p><p>Not enough? You can ask to extend your studies, but only twice in all 6 years.</p>`],
  ["codes","What do E, C and V mean?",`<p><b>E</b> is a big exam in the exam session.</p><p><b>C</b> is a smaller exam near the end of classes, for example Romanian.</p><p><b>V</b> means you are marked during the semester${cls().id===HOME.id?", for example in Deontology":""}.</p>`],
  ["who","Who can I ask?",`<p><b>First:</b> your group leader.</p><p><b>Then the secretariat</b>, Strada Gheorghe Petrașcu 67A:<br>Monday 12:00 to 14:00<br>Wednesday 10:00 to 12:00<br>Thursday 12:00 to 14:00<br>${mail}<br><a href="tel:+40213161646">+40 21 316 16 46</a></p>${files().TUTOR||""}`],
  ["later","What about the years after that?",`${files().UP[2]?`<p><b>Credits you need:</b> ${files().UP[2]}.</p>`:""}<p><b>Final thesis:</b> you upload it only once, from your university email. At most 50% may match other texts on the first check, and 5% on the second.</p>`]];
  Q.unshift(["mine","I don't need all the classes",`<p>If you already passed a subject, take its lectures, practicals or exams out of your own schedule. You can put them back any time.</p><p>If you repeat a class from another year, you can add it there too. Only you see it.</p><p><button class="btn main" data-act="mine">Choose my classes</button></p>`]);
  if(home()&&!files().UP.length)for(const k of["later","pass"])Q.splice(Q.findIndex(x=>x[0]===k),1);if(!home())Q.splice(0,Q.length,["ill","I am ill. What do I do?","<p>Tell your group leader first. Then ask your faculty what paper you need.</p>"],["who","Who can I ask?","<p>Ask your group leader.</p>"]);
  $("v-guide").innerHTML=`<div><h1>What do you need help with?</h1><p class="lead">Tap a question.</p></div>${next?`<div class="note"><p><b>Next payment:</b> ${+next[0].slice(8)} ${MO[+next[0].slice(5,7)-1]}, ${inDays(diff(t,next[0]))}.</p></div>`:""}
<div class="qs">${Q.map(q=>`<details id="dt-${q[0]}"><summary>${q[1]}</summary>${q[2]}</details>`).join("")}</div>
${home()?`<p class="sm mut">Prices are from the <a href="${SRC.fees}" target="_blank" rel="noopener">2026-2027 fee list</a>. The other rules are from the 2025-2026 student guide. Check with the secretariat before you pay.</p>`:""}
<div class="row"><a class="btn" href="#me">My dashboard and account</a></div><p><a class="btn" href="#leader">${edit?"Open the leader dashboard":"I am the group leader"}</a></p>`;
}

/* ---------- dialogs ---------- */
const F=(id,l,h)=>`<label class="f" for="f-${id}">${l}${h}</label>`,inp=(id,l,v="",a="")=>F(id,l,`<input id="f-${id}" name="${id}" value="${esc(v)}" ${a}>`);
const sel=(id,l,o,v)=>F(id,l,`<select id="f-${id}" name="${id}">${o.map(([k,n])=>`<option value="${esc(k)}" ${k===v?"selected":""}>${esc(n)}</option>`).join("")}</select>`);
const PL=[["","Not given"],["online","Online"],...Object.entries(PLACES).map(([k,p])=>[k,p.n])],GR=()=>[["all","Everyone"],...groups().map(g=>[g,g])];
const affects=x=>`<p>This changes it for ${esc(forWhom(x))}.</p>`;
const forms={
 add:a=>({t:"Add a class or appointment",b:sel("course","Course",[["","New, I type the name"],...courses()],"")+inp("title","Name","","required maxlength=80")+`<div class="grid2">${sel("type","What",TYPES.map(x=>[x,x]),"Lecture")+sel("g","For",GR(),a.g||(V.view==="week"?grp():"all"))+inp("date","Date",a.date||today(),`type=date required min=${FIRST} max=${LAST}`)+sel("weekly","How often",[["","Only that day"],["1","Every week"],["2","Every 2 weeks"]],"")+inp("s","Starts",a.s||"10:00","type=time required")+inp("e","Ends",a.s?hm(Math.min(mins(a.s)+120,1439)):"12:00","type=time required")+sel("place","Place",PL,"ior")+inp("room","Room","","maxlength=80")}</div>`+inp("until","If it repeats, last date (empty: until the semester ends)","",`type=date min=${FIRST} max=${LAST}`)+inp("note","Note","","maxlength=300"),
   go:({course,...v})=>{const c=courses().find(([k,t])=>course?k===course:v.type!=="Appointment"&&low(t)===low(v.title));if(c){v.title=c[1];v[Object.hasOwn(SUBJ,c[0])?"subj":"like"]=c[0]}return v.e<=v.s?"The end must be after the start.":v.weekly==="2"&&!parity(v.date)?"Choose a first date in a week with classes.":void change([["x"+newId(),{...v,weekly:!!v.weekly,wk:v.weekly==="2"?parity(v.date):"",k:"add"}]],c?`${v.title} added on ${short(v.date)}.`:`Added on ${short(v.date)}.`)}}),
 edit:a=>{const x=classes(a.date).find(c=>c.sid===a.id);return x&&{t:`Change ${x.title}, only on ${short(a.date)}`,b:affects(x)+inp("title","Name",x.title,"required maxlength=80")+`<div class="grid2">${inp("date","Date",x.date,`type=date required min=${FIRST} max=${LAST}`)+sel("place","Place",PL,x.online?"online":x.place)+inp("s","Starts",x.s,"type=time required")+inp("e","Ends",x.e,"type=time required")}</div>`+inp("room","Room",x.room,"maxlength=80")+inp("note","Note for the class",x.note,"maxlength=300"),go:({date,...v})=>v.e<=v.s?"The end must be after the start.":date!==x.date&&marked(x)?"Attendance is already taken for this class, so it cannot be moved.":void change([[x.ck,dayDoc(x,date,v)]],"Changed.")}},
 base:a=>{const own=data.changes[a.id]?.k==="add"&&verAt(data.changes[a.id],a.date);
   if(own&&!own.weekly)return{t:`Change ${text(own.title)}`,b:inp("title","Name",own.title,"required maxlength=80")+`<div class="grid2">${sel("type","What",TYPES.map(x=>[x,x]),own.type)+sel("g","For",GR(),own.g)+inp("date","Date",own.date,`type=date required min=${FIRST} max=${LAST}`)+sel("place","Place",PL,own.place)+inp("s","Starts",own.s,"type=time required")+inp("e","Ends",own.e,"type=time required")}</div>`+inp("room","Room",own.room,"maxlength=80")+inp("note","Note",own.note,"maxlength=300"),go:v=>v.e<=v.s?"The end must be after the start.":void change([[a.id,{...clean(own),...v}]],"Changed.")};
   const x=own?{...own,g:[own.g],wd:wd(own.date)}:tt(grp(),0,a.date).find(c=>c.sid===a.id);return x&&{t:`Change ${text(x.title)}, every week`,b:affects(x)+`<p>It counts from the week of ${short(monday(a.date))}. Earlier weeks stay as they were.</p>`+inp("title","Name",x.title,"required maxlength=80")+`<div class="grid2">${sel("type","What",TYPES.map(k=>[k,k]),x.type)+sel("wd","Day",[1,2,3,4,5,6].map(k=>[String(k),WD[k]]),String(x.wd))+inp("s","Starts",x.s,"type=time required")+inp("e","Ends",x.e,"type=time required")+sel("place","Place",PL,x.online?"online":x.place)+inp("room","Room",x.room,"maxlength=80")}</div>`+(own?inp("until","Last date (empty: until the semester ends)",own.until,`type=date min=${FIRST} max=${LAST}`):"")+inp("note","Note for the class",x.note,"maxlength=300"),
    go:v=>{if(v.e<=v.s)return"The end must be after the start.";const w=v.wd,next=own?(delete v.wd,{...own,...v,date:add(own.date,(+w+6)%7-(wd(own.date)+6)%7)}):{...baseDoc(x),...v};change([[a.id,evolve(a.id,next,a.date)]],"Changed every week.")}}},
 often:a=>{const own=data.changes[a.id]?.k==="add"&&verAt(data.changes[a.id],a.date),x=own?{...own,g:[own.g],wk:own.wk||""}:tt(grp(),0,a.date).find(c=>c.sid===a.id);if(!x)return;
   const p=parity(a.date),other=p==="odd"?"even":"odd",list=k=>{const l=[];for(let i=0,d=a.date;i<20&&l.length<3;i++,d=add(d,7))if(status(d).k==="class"&&semester(d)===semester(a.date)&&parity(d)===k)l.push(short(d).slice(4));return l.length?`: ${l.join(", ")}${l.length>2?"…":""}`:", from the other week"},cur=own&&!own.weekly?"once":x.wk.replace("?","");
   return{t:`How often is ${text(x.title)}?`,b:affects(x)+sel("wk","How often",[...(cur==="once"?[["once","Only one time"]]:[]),["","Every week"],...(p?[[p,"Every 2 weeks"+list(p)],[other,"Every 2 weeks"+list(other)]]:[]),["some","Not every week, students ask me"]],cur)+(cur==="once"?"":`<p class="sm mut">It counts from the week of ${short(monday(a.date))}. Earlier weeks stay as they were.</p>`),
    go:v=>v.wk==="once"?undefined:void change([[a.id,own?(own.weekly?evolve(a.id,{...own,wk:v.wk},a.date):{...clean(own),weekly:true,wk:v.wk,until:""}):evolve(a.id,{...baseDoc(x),wk:v.wk},a.date)]],"Changed.")}},
 mine:a=>{const x=V.own.find(o=>o.id===a.id)||{date:a.date||today(),weekly:1,s:"10:00",e:"12:00",type:"Lecture",place:"ior"};return{t:x.id?`Change ${x.title}`:"Add a class for me",b:`<p>Only you see this class. It is not added for your group.</p>`+inp("title","Name",x.title,"required maxlength=80")+`<div class="grid2">${sel("type","What",TYPES.map(k=>[k,k]),x.type)+sel("weekly","How often",[["1","Every week"],["2","Every 2 weeks"],["","Only that day"]],x.weekly?x.wk?"2":"1":"")+inp("date","First date",x.date,`type=date required min=${FIRST} max=${LAST}`)+sel("place","Place",PL,x.place)+inp("s","Starts",x.s,"type=time required")+inp("e","Ends",x.e,"type=time required")}</div>`+inp("room","Room",x.room,"maxlength=80")+inp("note","Note",x.note,"maxlength=200")+(mode==="site"&&!auth?`<p class="sm mut">It is saved on this device. Sign in if you want it on your other devices too.</p>`:""),
   go:v=>{if(v.e<=v.s)return"The end must be after the start.";if(v.weekly==="2"&&!parity(v.date))return"Choose a first date in a week with classes.";if(!x.id&&V.own.length>=60)return"You have too many classes of your own. Delete one first.";
    const o={...v,id:x.id||newId(),c:cls().id,weekly:!!v.weekly,wk:v.weekly==="2"?parity(v.date):"",...(auth?{}:{n:1})};pref("own",[...V.own.filter(k=>k.id!==o.id),o]);render();toast("Saved in your schedule.")}}},
 note:a=>{const n=data.news[a.id];return{t:n?"Change the note":"Add a note",b:F("text","Note",`<textarea id="f-text" name="text" required maxlength="200" placeholder="Bring your lab coat" style="min-height:90px">${esc(n?.text)}</textarea>`)+`<div class="grid2">${inp("day","Day",n?.day||a.date,`type=date required min=${FIRST} max=${LAST}`)+sel("g","For",GR(),n?.g||"all")+inp("s","From (empty: whole day)",n?n.s:a.s,"type=time")+inp("e","To",n?n.e:a.s?hourAfter(a.s):"","type=time")}</div>`+sel("weekly","How often",[["","Only that day"],["1","Every week"]],n?.weekly?"1":"")+`<p class="sm mut">Students see it in Tomorrow and in Week.</p>`,
   go:v=>{if(v.s&&v.e&&v.e<=v.s)return"The end must be after the start.";if(!v.text.trim())return"Write the note first.";save("news",n?a.id:"x"+newId(),{...v,text:v.text.trim(),e:v.s?v.e:"",weekly:!!v.weekly}).then(ok=>ok&&toast("Note saved."))}}},
 cnote:a=>{const x=classes(a.date).find(c=>c.sid===a.id);if(!x)return;const once=x.add&&!x.weekly;
   return{t:`Note on ${x.title}`,b:`<p>This is for ${esc(forWhom(x))}.</p>`+F("note","Note",`<textarea id="f-note" name="note" maxlength="300" style="min-height:90px">${esc(x.note)}</textarea>`)+(once?"":sel("w","When",[["",`Only on ${short(x.date)}`],["1","Every week, from this week on"]],""))+`<p class="sm mut">Leave it empty to remove the note.</p>`,
    go:v=>{const note=v.note.trim(),c=data.changes[x.ck],own=x.add&&verAt(data.changes[x.bid],x.od),base=own?own:once?{}:baseDoc(tt(ofGroups(x)[0],0,x.od).find(t=>t.sid===x.bid)),day=c&&c.k!=="note"?{...c,note:""}:null;let l;
     if(once)l=[[x.bid,{...clean(own),note}]];
     else if(v.w)l=[[x.bid,evolve(x.bid,{...base,note},x.od)],...(c?[[x.ck,day]]:[])];
     else l=[[x.ck,note?{...(c||{k:"note"}),note}:day||(base.note?{k:"note",note:""}:null)]];
     change(l,note?"Note saved.":"Note removed.")}}},
 exam:a=>{const x=exams(1).find(c=>c.id===a.id)||{title:"",date:"",s:"",e:"",place:"ior",room:"",fmt:""},id=x.id||"x"+newId();return{t:x.id?`Change ${x.title} exam`:"Add an exam",b:inp("title","Subject",x.title,"required maxlength=80")+`<div class="grid2">${inp("date","Date",x.date,`type=date required min=${FIRST} max=${LAST}`)+sel("place","Place",PL,x.online?"online":x.place)+inp("s","Starts",x.s,"type=time")+inp("e","Ends",x.e,"type=time")}</div>`+inp("room","Room",x.room,"maxlength=80")+inp("fmt","What kind of exam",x.fmt,"maxlength=300")+inp("note","Note for the class",x.note,"maxlength=300")+(x.warn?`<label class="row"><input type="checkbox" name="sure" id="f-sure" value="1" style="width:24px;height:24px"> Confirmed, remove the warning</label>`:""),go:v=>v.s&&v.e&&v.e<=v.s?"The end must be after the start.":save("exams",id,{...v,...(x.own||!x.id?{k:"add"}:{}),sure:!!v.sure||(!!data.exams[id]?.sure&&!x.warn)})}},
 dates:()=>({t:"Change school dates",b:`<p>In an exam session there are no classes.</p><div class="grid2">${Object.entries(dates()).map(([k,d])=>inp(k,DL[k],d,`type=date required min=${FIRST} max=${LAST}`)).join("")}</div>`,go:v=>Object.keys(DATES).some((k,i,l)=>i&&v[k]<v[l[i-1]])?"The dates must go from early to late.":save("settings","dates",v)}),
 off:a=>({t:"Add a day off",b:inp("date","Date",a.date,`type=date required min=${FIRST} max=${LAST}`)+inp("n","Why","No classes","required maxlength=80"),go:v=>save("settings","off",{...data.settings.off,[v.date]:v.n})}),
 signin:()=>({t:"Sign in",ok:"Sign in",b:gBtn()+inp("email","Email","","type=email required autocomplete=username")+inp("password","Password","","type=password required autocomplete=current-password")+`<p class="sm mut">Forgot your password? Ask your group leader to reset it.</p>`,
   go:v=>{enter(()=>token({email:v.email,password:v.password},"password"),e=>e?.code==="email_not_confirmed"?"Open the email we sent you and confirm your address first.":e?.status===429?"Too many tries. Wait a few minutes.":e?.status?"Wrong email or password.":"No connection. Try again.");return"Signing in…"}}),
 signup:()=>({t:"Make an account",ok:"Make my account",b:gBtn()+inp("email","Email","","type=email required autocomplete=username")+inp("password","New password, 8 letters or more","","type=password required minlength=8 autocomplete=new-password")+`<p class="sm mut">Use a password that you do not use anywhere else. We keep your email, your group and your choices. Your classmates cannot see them. The admin of this site can see your email, class and group, and can delete your account if you ask. After Year VI your account is deleted by itself, 3 months after the school year ends.</p>`,
   go:v=>{enter(()=>signUp(v),e=>e?.done?"Almost done. Open the email we sent you, confirm your address, then sign in.":e?.code==="user_already_exists"?"This email already has an account. Sign in instead.":e?.code==="weak_password"?"This password is too easy. Choose a longer one.":e?.code==="email_address_not_authorized"?"New accounts are not open yet. You can use the site without one.":e?.status===429?"Too many new accounts right now. Try again later.":e?.status?"This did not work. Check your email address.":"No connection. Try again.");return"One moment…"}}),
 task:()=>({t:"Add a task",b:inp("title","What needs doing","","required maxlength=140")+inp("due","By","","type=date")+inp("note","Details","","maxlength=300"),go:v=>save("tasks","x"+newId(),{...v,done:false})}),
 news:a=>({t:"Post a notice",b:F("text","Notice",`<textarea id="f-text" name="text" required maxlength="1000" style="min-height:110px"></textarea>`)+`<div class="grid2">${sel("g","For",GR(),a.g||"all")+inp("until","Show until",clamp(add(today(),7)),"type=date")}</div>`,go:v=>save("news","x"+newId(),v)}),
 me:()=>({t:"Your name",b:inp("name","Name",V.name,"maxlength=40 autocomplete=given-name")+`<p class="sm mut">Only you see it.</p>`,go:v=>{pref("name",v.name.trim());render()}}),
 account:a=>{const x=accounts?.find(k=>k.uid===a.id);return x&&{t:x.email,b:`<fieldset class="chk"><legend>Leader of</legend>${CLASSES.map(c=>`<label class="row"><input type="checkbox" class="cb" name="l-${esc(c.id)}" ${x.leads.includes(c.id)?"checked":""}>${esc(c.short)}</label>`).join("")}</fieldset><p class="sm mut">A leader can change the schedule and take attendance in that class.</p>${x.admin?"":`<p><button type="button" class="btn red" data-form="delacc" data-id="${esc(x.uid)}">Delete this account</button></p>`}`,
   go:v=>{for(const c of CLASSES){const on=!!v["l-"+c.id];if(on!==x.leads.includes(c.id))adminDo("schedule_set_leader",{p_uid:x.uid,p_cls:c.id,p_on:on},"Saved.")}}}},
 delacc:a=>{const x=accounts?.find(k=>k.uid===a.id);return x&&{t:"Delete this account?",ok:"Delete it",b:`<p><b>${esc(x.email)}</b></p><p>The account, its group and its choices are deleted. This cannot be undone.</p>`,go:()=>void adminDo("schedule_delete_account",{p_uid:x.uid},"Account deleted.")}},
 leader:()=>({t:"Name of the group leader",b:inp("name","Name",leaderName(),"maxlength=80 autocomplete=name")+`<p class="sm mut">Only the leaders of ${esc(cls().short)} can see it.</p>`,go:v=>save("roster","leader",v.name.trim()?{name:v.name.trim()}:null)}),
 roster:a=>{const g=a.g||scope()[0],old=people(g);return{t:`Names in ${g}`,b:F("names","One name per line",`<textarea id="f-names" name="names">${esc(old.map(p=>p.name).join("\n"))}</textarea>`)+`<p class="sm mut">Only group leaders can see names and absences. If you remove a name, its absences are hidden too.</p>`,go:v=>{const want=[...new Set(v.names.split("\n").map(s=>s.trim().slice(0,80)).filter(Boolean))];
   for(const p of old)if(!want.includes(p.name))save("roster",p.id,null);
   for(const n of want)if(!old.some(p=>p.name===n))save("roster","x"+newId(),{name:n,g});
   if(a.sid&&want.length)setTimeout(()=>openAtt(a.sid,a.date,a.gs,a.keep))}}}
};
let dlg=null;
function pickCourse(fill){ // an existing course brings its name, kind and place
  const f=$("dlg").querySelector("form").elements,k=f.course.value,c=courses().find(c=>c[0]===k);
  f.title.closest("p,div,label").hidden=!!c;if(!fill)return;if(fill===1)f.title.value=c?c[1]:"";if(!c)return;
  const own=data.changes[k],g=f.g.value,l=files().TT.filter(t=>t.subj===k&&(fill===1||t.type===f.type.value)),t=own||l.find(t=>g==="all"||t.g.includes(g))||l[0];
  if(t){const now=own?verAt(own,f.date.value||today())||own:tt(t.g[0],0,f.date.value||today()).find(x=>x.sid===t.sid)||t;if(fill===1)f.type.value=text(now.type,"Lecture");f.place.value=own?now.place:spotOf(now);f.room.value=now.room||""}
  if(fill===1)f.e.value=hourAfter(f.s.value||"10:00");
}
function openForm(kind,args={},vals){
  const f=forms[kind]?.(args);if(!f)return;dlg={kind,args};
  $("dlg").innerHTML=`<h2 id="dlgt">${esc(f.t)}</h2><form method="dialog">${f.b}<p class="warn" id="ferr" hidden></p><div class="row"><button class="btn main">${f.ok||"Save"}</button><button type="button" class="btn" data-act="close">Cancel</button></div></form>`;
  const form=$("dlg").querySelector("form");
  if(vals)for(const[k,v]of Object.entries(vals)){const e=form.elements[k];if(e)e.type==="checkbox"?e.checked=!!v:e.value=v}
  if(form.elements.course){pickCourse();const f=form.elements;let s=f.s.value;f.s.addEventListener("change",()=>{if(okT(s)&&okT(f.s.value)&&f.e.value>s)f.e.value=hm(Math.min(mins(f.s.value)+mins(f.e.value)-mins(s),1439));s=f.s.value})}
  form.onsubmit=e=>{e.preventDefault();const r=f.go(Object.fromEntries(new FormData(form)));if(typeof r==="string"){$("ferr").textContent=r;$("ferr").hidden=false;return}close()};
  if(!$("dlg").open)$("dlg").showModal();
}
const close=()=>{dlg=null;$("dlg").close()};
$("dlg").addEventListener("close",()=>dlg=null);
function openItem(kind,id,date){
  const x=items(date).find(i=>kind==="exam"?i.exam&&i.id===id:!i.exam&&i.sid===id)||(kind==="exam"&&exams(1).filter(e=>e.id===id).map(e=>({...e,exam:1,title:e.title+" exam",type:"Exam",prof:SUBJ[e.subj]?.[2]||""}))[0]);
  if(!x)return;const p=PLACES[x.place],b=esc(x.bid||""),at=`data-id="${b}" data-date="${x.od}"`,ch=data.changes[x.ck];
  $("dlg").innerHTML=`<h2 id="dlgt" class="${x.off?"off":""}">${esc(x.title)}</h2><p>${esc(x.mine?x.type:KIND[x.type]||x.type)}${x.off?"<br><b>Cancelled</b>":""}<br><b>${long(x.date)}, ${esc(time(x))}</b></p>${needTag(x)||optTag(x)?`<p class="row">${optTag(x)}${needTag(x)}</p>`:""}
<p><b>${x.online?"Online, from home":esc(x.room||"Room not known yet")}</b>${p?`<br>${esc(p.n)}<br>${esc(p.a)}`:""}</p>${x.prof?`<p>${esc(x.prof)}${x.exam||x.type==="Lecture"||x.by?"":" <span class='mut'>(course professor, the practical may be led by someone else)</span>"}</p>`:""}${x.fmt?`<p>${esc(how(x.fmt))}</p>`:""}${x.warn?`<p class="warn">${esc(x.warn)}</p>`:""}${x.info?`<p class="mut">${esc(x.info)}</p>`:""}${x.note?`<p>Note: ${esc(x.note)}</p>`:""}${x.wk==="odd"||x.wk==="even"?"<p>Every 2 weeks.</p>":span(x.wk)?`<p>${weeksOf(x.wk)}${weekNo(x.date)?`. This is week ${weekNo(x.date)}`:""}.</p>`:x.wk&&plain(x)?`<p>${plain(x)}</p>`:""}${x.od&&x.od!==x.date?`<p>Moved here from ${short(x.od)}.</p>`:""}
<div class="row">${onMap(x.place)?`<button class="btn" data-place="${x.place}">Show on map</button>`:""}${go(x.place)}${x.mine?"":`<button class="btn" data-act="hide" data-id="${esc(x.subj?`${x.subj}|${x.exam?"Exam":x.ot||x.type}`:x.exam?x.id:x.like||x.bid)}" data-name="${esc(x.subj?`${SUBJ[x.subj][0]} ${(x.exam?"exams":PART[x.type]||"classes").toLowerCase()}`:x.title)}">I don't need ${x.subj?`these ${x.exam?"exams":(PART[x.type]||"classes").toLowerCase()}`:"this"}</button>`}</div>
${x.mine?`<div class="row tools"><button class="btn" data-form="mine" data-id="${esc(x.bid.slice(3))}">Change it</button><button class="btn" data-act="delmine" data-id="${esc(x.bid.slice(3))}">Delete it</button></div>`:""}${edit&&!x.mine?`<div class="row tools"><b style="width:100%">Group leader${x.exam?"":`. Changes are for ${esc(forWhom(x))}`}</b>${needs(x)?`<div class="aq" role="group" aria-label="Is attendance taken?"><span>Is attendance taken in this class?</span>${[["yes","Yes"],["no","No"],["unknown","Not known"]].map(([v,l])=>`<button class="btn small" data-act="attq" data-id="${b}" data-v="${v}" data-sid="${esc(id)}" data-date="${date}" aria-pressed="${needs(x)===v}">${l}</button>`).join("")}</div><div class="aq" role="group" aria-label="Is it optional?"><span>Is this class optional?</span>${[[1,"Yes"],[0,"No"]].map(([v,l])=>`<button class="btn small" data-act="optq" data-id="${b}" data-v="${v}" data-sid="${esc(id)}" data-date="${date}" aria-pressed="${optional(x)===!!v}">${l}</button>`).join("")}</div>`:""}${!x.exam&&!x.off&&x.type!=="Appointment"&&date<=today()?`<button class="btn main" data-act="att" data-id="${esc(id)}" data-date="${date}" data-g="${esc(ofGroups(x).join("|"))}">Mark who is absent</button>`:""}${!x.exam&&!x.off&&!x.online?`<button class="btn" data-act="online" data-id="${esc(id)}" data-date="${date}">Online this day</button>`:""}${x.exam?`<button class="btn" data-form="exam" data-id="${esc(x.id)}">Change details</button><button class="btn" data-act="goneExam" data-id="${esc(x.id)}">Remove this exam</button>`:`${x.off||(x.add&&!x.weekly)?"":`<button class="btn" data-form="edit" data-id="${esc(id)}" data-date="${date}">Change or move this day</button>`}${x.off?"":`<button class="btn" data-form="cnote" data-id="${esc(id)}" data-date="${date}">${x.note?"Change the note":"Add a note"}</button>`}${ch?`<button class="btn" data-act="restore" data-id="${esc(x.ck)}">Undo the change</button>`:""}${x.off?"":`<button class="btn" data-act="cancel" data-id="${esc(x.ck)}">Cancel this day</button>`}<button class="btn" data-form="base" ${at}>${x.add&&!x.weekly?"Change it":"Change every week"}</button><button class="btn" data-form="often" ${at}>How often</button>${x.base?`<button class="btn" data-act="restore" data-id="${b}">Undo the last weekly change</button>`:""}${x.add&&!x.weekly?`<button class="btn" data-act="drop" data-id="${b}">Delete it</button>`:`<button class="btn" data-act="goneBase" ${at}>Remove from this week on</button>`}`}</div>`:""}
<button class="btn" data-act="close">Close</button>`;
  if(!$("dlg").open)$("dlg").showModal();
}

const welcome=()=>{if(admin&&!asks()){location.hash="admin";toast("You are signed in as admin.")}else if(edit){location.hash="leader";toast("You can edit now.")}else toast("You are signed in.")};
const enter=(f,say)=>f().then(loadMe).then(()=>pull().catch(()=>{})).then(()=>{close();render();welcome()}).catch(e=>{const f=$("ferr");if(f){f.textContent=say(e);f.hidden=false}});

/* ---------- calendar file ---------- */
function utc(d,hm){const g=Date.parse(`${d}T${hm}:00Z`),p=roParts(new Date(g)),seen=Date.parse(`${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}:00Z`);return new Date(2*g-seen).toISOString().replace(/[-:]|\.\d+/g,"")}
function ics(){
  const T=s=>String(s).replace(/([\\;,])/g,"\\$1").replace(/\n/g,"\\n"),now=new Date().toISOString().replace(/[-:]|\.\d+/g,""),L=["BEGIN:VCALENDAR","VERSION:2.0","PRODID:-//Class schedule//EN","CALSCALE:GREGORIAN","X-WR-CALNAME:"+T(cls().short+" "+grp())];
  let n=0;
  for(let d=today();d<=LAST;d=add(d,1)){
    const l=items(d).filter(x=>!x.off);const nt=notesOn(d,[grp()]).map(n=>(n.s?n.s+" ":"")+n.text);if(!l.length&&!nt.length)continue;
    for(const x of l){n++;const k=`${x.exam?"exam-"+x.id:x.sid+"-"+d}-${grp()}@year2`,p=PLACES[x.place];
      L.push("BEGIN:VEVENT","UID:"+k,"DTSTAMP:"+now);
      if(x.s){L.push("DTSTART:"+utc(d,x.s),"DTEND:"+utc(d,x.e||`${String(+x.s.slice(0,2)+1).padStart(2,"0")}:${x.s.slice(3)}`))}else L.push("DTSTART;VALUE=DATE:"+d.replace(/-/g,""));
      L.push("SUMMARY:"+T(x.title+(x.exam?"":` (${x.type.toLowerCase()})`)+(x.s?"":", hour not given")+(x.wk==="some"?", not every week":"")),"LOCATION:"+T(x.online?"Online":[x.room,p&&p.n,p?.q&&p.a+", București"].filter(Boolean).join(", ")));
      if(p?.ll)L.push(`GEO:${p.ll[0]};${p.ll[1]}`);
      L.push("DESCRIPTION:"+T([x.prof,x.fmt,x.warn,NEED[needs(x)]?.[2],x.note,p?.q&&gmap(x.place)].filter(Boolean).join("\n")),"END:VEVENT")}
    const e=add(d,-1),f=l.find(x=>x.s);if(e<today())continue;
    L.push("BEGIN:VEVENT",`UID:eve-${d}-${grp()}@year2`,"DTSTAMP:"+now,"DTSTART:"+utc(e,V.hour),"DURATION:PT10M","TRANSP:TRANSPARENT","SUMMARY:"+T(!l.length?`Tomorrow: ${nt[0]}`:`Tomorrow: ${l.length} ${l.some(x=>x.exam)?"incl. exam":l.length>1?"classes":"class"}${f?`, first ${f.s} at ${f.place?PLACES[f.place].n:where(f)}`:""}`),"DESCRIPTION:"+T([...nt.map(n=>"Note: "+n),...l.map(x=>`${time(x)}: ${x.title}, ${where(x)}`)].join("\n")),"BEGIN:VALARM","ACTION:DISPLAY","DESCRIPTION:"+T(`Tomorrow, ${long(d)}`),"TRIGGER:PT0M","END:VALARM","END:VEVENT");
  }
  L.push("END:VCALENDAR");
  const enc=new TextEncoder(),fold=s=>{let o="",c=0;for(const ch of s){const b=enc.encode(ch).length;if(c+b>74){o+="\r\n ";c=1}o+=ch;c+=b}return o};
  return[L.map(fold).join("\r\n")+"\r\n",n];
}
async function saveIcs(){
  const[txt,n]=ics(),name=`${home()?"year2":cls().id}-${grp().replace(/[^\w-]/g,"")}.ics`;if(!n)return toast("There are no more classes or exams to save.");
  if(!window.claude){const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([txt],{type:"text/calendar"}));a.download=name;a.click();V.saved=1;return render()}
  try{await dl.save({filename:name,data:txt});V.saved=1;render()}catch(e){if(e?.code!=="declined")toast("The file could not be saved here. Try from a browser on a computer.")}
}

/* ---------- admin: every class and every account ---------- */
/* Another class is on screen: forget what was loaded and read that class. */
function swapped(){V.ag="";V.wg="";V.aw=null;V.msg=null;lead=false;edit=!!admin;for(const c in data)data[c]={};pull().catch(()=>toast("Class changes could not be loaded. Try again."))}
/* The admin looks at another class. Their own class and group stay as they are. */
function leaveAs(id=""){if(V.as===id)return;V.as=id;V.asg="";V.pick=0;if(auth)swapped()}
const rpc=async(f,body={})=>{await fresh();const r=await api("/rest/v1/rpc/"+f,{method:"POST",body:JSON.stringify(body)});if(!r.ok)throw 0;return r.status===204?null:r.json().catch(()=>null)};
const loadAccounts=()=>rpc("schedule_accounts").then(l=>{accounts=l||[];if(V.view==="admin"&&!$("dlg").open)render()}).catch(()=>{accounts||=[];toast("The accounts could not be loaded. Try again.")});
const adminDo=(f,body,ok)=>rpc(f,body).then(()=>{toast(ok);return loadAccounts()}).then(()=>pull()).catch(()=>toast("Not saved. Check your connection and try again."));
function vAdmin(){
  if(!admin){$("v-admin").innerHTML=`<h1>Admin</h1><p class="lead">This page is only for the admin of the site.</p>${mode==="site"&&!auth?`<button class="btn main" data-form="signin">Sign in</button>`:""}`;return}
  if(!accounts){accounts=[];loadAccounts()}
  const lw=V.q||"",list=accounts.filter(a=>`${a.email} ${classOf(a.cls)?.short||""} ${a.grp||""}`.toLowerCase().includes(lw.toLowerCase())),leads=id=>accounts.filter(a=>a.leads.includes(id));
  $("v-admin").innerHTML=`<div><h1>Admin</h1><p class="lead">You can open and change every class, and see every account.</p></div>
<div class="grid3">${CLASSES.map(c=>{const l=leads(c.id),n=accounts.filter(a=>a.cls===c.id).length;return `<div class="box"><h2>${esc(c.short)}</h2><p>${n} ${n===1?"account":"accounts"}<br>${l.length?`Leader: ${l.map(a=>esc(a.email)).join(", ")}`:`<span class="warn">No leader yet</span>`}</p><button class="btn main" data-as="${esc(c.id)}">Open ${esc(c.short)}</button></div>`}).join("")}</div>
<div class="box"><h2>Accounts (${accounts.length})</h2><p class="mut">Only you see this list. Choose a person to make them a leader.</p>${accounts.length>8?`<input id="aq" type="search" placeholder="Find an email, a year or a group" aria-label="Find an account" value="${esc(lw)}" autocomplete="off">`:""}<ul class="plain" id="acc">${list.map(a=>`<li class="head"><span class="acc"><b>${esc(a.email)}</b><br><span class="mut sm">${esc([a.cls?classOf(a.cls)?.short||a.cls:"No class chosen",a.grp,a.seen&&"last sign-in "+short(a.seen)].filter(Boolean).join(", "))}</span>${a.admin?` <i class="tag ok">Admin</i>`:""}${a.leads.map(k=>` <i class="tag">Leader of ${esc(classOf(k)?.short||k)}</i>`).join("")}</span><button class="btn" data-form="account" data-id="${esc(a.uid)}">Change</button></li>`).join("")||"<li>Nobody found.</li>"}</ul></div>`;
}
document.addEventListener("input",e=>{if(e.target.id==="aq"){V.q=e.target.value;const p=e.target.selectionStart;render();$("aq")?.setSelectionRange(p,p)}});

/* ---------- wiring ---------- */
$("side").insertAdjacentHTML("beforeend",LANG.menu("lang"));
const views={year:vYear,day:vDay,week:vWeek,exams:vExams,map:vMap,guide:vGuide,me:vMe,leader:vLeader,admin:vAdmin};
const menu=on=>{const r=document.documentElement;if(on===r.classList.contains("open"))return;r.classList.toggle("open",on);$("menu").setAttribute("aria-expanded",on);for(const x of[document.querySelector("body>header"),document.querySelector("main")])x.inert=on;$(on?"shut":"menu").focus({preventScroll:true})};
document.addEventListener("keydown",e=>{if(e.key==="Escape")menu(false)});phone.addEventListener("change",()=>menu(false));$("nav").addEventListener("click",e=>{if(e.target.closest("a"))menu(false)});
function chrome(){
  const pick=V.as?!!V.pick:!groups().includes(V.grp)||V.pick||asks();$("asbar").hidden=!V.as;$("asname").textContent=`${cls().short}, group ${grp()}`;$("admTab").hidden=!admin;$("cls").textContent=pick&&CLASSES.length>1?"Class schedule":cls().short;$("grp").innerHTML=V.grp||V.as?`Group ${esc(V.as?grp():V.grp)}<i style="font-style:normal"> (change)</i>`:"";$("grp").hidden=pick;$("side").hidden=pick;$("me").hidden=pick;document.body.classList.toggle("nogrp",!!pick);$("cls2").textContent=cls().short;$("ava").innerHTML=face();V.view==="me"?$("me").setAttribute("aria-current","page"):$("me").removeAttribute("aria-current");$("editTab").hidden=!edit;$("v-pick").hidden=!pick;if(!pick)$("v-pick").textContent="";
  for(const x of document.querySelectorAll("nav a"))x.hash==="#"+(V.view==="leader"&&!edit?"guide":V.view==="year"?"week":V.view)?x.setAttribute("aria-current","page"):x.removeAttribute("aria-current");
  for(const k in views)$("v-"+k).hidden=pick||k!==V.view;return pick;
}
function render(){
  const f=document.activeElement,typing=f?.id==="msgt"&&V.view==="leader";
  if(drag?.on){drag.late=1;return}if(chrome())return vPick();if(typing){render.late=1;return}
  const id=f?.id,op=[...document.querySelectorAll("details[open]")].map(x=>x.id);stale()&&["day","week","year","exams","leader"].includes(V.view)?soon():views[V.view]();for(const i of op)$(i)?.setAttribute("open","");if(id&&!$("dlg").open)$(id)?.focus?.({preventScroll:true});
}
document.addEventListener("focusout",e=>{if(e.target.id==="msgt"&&render.late){render.late=0;setTimeout(()=>{if(!render.keep)render()},400)}});
function route(){const h=location.hash.slice(1);menu(false);if(h==="week"&&V.view==="leader"&&groups().includes(V.ag))V.wg=V.ag;V.view=views[h]?h:"day";render();scrollTo(0,0)}
addEventListener("hashchange",route);
document.addEventListener("click",e=>{
  const tk=e.target;if(edit&&tk.dataset?.day&&tk.closest(".mv")){const x=tk.closest(".mv"),r=tk.getBoundingClientRect(),h=Math.floor((x.dataset.v?(e.clientY-r.top)/r.height:(e.clientX-r.left)/r.width)*x.dataset.n);return openSlot(tk.dataset.day,hm((+x.dataset.lo+Math.max(0,h))*60))}
  const b=e.target.closest("[data-as],[data-cls],[data-grp],[data-act],[data-form],[data-open],[data-place]");if(!b)return;const q=b.dataset,id=q.id;
  if(q.as){leaveAs(q.as===own1().id?"":q.as);location.hash==="#leader"?render():location.hash="leader";return scrollTo(0,0)}
  if(q.cls){if(V.as){leaveAs(q.cls===own1().id?"":q.cls);V.pick=V.as?1:0;render();return scrollTo(0,0)}
    const same=q.cls===cls().id;V.cls=q.cls;mem.set("cls",q.cls);V.pick=1;if(!same){V.grp=null;mem.set("grp",null);swapped()}render();return scrollTo(0,0)}
  if(q.grp&&V.as){V.asg=q.grp;V.pick=0;V.wg="";render();return scrollTo(0,0)}
  if(q.grp){V.cls=cls().id;mem.set("cls",V.cls);V.pick=0;const n=nowAY();if(V.ay<n){V.hide=[];V.own=[];mem.set("hide",[]);mem.set("own",[])}V.ay=n;mem.set("ay",n);V.done=0;mem.set("done",0);pref("grp",q.grp);V.wg="";render();return scrollTo(0,0)}
  if(q.open==="note")return openNote(id,q.date);if(q.open)return openItem(q.open,id,q.date);
  if(q.form)return openForm(q.form,{id,date:q.date,s:q.s,g:q.g,sid:q.sid,gs:q.gs?.split("|"),keep:q.sid&&sheet?[...sheet.absent]:null});
  if(q.place){if($("dlg").open)close();const go=()=>{big.focus(q.place);$("bigmap").scrollIntoView({block:"center"})};if(V.view==="map")go();else{location.hash="map";setTimeout(go,80)}return}
  const t=today();
  ({attfile:attFile,back(){leaveAs();location.hash==="#admin"?render():location.hash="admin"},fin(){pref("done",V.ay);location.hash="me";render()},again(){V.done=0;V.pick=0;render()},menu(){menu(true)},shut(){menu(false)},regrp(){V.pick=1;render()},reclass(){V.pick=2;render()},today(){V.day=clamp(t);render()},tomorrow(){V.day=null;render()},
    wk(){const m=V.week||thisWeek(),n=add(m,+q.n);if(add(n,6)>=FIRST&&n<=LAST)V.week=n;render()},wk0(){V.week=null;render()},exlook(){V.exw=id?1:0;mem.set("exw",V.exw);render()},
    hide(){takeOut(id,q.name)},mine(){openMine()},part(){flip(id);render();openMine()},allmine(){pref("hide",[]);render();openMine()},online(){close();const x=classes(q.date).find(c=>c.sid===id);if(x)change([[x.ck,dayDoc(x,x.date,{place:"online"})]],"Online on that day.")},optq(){save("settings","opt",{...data.settings.opt,[id]:q.v==="1"}).then(ok=>ok&&toast("Saved."));openItem("class",q.sid,q.date)},delmine(){close();const old=V.own;pref("own",old.filter(o=>o.id!==id));render();toast("Deleted from your schedule.",()=>{pref("own",old);render()})},attq(){save("settings","att",{...data.settings.att,[id]:q.v}).then(ok=>ok&&toast("Saved."));openItem("class",q.sid,q.date)},look(){pref("list",id?1:0);render()},
    goneBase(){close();const own=data.changes[id]?.k==="add"&&verAt(data.changes[id],q.date),end=add(monday(q.date),-1);change([[id,own?(own.date>end?null:{...data.changes[id],until:end}):evolve(id,{k:"gone"},q.date)]],"Removed from this week on.")},goneExam(){close();save("exams",id,files().EXAMS.some(x=>x.id===id)?{k:"gone"}:null)},unexam(){save("exams",id,null)},unoff(){close();save("settings","off",{...data.settings.off,[id]:""})},
    flip(){save("settings","main",{...data.settings.main,flip:!data.settings.main?.flip});toast("Odd and even weeks swapped for everyone.")},
    theme(){const k=dark();if(k)delete document.documentElement.dataset.theme;else document.documentElement.dataset.theme="dark";mem.set("theme",k?"light":"dark");document.querySelector("[name=theme-color]").content=k?"#fbf8f5":"#0d151d";for(const b of document.querySelectorAll("[data-act=theme]"))b.textContent=k?"Dark mode":"Light mode"},
    google:()=>toGoogle(),ics:saveIcs,close,signout:signOut,unnews(){save("news",id,null)},untask(){save("tasks",id,files().TASKS.some(x=>x.id===id)?{gone:true}:null)},
    cancel(){close();const c=data.changes[id];change([[id,{...(c?.to?c:{}),k:"cancel",note:""}]],"Cancelled for that day.")},restore(){close();change([[id,data.changes[id]?.prev||null]],"Changed back.")},drop(){close();change([[id,null]],"Deleted.")},
    mvone(){doMove(0)},mvall(){doMove(1)},day(){openDay(q.date)},unnote(){close();const old=data.news[id];save("news",id,null).then(ok=>ok&&toast("Note removed.",()=>save("news",id,old)))},seeweek(){close();V.week=monday(clamp(q.date));location.hash="week"},
    async copy(){try{await navigator.clipboard.writeText($("msgt").value);toast("Message copied.")}catch{$("msgt").select();toast("Press Ctrl+C or hold to copy.")}},
    tab(){V.tab=id;render()},aweek(){const m=attWeek(),n=add(m,+q.n);if(add(n,6)>=FIRST&&n<=LAST)V.aw=n;render()},aweek0(){V.aw=null;render()},agrp(){V.ag=id;V.aw=null;V.msg=null;render()},wgrp(){V.wg=id;render()},
    att(){openAtt(id,q.date,q.g.split("|"))},mark(){sheet.absent.has(id)?sheet.absent.delete(id):sheet.absent.add(id);b.setAttribute("aria-pressed",sheet.absent.has(id));sheetFoot()},
    same(){sheet.absent=new Set(sheet.prev);for(const x of document.querySelectorAll(".who button"))x.setAttribute("aria-pressed",sheet.absent.has(x.dataset.id));sheetFoot()},
    recap(){openRecap(+id)},async copyrecap(){try{await navigator.clipboard.writeText(recapText(shown));toast("Recap copied. It has names in it, so choose who you send it to.")}catch{toast("It could not be copied here.")}},
    saveatt(){saveAtt()},unatt(){saveAtt(1)}
  })[q.act]?.();
});
document.addEventListener("change",e=>{const x=e.target;
  if(x.dataset.task){const o=data.tasks[x.dataset.task]||{};save("tasks",x.dataset.task,{...o,done:x.checked})}
  if(x.dataset.opt)save("settings","opt",{...data.settings.opt,[x.dataset.opt]:x.checked}).then(ok=>ok&&toast("Saved."));
  if(x.dataset.need)save("settings","att",{...data.settings.att,[x.dataset.need]:x.value}).then(ok=>ok&&toast("Saved."));
  if(x.id==="f-course")pickCourse(1);if(x.id==="f-type"&&x.form.elements.course)pickCourse(2);
  if(x.id==="wg"){V.wg=x.value;render()}
  if(x.id==="hour")pref("hour",x.value);
  if(x.id==="msgd"&&x.value){V.msg=clamp(x.value);render()}
});
document.addEventListener("input",e=>{if(e.target.id==="find"){const w=e.target.value.trim().toLowerCase();for(const b of document.querySelectorAll(".who button"))b.hidden=!b.textContent.toLowerCase().includes(w)}if(e.target.id==="msgt")$("wa").href="https://wa.me/?text="+encodeURIComponent(e.target.value)});
new MutationObserver(()=>{mini?.draw();big?.draw()}).observe(document.documentElement,{attributes:true,attributeFilter:["data-theme"]});
let day0=today();setInterval(()=>{if(today()!==day0){day0=today();if(!$("dlg").open)render()}},60000);

function start(s){
  if(s?.V)Object.assign(V,s.V);
  build();route();
  if(s?.dlg)openForm(s.dlg.kind,s.dlg.args,s.dlg.vals);
  if(s?.msgt&&$("msgt"))$("msgt").value=s.msgt;
  connect();
  if(window.SITE&&"serviceWorker"in navigator)navigator.serviceWorker.register("sw.js").catch(()=>{});
}
const hot=window.claude?.hot;
hot?.snapshot?.(()=>({V:{day:V.day,week:V.week,tab:V.tab,ag:V.ag,aw:V.aw,msg:V.msg},dlg:dlg&&!["signin","signup"].includes(dlg.kind)&&{...dlg,vals:Object.fromEntries(new FormData($("dlg").querySelector("form")))},msgt:V.view==="leader"&&document.activeElement?.id==="msgt"?$("msgt").value:null}));
hot?.ready?hot.ready(start):start(hot?.data??{});
}
