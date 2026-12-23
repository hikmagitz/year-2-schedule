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
const where=x=>[x.room,x.place&&PLACES[x.place].n].filter(Boolean).join(", ")||"Place not given";
const time=x=>x.s?(x.e?`${x.s} to ${x.e}`:x.s):"Hour not given";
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
const row=x=>`<button class="item" data-open="${esc(x.exam?"exam":"class")}" data-id="${esc(x.exam?x.id:x.sid)}" data-date="${x.date}">
<time>${x.s?esc(x.s):"?"}<small>${x.e?"to "+esc(x.e):x.s?"":"no hour"}</small></time>
<span class="bd ${x.exam?"ex":""}" style="${x.color?`--c:${x.color}`:""}"><b class="${x.off?"off":""}">${esc(x.title)}</b><span>${esc(x.type)}${x.off?", cancelled":""}${x.ed?", changed by your group leader":""}${wkText(x)?" · "+wkText(x):""}</span>
<span><strong>${esc(where(x))}</strong></span>${x.place?`<span>${esc(PLACES[x.place].a)}</span>`:""}${x.note?`<span>Note: ${esc(x.note)}</span>`:""}</span></button>`;
function dayList(l){
  let h="",p=null;
  for(const x of l){
    if(p&&!x.off&&p.place&&x.place&&p.place!==x.place&&p.e&&x.s){
      const g=mins(x.s)-mins(p.e),k=km(PLACES[p.place].ll,PLACES[x.place].ll);
      h+=`<p class="gap ${g<k*12?"bad":""}">Change of building: ${g<=0?"no break":g+" minutes"} to get from ${esc(PLACES[p.place].n)} to ${esc(PLACES[x.place].n)}, about ${k.toFixed(1)} km in a straight line.</p>`}
    h+=row(x);if(!x.off)p=x}
  return h;
}
const newsBox=()=>Object.entries(data.news).filter(([,n])=>(n.g==="all"||n.g===grp())&&(!n.until||n.until>=today())).map(([id,n])=>`<div class="news"><p>${esc(n.text)}</p>${edit?`<button class="btn" data-act="unnews" data-id="${esc(id)}">Remove</button>`:""}</div>`).join("");
let mini;
function vDay(){
  const t=today(),d=V.day||clamp(add(t,1)),l=items(d),st=status(d),rel=d===t?"Today":d===add(t,1)?"Tomorrow":d>t?`In ${diff(t,d)} days`:`${diff(d,t)} days ago`;
  const live=l.filter(x=>!x.off),nx=live.length?null:nextDay(add(d,1)),shown=live.length?l:nx?items(nx):[];
  const ks=[...new Set(shown.filter(x=>!x.off&&x.place).map(x=>x.place))];
  const ex=exams().find(x=>x.date>t),wkn=weekNo(d);
  $("v-day").innerHTML=`${V.grp?"":`<div class="news"><p><b>Pick your group</b> at the top of the page. You are looking at E21 for now, and your choice is remembered on this device.</p></div>`}${newsBox()}
<div class="row"><div><h1>${long(d)}</h1><p class="lead">${rel} for ${grp()}${st.k==="class"&&wkn?`, teaching week ${wkn} (${parity(d)})`:""}</p></div>
<div class="row push"><button class="btn" data-act="day" data-n="-1" aria-label="Day before">‹</button><button class="btn" data-act="today">Today</button><button class="btn" data-act="tomorrow">Tomorrow</button><button class="btn" data-act="day" data-n="1" aria-label="Day after">›</button></div></div>
<div class="two"><div>${live.length?`<h2>${live.length} ${live.length>1?"things":"thing"} on, starting ${live[0].s||"at an hour not given"}</h2><p class="mut" style="margin:4px 0 14px">Tap one for details.</p>${dayList(l)}`:
`<h2>Nothing on. ${st.k==="off"?esc(st.n)+".":st.k==="exam"?"Exam session, no exam this day.":st.sem===2?"The semester 2 timetable is not in the app yet.":""}</h2>${l.length?dayList(l):""}${nx?`<p class="mut" style="margin:10px 0 14px">Next day with something on: <b>${long(nx)}</b></p>${dayList(shown)}`:""}`}</div>
<div><div class="map mini" id="mini"></div><p class="attr" style="margin-top:6px">© OpenStreetMap contributors, Overture Maps</p><div class="row" style="margin-top:12px">${ks.map(k=>`<a class="btn" href="${gmap(k)}" target="_blank" rel="noopener">Google Maps: ${esc(PLACES[k].n)}</a>`).join("")}</div></div></div>
<div class="two"><div class="note"><h2>Evening reminder</h2><p>Save your ${grp()} schedule to your phone's calendar. Every evening before a school day it reminds you what is on, when it starts and where.</p>
<div class="row"><label for="hour">Remind me at</label><select id="hour" class="fit">${["18:00","19:00","20:00","21:00","22:00"].map(h=>`<option ${h===V.hour?"selected":""}>${h}</option>`).join("")}</select>${mode==="wait"?"":!window.claude||dl?`<button class="btn main" data-act="ics">Save calendar file</button>`:`<span class="warn">Saving files is not available in this view.</span>`}</div>
<p class="sm mut">Open the saved file and add all events. The file is a copy: after a room or time change, save it again.</p></div>
${ex?`<div class="count"><div class="big">${diff(t,ex.date)}</div><div><h2>days to ${esc(ex.title)}</h2><p>${long(ex.date)}, ${esc(time(ex))}<br>${esc(where(ex))}</p></div></div>`:""}</div>`;
  mini?.dead();mini=mapView($("mini"),1);mini.set(ks.length?ks:Object.keys(PLACES),ks);
}
function vWeek(){
  const t=today(),m=V.week||monday(clamp(wd(t)%6?t:add(t,2))),n=weekNo(m),days=[0,1,2,3,4,5,6].map(i=>add(m,i)).filter((d,i)=>i<5||items(d).length);
  const H0=8,H1=20;
  const col=d=>{
    const l=items(d),st=status(d),placed=l.filter(x=>x.s).map(x=>({x,a:mins(x.s),b:x.e?mins(x.e):mins(x.s)+60}));
    placed.forEach(p=>{const o=placed.filter(q=>q.a<p.b&&q.b>p.a);p.k=o.length;p.i=o.indexOf(p)});
    const loose=l.filter(x=>!x.s);
    return `<div class="day ${d===t?"now":""}"><h3>${short(d)}<small>${st.k==="class"?loose.map(x=>`${esc(x.title)}, hour not given`).join("; "):esc(st.n)}</small></h3><div class="slots">${placed.map(({x,a,b,k,i})=>`<button class="blk ${x.exam?"ex":""}" style="--t:${a/60-H0};--d:${(b-a)/60};--k:${k};--i:${i};${x.color?`--c:${x.color}`:""}" data-open="${x.exam?"exam":"class"}" data-id="${esc(x.exam?x.id:x.sid)}" data-date="${d}"><b class="${x.off?"off":""}">${esc(x.title)}</b>${esc(time(x))}<br>${esc(x.type)}${x.off?", cancelled":""}<br>${esc(where(x))}${wkText(x)?`<br>${wkText(x)}`:""}</button>`).join("")||`<p class="free">${st.k==="class"&&st.sem===2?"Timetable not in the app yet":"Free"}</p>`}</div></div>`};
  $("v-week").innerHTML=`<div class="row"><div><h1>${short(m).slice(4)} to ${short(add(m,6)).slice(4)}</h1><p class="lead">${n?`Teaching week ${n}, ${parity(m)}, group ${grp()}`:esc(status(m).n)+", group "+grp()}</p></div>
<div class="row push"><button class="btn" data-act="wk" data-n="-7" aria-label="Week before">‹</button><button class="btn" data-act="wk0">This week</button><button class="btn" data-act="wk" data-n="7" aria-label="Week after">›</button></div></div>
<div class="week" style="--n:${days.length};--h1:54px;--H:${(H1-H0)*54}px"><div class="hrs">${Array.from({length:H1-H0+1},(_,i)=>`<span style="top:${i*54}px">${H0+i}</span>`).join("")}</div>${days.map(col).join("")}</div>
<div class="row">${edit?`<button class="btn main" data-form="add" data-date="${m}">Add a class</button>`:""}${V.hide.map(s=>`<button class="btn" data-act="show" data-id="${esc(s)}">Show ${esc(SUBJ[s]?.[0])} again</button>`).join("")}</div>
<div class="note sm"><p><b>What to double-check.</b> The timetable says "odd weeks" and "even weeks" without saying which week is number 1. The app counts from Monday 5 October, which gives exactly 14 teaching weeks.${edit?` <button class="btn" data-act="flip">Swap odd and even</button>`:""}</p>
<p>Physical Education is drawn as a split cell with no week label, so the app copies the Romanian pattern: E21 and E22 on odd weeks, E23 and E24 on even weeks. Deontology is also a split cell with no label, so it shows every Friday as "not every week".</p>
<p>Source: <a href="${SRC.tt}" target="_blank" rel="noopener">official Year II timetable, semester 1</a>. Colours are the same as in the original.</p></div>`;
}
function vExams(){
  const t=today(),l=exams();let prev=null;
  $("v-exams").innerHTML=`<h1>${l.filter(x=>x.date>=t).length} exams from ${short((l[0]||EXAMS[0]).date).slice(4)} to ${short((l.at(-1)||EXAMS.at(-1)).date).slice(4)}</h1><p class="lead">Practical tests come first, during the last week of classes. The session itself runs from 18 January to 7 February.</p>
<div>${l.map(x=>{const g=prev?diff(prev,x.date):null;prev=x.date;const c=clash(x);return `<article class="exam ${x.date<t?"past":""}"><div class="d">${+x.date.slice(8)}<small>${WD[wd(x.date)].slice(0,3)}, ${MO[+x.date.slice(5,7)-1].slice(0,3)}</small></div><div><h3>${esc(x.title)}</h3><p><b class="${x.s?"":"warn"}">${esc(time(x))}</b>, ${esc(where(x))}</p><p>${esc(x.fmt)}</p><p class="mut">${esc(SUBJ[x.subj][2])}${g===null?"":g===0?" · same day as the one above":` · ${g} day${g>1?"s":""} after the one above`}</p>${x.warn?`<p class="warn">${esc(x.warn)}</p>`:""}${x.info?`<p class="mut">${esc(x.info)}</p>`:""}${c.length?`<p class="warn">Overlaps with your ${esc(c.map(k=>`${k.title} ${k.type.toLowerCase()} (${time(k)})`).join(" and "))}.</p>`:""}${x.note?`<p>Note: ${esc(x.note)}</p>`:""}</div><button class="btn" data-open="exam" data-id="${x.id}" data-date="${x.date}">Details</button></article>`}).join("")}</div>
${V.hide.length?`<div class="row">${V.hide.map(s=>`<button class="btn" data-act="show" data-id="${esc(s)}">Show ${esc(SUBJ[s]?.[0])} again</button>`).join("")}</div>`:""}
<div class="note sm"><p>Dates, professors and formats come from your class file. Hours and halls were checked against the <a href="${SRC.ex}" target="_blank" rel="noopener">faculty's winter session timetable</a>. The practical tests are only in the class file.</p></div>`;
}
let big;
function vMap(){
  const used=new Set([...TT.filter(t=>t.g.includes(grp())).map(t=>t.place),...EXAMS.map(x=>x.place)]);
  if(!big)big=mapView($("bigmap"));
  if(vMap.g!==grp()){vMap.g=grp();big.set(Object.keys(PLACES),[...used])}else big.draw();
  $("places").innerHTML=Object.entries(PLACES).map(([k,p])=>{const s=[...new Set(TT.filter(t=>t.place===k&&t.g.includes(grp())&&!V.hide.includes(t.subj)).map(t=>`${SUBJ[t.subj][0]} ${t.type.toLowerCase()}`))];
    return `<li><h3>${esc(p.n)}</h3><p>${esc(p.a)}<br><span class="mut">${esc(p.i)}</span></p><p>${s.length?`${grp()}: ${esc(s.join(", "))}`:""}</p><div class="row"><button class="btn" data-place="${k}">Show on map</button><a class="btn" href="${gmap(k)}" target="_blank" rel="noopener">Open in Google Maps</a></div></li>`}).join("");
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
  $("v-leader").innerHTML=`<h1>${edit?`${open.length} things to do for the class`:"Group leader desk"}</h1>
${edit?`<p class="lead">The dated items come from the calendar, the exam files and the university regulation. Add your own as they come up.</p>
<div>${tl.map(x=>`<div class="task ${x.done?"done":""}"><input type="checkbox" id="t-${esc(x.id)}" data-task="${esc(x.id)}" ${x.done?"checked":""}><label for="t-${esc(x.id)}"><b>${esc(x.title)}</b><br><span class="mut">${esc(x.note)}</span></label><span class="sm ${!x.done&&x.due&&x.due<=add(t,3)?"warn":"mut"}" style="padding-top:9px">${x.due?short(x.due):""}${x.own?` <button class="btn" data-act="untask" data-id="${esc(x.id)}">Delete</button>`:""}</span></div>`).join("")}</div>
<div class="row"><button class="btn main" data-form="task">Add a task</button><button class="btn" data-form="news">Post a notice to the class</button><button class="btn" data-form="add" data-date="${clamp(add(t,1))}">Add a class</button></div>
<p class="mut">To cancel or move one class, open it from Tomorrow or Week. To fill in an exam hour or room, open it from Exams.</p>`:`<p class="lead">Tasks, changes and attendance are only for the group leader. Everyone can use the message below.</p>${mode==="site"?`<button class="btn" data-form="signin">Group leader sign-in</button>`:""}`}
<div class="two"><div class="note"><h2>Message for the group chat</h2><div class="row"><label for="msgd">Day</label><input type="date" id="msgd" class="fit" value="${d}" min="${FIRST}" max="${LAST}"></div><textarea id="msgt" aria-label="Message text">${esc(txt)}</textarea><div class="row"><button class="btn main" data-act="copy">Copy message</button><a class="btn" id="wa" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(txt)}">Open in WhatsApp</a></div></div>
<div><h2>Every week</h2><ul>${["Each evening: send tomorrow's message to the group chat.","Monday: look for a new revision of the timetable on the <a href='"+SRC.page+"' target='_blank' rel='noopener'>faculty page</a>.","After each practical: write down who was absent, so nobody drops under 70% without knowing.","If someone was ill: remind them that the medical certificate is due within 3 working days.","When a professor changes a room or hour: change it here first, then post it."].map(x=>`<li style="padding:9px 0;border-top:1px solid var(--line)">${x}</li>`).join("")}</ul>
<h2 style="margin-top:22px">Faculty secretariat</h2><p style="margin-top:8px">Monday 12:00 to 14:00, Wednesday 10:00 to 12:00, Thursday 12:00 to 14:00<br>Strada Gheorghe Petrașcu 67A<br><a href="mailto:medicina.generala@univ.utm.ro">medicina.generala@univ.utm.ro</a><br><a href="tel:+40213161646">+40 21 316 16 46</a></p><p class="sm mut" style="margin-top:8px">Rules quoted here: <a href="${SRC.ects}" target="_blank" rel="noopener">university regulation on student activity</a>, 2023 version.</p></div></div>
${edit?`<div><h2>Attendance for ${grp()}</h2><p class="mut" style="margin:6px 0 14px">Only the group leader can see names and absences.</p>
${names.length?`<div class="row"><label for="attd">Day</label><input type="date" id="attd" class="fit" value="${ad}" min="${FIRST}" max="${LAST}">${as.length?`<select id="atts" class="fit" aria-label="Class">${as.map(x=>`<option value="${esc(x.sid)}" ${x===cur?"selected":""}>${esc(x.s+" "+x.title+", "+x.type.toLowerCase())}</option>`).join("")}</select>`:"<span class='mut'>No classes that day.</span>"}</div>
${cur?`<p style="margin:14px 0 8px">Tap everyone who is <b>absent</b> (${abs.length} so far):</p><div class="chips">${names.map(([id,r])=>`<button class="btn" data-act="abs" data-id="${esc(id)}" aria-pressed="${abs.includes(id)}">${esc(r.name)}</button>`).join("")}</div>`:""}
<ul style="margin-top:18px">${tot.filter(x=>x[1]).sort((a,b)=>b[1]-a[1]).map(x=>`<li style="padding:8px 0;border-top:1px solid var(--line)"><b>${esc(x[0])}</b>: ${x[1]} absence${x[1]>1?"s":""} <span class="mut">(${esc(x[2])})</span></li>`).join("")}</ul>`:`<p>Add the names of your group once, then mark absences with one tap.</p>`}
<div class="row" style="margin-top:14px"><button class="btn" data-form="roster">${names.length?"Edit the list of names":"Add names"}</button></div></div>`:""}${mode==="site"&&edit?`<button class="btn" data-act="signout">Sign out</button>`:""}`;
}

