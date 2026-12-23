{
const $=i=>document.getElementById(i),esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const GROUPS=["E21","E22","E23","E24"],WD=["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"],MO=["January","February","March","April","May","June","July","August","September","October","November","December"];
const mem={get(k,d){try{return JSON.parse(localStorage.getItem("y2."+k))??d}catch{return d}},set(k,v){try{localStorage.setItem("y2."+k,JSON.stringify(v))}catch{}}};

/* ---------- dates: plain strings, Bucharest clock ---------- */
const D=d=>new Date(d+"T12:00:00Z"),iso=x=>x.toISOString().slice(0,10),add=(d,n)=>{const x=D(d);x.setUTCDate(x.getUTCDate()+n);return iso(x)};
const wd=d=>D(d).getUTCDay(),monday=d=>add(d,-((wd(d)+6)%7)),diff=(a,b)=>Math.round((D(b)-D(a))/864e5);
const roParts=t=>Object.fromEntries(new Intl.DateTimeFormat("en-GB",{timeZone:"Europe/Bucharest",year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",hourCycle:"h23"}).formatToParts(t).map(p=>[p.type,p.value]));
const today=()=>{const p=roParts(new Date());return `${p.year}-${p.month}-${p.day}`};
const long=d=>`${WD[wd(d)]} ${+d.slice(8)} ${MO[+d.slice(5,7)-1]}`,short=d=>`${WD[wd(d)].slice(0,3)} ${+d.slice(8)} ${MO[+d.slice(5,7)-1].slice(0,3)}`;
const mins=t=>+t.slice(0,2)*60+ +t.slice(3),km=(a,b)=>Math.hypot((a[0]-b[0])*111.2,(a[1]-b[1])*79.4);
const FIRST="2026-10-01",LAST="2027-06-30";
const clamp=d=>d<FIRST?FIRST:d>LAST?LAST:d;
function status(d){
  const p=PERIODS.find(p=>d>=p[0]&&d<=p[1]);
  if(!p)return{k:"off",n:"Outside the academic year"};
  if(HOL[d])return{k:"off",n:HOL[d]+", national holiday"};
  return{k:p[2],n:p[3],sem:p[4]};
}
function weekNo(d){ // teaching weeks: week 1 is Monday 5 October, the winter break week is skipped
  const m=monday(d);
  if(m>="2027-02-15"&&m<="2027-05-17")return 1+diff("2027-02-15",m)/7;
  if(m<"2026-10-05"||m>"2027-01-11"||m==="2026-12-28")return 0;
  return 1+diff("2026-10-05",m)/7-(m>"2026-12-28"?1:0);
}
const parity=d=>{const n=weekNo(d);return n?((n%2===1)!==!!data.settings.main?.flip?"odd":"even"):""};

/* ---------- shared data ---------- */
const data={changes:{},exams:{},news:{},tasks:{},settings:{},roster:{},attendance:{}};
let db=null,mode="wait",edit=false,dl=null;
const toast=(t)=>{const e=$("toast");e.textContent=t;e.hidden=false;clearTimeout(toast.t);toast.t=setTimeout(()=>e.hidden=true,4500)};
let saving=0;
async function save(col,id,obj){
  const old=data[col][id];
  if(obj)data[col][id]=obj;else delete data[col][id];
  render();
  if(mode==="local"){mem.set("data",data);return}
  saving++;
  try{if(obj)await db.doc(col+"/"+id).set(obj);else await db.doc(col+"/"+id).delete()}
  catch(e){if(old)data[col][id]=old;else delete data[col][id];render();toast("Not saved. "+(e?.code==="invalid_argument"?"Only the owner and editors can change this.":"Check your connection and try again."))}
  finally{saving--}
}
const newId=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
function listen(cols){for(const c of cols)db.collection(c).onSnapshot(s=>{data[c]=Object.fromEntries(s.docs.map(x=>[x.id,x.data()]));render()},()=>toast("Live changes stopped. Reload the page to see the latest."))}
async function connect(){
  if(window.SITE)return site();
  if(!window.claude?.use){mode="local";edit=true;const d=mem.get("data",null);if(d)Object.assign(data,d);render();return}
  window.claude.use("downloads").then(x=>{dl=x;render()});
  const [d,u]=await Promise.all([window.claude.use("db"),window.claude.use("user")]);
  db=d;mode=db?"db":"none";
  if(db){edit=!!(await u?.canEdit().catch(()=>false));listen(["changes","exams","news","settings"]);if(edit)listen(["tasks","roster","attendance"])}
  render();
}

/* ---------- public site: small REST store, leader sign-in ---------- */
let auth=mem.get("auth",null),timer=0;
const api=(p,o={})=>fetch(SITE.url+p,{...o,headers:{apikey:SITE.key,"Content-Type":"application/json",...(auth?{Authorization:"Bearer "+auth.t}:{}),...o.headers}});
async function token(body,kind){
  const r=await fetch(SITE.url+"/auth/v1/token?grant_type="+kind,{method:"POST",body:JSON.stringify(body),headers:{apikey:SITE.key,"Content-Type":"application/json"}}),j=await r.json().catch(()=>({}));
  if(!r.ok)throw{status:r.status};
  auth={t:j.access_token,r:j.refresh_token,x:Date.now()+(j.expires_in-90)*1000};mem.set("auth",auth);
}
async function fresh(){if(auth&&Date.now()>auth.x)try{await token({refresh_token:auth.r},"refresh_token")}catch(e){if(e.status)signOut()}}
function signOut(){auth=null;edit=false;mem.set("auth",null);for(const c of["tasks","roster","attendance"])data[c]={};render()}
async function pull(){
  await fresh();
  const r=await api("/rest/v1/schedule_docs?select=col,id,data");if(!r.ok)throw{code:"unavailable"};
  const rows=await r.json(),n=Object.fromEntries(Object.keys(data).map(k=>[k,{}]));
  for(const x of rows)if(n[x.col])n[x.col][x.id]=x.data;
  let lead=false;if(auth){const l=await api("/rest/v1/schedule_leaders?select=uid");lead=l.ok&&(await l.json()).length>0}
  if(lead!==edit||JSON.stringify(n)!==JSON.stringify(data)){Object.assign(data,n);edit=lead;if(!$("dlg").open)render()}
}
async function site(){
  mode=SITE.url?"site":"none";if(!SITE.url)return render();
  db={doc:p=>{const[col,id]=p.split("/"),ok=r=>{if(!r.ok)throw{code:r.status===401||r.status===403?"invalid_argument":"unavailable"}};return{
    async set(d){await fresh();ok(await api("/rest/v1/schedule_docs?on_conflict=col,id",{method:"POST",headers:{Prefer:"resolution=merge-duplicates,return=minimal"},body:JSON.stringify({col,id,data:d})}))},
    async delete(){await fresh();ok(await api(`/rest/v1/schedule_docs?col=eq.${col}&id=eq.${encodeURIComponent(id)}`,{method:"DELETE"}))}}}};
  render();const go=()=>document.hidden||saving?0:pull().catch(()=>{});
  await pull().catch(()=>toast("Class changes could not be loaded. The timetable below may be out of date."));
  clearInterval(timer);timer=setInterval(go,60000);document.addEventListener("visibilitychange",go);render();
}

/* ---------- schedule ---------- */
const V={view:"day",day:null,week:null,grp:mem.get("grp",null),hide:mem.get("hide",[]),hour:mem.get("hour","20:00"),att:null,sess:"",msg:null};
const grp=()=>V.grp||"E21";
const TYPES=["Lecture","Seminar","Practical","Other"];
const okT=t=>/^\d\d:\d\d$/.test(t||"")?t:"",place=k=>PLACES[k]?k:"";
function exams(all){return EXAMS.map(x=>{const o=data.exams[x.id];return o?{...x,date:/^\d{4}-\d\d-\d\d$/.test(o.date)?o.date:x.date,s:okT(o.s),e:okT(o.e),place:place(o.place)||x.place,room:String(o.room||""),warn:o.sure?"":x.warn,note:String(o.note||""),ed:1}:x}).filter(x=>all||!V.hide.includes(x.subj)).sort((a,b)=>(a.date+(a.s||"99")).localeCompare(b.date+(b.s||"99")))}
function classes(d,g=grp()){
  const st=status(d),out=[],w=wd(d);
  if(st.k==="class"&&st.sem===1)for(const t of TT){
    if(t.wd!==w||!t.g.includes(g)||V.hide.includes(t.subj))continue;
    const wk=t.wk.replace("?","");
    if((wk==="odd"||wk==="even")&&parity(d)&&parity(d)!==wk)continue;
    if((wk==="odd"||wk==="even")&&!parity(d))continue;
    const c=data.changes[t.sid+"."+d],x={...t,date:d,title:SUBJ[t.subj][0],prof:SUBJ[t.subj][2],color:SUBJ[t.subj][1]};
    if(c){x.note=String(c.note||"");if(c.k==="cancel")x.off=1;else{x.s=okT(c.s)||x.s;x.e=okT(c.e)||x.e;x.place=place(c.place)||x.place;x.room=String(c.room||"");x.ed=1}}
    out.push(x);
  }
  for(const[id,c]of Object.entries(data.changes)){
    if(c.k!=="add"||!okT(c.s)||!okT(c.e))continue;
    if(c.g!=="all"&&c.g!==g)continue;
    const on=c.weekly?wd(c.date)===w&&d>=c.date&&d<=(c.until||c.date)&&st.k==="class":c.date===d;
    if(!on)continue;
    const off=data.changes[id+"."+d];
    out.push({sid:id,add:1,date:d,s:c.s,e:c.e,title:String(c.title||"Class"),type:String(c.type||"Other"),place:place(c.place),room:String(c.room||""),note:String(off?.note||c.note||""),off:off?.k==="cancel",color:"#ffd9b8",prof:"",wk:"",g:[g]});
  }
  return out.sort((a,b)=>a.s.localeCompare(b.s));
}
const items=(d,g=grp())=>[...classes(d,g),...exams().filter(x=>x.date===d).map(x=>({...x,exam:1,title:x.title+" exam",type:"Exam",color:"",prof:SUBJ[x.subj][2]}))].sort((a,b)=>(a.s||"99").localeCompare(b.s||"99"));
const where=x=>[x.room,x.place&&PLACES[x.place].n].filter(Boolean).join(", ")||"Place not known yet";
const time=x=>x.s?(x.e?`${x.s} to ${x.e}`:x.s):"Time not known yet";
const gmap=k=>"https://www.google.com/maps/search/?api=1&query="+encodeURIComponent(PLACES[k].q);
const nextDay=d=>{for(let i=0;i<120;i++,d=add(d,1))if(items(d).some(x=>!x.off))return d;return null};
const wkText=x=>x.wk==="some"?"Not every week":x.wk.endsWith("?")?`Week pattern to confirm`:x.wk?`${x.wk[0].toUpperCase()+x.wk.slice(1)} weeks`:"";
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
      const X=x*KX*z+ox,Y=(HH-y)*z+oy;cx.font=(k==="p"||k==="w"?"italic ":"")+"500 13px 'Red Hat Text',sans-serif";
      const tw=cx.measureText(n).width,a=an*Math.PI/180,bw=Math.abs(Math.cos(a))*tw/2+8,bh=Math.abs(Math.sin(a))*tw/2+10;
      if(X<bw||Y<bh||X>w-bw||Y>h-bh||used.some(u=>Math.abs(u[0]-X)<u[2]+bw&&Math.abs(u[1]-Y)<u[3]+bh))continue;
      used.push([X,Y,bw,bh]);cx.save();cx.translate(X,Y);cx.rotate(a);cx.strokeText(n,0,0);cx.fillText(n,0,0);cx.restore();
    }
    [...pins.children].forEach((b,i)=>{const[a,c]=XY(PLACES[keys[i]].ll);b.style.transform=`translate(${a*z+ox}px,${c*z+oy}px)`;const s=b.querySelector("span"),q=a*z+ox,m=s.offsetWidth/2+6;s.style.marginLeft=(q>0&&q<w?Math.max(0,m-q)-Math.max(0,q+m-w):0)+"px"});
  }
  function set(ks,h){keys=ks;hot=h;pins.innerHTML=ks.map(k=>`<button class="pin ${PLACES[k].side} ${h.includes(k)?"":"dim"}" data-place="${k}" aria-label="${esc(PLACES[k].n)}"><i></i><span>${esc(PLACES[k].l||PLACES[k].n)}</span></button>`).join("");fitted?draw():0;fit()}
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

/* ---------- views ---------- */
const KIND={Lecture:"Lecture, all groups together",Seminar:"Seminar, small group",Practical:"Practical, only your group",Exam:"Exam"};
const go=(k,main)=>k?`<a class="btn ${main?"main":""}" href="${gmap(k)}" target="_blank" rel="noopener">Take me there</a>`:"";
const plain=x=>x.wk==="some"?"Not every week. Ask your group leader.":x.wk.endsWith("?")?"Ask your group leader if it is on this week.":"";
const card=x=>`<article class="card ${x.exam?"ex":""} ${x.off?"gone":""}" style="${x.color?`--c:${x.color}`:""}"><button data-open="${x.exam?"exam":"class"}" data-id="${esc(x.exam?x.id:x.sid)}" data-date="${x.date}"><time>${x.s?esc(x.s):"Time?"}</time><span><b>${esc(x.title)}</b>${x.off?`<strong>Cancelled. Do not come.</strong>`:`<span class="rm">${esc(x.room||"Room not known yet")}</span><span>${x.place?esc(PLACES[x.place].n):"Place not known yet"}</span>${x.e?`<span>Ends at ${esc(x.e)}</span>`:""}${x.s?"":"<span>Time not known yet</span>"}${x.ed?"<strong>Changed by your group leader</strong>":""}${x.wk&&plain(x)?`<em>${plain(x)}</em>`:""}${x.note?`<em>${esc(x.note)}</em>`:""}`}</span></button></article>`;
function dayList(l){
  let h="",p=null;
  for(const x of l){
    if(p&&!x.off&&p.e&&x.s&&mins(x.s)<mins(p.e))h+=`<p class="gap bad">Careful: the next one starts before this one ends. Ask your group leader.</p>`;
    else if(p&&!x.off&&p.place&&x.place&&p.place!==x.place&&p.e&&x.s){
      const g=mins(x.s)-mins(p.e),hurry=g<km(PLACES[p.place].ll,PLACES[x.place].ll)*12;
      h+=`<p class="gap ${hurry?"bad":""}">${hurry?"Hurry! ":""}Now go to ${esc(PLACES[x.place].n)}. ${g<=0?"There is no break.":`You have ${g>=60?`${Math.floor(g/60)} hour${g>=120?"s":""}${g%60?` and ${g%60} minutes`:""}`:g+" minutes"}.`}</p>`}
    h+=card(x);if(!x.off)p=x}
  return `<div class="cards">${h}</div>`;
}
const newsBox=()=>Object.entries(data.news).filter(([,n])=>(n.g==="all"||n.g===grp())&&(!n.until||n.until>=today())).map(([id,n])=>`<div class="news"><p><b>From your group leader:</b><br>${esc(n.text)}</p>${edit?`<button class="btn" data-act="unnews" data-id="${esc(id)}">Remove</button>`:""}</div>`).join("");
const inDays=n=>n===0?"today":n===1?"tomorrow":`in ${n} days`;
function vPick(){
  $("v-pick").innerHTML=`<h1>Which group are you in?</h1><div class="pick">${GROUPS.map(g=>`<button data-grp="${g}">${g}</button>`).join("")}</div><p class="lead">You only choose once. You can change it later at the top.</p>`;
}
let mini;
function vDay(){
  const t=today(),tm=add(t,1),d=V.day||clamp(tm),l=items(d),live=l.filter(x=>!x.off),st=status(d);
  const name=d===t?"Today":d===tm?"Tomorrow":`On ${long(d)}`,nx=live.length?null:nextDay(add(d>t?d:t,1)),sd=live.length?d:nx,shown=live.length?l:nx?items(nx):[];
  const f=shown.find(x=>!x.off),ks=[...new Set(shown.filter(x=>!x.off&&x.place).map(x=>x.place))],ex=exams().find(x=>x.date>t);
  const cls=live.filter(x=>!x.exam).length,exs=live.length-cls,what=[exs&&`${exs} exam${exs>1?"s":""}`,cls&&`${cls} class${cls>1?"es":""}`].filter(Boolean).join(" and ");
  $("v-day").innerHTML=`${newsBox()}<div class="swap" role="group" aria-label="Day"><button class="btn" data-act="today" aria-pressed="${d===t}">Today</button><button class="btn" data-act="tomorrow" aria-pressed="${d===tm}">Tomorrow</button></div>
<div><h1>${live.length?`${name} you have ${what}`:`${name}: no school`}</h1><p class="lead">${long(d)}${live.length?"":st.k==="off"?`. ${esc(st.n.replace(", national holiday",""))}.`:"."}</p></div>
${nx?`<h2>Next school day: ${long(nx)} (${inDays(diff(t,nx))})</h2>`:""}
${f?`<div class="first"><p>${sd===tm?"Tomorrow, be":sd===t?"Today, be":"Be"} here first:</p><div class="big">${f.s||"Time?"}</div><h2>${f.place?esc(PLACES[f.place].n):"Place not known yet"}</h2><p>${[f.room||(f.exam?"Room not known yet":""),f.place&&PLACES[f.place].a].filter(Boolean).map(esc).join("<br>")}</p>${go(f.place)}</div>`:""}
${shown.length?`<div class="two"><div><h2>${live.length?"The whole day":"What you have"}</h2>${dayList(shown)}</div><div><h2>Where it is</h2><div class="map mini" id="mini"></div><p class="attr">© OpenStreetMap contributors, Overture Maps</p></div></div>`:""}
<div class="two"><div class="note"><h2>Want a reminder on your phone?</h2><p>Every evening, your phone tells you what you have the next day.</p><div class="row"><label for="hour">Remind me at</label><select id="hour" class="fit">${["18:00","19:00","20:00","21:00","22:00"].map(h=>`<option ${h===V.hour?"selected":""}>${h}</option>`).join("")}</select>${!window.claude||dl?`<button class="btn main" data-act="ics">Yes, remind me</button>`:""}</div>${V.saved?`<ol class="steps"><li><span>Open the file you just got.</span></li><li><span>Tap <b>Add all</b>.</span></li><li><span>Finished!</span></li></ol><p>If your group leader changes a class, do this again.</p>`:""}</div>
${ex?`<div class="count"><p>Next exam</p><h2>${esc(ex.title)}</h2><div class="big">${inDays(diff(t,ex.date))}</div><p>${long(ex.date)}${ex.s?`, at ${ex.s}`:""}</p><a class="btn" href="#exams">See all exams</a></div>`:""}</div>`;
  mini?.dead();mini=null;if($("mini")){mini=mapView($("mini"),1);mini.set(ks.length?ks:Object.keys(PLACES),ks)}
}
const thisWeek=()=>{const t=today();return monday(clamp(wd(t)%6?t:add(t,2)))};
function vWeek(){
  const t=today(),m=V.week||thisWeek(),k=diff(thisWeek(),m)/7,n=weekNo(m),days=[0,1,2,3,4,5,6].map(i=>add(m,i)).filter((d,i)=>i<5||items(d).length);
  $("v-week").innerHTML=`<div><h1>${k===0?"This week":k===1?"Next week":k===-1?"Last week":`Week of ${long(m).replace("Monday ","")}`}</h1><p class="lead">${long(m).replace("Monday ","")} to ${long(add(m,6)).replace("Sunday ","")}</p></div>
<div class="swap"><button class="btn" data-act="wk" data-n="-7">‹ Before</button>${k?`<button class="btn" data-act="wk0">This week</button>`:""}<button class="btn" data-act="wk" data-n="7">After ›</button></div>
<div class="week" style="--n:${days.length}">${days.map(d=>{const l=items(d),st=status(d);return `<div class="day"><h2>${WD[wd(d)]}<small>${d===t?"Today":+d.slice(8)+" "+MO[+d.slice(5,7)-1]}</small></h2>${l.length?dayList(l):`<p class="free">${st.k==="class"&&st.sem===2?"Not known yet. The new timetable is not out.":st.k==="off"?`No school. ${esc(st.n.replace(", national holiday",""))}.`:st.k==="exam"?"No exam.":"No school."}</p>`}</div>`}).join("")}</div>
${edit?`<div class="row"><button class="btn main" data-form="add" data-date="${m}">Add a class</button></div>`:""}${hidden()}
<details id="dt-week"><summary>Something looks wrong?</summary><p>Ask your group leader first. Then check the <a href="${SRC.tt}" target="_blank" rel="noopener">official timetable</a>.</p>${n?`<p>This is school week ${n}, an ${parity(m)} week. The timetable does not say which week is number 1. We count from Monday 5 October.${edit?` <button class="btn" data-act="flip">Swap odd and even</button>`:""}</p>`:""}<p>Physical Education is every second week, but the timetable does not say which one. Deontology is not every week either.</p></details>`;
}
const hidden=()=>V.hide.length?`<div class="row">${V.hide.map(s=>`<button class="btn" data-act="show" data-id="${esc(s)}">Show ${esc(SUBJ[s]?.[0])} again</button>`).join("")}</div>`:"";
const how=s=>s.replace(/^MCQ/,"Multiple choice questions").replace(/MCQ/g,"multiple choice questions");
function vExams(){
  const t=today(),l=exams(),left=l.filter(x=>x.date>=t),past=l.filter(x=>x.date<t);
  const one=x=>{const c=clash(x),n=diff(t,x.date);return `<article class="exam"><div class="d">${+x.date.slice(8)}<small>${MO[+x.date.slice(5,7)-1]}</small></div><div><h2>${esc(x.title)}</h2><p class="when"><b>${WD[wd(x.date)]}${x.s?`, ${esc(time(x))}`:""}</b>${n>=0?` (${inDays(n)})`:""}</p>${x.s?"":`<p class="warn">Time not known yet.</p>`}<p><b>Where:</b> ${esc(where(x))}</p><p><b>What:</b> ${esc(how(x.fmt))}</p>${x.info&&x.id!=="ro"?`<p>${esc(x.info)}</p>`:""}${x.warn?`<p class="warn">Careful: ${esc(x.warn)}</p>`:""}${c.length?`<p class="warn">Careful: you also have ${esc(c.map(k=>`${k.title} (${time(k)})`).join(" and "))} at that time. Ask your group leader.</p>`:""}${x.note?`<p><b>From your group leader:</b> ${esc(x.note)}</p>`:""}<div class="row">${go(x.place)}<button class="btn" data-open="exam" data-id="${x.id}" data-date="${x.date}">More</button></div></div></article>`};
  $("v-exams").innerHTML=`<div><h1>${left.length?`You have ${left.length} exam${left.length>1?"s":""}`:"No more exams"}</h1>${left.length?`<p class="lead">The first one is ${inDays(diff(t,left[0].date))}.</p>`:""}</div><div class="exams">${left.map(one).join("")}</div>${hidden()}${past.length?`<details id="dt-past"><summary>Exams that are over (${past.length})</summary><div class="exams">${past.map(one).join("")}</div></details>`:""}
<details id="dt-ex"><summary>Something looks wrong?</summary><p>Ask your group leader first. Then check the <a href="${SRC.ex}" target="_blank" rel="noopener">official exam timetable</a>. The practical tests are only in the class file.</p></details>`;
}
let big;
function vMap(){
  if(!big)big=mapView($("bigmap"));
  if(vMap.g!==grp()){vMap.g=grp();big.set(Object.keys(PLACES),Object.keys(PLACES))}else big.draw();
  $("places").innerHTML=Object.entries(PLACES).map(([k,p])=>{const s=[...new Set(TT.filter(t=>t.place===k&&t.g.includes(grp())&&!V.hide.includes(t.subj)).map(t=>SUBJ[t.subj][0]))];
    return `<li><h2>${esc(p.n)}</h2><p>${esc(p.a)}</p>${s.length?`<p><b>You have here:</b> ${esc(s.join(", "))}</p>`:""}<div class="row">${go(k,1)}<button class="btn" data-place="${k}">Show on map</button></div></li>`}).join("");
}
function message(d,g){
  const l=items(d,g).filter(x=>!x.off),c=items(d,g).filter(x=>x.off),ks=[...new Set(l.map(x=>x.place).filter(Boolean))];
  return `${long(d)} (${g})\n\n`+(l.length?l.map(x=>`${time(x)}\n${x.title}${x.exam?"":", "+x.type.toLowerCase()}\n${where(x)}${x.wk==="some"?"\n(not every week, please check)":""}${x.note?"\nNote: "+x.note:""}`).join("\n\n"):`No classes. ${status(d).k==="class"?"":status(d).n+"."}`)+(c.length?"\n\nCancelled: "+c.map(x=>`${x.title} at ${x.s}`).join(", "):"")+(ks.length?"\n\n"+ks.map(k=>`${PLACES[k].n}: ${PLACES[k].a}\n${gmap(k)}`).join("\n"):"");
}
const allTasks=()=>[...TASKS.map(t=>({...t,done:!!data.tasks[t.id]?.done})),...Object.entries(data.tasks).filter(([,t])=>t.title).map(([id,t])=>({id,own:1,title:String(t.title),due:/^\d{4}-\d\d-\d\d$/.test(t.due)?t.due:"",note:String(t.note||""),done:!!t.done}))].sort((a,b)=>a.done-b.done||(a.due||"9").localeCompare(b.due||"9"));
function vLeader(){
  const t=today(),d=V.msg||nextDay(add(t,1))||clamp(add(t,1)),tl=allTasks(),open=tl.filter(x=>!x.done),txt=message(d,grp());
  const names=Object.entries(data.roster).filter(([,r])=>r.g===grp()).sort((a,b)=>String(a[1].name).localeCompare(String(b[1].name)));
  const ad=V.att||clamp(t),as=classes(ad).filter(x=>!x.off),cur=as.find(x=>x.sid===V.sess)||as[0],aid=cur&&`${ad}_${grp()}_${cur.sid}`,abs=data.attendance[aid]?.absent||[];
  const tot=names.map(([id,r])=>{const m=Object.values(data.attendance).filter(a=>a.absent?.includes(id));return[r.name,m.length,m.map(a=>`${a.title}, ${short(a.date)}`).join("; ")]});
  $("v-leader").innerHTML=`<h1>${edit?"Hello, group leader":"Group leader"}</h1>
${edit?`<p class="lead">What do you want to do?</p>
<div class="acts"><button class="btn main" data-act="jump" data-id="msgbox">Send tomorrow's message</button><button class="btn main" data-form="news">Tell the class something</button><a class="btn main" href="#week">Change or cancel a class</a><button class="btn main" data-form="add" data-date="${clamp(add(t,1))}">Add a class</button><button class="btn main" data-act="jump" data-id="attbox">Mark who is absent</button></div>
<p>To change a class or an exam, open it under Week or Exams, then use the buttons under "Group leader".</p>
<h2>Your to-do list (${open.length} left)</h2><div>${tl.map(x=>`<div class="task ${x.done?"done":""}"><input type="checkbox" id="t-${esc(x.id)}" data-task="${esc(x.id)}" ${x.done?"checked":""}><label for="t-${esc(x.id)}"><b>${esc(x.title)}</b><br><span class="mut">${esc(x.note)}</span></label><span class="sm ${!x.done&&x.due&&x.due<=add(t,3)?"warn":"mut"}" style="padding-top:9px">${x.due?short(x.due):""}${x.own?` <button class="btn" data-act="untask" data-id="${esc(x.id)}">Delete</button>`:""}</span></div>`).join("")}</div>
<div class="row"><button class="btn" data-form="task">Add to the list</button></div>`:`<p class="lead">This page is for the group leader. Everyone can use the message below.</p>${mode==="site"?`<button class="btn" data-form="signin">Group leader sign-in</button>`:""}`}
<div class="two" id="msgbox"><div class="note"><h2>Message for the group chat</h2><div class="row"><label for="msgd">Day</label><input type="date" id="msgd" class="fit" value="${d}" min="${FIRST}" max="${LAST}"></div><textarea id="msgt" aria-label="Message text">${esc(txt)}</textarea><div class="row"><button class="btn main" data-act="copy">Copy message</button><a class="btn" id="wa" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(txt)}">Open in WhatsApp</a></div></div>
<div><h2>Every week</h2><ul>${["Each evening: send tomorrow's message to the group chat.","Monday: look for a new revision of the timetable on the <a href='"+SRC.page+"' target='_blank' rel='noopener'>faculty page</a>.","After each practical: write down who was absent, so nobody drops under 70% without knowing.","If someone was ill: remind them that the medical certificate is due within 3 working days.","When a professor changes a room or hour: change it here first, then post it."].map(x=>`<li style="padding:9px 0;border-top:1px solid var(--line)">${x}</li>`).join("")}</ul>
<h2 style="margin-top:22px">Faculty secretariat</h2><p style="margin-top:8px">Monday 12:00 to 14:00, Wednesday 10:00 to 12:00, Thursday 12:00 to 14:00<br>Strada Gheorghe Petrașcu 67A<br><a href="mailto:medicina.generala@univ.utm.ro">medicina.generala@univ.utm.ro</a><br><a href="tel:+40213161646">+40 21 316 16 46</a></p><p class="sm mut" style="margin-top:8px">Rules quoted here: <a href="${SRC.ects}" target="_blank" rel="noopener">university regulation on student activity</a>, 2023 version.</p></div></div>
${edit?`<div id="attbox"><h2>Who is absent in ${grp()}?</h2><p class="mut" style="margin:6px 0 14px">Only the group leader can see names and absences.</p>
${names.length?`<div class="row"><label for="attd">Day</label><input type="date" id="attd" class="fit" value="${ad}" min="${FIRST}" max="${LAST}">${as.length?`<select id="atts" class="fit" aria-label="Class">${as.map(x=>`<option value="${esc(x.sid)}" ${x===cur?"selected":""}>${esc(x.s+" "+x.title+", "+x.type.toLowerCase())}</option>`).join("")}</select>`:"<span class='mut'>No classes that day.</span>"}</div>
${cur?`<p style="margin:14px 0 8px">Tap everyone who is <b>absent</b> (${abs.length} so far):</p><div class="chips">${names.map(([id,r])=>`<button class="btn" data-act="abs" data-id="${esc(id)}" aria-pressed="${abs.includes(id)}">${esc(r.name)}</button>`).join("")}</div>`:""}
<ul style="margin-top:18px">${tot.filter(x=>x[1]).sort((a,b)=>b[1]-a[1]).map(x=>`<li style="padding:8px 0;border-top:1px solid var(--line)"><b>${esc(x[0])}</b>: ${x[1]} absence${x[1]>1?"s":""} <span class="mut">(${esc(x[2])})</span></li>`).join("")}</ul>`:`<p>Add the names of your group once, then mark absences with one tap.</p>`}
<div class="row" style="margin-top:14px"><button class="btn" data-form="roster">${names.length?"Edit the list of names":"Add names"}</button></div></div>`:""}${mode==="site"&&edit?`<button class="btn" data-act="signout">Sign out</button>`:""}`;
}

function vGuide(){
  const t=today(),next=INSTAL.find(x=>x[0]>=t),fee=n=>FEES[n][1],mail=`<a href="mailto:medicina.generala@univ.utm.ro">medicina.generala@univ.utm.ro</a>`;
  const Q=[["ill","I am ill. What do I do?",`<ol class="steps"><li><span>Tell your group leader.</span></li><li><span>Get a medical certificate from the doctor.</span></li><li><span>Give it to the secretariat with a written request, <b>within 3 working days</b> after you are well.</span></li></ol><p>Late certificates are not accepted.</p>`],
  ["lab","I missed a practical. Is it bad?",`<p>You must go to <b>70%</b> of the practicals, or you cannot take the exam.</p><p>One practical a week means you can miss <b>4 at most</b> in a semester.</p><p>To do one again, ask the secretariat when. It costs ${fee(5)} each.</p>`],
  ["fail","I failed an exam. What now?",`<ol class="steps"><li><span>You can take it again in the next resit session.</span></li><li><span>Pay before the exam: ${fee(0)} in session I, ${fee(1)} in session II.</span></li><li><span>Email the receipt to ${mail} before the exam.</span></li></ol><p>For an exam from another year, it costs ${fee(2)}. Without the receipt, you cannot take the exam.</p>`],
  ["better","I passed, but I want a better mark",`<p>You can try again in up to 4 subjects a year. It costs ${fee(4)} each.</p>`],
  ["pay","When do I pay for school?",`<table class="fees">${INSTAL.map(x=>`<tr class="${x[0]<t?"past":""}"><td>${x[1]}${x[0]<t?" (date passed)":""}</td><td>${+x[0].slice(8)} ${MO[+x[0].slice(5,7)-1]}</td></tr>`).join("")}</table><p>Year II costs <b>12,500 €</b> for the year if you are from the EU, and <b>15,500 €</b> if you are not.</p><p>If you pay late, you pay a little more every day. If you have not paid what is due, you cannot take the exams.</p>`],
  ["pass","How do I get into Year III?",`<p>You need <b>120 credits</b> in total by <b>20 September</b>. You get credits when you pass an exam.</p><p>Physical Education and optional subjects do not count.</p><p>Not enough? You can ask to extend your studies, but only twice in all 6 years.</p>`],
  ["codes","What do E, C and V mean?",`<p><b>E</b> is a big exam in the exam session.</p><p><b>C</b> is a smaller exam near the end of classes, for example Romanian.</p><p><b>V</b> means you are marked during the semester, for example in Deontology.</p>`],
  ["who","Who can I ask?",`<p><b>First:</b> your group leader.</p><p><b>Then the secretariat</b>, Strada Gheorghe Petrașcu 67A:<br>Monday 12:00 to 14:00<br>Wednesday 10:00 to 12:00<br>Thursday 12:00 to 14:00<br>${mail}<br><a href="tel:+40213161646">+40 21 316 16 46</a></p><p><b>Year tutor:</b> Dr Ioana Munteanu, <a href="mailto:ioana.munteanu@prof.utm.ro">ioana.munteanu@prof.utm.ro</a> (from last year's list)</p>`],
  ["later","What about Years III to VI?",`<p><b>Credits you need:</b> 165 for Year IV, 240 for Year V, 285 for Year VI.</p><p><b>Final thesis:</b> you upload it only once, from your university email. At most 50% may match other texts on the first check, and 5% on the second.</p>`]];
  $("v-guide").innerHTML=`<div><h1>What do you need help with?</h1><p class="lead">Tap a question.</p></div>${next?`<div class="note"><p><b>Next payment:</b> ${+next[0].slice(8)} ${MO[+next[0].slice(5,7)-1]}, ${inDays(diff(t,next[0]))}.</p></div>`:""}
<div class="qs">${Q.map(q=>`<details id="dt-${q[0]}"><summary>${q[1]}</summary>${q[2]}</details>`).join("")}</div>
<p class="sm mut">Prices are from the <a href="${SRC.fees}" target="_blank" rel="noopener">2026-2027 fee list</a>. The other rules are from the 2025-2026 student guide. Check with the secretariat before you pay.</p>
<p><a class="btn" href="#leader">I am the group leader</a></p>`;
}

/* ---------- dialogs ---------- */
const F=(id,l,h)=>`<label class="f" for="f-${id}">${l}${h}</label>`,inp=(id,l,v="",a="")=>F(id,l,`<input id="f-${id}" name="${id}" value="${esc(v)}" ${a}>`);
const sel=(id,l,o,v)=>F(id,l,`<select id="f-${id}" name="${id}">${o.map(([k,n])=>`<option value="${esc(k)}" ${k===v?"selected":""}>${esc(n)}</option>`).join("")}</select>`);
const PL=[["","Not given"],...Object.entries(PLACES).map(([k,p])=>[k,p.n])],GR=[["all","Everyone"],...GROUPS.map(g=>[g,g])];
const forms={
 add:a=>({t:"Add a class",b:inp("title","Name","","required maxlength=80")+`<div class="grid2">${sel("type","Type",TYPES.map(x=>[x,x]),"Lecture")+sel("g","Group",GR,grp())+inp("date","Date",a.date||today(),`type=date required min=${FIRST} max=${LAST}`)+sel("weekly","Repeats",[["","Only that day"],["1","Every week"]],"")+inp("s","Starts","10:00","type=time required")+inp("e","Ends","12:00","type=time required")+sel("place","Place",PL,"ior")+inp("room","Room","","maxlength=80")}</div>`+inp("until","If weekly, last date","2027-05-23",`type=date min=${FIRST} max=${LAST}`)+inp("note","Note","","maxlength=300"),
   go:v=>v.e<=v.s?"The end must be after the start.":save("changes","x"+newId(),{...v,weekly:!!v.weekly,k:"add"})}),
 edit:a=>{const x=classes(a.date).find(c=>c.sid===a.id);return x&&{t:`Change ${x.title}, ${short(a.date)}`,b:`<div class="grid2">${inp("s","Starts",x.s,"type=time required")+inp("e","Ends",x.e,"type=time required")+sel("place","Place",PL,x.place)+inp("room","Room",x.room,"maxlength=80")}</div>`+inp("note","Note for the class",x.note,"maxlength=300"),go:v=>v.e<=v.s?"The end must be after the start.":save("changes",a.id+"."+a.date,{...v,k:"edit"})}},
 exam:a=>{const x=exams(1).find(c=>c.id===a.id);return{t:`Change ${x.title} exam`,b:`<div class="grid2">${inp("date","Date",x.date,"type=date required")+sel("place","Place",PL,x.place)+inp("s","Starts",x.s,"type=time")+inp("e","Ends",x.e,"type=time")}</div>`+inp("room","Room",x.room,"maxlength=80")+inp("note","Note for the class",x.note,"maxlength=300")+(x.warn?`<label class="row"><input type="checkbox" name="sure" id="f-sure" value="1" style="width:24px;height:24px"> Confirmed, remove the warning</label>`:""),go:v=>save("exams",a.id,{...v,sure:!!v.sure||(!!data.exams[a.id]?.sure&&!x.warn)})}},
 signin:()=>({t:"Group leader sign-in",ok:"Sign in",b:inp("email","Email","","type=email required autocomplete=username")+inp("password","Password","","type=password required autocomplete=current-password"),
   go:v=>{token({email:v.email,password:v.password},"password").then(pull).then(()=>{if(edit)close();else{signOut();throw 0}}).then(render).catch(e=>{const f=$("ferr");if(f){f.textContent=e===0?"This account is not a group leader.":e?.status?"Wrong email or password.":"No connection. Try again.";f.hidden=false}});return"Signing in…"}}),
 task:()=>({t:"Add a task",b:inp("title","What needs doing","","required maxlength=140")+inp("due","By","","type=date")+inp("note","Details","","maxlength=300"),go:v=>save("tasks","x"+newId(),{...v,done:false})}),
 news:()=>({t:"Post a notice",b:F("text","Notice",`<textarea id="f-text" name="text" required maxlength="1000" style="min-height:110px"></textarea>`)+`<div class="grid2">${sel("g","For",GR,"all")+inp("until","Show until",clamp(add(today(),7)),"type=date")}</div>`,go:v=>save("news","x"+newId(),v)}),
 roster:()=>{const old=Object.entries(data.roster).filter(([,r])=>r.g===grp());return{t:`Names in ${grp()}`,b:F("names","One name per line",`<textarea id="f-names" name="names">${esc(old.map(([,r])=>r.name).join("\n"))}</textarea>`)+`<p class="sm mut">Removing a name also hides that person's absences.</p>`,go:async v=>{const want=[...new Set(v.names.split("\n").map(s=>s.trim().slice(0,80)).filter(Boolean))];
   for(const[id,r]of old)if(!want.includes(r.name))await save("roster",id,null);
   for(const n of want)if(!old.some(([,r])=>r.name===n))await save("roster","x"+newId(),{name:n,g:grp()})}}}
};
let dlg=null;
function openForm(kind,args={},vals){
  const f=forms[kind]?.(args);if(!f)return;dlg={kind,args};
  $("dlg").innerHTML=`<h2 id="dlgt">${esc(f.t)}</h2><form method="dialog">${f.b}<p class="warn" id="ferr" hidden></p><div class="row"><button class="btn main">${f.ok||"Save"}</button><button type="button" class="btn" data-act="close">Cancel</button></div></form>`;
  const form=$("dlg").querySelector("form");
  if(vals)for(const[k,v]of Object.entries(vals)){const e=form.elements[k];if(e)e.type==="checkbox"?e.checked=!!v:e.value=v}
  form.onsubmit=e=>{e.preventDefault();const r=f.go(Object.fromEntries(new FormData(form)));if(typeof r==="string"){$("ferr").textContent=r;$("ferr").hidden=false;return}close()};
  if(!$("dlg").open)$("dlg").showModal();
}
const close=()=>{dlg=null;$("dlg").close()};
$("dlg").addEventListener("close",()=>dlg=null);
function openItem(kind,id,date){
  const x=items(date).find(i=>kind==="exam"?i.exam&&i.id===id:!i.exam&&i.sid===id)||(kind==="exam"&&exams(1).filter(e=>e.id===id).map(e=>({...e,exam:1,title:e.title+" exam",type:"Exam",prof:SUBJ[e.subj][2]}))[0]);
  if(!x)return;const p=PLACES[x.place],ch=data.changes[id+"."+date];
  $("dlg").innerHTML=`<h2 id="dlgt" class="${x.off?"off":""}">${esc(x.title)}</h2><p>${esc(KIND[x.type]||x.type)}${x.off?"<br><b>Cancelled</b>":""}<br><b>${long(x.date)}, ${esc(time(x))}</b></p>
<p><b>${esc(x.room||"Room not known yet")}</b>${p?`<br>${esc(p.n)}<br>${esc(p.a)}`:""}</p>${x.prof?`<p>${esc(x.prof)}${x.exam||x.type==="Lecture"||x.subj==="pe"?"":" <span class='mut'>(course professor, the practical may be led by someone else)</span>"}</p>`:""}${x.fmt?`<p>${esc(how(x.fmt))}</p>`:""}${x.warn?`<p class="warn">${esc(x.warn)}</p>`:""}${x.info?`<p class="mut">${esc(x.info)}</p>`:""}${x.note?`<p>Note: ${esc(x.note)}</p>`:""}${x.wk&&plain(x)?`<p>${plain(x)}</p>`:""}
<div class="row">${p?`<button class="btn" data-place="${x.place}">Show on map</button><a class="btn" href="${gmap(x.place)}" target="_blank" rel="noopener">Take me there</a>`:""}${x.el||["slp","hp"].includes(x.subj)?`<button class="btn" data-act="hide" data-id="${x.subj}">I don't have this subject</button>`:""}</div>
${edit?`<div class="row note"><b>Group leader</b>${x.exam?`<button class="btn" data-form="exam" data-id="${x.id}">Change details</button>`:`${x.off||x.add?"":`<button class="btn" data-form="edit" data-id="${esc(id)}" data-date="${date}">Change this day</button>`}${ch?`<button class="btn" data-act="restore" data-id="${esc(id+"."+date)}">Undo the change</button>`:""}${x.off?"":`<button class="btn" data-act="cancel" data-id="${esc(id+"."+date)}">Cancel this day</button>`}${x.add?`<button class="btn" data-act="drop" data-id="${esc(id)}">Delete this class</button>`:""}`}</div>`:""}
<button class="btn" data-act="close">Close</button>`;
  if(!$("dlg").open)$("dlg").showModal();
}

/* ---------- calendar file ---------- */
function utc(d,hm){const g=Date.parse(`${d}T${hm}:00Z`),p=roParts(new Date(g)),seen=Date.parse(`${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}:00Z`);return new Date(2*g-seen).toISOString().replace(/[-:]|\.\d+/g,"")}
function ics(){
  const T=s=>String(s).replace(/([\\;,])/g,"\\$1").replace(/\n/g,"\\n"),now=new Date().toISOString().replace(/[-:]|\.\d+/g,""),L=["BEGIN:VCALENDAR","VERSION:2.0","PRODID:-//Year II schedule//EN","CALSCALE:GREGORIAN","X-WR-CALNAME:Year II "+grp()];
  let n=0;
  for(let d=today();d<=LAST;d=add(d,1)){
    const l=items(d).filter(x=>!x.off);if(!l.length)continue;
    for(const x of l){n++;const k=`${x.exam?"exam-"+x.id:x.sid+"-"+d}-${grp()}@year2`,p=PLACES[x.place];
      L.push("BEGIN:VEVENT","UID:"+k,"DTSTAMP:"+now);
      if(x.s){L.push("DTSTART:"+utc(d,x.s),"DTEND:"+utc(d,x.e||`${String(+x.s.slice(0,2)+1).padStart(2,"0")}:${x.s.slice(3)}`))}else L.push("DTSTART;VALUE=DATE:"+d.replace(/-/g,""));
      L.push("SUMMARY:"+T(x.title+(x.exam?"":` (${x.type.toLowerCase()})`)+(x.s?"":", hour not given")+(x.wk==="some"?", not every week":"")),"LOCATION:"+T([x.room,p&&p.n,p&&p.a+", București"].filter(Boolean).join(", ")));
      if(p)L.push(`GEO:${p.ll[0]};${p.ll[1]}`);
      L.push("DESCRIPTION:"+T([x.prof,x.fmt,x.warn,x.note,p&&gmap(x.place)].filter(Boolean).join("\n")),"END:VEVENT")}
    const e=add(d,-1),f=l.find(x=>x.s);if(e<today())continue;
    L.push("BEGIN:VEVENT",`UID:eve-${d}-${grp()}@year2`,"DTSTAMP:"+now,"DTSTART:"+utc(e,V.hour),"DURATION:PT10M","TRANSP:TRANSPARENT","SUMMARY:"+T(`Tomorrow: ${l.length} ${l.some(x=>x.exam)?"incl. exam":l.length>1?"classes":"class"}${f?`, first ${f.s} at ${f.place?PLACES[f.place].n:where(f)}`:""}`),"DESCRIPTION:"+T(l.map(x=>`${time(x)}: ${x.title}, ${where(x)}`).join("\n")),"BEGIN:VALARM","ACTION:DISPLAY","DESCRIPTION:"+T(`Tomorrow, ${long(d)}`),"TRIGGER:PT0M","END:VALARM","END:VEVENT");
  }
  L.push("END:VCALENDAR");
  const enc=new TextEncoder(),fold=s=>{let o="",c=0;for(const ch of s){const b=enc.encode(ch).length;if(c+b>74){o+="\r\n ";c=1}o+=ch;c+=b}return o};
  return[L.map(fold).join("\r\n")+"\r\n",n];
}
async function saveIcs(){
  const[txt,n]=ics(),name=`year2-${grp()}.ics`;if(!n)return toast("There are no more classes or exams to save.");
  if(!window.claude){const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([txt],{type:"text/calendar"}));a.download=name;a.click();V.saved=1;return render()}
  try{await dl.save({filename:name,data:txt});V.saved=1;render()}catch(e){if(e?.code!=="declined")toast("The file could not be saved here. Try from a browser on a computer.")}
}

/* ---------- wiring ---------- */
const views={day:vDay,week:vWeek,exams:vExams,map:vMap,guide:vGuide,leader:vLeader};
function chrome(){
  const pick=!V.grp||V.pick;$("grp").textContent=V.grp?`Group ${V.grp} (change)`:"";$("grp").hidden=pick;$("nav").hidden=pick;$("v-pick").hidden=!pick;
  for(const x of document.querySelectorAll("nav a"))x.hash==="#"+(V.view==="leader"?"guide":V.view)?x.setAttribute("aria-current","page"):x.removeAttribute("aria-current");
  for(const k in views)$("v-"+k).hidden=pick||k!==V.view;return pick;
}
function render(){
  const f=document.activeElement,typing=f?.id==="msgt"&&V.view==="leader";
  if(chrome())return vPick();if(typing){render.late=1;return}
  const id=f?.id,op=[...document.querySelectorAll("details[open]")].map(x=>x.id);views[V.view]();for(const i of op)$(i)?.setAttribute("open","");if(id&&!$("dlg").open)$(id)?.focus?.({preventScroll:true});
}
document.addEventListener("focusout",e=>{if(e.target.id==="msgt"&&render.late){render.late=0;setTimeout(()=>{if(!render.keep)render()},400)}});
function route(){const h=location.hash.slice(1);V.view=views[h]?h:"day";render();scrollTo(0,0)}
addEventListener("hashchange",route);
document.addEventListener("click",e=>{
  const b=e.target.closest("[data-grp],[data-act],[data-form],[data-open],[data-place]");if(!b)return;const q=b.dataset,id=q.id;
  if(q.grp){V.grp=q.grp;V.pick=0;mem.set("grp",q.grp);V.sess="";render();return scrollTo(0,0)}
  if(q.open)return openItem(q.open,id,q.date);
  if(q.form)return openForm(q.form,{id,date:q.date});
  if(q.place){if($("dlg").open)close();const go=()=>{big.focus(q.place);$("bigmap").scrollIntoView({block:"center"})};if(V.view==="map")go();else{location.hash="map";setTimeout(go,80)}return}
  const t=today();
  ({regrp(){V.pick=1;render()},jump(){$(id)?.scrollIntoView({behavior:"smooth"})},today(){V.day=clamp(t);render()},tomorrow(){V.day=null;render()},
    wk(){const m=V.week||thisWeek(),n=add(m,+q.n);if(add(n,6)>=FIRST&&n<=LAST)V.week=n;render()},wk0(){V.week=null;render()},
    hide(){V.hide=[...new Set([...V.hide,id])];mem.set("hide",V.hide);close();render()},show(){V.hide=V.hide.filter(x=>x!==id);mem.set("hide",V.hide);render()},
    flip(){save("settings","main",{flip:!data.settings.main?.flip});toast("Odd and even weeks swapped for everyone.")},
    ics:saveIcs,close,signout:signOut,unnews(){save("news",id,null)},untask(){save("tasks",id,null)},
    cancel(){close();save("changes",id,{k:"cancel",note:""});toast("Cancelled for that day. Open it again to undo.")},restore(){close();save("changes",id,null)},drop(){close();save("changes",id,null)},
    async copy(){try{await navigator.clipboard.writeText($("msgt").value);toast("Message copied.")}catch{$("msgt").select();toast("Press Ctrl+C or hold to copy.")}},
    abs(){const d=V.att||clamp(t),l=classes(d).filter(x=>!x.off),c=l.find(x=>x.sid===V.sess)||l[0];if(!c)return;const k=`${d}_${grp()}_${c.sid}`,o=data.attendance[k]?.absent||[],n=o.includes(id)?o.filter(x=>x!==id):[...o,id];save("attendance",k,n.length?{date:d,title:c.title,absent:n}:null)}
  })[q.act]?.();
});
document.addEventListener("change",e=>{const x=e.target;
  if(x.dataset.task){const o=data.tasks[x.dataset.task]||{};save("tasks",x.dataset.task,{...o,done:x.checked})}
  if(x.id==="hour"){V.hour=x.value;mem.set("hour",x.value)}
  if(x.id==="msgd"&&x.value){V.msg=clamp(x.value);render()}
  if(x.id==="attd"&&x.value){V.att=clamp(x.value);V.sess="";render()}
  if(x.id==="atts"){V.sess=x.value;render()}
});
document.addEventListener("input",e=>{if(e.target.id==="msgt")$("wa").href="https://wa.me/?text="+encodeURIComponent(e.target.value)});
matchMedia("(prefers-color-scheme:dark)").addEventListener("change",()=>{mini?.draw();big?.draw()});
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
hot?.snapshot?.(()=>({V:{day:V.day,week:V.week,att:V.att,sess:V.sess,msg:V.msg},dlg:dlg&&dlg.kind!=="signin"&&{...dlg,vals:Object.fromEntries(new FormData($("dlg").querySelector("form")))},msgt:V.view==="leader"&&document.activeElement?.id==="msgt"?$("msgt").value:null}));
hot?.ready?hot.ready(start):start(hot?.data??{});
}