function vGuide(){
  const t=today(),next=INSTAL.find(x=>x[0]>=t);
  $("v-guide").innerHTML=`<h1>What you need to pass Year II</h1>
<div class="facts"><div><div class="big">120</div><p><b>credits in total by 20 September</b> to move to Year III. If you are short, you may ask to extend your studies, at most twice in the whole programme.</p></div><div><div class="big">70%</div><p><b>of practicals attended</b> to be allowed into the final exam. With one practical a week for 14 weeks, that means at least 10, so 4 absences at most.</p></div><div><div class="big">3 days</div><p><b>to hand in a medical certificate</b>, counted in working days from the end of the absence, with a written request. Late ones are not accepted.</p></div></div>
<p class="mut">Physical Education and optional subjects do not count towards the 120 credits.</p>
<div class="two"><div><h2>Tuition, 2026-2027</h2><p style="margin:8px 0 12px">Year II costs <b>12,500 €</b> for EU students and <b>15,500 €</b> for non-EU students.${next?` Next: ${next[1].toLowerCase()} in <b>${diff(t,next[0])} days</b>.`:""}</p>
<table class="fees">${INSTAL.map(x=>`<tr class="${x[0]<t?"past":""}"><td>${x[1]}</td><td>${short(x[0])} ${x[0].slice(0,4)}</td></tr>`).join("")}</table><p class="sm mut" style="margin-top:10px">Late payment adds 0.1% per day. Winter exams need the instalments due so far, summer exams need all four. You must also have signed your study contract. Non-EU students pay in full at the start, but in Years II to VI they can choose these instalments.</p></div>
<div><h2>Exam and lab fees, 2026-2027</h2><table class="fees" style="margin-top:12px">${FEES.map(x=>`<tr><td>${x[0]}</td><td>${x[1]}</td></tr>`).join("")}</table><p class="sm mut" style="margin-top:10px">Each price is per exam or per lab. You can improve marks in up to 4 subjects a year. Pay before the exam and email the receipt to the secretariat.</p></div></div>
<div class="two"><div><h2>How subjects are graded</h2><ul>${[["E, final exam","During the exam session. Main subjects combine a practical or oral part with a written test."],["C, colloquium","During or at the end of the teaching period, for example Romanian and Physical Education."],["V, verification","Continuous assessment during the semester, for example Deontology and electives."]].map(x=>`<li style="padding:10px 0;border-top:1px solid var(--line)"><b>${x[0]}</b><br>${x[1]}</li>`).join("")}</ul></div>
<div class="note"><h2>Who to ask</h2><p><b>Year tutor:</b> Dr Ioana Munteanu<br><a href="mailto:ioana.munteanu@prof.utm.ro">ioana.munteanu@prof.utm.ro</a><br><span class="sm mut">From the 2025-2026 list. Check that it is still the same this year.</span></p><p><b>Secretariat:</b> Monday 12:00 to 14:00, Wednesday 10:00 to 12:00, Thursday 12:00 to 14:00, Strada Gheorghe Petrașcu 67A<br><a href="mailto:medicina.generala@univ.utm.ro">medicina.generala@univ.utm.ro</a><br><a href="tel:+40213161646">+40 21 316 16 46</a></p></div></div>
<div><h2>Later years</h2><details><summary>Credits needed to move up</summary><ul><li>Year III to IV: 165 credits, with at most 15 failed credits from Year III.</li><li>Year IV to V: 240 credits, all of them.</li><li>Year V to VI: 285 credits, with at most 15 failed credits from Year V.</li></ul></details><details><summary>Bachelor thesis check</summary><ul><li>You upload three PDF files: the full thesis, the personal contribution and the summary.</li><li>You get one chance to upload, from your university email account.</li><li>Similarity limits: coefficient 1 up to 50%, coefficient 2 up to 5%.</li><li>You must pass this check before you can enrol for the final licensing exam.</li></ul></details></div>
<p class="note sm">Fees and dates come from the <a href="${SRC.fees}" target="_blank" rel="noopener">university's fee regulation for 2026-2027</a>. Credits, attendance and grading come from the student guide shared by the class, which describes 2025-2026. If money or a deadline depends on it, confirm with the secretariat.</p>`;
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
  $("dlg").innerHTML=`<h2 id="dlgt" class="${x.off?"off":""}">${esc(x.title)}</h2><p>${esc(x.type)}${x.off?", <b>cancelled</b>":""}<br><b>${long(x.date)}, ${esc(time(x))}</b></p>
<p><b>${esc(x.room||"Room not given")}</b>${p?`<br>${esc(p.n)}<br>${esc(p.a)}`:""}</p>${x.prof?`<p>${esc(x.prof)}${x.exam||x.type==="Lecture"||x.subj==="pe"?"":" <span class='mut'>(course professor, the practical may be led by someone else)</span>"}</p>`:""}${x.fmt?`<p>${esc(x.fmt)}</p>`:""}${x.warn?`<p class="warn">${esc(x.warn)}</p>`:""}${x.info?`<p class="mut">${esc(x.info)}</p>`:""}${x.note?`<p>Note: ${esc(x.note)}</p>`:""}${x.el?`<p class="mut">Marked "EL" in the official timetable.</p>`:""}${x.wk?`<p class="mut">${wkText(x)}. See the notes under Week.</p>`:""}
<div class="row">${p?`<button class="btn" data-place="${x.place}">Show on map</button><a class="btn" href="${gmap(x.place)}" target="_blank" rel="noopener">Open in Google Maps</a>`:""}${x.el||["slp","hp"].includes(x.subj)?`<button class="btn" data-act="hide" data-id="${x.subj}">I don't take this, hide it</button>`:""}</div>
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
  if(!window.claude){const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([txt],{type:"text/calendar"}));a.download=name;a.click();return}
  try{await dl.save({filename:name,data:txt});toast("Saved. Open the file and add all events to your calendar.")}catch(e){if(e?.code!=="declined")toast("The file could not be saved here. Try from a browser on a computer.")}
}

/* ---------- wiring ---------- */
const views={day:vDay,week:vWeek,exams:vExams,map:vMap,guide:vGuide,leader:vLeader};
function chrome(){
  $("grp").innerHTML=GROUPS.map(g=>`<button data-grp="${g}" aria-pressed="${g===V.grp}">${g}</button>`).join("");
  for(const a of document.querySelectorAll("nav a"))a.hash==="#"+V.view?a.setAttribute("aria-current","page"):a.removeAttribute("aria-current");
  for(const k in views)$("v-"+k).hidden=k!==V.view;
}
function render(){
  const f=document.activeElement,typing=f?.id==="msgt"&&V.view==="leader";
  chrome();if(typing){render.late=1;return}
  const id=f?.id;views[V.view]();if(id&&!$("dlg").open)$(id)?.focus?.({preventScroll:true});
}
document.addEventListener("focusout",e=>{if(e.target.id==="msgt"&&render.late){render.late=0;setTimeout(()=>{if(!render.keep)render()},400)}});
function route(){const h=location.hash.slice(1);V.view=views[h]?h:"day";render();scrollTo(0,0)}
addEventListener("hashchange",route);
document.addEventListener("click",e=>{
  const b=e.target.closest("[data-grp],[data-act],[data-form],[data-open],[data-place]");if(!b)return;const q=b.dataset,id=q.id;
  if(q.grp){V.grp=q.grp;mem.set("grp",q.grp);V.sess="";return render()}
  if(q.open)return openItem(q.open,id,q.date);
  if(q.form)return openForm(q.form,{id,date:q.date});
  if(q.place){if($("dlg").open)close();const go=()=>{big.focus(q.place);$("bigmap").scrollIntoView({block:"center"})};if(V.view==="map")go();else{location.hash="map";setTimeout(go,80)}return}
  const t=today();
  ({day(){V.day=clamp(add(V.day||clamp(add(t,1)),+q.n));render()},today(){V.day=clamp(t);render()},tomorrow(){V.day=null;render()},
    wk(){const m=V.week||monday(clamp(wd(t)%6?t:add(t,2))),n=add(m,+q.n);if(add(n,6)>=FIRST&&n<=LAST)V.week=n;render()},wk0(){V.week=null;render()},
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
