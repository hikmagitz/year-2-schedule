/* The site in French, Romanian and German. app.js and the data files stay in English. This file changes the text on the page
   just before it is shown. A new English sentence needs one line in WORDS below, or it stays in English.
   One line: English|French|Romanian|German. # is a number, {} is any words (they are translated too), {=} is words that stay as they are.
   A line that starts with ~ is general, so it is tried last. */
const LANG=(()=>{
const NAMES={en:"English",fr:"Français",ro:"Română",de:"Deutsch"};
const WEEK={en:"MTWTFSS",fr:"LMMJVSD",ro:"LMMJVSD",de:"MDMDFSS"};
let lang="en";try{lang=JSON.parse(localStorage.getItem("y2.lang"))||"en"}catch{}
if(!Object.hasOwn(NAMES,lang))lang="en";
const week=WEEK[lang],set=l=>{try{localStorage.setItem("y2.lang",JSON.stringify(l))}catch{}location.reload()};
const menu=id=>`<label class="lang"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM3 12h18M12 3c5 5.5 5 12.500 0 18M12 3c-5 5.5-5 12.500 0 18"/></svg><select id="${id}" aria-label="Language">${Object.entries(NAMES).map(([k,n])=>`<option value="${k}" lang="${k}"${k===lang?" selected":""}>${n}</option>`).join("")}</select></label>`;
document.documentElement.lang=lang;
document.addEventListener("change",e=>{if(e.target.closest(".lang"))set(e.target.value)});
if(lang==="en")return{lang,set,menu,week,tr:s=>s};

const WD=["Monday","Tuesday","Wednesday","Thursday","Friday","Saturday","Sunday"],
MO=["January","February","March","April","May","June","July","August","September","October","November","December"],
T={fr:["lundi mardi mercredi jeudi vendredi samedi dimanche","janvier février mars avril mai juin juillet août septembre octobre novembre décembre","lun mar mer jeu ven sam dim","janv févr mars avr mai juin juil août sept oct nov déc"],
ro:["luni marți miercuri joi vineri sâmbătă duminică","ianuarie februarie martie aprilie mai iunie iulie august septembrie octombrie noiembrie decembrie","lun mar mie joi vin sâm dum","ian feb mar apr mai iun iul aug sept oct nov dec"],
de:["Montag Dienstag Mittwoch Donnerstag Freitag Samstag Sonntag","Januar Februar März April Mai Juni Juli August September Oktober November Dezember","Mo Di Mi Do Fr Sa So","Jan Feb März Apr Mai Juni Juli Aug Sept Okt Nov Dez"]}[lang].map(s=>s.split(" ")),
YEAR={I:1,II:2,III:3,IV:4,V:5,VI:6};
const d3=l=>l.map(x=>x.slice(0,3)),wdRe=[...WD,...d3(WD)].join("|"),moRe=[...MO,...d3(MO)].join("|"),
DATE=new RegExp(`^(?:(${wdRe}) ?)?(?:(\\d{1,2}) )?(?:(${moRe})(?: (\\d{4}))?)?(,? ?)(?:(\\d\\d:\\d\\d)(?: to (\\d\\d:\\d\\d))?)?$`);
const pick=(w,full,long,short)=>full.includes(w)?long[full.indexOf(w)]:short[d3(full).indexOf(w)];
const to=(a,b,t)=>lang==="fr"?`${a} à ${b}`:lang==="de"?t?`${a}–${b}`:`${a} bis ${b}`:`${a} - ${b}`;
const date=s=>{const m=DATE.exec(s);if(!m||!(m[1]||m[3]||m[6]))return null;
  const w=m[1]&&pick(m[1],WD,T[0],T[2]),mo=m[3]&&pick(m[3],MO,T[1],T[3]),full=WD.includes(m[1]);
  const dm=[m[2]&&(lang==="de"&&mo?m[2]+".":m[2]),mo,m[4]].filter(Boolean).join(" ");
  const day=w&&dm?w+(full&&lang!=="fr"?", ":" ")+dm:w||dm;
  return day+(m[6]?(day?m[5]||" ":"")+(m[7]?to(m[6],m[7],1):m[6]):"")};
const year=s=>{const m=/^Year (I|II|III|IV|V|VI)$/.exec(s);return m&&(lang==="fr"?YEAR[m[1]]+(m[1]==="I"?"re":"e")+" année":(lang==="ro"?"anul ":"Jahr ")+m[1])};

const COL={fr:1,ro:2,de:3}[lang],exact=new Map(),sure=[],loose=[];
const build=()=>{const rules=[];for(const line of WORDS.trim().split("\n")){const p=line.split("|"),last=p[0][0]==="~",en=last?p[0].slice(1):p[0],out=p[COL];
  if(!/#|\{=?\}/.test(en)){exact.set(en,out);continue}
  const kinds=[...en.matchAll(/#|\{=?\}/g)].map(m=>m[0]),lit=en.split(/#|\{=?\}/),w=lit.join("").length+kinds.filter(k=>k==="#").length/9;
  rules.push({kinds,out,w,last,re:new RegExp("^"+lit.map((l,i)=>l.replace(/[.*+?^${}()|[\]\\]/g,"\\$&")+(i<kinds.length?kinds[i]==="#"?"(\\d+(?:[.,]\\d+)*)":w<8?"((?:(?!, )[^])+?)":"([^]+?)":"")).join("")+"$")})}
  rules.sort((a,b)=>b.w-a.w);sure.push(...rules.filter(r=>!r.last));loose.push(...rules.filter(r=>r.last))};
const apply=(list,s,deep)=>{for(const r of list){const m=r.re.exec(s);if(!m)continue;
    let miss=0;const g=r.kinds.map((k,i)=>{const w=m[i+1];if(k!=="{}")return w;const t=find(w,deep+1);if(t===null&&!/^[A-Z]\d+$/.test(w))miss++;return t??w});
    /* A general line only counts when its words are known: "Monday and Friday", but not "Anatomy and Embryology". */
    if(r.last&&miss>(r.out.includes(":")&&r.kinds.length>1?1:0))continue;
    let i=0;return r.out.replace(/#|\{=?\}/g,()=>g[i++]??"")}
  return null};
const split=(s,deep)=>{for(const cut of[/(?<=[.?!]) /,/, /]){const p=s.split(cut);if(p.length<2)continue;const t=p.map(x=>find(x,deep+1));
    if(t.some(x=>x!==null))return t.map((x,i)=>x===null?p[i]:cut.source===", "?x:up(p[i],x)).join(cut.source===", "?", ":" ")}
  return null};
/* find() gives null when it does not know the words. */
const find=(s,deep=0)=>{
  if(exact.has(s))return exact.get(s);
  const d=date(s)||year(s);if(d)return d;
  if(deep>4||!/[a-z]/i.test(s))return null;
  return apply(sure,s,deep)??split(s,deep)??apply(loose,s,deep)};
const up=(src,t)=>/^[A-Z]/.test(src)?t.charAt(0).toUpperCase()+t.slice(1):t;
const memo=new Map(),tr=s=>{if(memo.has(s))return memo.get(s);
  const m=/^(\s*)([^]*?)(\s*)$/.exec(s),t=m[2]?find(m[2]):null,r=t===null?s:m[1]+up(m[2],t)+m[3];
  if(memo.size>5e3)memo.clear();memo.set(s,r);return r};

/* Words that a person typed carry data-u. They stay as they are. */
const ATTR=["aria-label","title","placeholder","label"],SKIP="script,style,textarea,[data-u]",done=new WeakMap();
const txt=n=>{const s=n.data;if(!/[a-z]/i.test(s)||done.get(n)===s||!n.parentElement||n.parentElement.closest(SKIP))return;
  const t=tr(s);done.set(n,t);if(t!==s)n.data=t};
const attr=(e,a)=>{const s=e.getAttribute(a);if(!s)return;let k=done.get(e);if(!k)done.set(e,k={});if(k[a]===s)return;const t=tr(s);k[a]=t;if(t!==s)e.setAttribute(a,t)};
const walk=n=>{if(n.nodeType===3)return txt(n);if(n.nodeType!==1||n.matches("script,style"))return;
  for(const a of ATTR)if(n.hasAttribute(a))attr(n,a);for(const c of n.childNodes)walk(c)};
const start=()=>{build();new MutationObserver(l=>{for(const m of l)if(m.type==="attributes")attr(m.target,m.attributeName);else if(m.type==="characterData")txt(m.target);else m.addedNodes.forEach(walk)})
  .observe(document,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:ATTR});walk(document.documentElement)};
return{lang,set,menu,week,tr,find,start}})();
const WORDS=`
, # months after the school year ends. Are you repeating the year? Tell us, and it stays.|, # mois après la fin de l'année. Tu redoubles ? Dis-le ici et ton compte reste.|, la # luni după sfârșitul anului. Repeți anul? Spune-ne și contul rămâne.|, # Monate nach dem Ende des Studienjahrs. Wiederholst du das Jahr? Sag es hier, dann bleibt das Konto.
, # months after the school year ends. If you repeat the year, choose it when the site asks you on {}, and it stays.|, # mois après la fin de l'année. Si tu redoubles, indique-le quand le site te le demande le {}, et ton compte reste.|, la # luni după sfârșitul anului. Dacă repeți anul, alege asta când te întreabă site-ul pe {} și contul rămâne.|, # Monate nach dem Ende des Studienjahrs. Wenn du das Jahr wiederholst, wähle das am {} auf der Seite aus, dann bleibt das Konto.
, # version.|, version #.|, versiunea #.|, Fassung #.
, leader of {}|, responsable de {}|, șef de grupă la {}|, Leitung von {}
: # names|: # noms|: # nume|: # Namen
? Attendance: not known yet|? Présence : pas encore connu|? Prezența: nu se știe încă|? Anwesenheit: noch nicht bekannt
. After that day, the names, the attendance, the notices and the changes are deleted for the new year, and the admin chooses the leaders again.|. Après ce jour, les noms, les présences, les annonces et les changements sont effacés pour la nouvelle année, et l'admin choisit à nouveau les responsables.|. După această zi, numele, prezența, anunțurile și schimbările se șterg pentru noul an, iar adminul alege din nou șefii de grupă.|. Danach werden Namen, Anwesenheit, Mitteilungen und Änderungen für das neue Jahr gelöscht, und der Admin wählt die Leitungen neu.
. At or over the limit for practicals:|. À la limite ou au-delà pour les TP :|. La limită sau peste limită la lucrări:|. Bei den Praktika am oder über dem Limit:
. It does not list tests for the practicals.|. Les tests de TP n'y sont pas.|. Testele la lucrările practice nu sunt acolo.|. Die Tests der Praktika stehen dort nicht.
. The other rules are from the #-# student guide. Check with the secretariat before you pay.|. Les autres règles viennent du guide de l'étudiant #-#. Demande au secrétariat avant de payer.|. Celelalte reguli sunt din ghidul studentului #-#. Întreabă la secretariat înainte să plătești.|. Die anderen Regeln stammen aus dem Studienführer #-#. Frag im Sekretariat nach, bevor du zahlst.
. The practical tests are only in the class file.|. Les tests de TP sont seulement dans le fichier de la promo.|. Testele practice sunt doar în fișierul seriei.|. Die praktischen Tests stehen nur in der Datei des Jahrgangs.
. You get credits when you pass an exam.|. Tu gagnes des crédits quand tu réussis un examen.|. Primești credite când treci un examen.|. Credits bekommst du, wenn du eine Prüfung bestehst.
. Your group and choices are saved for all your devices.|. Ton groupe et tes choix sont enregistrés pour tous tes appareils.|. Grupa și alegerile tale sunt salvate pentru toate dispozitivele tale.|. Deine Gruppe und deine Auswahl sind für alle deine Geräte gespeichert.
‹ Before|‹ Avant|‹ Înainte|‹ Zurück
({})|({})|({})|({})
(change)|(changer)|(schimbă)|(ändern)
(course professor, the practical may be led by someone else)|(professeur du cours, le TP peut être fait par quelqu'un d'autre)|(profesorul de curs, lucrarea poate fi ținută de altcineva)|(Kursleitung, das Praktikum kann jemand anderes halten)
(from last year's list)|(d'après la liste de l'an dernier)|(din lista de anul trecut)|(aus der Liste vom letzten Jahr)
{} ({}) and {} ({}) have no hour in the class file.|{} ({}) et {} ({}) n'ont pas d'heure dans le fichier de la promo.|{} ({}) și {} ({}) nu au oră în fișierul seriei.|{} ({}) und {} ({}) haben in der Datei des Jahrgangs keine Uhrzeit.
~{} ({}) and {} ({})|{} ({}) et {} ({})|{} ({}) și {} ({})|{} ({}) und {} ({})
{} (date passed)|{} (date passée)|{} (dată trecută)|{} (vorbei)
{} added on {}.|{} ajouté le {}.|{} adăugat pe {}.|{} am {} hinzugefügt.
{} and {} have no dates yet. They will show here when your group leader adds them.|{} et {} n'ont pas encore de dates. Elles apparaîtront ici quand ton responsable de groupe les ajoutera.|{} și {} nu au încă date. Apar aici când le adaugă șeful de grupă.|{} und {} haben noch keine Termine. Sie stehen hier, sobald deine Gruppenleitung sie einträgt.
{} and {} only say {}.|{} et {} indiquent seulement {}.|{} și {} spun doar {}.|{} und {} sagen nur {}.
~{} and {}|{} et {}|{} și {}|{} und {}
{} and optional subjects do not count.|{} et les matières facultatives ne comptent pas.|{} și materiile opționale nu se pun.|{} und freiwillige Fächer zählen nicht.
{} costs|La {} coûte|{} costă|Das {} kostet
{} exam: {}|Examen {} : {}|Examen {}: {}|Prüfung {}: {}
{} exam|Examen {}|Examen {}|Prüfung {}
{} is at the same time.|{} est à la même heure.|{} este la aceeași oră.|{} ist zur gleichen Zeit.
{} is read from the drawing. The file gives no exact hour.|{} est lu sur le dessin. Le fichier ne donne pas d'heure exacte.|{} e citit din desen. Fișierul nu dă ora exactă.|{} ist aus der Zeichnung abgelesen. Die Datei nennt keine genaue Uhrzeit.
{} lectures removed from your schedule.|Cours de {} retirés de ton emploi du temps.|Cursurile de {} au fost scoase din orarul tău.|Vorlesungen {} aus deinem Stundenplan entfernt.
{} practicals: # missed, at the limit|TP de {} : # absences, à la limite|Lucrări la {}: # absențe, la limită|Praktika {}: # verpasst, am Limit
{} practicals: # missed, can miss # more.|TP de {} : # absences, encore # possibles.|Lucrări la {}: # absențe, mai poate lipsi la #.|Praktika {}: # verpasst, noch # möglich.
{} practicals: # missed, cannot miss any more.|TP de {} : # absences, plus aucune possible.|Lucrări la {}: # absențe, nu mai poate lipsi.|Praktika {}: # verpasst, keine mehr möglich.
{} practicals: # missed, over the #% limit.|TP de {} : # absences, au-delà de la limite de # %.|Lucrări la {}: # absențe, peste limita de #%.|Praktika {}: # verpasst, über dem Limit von # %.
{} practicals: # missed, over the limit|TP de {} : # absences, au-delà de la limite|Lucrări la {}: # absențe, peste limită|Praktika {}: # verpasst, über dem Limit
{} removed from your schedule.|{} retiré de ton emploi du temps.|{} scos din orarul tău.|{} aus deinem Stundenplan entfernt.
~{} to {}|{} à {}|{} - {}|{} bis {}
{}, {} and {} have the same lab at the same hour, so they may take turns.|{}, {} et {} ont le même TP à la même heure, ils viennent peut-être à tour de rôle.|{}, {} și {} au aceeași lucrare la aceeași oră, deci poate vin pe rând.|{}, {} und {} haben dasselbe Praktikum zur selben Zeit, vielleicht wechseln sie sich ab.
{}, {} and {} only say {}.|{}, {} et {} indiquent seulement {}.|{}, {} și {} spun doar {}.|{}, {} und {} sagen nur {}.
{}, {}: {} is at the same time.|{}, {} : {} est à la même heure.|{}, {}: {} este la aceeași oră.|{}, {}: {} ist zur gleichen Zeit.
{}, {}: the class file says {}, but the faculty says {}. Ask your group leader before you go.|{}, {} : le fichier de la promo dit {}, mais la faculté dit {}. Demande au responsable de groupe avant d'y aller.|{}, {}: fișierul seriei zice {}, dar facultatea zice {}. Întreabă șeful de grupă înainte să mergi.|{}, {}: In der Datei des Jahrgangs steht {}, die Fakultät sagt aber {}. Frag deine Gruppenleitung, bevor du losgehst.
{}, {}: the time is not known yet.|{}, {} : l'heure n'est pas encore connue.|{}, {}: ora nu se știe încă.|{}, {}: Die Uhrzeit ist noch nicht bekannt.
{}, {}: you also have {} at that time. Ask your group leader.|{}, {} : tu as aussi {} à cette heure. Demande au responsable de groupe.|{}, {}: ai și {} la ora aceea. Întreabă șeful de grupă.|{}, {}: Du hast um diese Zeit auch {}. Frag deine Gruppenleitung.
{}, every # weeks|{}, toutes les # semaines|{}, la # săptămâni|{}, alle # Wochen
{}, every week|{}, chaque semaine|{}, în fiecare săptămână|{}, jede Woche
{}, inside the Central Military Hospital|{}, dans l'enceinte du Central Military Hospital|{}, în incinta Central Military Hospital|{}, auf dem Gelände des Central Military Hospital
{}, today.|{}, aujourd'hui.|{}, azi.|{}, heute.
{}, tomorrow.|{}, demain.|{}, mâine.|{}, morgen.
{}, whole class. Tap a class to take attendance.|{}, toute la promo. Touche un cours pour noter les présences.|{}, toată seria. Atinge un curs ca să faci prezența.|{}, ganzer Jahrgang. Tippe auf einen Kurs, um die Anwesenheit einzutragen.
~{}: {}|{} : {}|{}: {}|{}: {}
~{}:|{} :|{}:|{}:
{}. No leader name yet.|{}. Pas encore de nom de responsable.|{}. Încă fără numele șefului.|{}. Noch kein Name der Leitung.
{}. The class file says {}, the faculty timetable says {}.|{}. Le fichier de la promo dit {}, l'emploi du temps de la faculté dit {}.|{}. Fișierul seriei zice {}, orarul facultății zice {}.|{}. In der Datei des Jahrgangs steht {}, im Plan der Fakultät {}.
{}. You can stay at home.|{}. Tu peux rester à la maison.|{}. Poți sta acasă.|{}. Du kannst zu Hause bleiben.
~{=} ({})|{=} ({})|{=} ({})|{=} ({})
~{=} practical|TP {=}|Lucrare practică {=}|Praktikum {=}
# account|# compte|# cont|# Konto
# accounts|# comptes|# conturi|# Konten
# appointment|# rendez-vous|# programare|# Termin
# appointments|# rendez-vous|# programări|# Termine
# at most|# au maximum|cel mult #|höchstens #
# class|# cours|# curs|# Kurs
# classes|# cours|# cursuri|# Kurse
# credits in total by {} to move to {}.|# crédits au total avant le {} pour passer en {}.|# credite în total până pe {} pentru a trece în {}.|# Credits insgesamt bis zum {}, um ins {} zu kommen.
# credits|# crédits|# credite|# Credits
# exam|# examen|# examen|# Prüfung
# exams|# examens|# examene|# Prüfungen
# for {}, # for {}, # for {}, # for {}.|# pour {}, # pour {}, # pour {}, # pour {}.|# pentru {}, # pentru {}, # pentru {}, # pentru {}.|# für {}, # für {}, # für {}, # für {}.
# for {}, # for {}, # for {}.|# pour {}, # pour {}, # pour {}.|# pentru {}, # pentru {}, # pentru {}.|# für {}, # für {}, # für {}.
# for {}, # for {}.|# pour {}, # pour {}.|# pentru {}, # pentru {}.|# für {}, # für {}.
# for {}.|# pour {}.|# pentru {}.|# für {}.
# left to do|# à faire|# de făcut|# zu erledigen
# missed|# absences|# absențe|# verpasst
# multiple choice questions and # open question about the lecture|# QCM et # question ouverte sur le cours|# întrebări grilă și # întrebare deschisă din curs|# Multiple-Choice-Fragen und # offene Frage zur Vorlesung
# of #|# sur #|# din #|# von #
# open questions|# questions ouvertes|# întrebări deschise|# offene Fragen
# presentation and # open question about the lecture|# présentation et # question ouverte sur le cours|# prezentare și # întrebare deschisă din curs|# Vortrag und # offene Frage zur Vorlesung
#-# fee list|liste des frais #-#|lista taxelor #-#|Gebührenliste #-#
© OpenStreetMap contributors, Overture Maps|© OpenStreetMap contributors, Overture Maps|© OpenStreetMap contributors, Overture Maps|© OpenStreetMap contributors, Overture Maps
+ Note|+ Note|+ Notă|+ Notiz
✓ attendance is taken, ✕ no attendance, ? not known yet|✓ présence notée, ✕ présence non notée, ? pas encore connu|✓ se face prezența, ✕ fără prezență, ? nu se știe încă|✓ Anwesenheit wird geprüft, ✕ keine Prüfung, ? noch nicht bekannt
✓ Attendance is taken|✓ Présence notée|✓ Se face prezența|✓ Anwesenheit wird geprüft
✓ Exams|✓ Examens|✓ Examene|✓ Prüfungen
✓ Lectures|✓ Cours|✓ Cursuri|✓ Vorlesungen
✓ Other|✓ Autre|✓ Altele|✓ Sonstiges
✓ Practicals|✓ TP|✓ Lucrări practice|✓ Praktika
✓ Seminars|✓ Séminaires|✓ Seminarii|✓ Seminare
✕ No attendance|✕ Présence non notée|✕ Fără prezență|✕ Keine Anwesenheitsprüfung
A class or appointment|Un cours ou un rendez-vous|Un curs sau o programare|Ein Kurs oder Termin
A leader can change the schedule and take attendance in that class.|Un responsable peut modifier l'emploi du temps et noter les présences de cette promo.|Un șef de grupă poate schimba orarul și face prezența la acea serie.|Eine Leitung kann den Stundenplan ändern und die Anwesenheit dieses Jahrgangs prüfen.
A new school year starts: #-#|Une nouvelle année commence : #-#|Începe un nou an universitar: #-#|Ein neues Studienjahr beginnt: #-#
A note|Une note|O notă|Eine Notiz
Absences by student|Absences par étudiant|Absențe pe student|Fehlzeiten pro Person
Academic year #-#|Année universitaire #-#|Anul universitar #-#|Studienjahr #-#
Account deleted.|Compte supprimé.|Cont șters.|Konto gelöscht.
Accounts (#)|Comptes (#)|Conturi (#)|Konten (#)
Add a class for me|Ajouter un cours pour moi|Adaugă un curs pentru mine|Kurs für mich hinzufügen
Add a class from another year or group. Only you see it.|Ajoute un cours d'une autre année ou d'un autre groupe. Toi seul le vois.|Adaugă un curs din alt an sau din altă grupă. Doar tu îl vezi.|Füge einen Kurs aus einem anderen Jahr oder einer anderen Gruppe hinzu. Nur du siehst ihn.
Add a class or appointment|Ajouter un cours ou un rendez-vous|Adaugă un curs sau o programare|Kurs oder Termin hinzufügen
Add a class|Ajouter un cours|Adaugă un curs|Kurs hinzufügen
Add a day off|Ajouter un jour libre|Adaugă o zi liberă|Freien Tag hinzufügen
Add a note after {}|Ajouter une note après {}|Adaugă o notă după {}|Notiz nach {} hinzufügen
Add a note before the first class|Ajouter une note avant le premier cours|Adaugă o notă înainte de primul curs|Notiz vor dem ersten Kurs hinzufügen
Add a note|Ajouter une note|Adaugă o notă|Notiz hinzufügen
Add a task|Ajouter une tâche|Adaugă o sarcină|Aufgabe hinzufügen
Add all|Tout ajouter|Adaugă tot|Alle hinzufügen
Add an exam|Ajouter un examen|Adaugă un examen|Prüfung hinzufügen
Add it|L'ajouter|Adaugă-l|Hinzufügen
Add my name|Ajouter mon nom|Adaugă numele meu|Meinen Namen hinzufügen
Add names of {}|Ajouter les noms de {}|Adaugă numele din {}|Namen von {} hinzufügen
Add names|Ajouter les noms|Adaugă nume|Namen hinzufügen
Add the names first|Ajoute d'abord les noms|Adaugă întâi numele|Füge zuerst die Namen hinzu
Add to the list|Ajouter à la liste|Adaugă la listă|Zur Liste hinzufügen
Add your name|Ajoute ton nom|Adaugă numele tău|Deinen Namen hinzufügen
Added on {}.|Ajouté le {}.|Adăugat pe {}.|Am {} hinzugefügt.
Address not in the timetable. Ask your group leader.|L'adresse n'est pas dans l'emploi du temps. Demande au responsable de groupe.|Adresa nu e în orar. Întreabă șeful de grupă.|Die Adresse steht nicht im Stundenplan. Frag deine Gruppenleitung.
Admin|Admin|Admin|Admin
After ›|Après ›|După ›|Weiter ›
After each class: take attendance, so nobody drops under #% without knowing.|Après chaque cours : note les présences, pour que personne ne passe sous # % sans le savoir.|După fiecare curs: fă prezența, ca nimeni să nu scadă sub #% fără să știe.|Nach jedem Kurs: Anwesenheit eintragen, damit niemand unbemerkt unter # % fällt.
after you are well.|après ta guérison.|după ce te-ai făcut bine.|nachdem du gesund bist.
All here|Tous là|Toți prezenți|Alle da
Almost done. Open the email we sent you, confirm your address, then sign in.|C'est presque fini. Ouvre l'email reçu, confirme ton adresse, puis connecte-toi.|Aproape gata. Deschide emailul primit, confirmă adresa, apoi intră în cont.|Fast fertig. Öffne die E-Mail von uns, bestätige deine Adresse und melde dich dann an.
Also,|De plus,|În plus,|Außerdem:
Another class|Une autre promo|Altă serie|Ein anderer Jahrgang
Appointment|Rendez-vous|Programare|Termin
Appt|RDV|Progr.|Termin
Are you in {} now?|Es-tu en {} maintenant ?|Ești acum în {}?|Bist du jetzt im {}?
as admin.|comme admin.|ca admin.|als Admin.
Ask about the clash on {}|Demander pour le conflit du {}|Întreabă de suprapunerea din {}|Nach der Überschneidung am {} fragen
Ask about the Medical Informatics practical of {}|Demander pour le TP de Medical Informatics de {}|Întreabă de lucrarea la Medical Informatics a grupei {}|Nach dem Praktikum Medical Informatics von {} fragen
Ask how {} is marked|Demander comment {} est noté|Întreabă cum se notează {}|Fragen, wie {} benotet wird
Ask how people are called for the {} exam|Demander l'ordre de passage à l'examen {}|Întreabă în ce ordine se intră la examenul {}|Fragen, in welcher Reihenfolge man zur Prüfung {} kommt
Ask if the {} practicals are every week|Demander si les TP de {} sont chaque semaine|Întreabă dacă lucrările la {} sunt în fiecare săptămână|Fragen, ob die Praktika {} jede Woche sind
Ask which weeks {} is on|Demander quelles semaines a lieu {}|Întreabă în ce săptămâni se ține {}|Fragen, in welchen Wochen {} stattfindet
Ask which weeks the {} practicals are on|Demander quelles semaines ont lieu les TP de {}|Întreabă în ce săptămâni sunt lucrările la {}|Fragen, in welchen Wochen die Praktika {} stattfinden
Ask your group leader first. Then check the|Demande d'abord au responsable de groupe. Regarde ensuite le|Întreabă întâi șeful de grupă. Apoi verifică|Frag zuerst deine Gruppenleitung. Sieh dann nach im
Ask your group leader first.|Demande d'abord au responsable de groupe.|Întreabă întâi șeful de grupă.|Frag zuerst deine Gruppenleitung.
Ask your group leader if it is on this week.|Demande au responsable de groupe si c'est cette semaine.|Întreabă șeful de grupă dacă se ține săptămâna asta.|Frag deine Gruppenleitung, ob es diese Woche stattfindet.
Ask your group leader.|Demande au responsable de groupe.|Întreabă șeful de grupă.|Frag deine Gruppenleitung.
at {}|à {}|la {}|um {}
At least # credits by {} to move to {}.|Au moins # crédits avant le {} pour passer en {}.|Cel puțin # credite până pe {} pentru a trece în {}.|Mindestens # Credits bis zum {}, um ins {} zu kommen.
at the limit|à la limite|la limită|am Limit
At the limit|À la limite|La limită|Am Limit
Attendance and optional classes|Présence et cours facultatifs|Prezență și cursuri opționale|Anwesenheit und freiwillige Kurse
Attendance by class|Présence par cours|Prezență pe curs|Anwesenheit nach Kurs
Attendance cleared.|Présences effacées.|Prezență ștearsă.|Anwesenheit gelöscht.
Attendance is already taken for this class, so it cannot be moved.|La présence est déjà notée pour ce cours, il ne peut plus être déplacé.|Prezența e deja făcută la acest curs, deci nu mai poate fi mutat.|Für diesen Kurs ist die Anwesenheit schon eingetragen, er kann nicht mehr verschoben werden.
Attendance is taken|Présence notée|Se face prezența|Anwesenheit wird geprüft
Attendance is up to date for the last # days.|Les présences sont à jour pour les # derniers jours.|Prezența e la zi pentru ultimele # zile.|Die Anwesenheit ist für die letzten # Tage aktuell.
Attendance recap|Bilan des présences|Rezumatul prezenței|Übersicht der Anwesenheit
Attendance saved.|Présences enregistrées.|Prezență salvată.|Anwesenheit gespeichert.
Attendance: not known yet|Présence : pas encore connu|Prezența: nu se știe încă|Anwesenheit: noch nicht bekannt
Attendance|Présence|Prezență|Anwesenheit
Average attendance is|La présence moyenne est de|Prezența medie este|Die durchschnittliche Anwesenheit beträgt
average attendance|de présence moyenne|prezență medie|durchschnittliche Anwesenheit
Back to admin|Retour à l'admin|Înapoi la admin|Zurück zum Admin
Back to the week|Retour à la semaine|Înapoi la săptămână|Zurück zur Woche
Baptism of Jesus Christ|Baptême du Christ|Botezul Domnului|Taufe Christi
Be here first:|Sois d'abord ici :|Mergi întâi aici:|Sei zuerst hier:
before the exam.|avant l'examen.|înainte de examen.|vor der Prüfung.
Both exams start at {} on {}. If anyone takes both, ask the secretariat.|Les deux examens commencent à {} le {}. Si quelqu'un passe les deux, demande au secrétariat.|Ambele examene încep la {} pe {}. Dacă cineva le dă pe amândouă, întreabă la secretariat.|Beide Prüfungen beginnen um {} am {}. Wenn jemand beide macht, frag im Sekretariat.
Break between semesters|Pause entre les semestres|Vacanța dintre semestre|Pause zwischen den Semestern
Bring your lab coat|Apporte ta blouse|Adu halatul|Bring deinen Kittel mit
Cancel this day|Annuler ce jour|Anulează în ziua asta|An diesem Tag absagen
Cancel|Annuler|Renunță|Abbrechen
Cancelled for that day.|Annulé pour ce jour.|Anulat în acea zi.|Für diesen Tag abgesagt.
Cancelled. Do not come.|Annulé. Ne viens pas.|Anulat. Nu veni.|Fällt aus. Komm nicht.
cancelled|annulé|anulat|fällt aus
Cancelled|Annulé|Anulat|Fällt aus
cannot miss any more|plus aucune absence possible|nu mai poate lipsi|keine mehr möglich
Careful: {}|Attention : {}|Atenție: {}|Achtung: {}
Change {} exam|Modifier l'examen {}|Schimbă examenul {}|Prüfung {} ändern
Change {}, every week|Modifier {}, chaque semaine|Schimbă {}, în fiecare săptămână|{} ändern, jede Woche
Change {}, only on {}|Modifier {}, seulement le {}|Schimbă {}, doar pe {}|{} ändern, nur am {}
Change {}|Modifier {}|Schimbă {}|{} ändern
Change details|Modifier les détails|Schimbă detaliile|Details ändern
Change every week|Modifier chaque semaine|Schimbă în fiecare săptămână|Jede Woche ändern
Change it|Modifier|Schimbă|Ändern
Change my name|Changer mon nom|Schimbă numele meu|Meinen Namen ändern
Change or cancel a class|Modifier ou annuler un cours|Schimbă sau anulează un curs|Kurs ändern oder absagen
Change or move this day|Modifier ou déplacer ce jour|Schimbă sau mută în ziua asta|Diesen Tag ändern oder verschieben
Change school dates|Modifier les dates de l'année|Schimbă datele anului|Termine des Jahres ändern
Change the note|Modifier la note|Schimbă nota|Notiz ändern
Change|Modifier|Schimbă|Ändern
Changed back.|Remis comme avant.|Refăcut ca înainte.|Zurückgesetzt.
Changed by your group leader|Modifié par le responsable de groupe|Schimbat de șeful de grupă|Von der Gruppenleitung geändert
Changed every week.|Modifié chaque semaine.|Schimbat în fiecare săptămână.|Jede Woche geändert.
Changed.|Modifié.|Schimbat.|Geändert.
Changed|Modifié|Schimbat|Geändert
Check for the semester # timetable|Chercher l'emploi du temps du semestre #|Caută orarul semestrului #|Nach dem Stundenplan für Semester # sehen
Check the clinical practice of {}|Vérifier le stage de {}|Verifică stagiul grupei {}|Klinisches Praktikum von {} prüfen
Check the clinical practice schedule|Vérifier le planning des stages|Verifică programul stagiilor|Plan der klinischen Praktika prüfen
Check the hours of the {} lecture|Vérifier les heures du cours de {}|Verifică orele cursului de {}|Zeiten der Vorlesung {} prüfen
Check the weeks of {}|Vérifier les semaines de {}|Verifică săptămânile la {}|Wochen von {} prüfen
Check your connection and try again.|Vérifie ta connexion et réessaie.|Verifică internetul și încearcă din nou.|Prüf deine Verbindung und versuch es noch einmal.
Children's Day|Journée des enfants|Ziua Copilului|Kindertag
Choose a first date in a week with classes.|Choisis une première date dans une semaine de cours.|Alege o primă dată într-o săptămână cu cursuri.|Wähle einen ersten Termin in einer Woche mit Kursen.
Choose a side and share your point of view. Topic: Beginning of life|Choisis un camp et donne ton avis. Sujet : le début de la vie|Alege o tabără și spune-ți părerea. Tema: începutul vieții|Wähle eine Seite und sag deine Meinung. Thema: Beginn des Lebens
Choose my classes (some are hidden)|Choisir mes cours (certains sont cachés)|Alege cursurile mele (unele sunt ascunse)|Meine Kurse wählen (einige sind ausgeblendet)
Choose my classes|Choisir mes cours|Alege cursurile mele|Meine Kurse wählen
Christmas|Noël|Crăciun|Weihnachten
Class changes could not be loaded. The timetable below may be out of date.|Les changements n'ont pas pu être chargés. L'emploi du temps ci-dessous n'est peut-être pas à jour.|Schimbările nu s-au putut încărca. Orarul de mai jos poate fi vechi.|Änderungen konnten nicht geladen werden. Der Stundenplan unten ist vielleicht veraltet.
Class changes could not be loaded. Try again.|Les changements n'ont pas pu être chargés. Réessaie.|Schimbările nu s-au putut încărca. Încearcă din nou.|Änderungen konnten nicht geladen werden. Versuch es noch einmal.
class left this week|cours restant cette semaine|curs rămas săptămâna asta|Kurs noch diese Woche
class of the last # days still needs attendance.|cours des # derniers jours attend les présences.|curs din ultimele # zile are nevoie de prezență.|Kurs der letzten # Tage braucht noch Anwesenheit.
Class schedule|Emploi du temps|Orar|Stundenplan
Classes end on {}. Average attendance is|Les cours finissent le {}. La présence moyenne est de|Cursurile se termină pe {}. Prezența medie este|Die Kurse enden am {}. Die durchschnittliche Anwesenheit beträgt
Classes end on {}. No attendance was taken in this semester.|Les cours finissent le {}. Aucune présence notée ce semestre.|Cursurile se termină pe {}. Nu s-a făcut prezența în acest semestru.|Die Kurse enden am {}. In diesem Semester wurde keine Anwesenheit eingetragen.
classes left this week|cours restants cette semaine|cursuri rămase săptămâna asta|Kurse noch diese Woche
classes of the last # days still need attendance.|cours des # derniers jours attendent les présences.|cursuri din ultimele # zile au nevoie de prezență.|Kurse der letzten # Tage brauchen noch Anwesenheit.
Classes restart on {}. Send the new file to Claude or add the classes here.|Les cours reprennent le {}. Envoie le nouveau fichier à Claude ou ajoute les cours ici.|Cursurile reîncep pe {}. Trimite fișierul nou lui Claude sau adaugă cursurile aici.|Die Kurse beginnen wieder am {}. Schick Claude die neue Datei oder trag die Kurse hier ein.
classes with attendance taken|cours avec présence notée|cursuri cu prezență făcută|Kurse mit Anwesenheit
Classes you repeat|Cours que tu refais|Cursuri pe care le repeți|Kurse, die du wiederholst
classes|cours|cursuri|Kurse
Classes|Cours|Cursuri|Kurse
Clear this attendance|Effacer ces présences|Șterge această prezență|Diese Anwesenheit löschen
Close the menu|Fermer le menu|Închide meniul|Menü schließen
Close|Fermer|Închide|Schließen
Collect the names of people with missed labs|Noter les noms de ceux qui ont manqué des TP|Strânge numele celor cu lucrări lipsă|Namen der Leute mit verpassten Praktika sammeln
Colors|Couleurs|Culori|Farben
Confirm where the {} exam is|Confirmer le lieu de l'examen {}|Confirmă unde e examenul {}|Ort der Prüfung {} bestätigen
Confirmed, remove the warning|Confirmé, enlever l'avertissement|Confirmat, scoate avertizarea|Bestätigt, Warnung entfernen
Continue with Google|Continuer avec Google|Continuă cu Google|Weiter mit Google
Copy message|Copier le message|Copiază mesajul|Nachricht kopieren
Copy the recap|Copier le bilan|Copiază rezumatul|Übersicht kopieren
Course|Matière|Materie|Fach
Credits you need:|Crédits nécessaires :|Credite necesare:|Nötige Credits:
Dark mode|Mode sombre|Mod întunecat|Dunkler Modus
Dashboard|Tableau de bord|Panou|Übersicht
Date|Date|Data|Datum
day until {}|jour avant {}|zi până la {}|Tag bis {}
Day|Jour|Ziua|Tag
Days off|Jours libres|Zile libere|Freie Tage
days until {}|jours avant {}|zile până la {}|Tage bis {}
Delete it|Supprimer|Șterge|Löschen
Delete this account?|Supprimer ce compte ?|Ștergi acest cont?|Dieses Konto löschen?
Delete this account|Supprimer ce compte|Șterge acest cont|Dieses Konto löschen
Delete|Supprimer|Șterge|Löschen
Deleted from your schedule.|Supprimé de ton emploi du temps.|Șters din orarul tău.|Aus deinem Stundenplan gelöscht.
Deleted.|Supprimé.|Șters.|Gelöscht.
Dentistry|Médecine dentaire|Medicină dentară|Zahnmedizin
Details|Détails|Detalii|Details
Did you finish {}?|As-tu terminé la {} ?|Ai terminat {}?|Hast du {} abgeschlossen?
Do not move|Ne pas déplacer|Nu muta|Nicht verschieben
Done|Terminé|Gata|Fertig
Download the attendance list before|Télécharge la liste de présence avant le|Descarcă lista de prezență înainte de|Lade die Anwesenheitsliste herunter vor dem
Download the attendance list|Télécharger la liste de présence|Descarcă lista de prezență|Anwesenheitsliste herunterladen
Download the list|Télécharger la liste|Descarcă lista|Liste herunterladen
Drag a class to move it. Click it to change it. Click a day or an empty place to add a note.|Fais glisser un cours pour le déplacer. Clique dessus pour le modifier. Clique sur un jour ou une case vide pour ajouter une note.|Trage un curs ca să-l muți. Apasă pe el ca să-l schimbi. Apasă pe o zi sau pe un loc gol ca să adaugi o notă.|Zieh einen Kurs, um ihn zu verschieben. Klick darauf, um ihn zu ändern. Klick auf einen Tag oder ein leeres Feld für eine Notiz.
Each evening: send tomorrow's message to the class.|Chaque soir : envoie le message du lendemain à la promo.|În fiecare seară: trimite seriei mesajul pentru mâine.|Jeden Abend: Schick dem Jahrgang die Nachricht für morgen.
Edit names|Modifier les noms|Schimbă numele|Namen bearbeiten
Email the receipt to|Envoie le reçu à|Trimite chitanța la|Schick die Quittung an
Email|Email|Email|E-Mail
Ends at {}|Fin à {}|Se termină la {}|Ende um {}
Ends|Fin|Se termină|Ende
English|Français|Română|Deutsch
Every # weeks, from the other week|Toutes les # semaines, à partir de l'autre semaine|La # săptămâni, din cealaltă săptămână|Alle # Wochen, ab der anderen Woche
Every # weeks: {}|Toutes les # semaines : {}|La # săptămâni: {}|Alle # Wochen: {}
Every # weeks.|Toutes les # semaines.|La # săptămâni.|Alle # Wochen.
Every # weeks|Toutes les # semaines|La # săptămâni|Alle # Wochen
Every class, every leader dashboard and all accounts.|Toutes les promos, tous les tableaux de bord et tous les comptes.|Toate seriile, toate panourile și toate conturile.|Alle Jahrgänge, alle Übersichten der Leitungen und alle Konten.
Every evening, your phone tells you what you have the next day.|Chaque soir, ton téléphone te dit ce que tu as le lendemain.|În fiecare seară, telefonul îți spune ce ai a doua zi.|Jeden Abend sagt dir dein Handy, was du am nächsten Tag hast.
Every week, from this week on|Chaque semaine, à partir de cette semaine|În fiecare săptămână, începând de acum|Jede Woche, ab dieser Woche
Every week|Chaque semaine|În fiecare săptămână|Jede Woche
Everyone is here until you tap a name.|Tout le monde est présent tant que tu ne touches pas un nom.|Toți sunt prezenți până atingi un nume.|Alle sind da, bis du auf einen Namen tippst.
Everyone|Tout le monde|Toată lumea|Alle
Everything is done.|Tout est fait.|Totul e gata.|Alles erledigt.
Exam {}|Examen {}|Examen {}|Prüfung {}
exam planned|examen prévu|examen programat|Prüfung geplant
Exam session, no classes.|Session d'examens, pas de cours.|Sesiune, fără cursuri.|Prüfungszeit, keine Kurse.
Exam session, no classes|Session d'examens, pas de cours|Sesiune, fără cursuri|Prüfungszeit, keine Kurse
exam session|session d'examens|sesiune|Prüfungszeit
Exam session|Session d'examens|Sesiune|Prüfungszeit
Exam time?|Examen, heure ?|Examen, ora?|Prüfung, Zeit?
exam to come|examen à venir|examen viitor|kommende Prüfung
exam|examen|examen|Prüfung
Exam|Examen|Examen|Prüfung
exams planned|examens prévus|examene programate|Prüfungen geplant
exams to come|examens à venir|examene viitoare|kommende Prüfungen
Exams|Examens|Examene|Prüfungen
Faculty of Medicine: IOR1 and IOR2, Palade hall, anatomy lab, and the secretariat.|Faculté de médecine : IOR1 et IOR2, salle Palade, labo d'anatomie et secrétariat.|Facultatea de Medicină: IOR1 și IOR2, sala Palade, laboratorul de anatomie și secretariatul.|Medizinische Fakultät: IOR1 und IOR2, Palade-Saal, Anatomielabor und Sekretariat.
faculty page|page de la faculté|pagina facultății|Seite der Fakultät
Faculty secretariat|Secrétariat de la faculté|Secretariatul facultății|Sekretariat der Fakultät
Final thesis:|Mémoire final :|Lucrarea de licență:|Abschlussarbeit:
Find a name|Chercher un nom|Caută un nume|Namen suchen
Find an account|Chercher un compte|Caută un cont|Konto suchen
Find an email, a year or a group|Chercher un email, une année ou un groupe|Caută un email, un an sau o grupă|E-Mail, Jahr oder Gruppe suchen
Find out where the {} Institute lab is|Trouver où est le labo de l'institut {}|Află unde e laboratorul Institutului {}|Herausfinden, wo das Labor des Instituts {} ist
Find out where the {} practice is|Trouver où a lieu le stage de {}|Află unde e stagiul de {}|Herausfinden, wo das Praktikum {} ist
Find out which Medlife hospital {} uses|Trouver quel hôpital Medlife est utilisé pour {}|Află ce spital Medlife e folosit la {}|Herausfinden, welches Medlife-Krankenhaus {} nutzt
Find out which Nord hospital {} goes to|Trouver dans quel hôpital Nord va {}|Află la ce spital Nord merge {}|Herausfinden, in welches Nord-Krankenhaus {} geht
Find out who takes both {} and {}|Trouver qui passe à la fois {} et {}|Află cine dă și {}, și {}|Herausfinden, wer sowohl {} als auch {} macht
Finished!|C'est fini !|Gata!|Fertig!
First date|Première date|Prima dată|Erster Termin
First instalment ({} if you were admitted in the first session)|Première tranche (le {} si tu as été admis à la première session)|Prima rată ({} dacă ai fost admis în prima sesiune)|Erste Rate ({}, wenn du in der ersten Runde zugelassen wurdest)
First instalment|Première tranche|Prima rată|Erste Rate
First:|D'abord :|Întâi:|Zuerst:
first|première|prima|erste
For an exam from another year, it costs # lei. Without the receipt, you cannot take the exam.|Pour un examen d'une autre année, cela coûte # lei. Sans le reçu, tu ne peux pas passer l'examen.|Pentru un examen din alt an, costă # lei. Fără chitanță nu poți da examenul.|Für eine Prüfung aus einem anderen Jahr kostet es # Lei. Ohne Quittung darfst du die Prüfung nicht machen.
For the whole class|Pour toute la promo|Pentru toată seria|Für den ganzen Jahrgang
for the year if you are from the EU, and|par an si tu viens de l'UE, et|pe an dacă ești din UE și|im Jahr, wenn du aus der EU kommst, und
For|Pour|Pentru|Für
Forgot your password? Ask your group leader to reset it.|Mot de passe oublié ? Demande au responsable de groupe de le réinitialiser.|Ai uitat parola? Roagă șeful de grupă să o reseteze.|Passwort vergessen? Bitte deine Gruppenleitung, es zurückzusetzen.
Fourth instalment|Quatrième tranche|A patra rată|Vierte Rate
fourth|quatrième|a patra|vierte
Free day|Jour libre|Zi liberă|Freier Tag
Fri|Ven|Vin|Fr
Friday|Vendredi|Vineri|Freitag
From (empty: whole day)|De (vide : toute la journée)|De la (gol: toată ziua)|Von (leer: ganzer Tag)
From {}|De {}|De la {}|Von {}
from {}|dès {}|de la {}|ab {}
From # class with attendance this semester. Students need #% of the practicals. The limit is counted from the timetable.|Sur # cours avec présence notée ce semestre. Il faut # % des TP. La limite est calculée d'après l'emploi du temps.|Din # curs cu prezență în acest semestru. E nevoie de #% din lucrări. Limita se calculează din orar.|Aus # Kurs mit Anwesenheit in diesem Semester. Nötig sind # % der Praktika. Das Limit wird aus dem Stundenplan berechnet.
From # class with attendance this semester.|Sur # cours avec présence notée ce semestre.|Din # curs cu prezență în acest semestru.|Aus # Kurs mit Anwesenheit in diesem Semester.
From # classes with attendance this semester. Students need #% of the practicals. The limit is counted from the timetable.|Sur # cours avec présence notée ce semestre. Il faut # % des TP. La limite est calculée d'après l'emploi du temps.|Din # cursuri cu prezență în acest semestru. E nevoie de #% din lucrări. Limita se calculează din orar.|Aus # Kursen mit Anwesenheit in diesem Semester. Nötig sind # % der Praktika. Das Limit wird aus dem Stundenplan berechnet.
From # classes with attendance this semester.|Sur # cours avec présence notée ce semestre.|Din # cursuri cu prezență în acest semestru.|Aus # Kursen mit Anwesenheit in diesem Semester.
from home|de chez toi|de acasă|von zu Hause
from the last # days still need attendance.|des # derniers jours attendent les présences.|din ultimele # zile au nevoie de prezență.|der letzten # Tage brauchen noch Anwesenheit.
from the last # days still needs attendance.|des # derniers jours attend les présences.|din ultimele # zile are nevoie de prezență.|der letzten # Tage braucht noch Anwesenheit.
From your group leader:|De ton responsable de groupe :|De la șeful de grupă:|Von deiner Gruppenleitung:
G2 hall and amphitheatre, inside the children's hospital.|Salle G2 et amphithéâtre, dans l'hôpital pour enfants.|Sala G2 și amfiteatrul, în spitalul de copii.|Saal G2 und Hörsaal, im Kinderkrankenhaus.
Get a medical certificate from the doctor.|Demande un certificat médical au médecin.|Ia o adeverință medicală de la medic.|Hol dir ein ärztliches Attest.
Get the hall at {}|Trouver la salle à {}|Află sala de la {}|Raum in {} besorgen
Get the hall for {}|Trouver la salle de {}|Află sala pentru {}|Raum für {} besorgen
Get the missing addresses|Trouver les adresses manquantes|Află adresele lipsă|Fehlende Adressen besorgen
Get the missing hours for two practical tests|Trouver les heures manquantes de deux tests de TP|Află orele lipsă pentru două teste practice|Fehlende Uhrzeiten für zwei praktische Tests besorgen
Get the rooms for the practical tests|Trouver les salles des tests de TP|Află sălile pentru testele practice|Räume für die praktischen Tests besorgen
Get this year's clinical practice schedule|Obtenir le planning des stages de cette année|Obține programul stagiilor de anul acesta|Plan der klinischen Praktika für dieses Jahr besorgen
Give it to the secretariat with a written request,|Donne-le au secrétariat avec une demande écrite,|Du-o la secretariat cu o cerere scrisă,|Gib es mit einem schriftlichen Antrag im Sekretariat ab,
Google sign-in did not work. Try again.|La connexion Google n'a pas marché. Réessaie.|Conectarea cu Google nu a mers. Încearcă din nou.|Die Anmeldung mit Google hat nicht geklappt. Versuch es noch einmal.
group {}|groupe {}|grupa {}|Gruppe {}
Group {}|Groupe {}|Grupa {}|Gruppe {}
Group leader. Changes are for {}|Responsable de groupe. Les changements sont pour {}|Șef de grupă. Schimbările sunt pentru {}|Gruppenleitung. Änderungen gelten für {}
Group leader. Changes are for the whole class|Responsable de groupe. Les changements sont pour toute la promo|Șef de grupă. Schimbările sunt pentru toată seria|Gruppenleitung. Änderungen gelten für den ganzen Jahrgang
Group leader|Responsable de groupe|Șef de grupă|Gruppenleitung
Group shown|Groupe affiché|Grupa afișată|Angezeigte Gruppe
Group|Groupe|Grupa|Gruppe
Groups|Groupes|Grupe|Gruppen
Halls M111 (floor 1) and M207 (floor 2). Media hall is on floor 3.|Salles M111 (1er étage) et M207 (2e étage). La Media hall est au 3e étage.|Sălile M111 (etajul 1) și M207 (etajul 2). Media hall e la etajul 3.|Räume M111 (1. Stock) und M207 (2. Stock). Die Media hall ist im 3. Stock.
Health Promotion is at the same time.|Health Promotion est à la même heure.|Health Promotion este la aceeași oră.|Health Promotion ist zur gleichen Zeit.
Hello, {=}|Bonjour, {=}|Salut, {=}|Hallo, {=}
Help|Aide|Ajutor|Hilfe
Hold a class to move it. Tap it to change it. Tap a day or an empty place to add a note.|Garde le doigt sur un cours pour le déplacer. Touche-le pour le modifier. Touche un jour ou une case vide pour ajouter une note.|Ține apăsat pe un curs ca să-l muți. Atinge-l ca să-l schimbi. Atinge o zi sau un loc gol ca să adaugi o notă.|Halte einen Kurs gedrückt, um ihn zu verschieben. Tippe darauf, um ihn zu ändern. Tippe auf einen Tag oder ein leeres Feld für eine Notiz.
Holidays and days off|Fêtes et jours libres|Sărbători și zile libere|Feiertage und freie Tage
How do I get into {}?|Comment passer en {} ?|Cum trec în {}?|Wie komme ich ins {}?
How often is {}?|Quand a lieu {} ?|Cât de des este {}?|Wie oft ist {}?
How often|Fréquence|Cât de des|Wie oft
How to show the exams|Affichage des examens|Cum se văd examenele|Ansicht der Prüfungen
How to show the week|Affichage de la semaine|Cum se vede săptămâna|Ansicht der Woche
I am ill. What do I do?|Je suis malade. Que faire ?|Sunt bolnav. Ce fac?|Ich bin krank. Was mache ich?
I am repeating {}|Je refais la {}|Repet {}|Ich wiederhole {}
I am still in {}|Je suis encore en {}|Sunt tot în {}|Ich bin noch im {}
I am the group leader|Je suis responsable de groupe|Sunt șef de grupă|Ich bin die Gruppenleitung
I don't need all the classes|Je n'ai pas besoin de tous les cours|Nu am nevoie de toate cursurile|Ich brauche nicht alle Kurse
I don't need these classes|Je n'ai pas besoin de ces cours|Nu am nevoie de aceste cursuri|Ich brauche diese Kurse nicht
I don't need these exams|Je n'ai pas besoin de ces examens|Nu am nevoie de aceste examene|Ich brauche diese Prüfungen nicht
I don't need these lectures|Je n'ai pas besoin de ces cours|Nu am nevoie de aceste cursuri|Ich brauche diese Vorlesungen nicht
I don't need these other|Je n'ai pas besoin de cela|Nu am nevoie de acestea|Ich brauche das nicht
I don't need these practicals|Je n'ai pas besoin de ces TP|Nu am nevoie de aceste lucrări|Ich brauche diese Praktika nicht
I don't need these seminars|Je n'ai pas besoin de ces séminaires|Nu am nevoie de aceste seminarii|Ich brauche diese Seminare nicht
I don't need this|Je n'en ai pas besoin|Nu am nevoie de asta|Ich brauche das nicht
I failed an exam. What now?|J'ai raté un examen. Et maintenant ?|Am picat un examen. Ce fac acum?|Ich bin durch eine Prüfung gefallen. Was nun?
I have an account|J'ai un compte|Am cont|Ich habe ein Konto
I missed a practical. Is it bad?|J'ai manqué un TP. C'est grave ?|Am lipsit la o lucrare. E grav?|Ich habe ein Praktikum verpasst. Ist das schlimm?
I passed, but I want a better mark|J'ai réussi, mais je veux une meilleure note|Am trecut, dar vreau o notă mai mare|Ich habe bestanden, will aber eine bessere Note
If it repeats, last date (empty: until the semester ends)|Si ça se répète, dernière date (vide : jusqu'à la fin du semestre)|Dacă se repetă, ultima dată (gol: până la sfârșitul semestrului)|Bei Wiederholung: letzter Termin (leer: bis Semesterende)
If someone was ill: remind them that the medical certificate is due within # working days.|Si quelqu'un était malade : rappelle que le certificat médical est à donner dans les # jours ouvrables.|Dacă cineva a fost bolnav: amintește-i că adeverința medicală se duce în # zile lucrătoare.|Wenn jemand krank war: Erinnere daran, dass das Attest innerhalb von # Werktagen abzugeben ist.
If you already passed a subject, take its lectures, practicals or exams out of your own schedule. You can put them back any time.|Si tu as déjà validé une matière, retire ses cours, TP ou examens de ton emploi du temps. Tu peux les remettre quand tu veux.|Dacă ai trecut deja o materie, scoate cursurile, lucrările sau examenele ei din orarul tău. Le poți pune la loc oricând.|Wenn du ein Fach schon bestanden hast, nimm seine Vorlesungen, Praktika oder Prüfungen aus deinem Stundenplan. Du kannst sie jederzeit zurückholen.
if you are not.|sinon.|dacă nu ești.|wenn nicht.
If you are taking this exam again, come at {}.|Si tu repasses cet examen, viens à {}.|Dacă dai din nou acest examen, vino la {}.|Wenn du diese Prüfung wiederholst, komm um {}.
If you pay late, you pay a little more every day. If you have not paid what is due, you cannot take the exams.|Si tu paies en retard, tu paies un peu plus chaque jour. Si tu n'as pas payé ce qui est dû, tu ne peux pas passer les examens.|Dacă plătești cu întârziere, plătești puțin mai mult în fiecare zi. Dacă nu ai plătit la zi, nu poți da examenele.|Wenn du zu spät zahlst, wird es jeden Tag etwas mehr. Wenn du Fälliges nicht bezahlt hast, darfst du keine Prüfungen machen.
If you repeat a class from another year, you can add it there too. Only you see it.|Si tu refais un cours d'une autre année, tu peux aussi l'ajouter là. Toi seul le vois.|Dacă repeți un curs din alt an, îl poți adăuga tot acolo. Doar tu îl vezi.|Wenn du einen Kurs aus einem anderen Jahr wiederholst, kannst du ihn dort auch hinzufügen. Nur du siehst ihn.
If your group leader changes a class, do this again.|Si ton responsable de groupe change un cours, recommence.|Dacă șeful de grupă schimbă un curs, fă asta din nou.|Wenn deine Gruppenleitung einen Kurs ändert, mach das noch einmal.
Imaging Center Pallady and Provita Nord Hospital have no address in the file.|Imaging Center Pallady et Provita Nord Hospital n'ont pas d'adresse dans le fichier.|Imaging Center Pallady și Provita Nord Hospital nu au adresă în fișier.|Imaging Center Pallady und Provita Nord Hospital haben in der Datei keine Adresse.
Important dates|Dates importantes|Date importante|Wichtige Termine
in # days.|dans # jours.|în # zile.|in # Tagen.
in # days|dans # jours|în # zile|in # Tagen
in a semester.|par semestre.|pe semestru.|pro Semester.
In an exam session there are no classes.|Pendant une session d'examens, il n'y a pas de cours.|În sesiune nu sunt cursuri.|In der Prüfungszeit gibt es keine Kurse.
in total by|au total avant le|în total până pe|insgesamt bis zum
International Labour Day|Fête du Travail|Ziua Muncii|Tag der Arbeit
is a big exam in the exam session.|est un grand examen pendant la session.|este un examen mare, în sesiune.|ist eine große Prüfung in der Prüfungszeit.
is a smaller exam near the end of classes, for example {}.|est un examen plus petit vers la fin des cours, par exemple {}.|este un examen mai mic, spre sfârșitul cursurilor, de exemplu {}.|ist eine kleinere Prüfung gegen Ende der Kurse, zum Beispiel {}.
Is attendance taken in this class?|La présence est-elle notée à ce cours ?|Se face prezența la acest curs?|Wird in diesem Kurs die Anwesenheit geprüft?
Is attendance taken, and is the class optional? Students see both on each class. It counts for every week.|La présence est-elle notée, et le cours est-il facultatif ? Les étudiants voient les deux sur chaque cours. Cela vaut pour chaque semaine.|Se face prezența și este cursul opțional? Studenții văd ambele la fiecare curs. E valabil în fiecare săptămână.|Wird die Anwesenheit geprüft, und ist der Kurs freiwillig? Alle sehen beides bei jedem Kurs. Es gilt für jede Woche.
Is attendance taken?|La présence est-elle notée ?|Se face prezența?|Wird die Anwesenheit geprüft?
Is it optional?|Est-ce facultatif ?|Este opțional?|Ist es freiwillig?
Is this class optional?|Ce cours est-il facultatif ?|Este acest curs opțional?|Ist dieser Kurs freiwillig?
It could not be copied here.|La copie n'a pas marché ici.|Nu s-a putut copia aici.|Hier konnte nicht kopiert werden.
It counts from the week of {}. Earlier weeks stay as they were.|Cela compte à partir de la semaine du {}. Les semaines d'avant ne changent pas.|Se aplică din săptămâna {}. Săptămânile dinainte rămân la fel.|Es gilt ab der Woche vom {}. Frühere Wochen bleiben, wie sie waren.
It is due on {}. After that, a penalty of #% is added for each day.|À payer avant le {}. Ensuite, une pénalité de # % s'ajoute chaque jour.|Termenul este {}. După aceea se adaugă o penalizare de #% pe zi.|Fällig am {}. Danach kommt jeden Tag ein Zuschlag von # % dazu.
It is due on {}. All four must be paid to sit the summer exams.|À payer avant le {}. Les quatre doivent être payées pour passer les examens d'été.|Termenul este {}. Toate patru trebuie plătite pentru examenele de vară.|Fällig am {}. Für die Sommerprüfungen müssen alle vier bezahlt sein.
It is optional and is not in the winter exam list.|C'est facultatif et absent de la liste des examens d'hiver.|Este opțional și nu apare în lista examenelor de iarnă.|Es ist freiwillig und steht nicht in der Liste der Winterprüfungen.
It is saved on this device. Sign in if you want it on your other devices too.|C'est enregistré sur cet appareil. Connecte-toi pour l'avoir aussi sur tes autres appareils.|E salvat pe acest dispozitiv. Intră în cont dacă îl vrei și pe celelalte.|Es ist auf diesem Gerät gespeichert. Melde dich an, wenn du es auch auf anderen Geräten willst.
It runs {} on {}, so people may be able to come in turns.|Il a lieu de {} le {}, donc on peut peut-être venir à tour de rôle.|Este {} pe {}, deci poate se vine pe rând.|Sie geht {} am {}, vielleicht kann man nacheinander kommen.
Laboratory test|Test de laboratoire|Test de laborator|Labortest
Language|Langue|Limba|Sprache
Last date (empty: until the semester ends)|Dernière date (vide : jusqu'à la fin du semestre)|Ultima dată (gol: până la sfârșitul semestrului)|Letzter Termin (leer: bis Semesterende)
last sign-in {}|dernière connexion {}|ultima conectare {}|zuletzt angemeldet {}
Last week|Semaine dernière|Săptămâna trecută|Letzte Woche
Late certificates are not accepted.|Les certificats en retard ne sont pas acceptés.|Adeverințele întârziate nu se acceptă.|Verspätete Atteste werden nicht angenommen.
Latest|Dernière|Ultima|Neueste
Leader dashboard of {}|Tableau de bord de {}|Panoul pentru {}|Übersicht von {}
Leader dashboard|Tableau de bord du responsable|Panoul șefului de grupă|Übersicht der Leitung
Leader of {}|Responsable de {}|Șef de grupă la {}|Leitung von {}
Leader of|Responsable de|Șef de grupă la|Leitung von
Leader: {=}|Responsable : {=}|Șef de grupă: {=}|Leitung: {=}
Leader|Responsable|Șef de grupă|Leitung
Leave it empty to remove the note.|Laisse vide pour supprimer la note.|Lasă gol ca să ștergi nota.|Leer lassen, um die Notiz zu löschen.
Lecture ?|Cours ?|Curs ?|Vorlesung ?
Lecture ✓|Cours ✓|Curs ✓|Vorlesung ✓
Lecture ✕|Cours ✕|Curs ✕|Vorlesung ✕
Lecture, all groups together|Cours, tous les groupes ensemble|Curs, toate grupele împreună|Vorlesung, alle Gruppen zusammen
lecture|cours|curs|Vorlesung
Lecture|Cours|Curs|Vorlesung
Lectures|Cours|Cursuri|Vorlesungen
Light mode|Mode clair|Mod luminos|Heller Modus
List|Liste|Listă|Liste
Live changes stopped. Reload the page to see the latest.|Les mises à jour en direct sont arrêtées. Recharge la page pour voir les dernières.|Actualizările live s-au oprit. Reîncarcă pagina ca să vezi ultimele schimbări.|Live-Änderungen sind gestoppt. Lade die Seite neu, um das Neueste zu sehen.
Look in your downloads.|Regarde dans tes téléchargements.|Uită-te în descărcări.|Sieh in deinen Downloads nach.
Make an account|Créer un compte|Fă-ți cont|Konto erstellen
Make it a day off|En faire un jour libre|Fă-o zi liberă|Zum freien Tag machen
Make my account|Créer mon compte|Creează contul|Mein Konto erstellen
Make the list of {} presentations|Faire la liste des présentations de {}|Fă lista prezentărilor la {}|Liste der Vorträge in {} machen
Make the list of sides for {}|Faire la liste des camps pour {}|Fă lista cu taberele pentru {}|Liste der Seiten für {} machen
Map data © OpenStreetMap contributors, Overture Maps Foundation. The pins show the street address.|Données © OpenStreetMap contributors, Overture Maps Foundation. Les repères montrent l'adresse.|Date hartă © OpenStreetMap contributors, Overture Maps Foundation. Pinii arată adresa.|Kartendaten © OpenStreetMap contributors, Overture Maps Foundation. Die Markierungen zeigen die Adresse.
Map|Carte|Hartă|Karte
Mark who is absent|Noter les absents|Marchează cine lipsește|Abwesende markieren
MCQ|QCM|Grilă|Multiple Choice
means you are marked during the semester, for example in {}.|veut dire que tu es noté pendant le semestre, par exemple en {}.|înseamnă că primești note în timpul semestrului, de exemplu la {}.|heißt, dass du während des Semesters benotet wirst, zum Beispiel in {}.
means you are marked during the semester.|veut dire que tu es noté pendant le semestre.|înseamnă că primești note în timpul semestrului.|heißt, dass du während des Semesters benotet wirst.
Media hall|Media hall|Media hall|Media hall
Medicine in English|Médecine en anglais|Medicină în engleză|Medizin auf Englisch
Menu|Menu|Meniu|Menü
Message copied.|Message copié.|Mesaj copiat.|Nachricht kopiert.
Message for {}|Message pour {}|Mesaj pentru {}|Nachricht für {}
Message for the whole class|Message pour toute la promo|Mesaj pentru toată seria|Nachricht für den ganzen Jahrgang
Message text|Texte du message|Textul mesajului|Text der Nachricht
Missed classes|Cours manqués|Cursuri lipsă|Verpasste Kurse
Mon|Lun|Lun|Mo
Monday: look for a new revision of the timetable on the|Lundi : cherche une nouvelle version de l'emploi du temps sur la|Luni: caută o versiune nouă a orarului pe|Montag: Sieh nach einer neuen Fassung des Stundenplans auf der
Monday: look for a new timetable from your faculty.|Lundi : cherche un nouvel emploi du temps de ta faculté.|Luni: caută un orar nou de la facultate.|Montag: Sieh nach einem neuen Stundenplan deiner Fakultät.
Monday|Lundi|Luni|Montag
More|Plus|Mai mult|Mehr
Move {}?|Déplacer {} ?|Muți {}?|{} verschieben?
Move it|Déplacer|Mută|Verschieben
Moved every week to {}, {}.|Déplacé chaque semaine au {}, {}.|Mutat în fiecare săptămână pe {}, {}.|Jede Woche verschoben auf {}, {}.
Moved here from {}.|Déplacé ici depuis le {}.|Mutat aici de pe {}.|Hierher verschoben vom {}.
Moved to {}, {}.|Déplacé au {}, {}.|Mutat pe {}, {}.|Verschoben auf {}, {}.
Multiple choice questions. A mark of # or # gives an extra point for the final|QCM. Une note de # ou # donne un point en plus pour l'examen final|Întrebări grilă. O notă de # sau # dă un punct în plus la final|Multiple-Choice-Fragen. Eine # oder # gibt einen Zusatzpunkt für die Abschlussprüfung
Multiple choice questions|QCM|Întrebări grilă|Multiple-Choice-Fragen
My classes|Mes cours|Cursurile mele|Meine Kurse
My courses, semester #|Mes matières, semestre #|Materiile mele, semestrul #|Meine Fächer, Semester #
My dashboard and account|Mon espace et mon compte|Pagina și contul meu|Meine Seite und mein Konto
My dashboard|Mon espace|Pagina mea|Meine Seite
My next class|Mon prochain cours|Următorul meu curs|Mein nächster Kurs
My next exam|Mon prochain examen|Următorul meu examen|Meine nächste Prüfung
Name of the group leader|Nom du responsable de groupe|Numele șefului de grupă|Name der Gruppenleitung
Name, topic and order for {}.|Nom, sujet et ordre pour le {}.|Nume, temă și ordine pentru {}.|Name, Thema und Reihenfolge für den {}.
Name|Nom|Nume|Name
Names in {}|Noms de {}|Nume în {}|Namen in {}
Names|Noms|Nume|Namen
National Day|Fête nationale|Ziua Națională|Nationalfeiertag
need, for example if you already passed it. Tap again to put it back. Only your own schedule changes.|besoin, par exemple si tu l'as déjà validé. Touche encore pour le remettre. Seul ton emploi du temps change.|ai nevoie, de exemplu dacă le-ai trecut deja. Atinge din nou ca să le pui la loc. Se schimbă doar orarul tău.|brauchst, zum Beispiel wenn du es schon bestanden hast. Tippe noch einmal, um es zurückzuholen. Nur dein eigener Stundenplan ändert sich.
New accounts are not open yet. You can use the site without one.|Les nouveaux comptes ne sont pas encore ouverts. Tu peux utiliser le site sans compte.|Conturile noi nu sunt încă deschise. Poți folosi site-ul și fără cont.|Neue Konten sind noch nicht möglich. Du kannst die Seite ohne Konto nutzen.
New password, # letters or more|Nouveau mot de passe, # caractères ou plus|Parolă nouă, minimum # caractere|Neues Passwort, mindestens # Zeichen
New timetable not out yet|Nouvel emploi du temps pas encore sorti|Orarul nou nu a apărut încă|Neuer Stundenplan noch nicht da
New Year|Nouvel An|Anul Nou|Neujahr
New, I type the name|Nouveau, j'écris le nom|Nou, scriu eu numele|Neu, ich schreibe den Namen
Next exam day|Prochain jour d'examen|Următoarea zi de examen|Nächster Prüfungstag
Next exam|Prochain examen|Următorul examen|Nächste Prüfung
Next payment:|Prochain paiement :|Următoarea plată:|Nächste Zahlung:
Next school day|Prochain jour de cours|Următoarea zi de cursuri|Nächster Unterrichtstag
Next things to do|À faire ensuite|Ce urmează de făcut|Als Nächstes zu tun
Next week|Semaine prochaine|Săptămâna viitoare|Nächste Woche
Next: {}, {}. # class left.|Prochain : {}, {}. Il reste # cours.|Următorul: {}, {}. A mai rămas # curs.|Nächster: {}, {}. Noch # Kurs.
Next: {}, {}. # classes left.|Prochain : {}, {}. Il reste # cours.|Următorul: {}, {}. Au mai rămas # cursuri.|Nächster: {}, {}. Noch # Kurse.
No attendance taken yet this semester. Students need #% of the practicals. The limit is counted from the timetable.|Aucune présence notée ce semestre. Il faut # % des TP. La limite est calculée d'après l'emploi du temps.|Nu s-a făcut încă prezența în acest semestru. E nevoie de #% din lucrări. Limita se calculează din orar.|In diesem Semester noch keine Anwesenheit. Nötig sind # % der Praktika. Das Limit wird aus dem Stundenplan berechnet.
No attendance taken yet this semester.|Aucune présence notée ce semestre.|Nu s-a făcut încă prezența în acest semestru.|In diesem Semester noch keine Anwesenheit.
No attendance was taken in this semester.|Aucune présence notée ce semestre.|Nu s-a făcut prezența în acest semestru.|In diesem Semester wurde keine Anwesenheit eingetragen.
No attendance|Présence non notée|Fără prezență|Keine Anwesenheitsprüfung
No class chosen|Aucune promo choisie|Nicio serie aleasă|Kein Jahrgang gewählt
No classes this week. {}.|Pas de cours cette semaine. {}.|Fără cursuri săptămâna asta. {}.|Keine Kurse diese Woche. {}.
No classes today. The next school day is {}.|Pas de cours aujourd'hui. Le prochain jour de cours est le {}.|Fără cursuri azi. Următoarea zi de cursuri este {}.|Heute keine Kurse. Der nächste Unterrichtstag ist {}.
No classes today.|Pas de cours aujourd'hui.|Fără cursuri azi.|Heute keine Kurse.
No classes yet.|Pas encore de cours.|Încă niciun curs.|Noch keine Kurse.
No classes.|Pas de cours.|Fără cursuri.|Keine Kurse.
No classes|Pas de cours|Fără cursuri|Keine Kurse
No connection. Try again.|Pas de connexion. Réessaie.|Nu ai internet. Încearcă din nou.|Keine Verbindung. Versuch es noch einmal.
No data|Pas de données|Fără date|Keine Daten
No exam|Pas d'examen|Fără examen|Keine Prüfung
No leader yet|Pas encore de responsable|Încă fără șef de grupă|Noch keine Leitung
No more classes this semester.|Plus de cours ce semestre.|Nu mai sunt cursuri în acest semestru.|Keine Kurse mehr in diesem Semester.
No more exams|Plus d'examens|Nu mai sunt examene|Keine Prüfungen mehr
No names yet|Pas encore de noms|Încă fără nume|Noch keine Namen
No notes from your group leader.|Pas de notes du responsable de groupe.|Nicio notă de la șeful de grupă.|Keine Notizen von deiner Gruppenleitung.
No school: {}|Pas de cours : {}|Fără cursuri: {}|Kein Unterricht: {}
No school. {}.|Pas de cours. {}.|Fără cursuri. {}.|Kein Unterricht. {}.
No school.|Pas de cours.|Fără cursuri.|Kein Unterricht.
no school|pas de cours|fără cursuri|kein Unterricht
No school|Pas de cours|Fără cursuri|Kein Unterricht
No, I am still in {}|Non, je suis encore en {}|Nu, sunt tot în {}|Nein, ich bin noch im {}
No|Non|Nu|Nein
Nobody found.|Personne trouvé.|Nu s-a găsit nimeni.|Niemand gefunden.
Nobody was absent.|Personne n'était absent.|Nu a lipsit nimeni.|Niemand hat gefehlt.
Nobody.|Personne.|Nimeni.|Niemand.
None missed|Aucune absence|Nicio absență|Nichts verpasst
None|Aucun|Niciunul|Keine
Not enough? You can ask to extend your studies, but only twice in all # years.|Pas assez ? Tu peux demander de prolonger tes études, mais seulement deux fois en # ans.|Nu ajung? Poți cere prelungirea studiilor, dar doar de două ori în cei # ani.|Nicht genug? Du kannst eine Verlängerung beantragen, aber nur zweimal in allen # Jahren.
Not every week, please check|Pas chaque semaine, à vérifier|Nu în fiecare săptămână, verifică|Nicht jede Woche, bitte prüfen
Not every week, students ask me|Pas chaque semaine, les étudiants me demandent|Nu în fiecare săptămână, studenții mă întreabă|Nicht jede Woche, die Leute fragen mich
Not every week. Ask your group leader.|Pas chaque semaine. Demande au responsable de groupe.|Nu în fiecare săptămână. Întreabă șeful de grupă.|Nicht jede Woche. Frag deine Gruppenleitung.
Not every week|Pas chaque semaine|Nu în fiecare săptămână|Nicht jede Woche
Not given|Non indiqué|Nu e dat|Nicht angegeben
Not known yet. The new timetable is not out.|Pas encore connu. Le nouvel emploi du temps n'est pas sorti.|Nu se știe încă. Orarul nou nu a apărut.|Noch nicht bekannt. Der neue Stundenplan ist nicht da.
Not known|Pas connu|Nu se știe|Nicht bekannt
Not my class|Pas ma promo|Nu e seria mea|Nicht mein Jahrgang
Not needed|Pas nécessaire|Nu e nevoie|Nicht nötig
Not saved yet. Check your connection and tap Save again.|Pas encore enregistré. Vérifie ta connexion et touche encore Enregistrer.|Nu s-a salvat încă. Verifică internetul și apasă din nou Salvează.|Noch nicht gespeichert. Prüf deine Verbindung und tippe noch einmal auf Speichern.
Not saved. Check your connection and try again.|Pas enregistré. Vérifie ta connexion et réessaie.|Nu s-a salvat. Verifică internetul și încearcă din nou.|Nicht gespeichert. Prüf deine Verbindung und versuch es noch einmal.
Not saved. Only the owner and editors can change this.|Pas enregistré. Seuls les responsables peuvent modifier ceci.|Nu s-a salvat. Doar șefii de grupă pot schimba asta.|Nicht gespeichert. Nur die Leitungen können das ändern.
Not saved.|Pas enregistré.|Nu s-a salvat.|Nicht gespeichert.
Not yet|Pas encore|Încă nu|Noch nicht
not|pas|nu|nicht
Note for the class|Note pour la promo|Notă pentru serie|Notiz für den Jahrgang
Note moved to {}, {}.|Note déplacée au {}, {}.|Nota mutată pe {}, {}.|Notiz verschoben auf {}, {}.
Note on {}|Note sur {}|Notă la {}|Notiz zu {}
Note removed.|Note supprimée.|Notă ștearsă.|Notiz gelöscht.
Note saved.|Note enregistrée.|Notă salvată.|Notiz gespeichert.
Note, {}, {}: {=}|Note, {}, {} : {=}|Notă, {}, {}: {=}|Notiz, {}, {}: {=}
Note: {=}|Note : {=}|Notă: {=}|Notiz: {=}
Note:|Note :|Notă:|Notiz:
note|note|notă|Notiz
Note|Note|Notă|Notiz
Notes for the next # days|Notes des # prochains jours|Note pentru următoarele # zile|Notizen für die nächsten # Tage
Nothing here yet|Rien ici pour l'instant|Încă nimic aici|Noch nichts hier
Nothing on this day.|Rien ce jour-là.|Nimic în ziua asta.|Nichts an diesem Tag.
Nothing planned yet.|Rien de prévu pour l'instant.|Încă nimic planificat.|Noch nichts geplant.
Nothing|Rien|Nimic|Nichts
Notice|Annonce|Anunț|Mitteilung
Notices showing now|Annonces affichées|Anunțuri afișate acum|Aktuelle Mitteilungen
Odd and even weeks swapped for everyone.|Semaines paires et impaires échangées pour tous.|Săptămânile pare și impare s-au schimbat pentru toți.|Gerade und ungerade Wochen für alle getauscht.
of the practicals, or you cannot take the exam.|des TP, sinon tu ne peux pas passer l'examen.|din lucrări, altfel nu poți da examenul.|der Praktika, sonst darfst du die Prüfung nicht machen.
Off|Annulé|Anulat|Entfällt
official exam timetable|calendrier officiel des examens|programarea oficială a examenelor|offiziellen Prüfungsplan
One moment…|Un instant…|O clipă…|Einen Moment…
One name per line|Un nom par ligne|Câte un nume pe rând|Ein Name pro Zeile
One practical a week means you can miss|Avec un TP par semaine, tu peux en manquer|Cu o lucrare pe săptămână, poți lipsi la|Bei einem Praktikum pro Woche darfst du fehlen:
Online on that day.|En ligne ce jour-là.|Online în acea zi.|An diesem Tag online.
Online this day|En ligne ce jour|Online în ziua asta|An diesem Tag online
Online, from home|En ligne, de chez toi|Online, de acasă|Online, von zu Hause
Online|En ligne|Online|Online
only {}|seulement {}|doar {}|nur {}
Only {}|Seulement {}|Doar {}|Nur {}
Only group leaders can see names and absences. If you remove a name, its absences are hidden too.|Seuls les responsables voient les noms et les absences. Si tu retires un nom, ses absences sont cachées aussi.|Doar șefii de grupă văd numele și absențele. Dacă scoți un nume, i se ascund și absențele.|Nur die Leitungen sehen Namen und Fehlzeiten. Wenn du einen Namen entfernst, sind auch seine Fehlzeiten weg.
Only group leaders can see names and absences.|Seuls les responsables voient les noms et les absences.|Doar șefii de grupă văd numele și absențele.|Nur die Leitungen sehen Namen und Fehlzeiten.
Only group leaders can see them. They are used for attendance.|Seuls les responsables les voient. Ils servent pour la présence.|Doar șefii de grupă le văd. Sunt folosite la prezență.|Nur die Leitungen sehen sie. Sie dienen der Anwesenheit.
Only in week #. This is week #.|Seulement en semaine #. C'est la semaine #.|Doar în săptămâna #. Acum e săptămâna #.|Nur in Woche #. Dies ist Woche #.
Only in week #.|Seulement en semaine #.|Doar în săptămâna #.|Nur in Woche #.
Only in weeks # to #. This is week #.|Seulement des semaines # à #. C'est la semaine #.|Doar în săptămânile #-#. Acum e săptămâna #.|Nur in den Wochen # bis #. Dies ist Woche #.
Only in weeks # to #.|Seulement des semaines # à #.|Doar în săptămânile #-#.|Nur in den Wochen # bis #.
Only in your schedule|Seulement dans ton emploi du temps|Doar în orarul tău|Nur in deinem Stundenplan
Only on {}|Seulement le {}|Doar pe {}|Nur am {}
Only one time|Une seule fois|O singură dată|Nur einmal
Only people who have paid the instalments due so far can sit the winter exams. The second one was due on {}. Resits from previous years cost # lei and differences # lei per exam. Email the receipt to the secretariat before the exam starts.|Seuls ceux qui ont payé les tranches dues peuvent passer les examens d'hiver. La deuxième était due le {}. Les rattrapages des années passées coûtent # lei et les différences # lei par examen. Envoie le reçu au secrétariat avant l'examen.|Doar cine a plătit ratele la zi poate da examenele de iarnă. A doua a avut termen pe {}. Restanțele din anii trecuți costă # lei, iar diferențele # lei pe examen. Trimite chitanța la secretariat înainte de examen.|Nur wer die fälligen Raten bezahlt hat, darf die Winterprüfungen machen. Die zweite war am {} fällig. Wiederholungen aus früheren Jahren kosten # Lei und Differenzprüfungen # Lei pro Prüfung. Schick die Quittung vor der Prüfung ans Sekretariat.
Only that day|Seulement ce jour|Doar în ziua aceea|Nur an dem Tag
Only the leaders of {} can see it.|Seuls les responsables de {} le voient.|Doar șefii de grupă de la {} îl văd.|Nur die Leitungen von {} sehen ihn.
Only the owner and editors can change this.|Seuls les responsables peuvent modifier ceci.|Doar șefii de grupă pot schimba asta.|Nur die Leitungen können das ändern.
Only this week|Seulement cette semaine|Doar săptămâna asta|Nur diese Woche
Only you see it.|Toi seul le vois.|Doar tu îl vezi.|Nur du siehst es.
Only you see this class. It is not added for your group.|Toi seul vois ce cours. Il n'est pas ajouté pour ton groupe.|Doar tu vezi acest curs. Nu se adaugă pentru grupa ta.|Nur du siehst diesen Kurs. Er wird nicht für deine Gruppe hinzugefügt.
Only you see this list. Choose a person to make them a leader.|Toi seul vois cette liste. Choisis une personne pour en faire un responsable.|Doar tu vezi această listă. Alege o persoană ca să o faci șef de grupă.|Nur du siehst diese Liste. Wähle eine Person, um sie zur Leitung zu machen.
Open {}|Ouvrir {}|Deschide {}|{} öffnen
Open attendance|Ouvrir les présences|Deschide prezența|Anwesenheit öffnen
Open in WhatsApp|Ouvrir dans WhatsApp|Deschide în WhatsApp|In WhatsApp öffnen
Open the admin page|Ouvrir la page admin|Deschide pagina de admin|Admin-Seite öffnen
Open the email we sent you and confirm your address first.|Ouvre d'abord l'email reçu et confirme ton adresse.|Deschide întâi emailul primit și confirmă adresa.|Öffne zuerst die E-Mail von uns und bestätige deine Adresse.
Open the file you just got.|Ouvre le fichier que tu viens de recevoir.|Deschide fișierul primit.|Öffne die Datei, die du gerade bekommen hast.
Open the leader dashboard|Ouvrir le tableau de bord|Deschide panoul șefului|Übersicht der Leitung öffnen
Open the recap|Ouvrir le bilan|Deschide rezumatul|Übersicht öffnen
Optional|Facultatif|Opțional|Freiwillig
Orthodox Easter|Pâques orthodoxe|Paștele ortodox|Orthodoxes Ostern
Orthodox Good Friday|Vendredi saint orthodoxe|Vinerea Mare|Orthodoxer Karfreitag
Orthodox Pentecost|Pentecôte orthodoxe|Rusaliile|Orthodoxes Pfingsten
Other ?|Autre ?|Altele ?|Sonstiges ?
Other ✓|Autre ✓|Altele ✓|Sonstiges ✓
Other ✕|Autre ✕|Altele ✕|Sonstiges ✕
other|autre|altele|Sonstiges
Other|Autre|Altele|Sonstiges
Outside the academic year|Hors de l'année universitaire|În afara anului universitar|Außerhalb des Studienjahrs
over the limit|au-delà de la limite|peste limită|über dem Limit
Over the limit|Au-delà de la limite|Peste limită|Über dem Limit
Overview|Aperçu|Rezumat|Überblick
PA ?|TP ?|LP ?|PR ?
PA ✓|TP ✓|LP ✓|PR ✓
PA ✕|TP ✕|LP ✕|PR ✕
PA means practical. ✓ attendance is taken, ✕ no attendance, ? not known yet. Dashed line: optional. Tap a class to see more.|TP : travaux pratiques. ✓ présence notée, ✕ présence non notée, ? pas encore connu. Trait en pointillés : facultatif. Touche un cours pour en voir plus.|LP înseamnă lucrări practice. ✓ se face prezența, ✕ fără prezență, ? nu se știe încă. Linie punctată: opțional. Atinge un curs pentru detalii.|PR heißt Praktikum. ✓ Anwesenheit wird geprüft, ✕ keine Prüfung, ? noch nicht bekannt. Gestrichelte Linie: freiwillig. Tippe auf einen Kurs, um mehr zu sehen.
PA means practical. ✓ attendance is taken, ✕ no attendance, ? not known yet. Dashed line: optional.|TP : travaux pratiques. ✓ présence notée, ✕ présence non notée, ? pas encore connu. Trait en pointillés : facultatif.|LP înseamnă lucrări practice. ✓ se face prezența, ✕ fără prezență, ? nu se știe încă. Linie punctată: opțional.|PR heißt Praktikum. ✓ Anwesenheit wird geprüft, ✕ keine Prüfung, ? noch nicht bekannt. Gestrichelte Linie: freiwillig.
PA|TP|LP|PR
Pages|Pages|Pagini|Seiten
Password|Mot de passe|Parolă|Passwort
Paste them once, one name per line. Then you mark who is absent with one tap.|Colle-les une fois, un nom par ligne. Ensuite tu notes les absents d'un seul geste.|Lipește-le o dată, câte un nume pe rând. Apoi marchezi absenții cu o atingere.|Füge sie einmal ein, ein Name pro Zeile. Dann markierst du Abwesende mit einem Tippen.
Pay before the exam: # lei in session I, # lei in session II.|Paie avant l'examen : # lei en session I, # lei en session II.|Plătește înainte de examen: # lei în sesiunea I, # lei în sesiunea II.|Zahle vor der Prüfung: # Lei in Runde I, # Lei in Runde II.
Physical education. The university lists dormitories C3 and C5 here, both with a gym.|Éducation physique. L'université indique ici les résidences C3 et C5, toutes deux avec une salle de sport.|Educație fizică. Universitatea are aici căminele C3 și C5, ambele cu sală de sport.|Sport. Die Universität nennt hier die Wohnheime C3 und C5, beide mit Sporthalle.
Place not known yet|Lieu pas encore connu|Locul nu se știe încă|Ort noch nicht bekannt
Place?|Lieu ?|Loc?|Ort?
Place|Lieu|Loc|Ort
Post a notice|Publier une annonce|Publică un anunț|Mitteilung schreiben
Practical ?|TP ?|Lucrare practică ?|Praktikum ?
Practical ✓|TP ✓|Lucrare practică ✓|Praktikum ✓
Practical ✕|TP ✕|Lucrare practică ✕|Praktikum ✕
Practical, only your group|TP, seulement ton groupe|Lucrare practică, doar grupa ta|Praktikum, nur deine Gruppe
practical|TP|lucrare practică|Praktikum
Practical|TP|Lucrare practică|Praktikum
Practicals, at or over the #% limit:|TP, à la limite de # % ou au-delà :|Lucrări practice, la limita de #% sau peste:|Praktika, am oder über dem Limit von # %:
Practicals: at or over the limit|TP : à la limite ou au-delà|Lucrări practice: la limită sau peste|Praktika: am oder über dem Limit
Practicals|TP|Lucrări practice|Praktika
Press Ctrl+C or hold to copy.|Fais Ctrl+C ou garde le doigt appuyé pour copier.|Apasă Ctrl+C sau ține apăsat ca să copiezi.|Drück Strg+C oder halte gedrückt, um zu kopieren.
Prices are from the|Les prix viennent de la|Prețurile sunt din|Die Preise stammen aus der
Put back|Remettre|Pune la loc|Zurückholen
Put everything back|Tout remettre|Pune totul la loc|Alles zurückholen
Put it back|Le remettre|Pune-l la loc|Zurückholen
Recap copied. It has names in it, so choose who you send it to.|Bilan copié. Il contient des noms, alors choisis bien à qui tu l'envoies.|Rezumat copiat. Conține nume, deci alege cui îl trimiți.|Übersicht kopiert. Sie enthält Namen, also überleg, wem du sie schickst.
Recognise the type of cell and describe its features|Reconnaître le type de cellule et décrire ses caractéristiques|Recunoaște tipul de celulă și descrie-i caracteristicile|Zelltyp erkennen und seine Merkmale beschreiben
Remind everyone about fees before the session|Rappeler les frais à tous avant la session|Amintește tuturor de taxe înainte de sesiune|Alle vor der Prüfungszeit an die Gebühren erinnern
Remind everyone about the {} tuition instalment|Rappeler à tous la {} tranche des frais|Amintește tuturor de {} rată a taxei|Alle an die {} Rate erinnern
Remind everyone about the credit deadline|Rappeler à tous la date limite des crédits|Amintește tuturor de termenul pentru credite|Alle an die Frist für die Credits erinnern
Remind me at|Me le rappeler à|Amintește-mi la|Erinnere mich um
Remove all|Tout retirer|Scoate tot|Alle entfernen
Remove from this week on|Supprimer à partir de cette semaine|Șterge începând cu săptămâna asta|Ab dieser Woche entfernen
Remove this exam|Supprimer cet examen|Șterge acest examen|Diese Prüfung entfernen
Remove|Supprimer|Șterge|Entfernen
Removed every week: {}, {}|Supprimé chaque semaine : {}, {}|Șters în fiecare săptămână: {}, {}|Jede Woche entfernt: {}, {}
Removed from this week on.|Supprimé à partir de cette semaine.|Șters începând cu săptămâna asta.|Ab dieser Woche entfernt.
Removed: {}|Supprimé : {}|Șters: {}|Entfernt: {}
Romanian exam for English speakers, essay for Romanians|Examen de roumain pour les anglophones, rédaction pour les Roumains|Examen de română pentru vorbitorii de engleză, eseu pentru români|Rumänischprüfung für Englischsprachige, Aufsatz für Rumänen
Room not known yet|Salle pas encore connue|Sala nu se știe încă|Raum noch nicht bekannt
Room|Salle|Sala|Raum
Rules quoted here:|Règles citées ici :|Reguli citate aici:|Zitierte Regeln:
Saint John the Baptist|Saint Jean-Baptiste|Sfântul Ioan Botezătorul|Johannes der Täufer
Sat|Sam|Sâm|Sa
Saturday|Samedi|Sâmbătă|Samstag
Save, # absent|Enregistrer, # absent(s)|Salvează, # absenți|Speichern, # abwesend
Save, everyone is here|Enregistrer, tout le monde est là|Salvează, toți sunt prezenți|Speichern, alle sind da
Save|Enregistrer|Salvează|Speichern
Saved in your schedule.|Enregistré dans ton emploi du temps.|Salvat în orarul tău.|In deinem Stundenplan gespeichert.
Saved.|Enregistré.|Salvat.|Gespeichert.
Saving…|Enregistrement…|Se salvează…|Wird gespeichert…
School dates and names|Dates de l'année et noms|Datele anului și numele|Termine des Jahres und Namen
School dates|Dates de l'année|Datele anului|Termine des Jahres
School starts again:|Reprise des cours :|Reîncep cursurile:|Unterricht beginnt wieder:
School starts again|Reprise des cours|Reîncep cursurile|Unterricht beginnt wieder
Second instalment|Deuxième tranche|A doua rată|Zweite Rate
second|deuxième|a doua|zweite
See all (#)|Tout voir (#)|Vezi tot (#)|Alle ansehen (#)
See all exams|Voir tous les examens|Vezi toate examenele|Alle Prüfungen ansehen
See my week|Voir ma semaine|Vezi săptămâna mea|Meine Woche ansehen
See the whole year|Voir toute l'année|Vezi tot anul|Ganzes Jahr ansehen
See this week|Voir cette semaine|Vezi săptămâna asta|Diese Woche ansehen
Semester # attendance recap|Bilan des présences, semestre #|Rezumatul prezenței, semestrul #|Übersicht der Anwesenheit, Semester #
Semester # classes, group {}|Cours du semestre #, groupe {}|Cursurile semestrului #, grupa {}|Kurse im Semester #, Gruppe {}
Semester # classes|Cours du semestre #|Cursurile semestrului #|Kurse im Semester #
Semester # starts:|Début du semestre # :|Începe semestrul #:|Semester # beginnt:
Semester # starts|Début du semestre #|Începe semestrul #|Semester # beginnt
Semester #|Semestre #|Semestrul #|Semester #
Semester recap|Bilan du semestre|Rezumatul semestrului|Semesterübersicht
Semester|Semestre|Semestrul|Semester
Seminar ?|Séminaire ?|Seminar ?|Seminar ?
Seminar ✓|Séminaire ✓|Seminar ✓|Seminar ✓
Seminar ✕|Séminaire ✕|Seminar ✕|Seminar ✕
Seminar, small group|Séminaire, petit groupe|Seminar, grupă mică|Seminar, kleine Gruppe
seminar|séminaire|seminar|Seminar
Seminar|Séminaire|Seminar|Seminar
Seminars|Séminaires|Seminarii|Seminare
Settings|Réglages|Setări|Optionen
Show all places|Montrer tous les lieux|Arată toate locurile|Alle Orte zeigen
Show on map|Voir sur la carte|Arată pe hartă|Auf der Karte zeigen
Show until|Afficher jusqu'au|Arată până la|Zeigen bis
Sign in|Se connecter|Intră în cont|Anmelden
Sign out|Se déconnecter|Ieși din cont|Abmelden
Signed in as|Connecté avec|Conectat ca|Angemeldet als
Signing in…|Connexion…|Se conectează…|Anmeldung…
Sleep Physiology is at the same time.|Sleep Physiology est à la même heure.|Sleep Physiology este la aceeași oră.|Sleep Physiology ist zur gleichen Zeit.
Some groups have no names yet|Certains groupes n'ont pas encore de noms|Unele grupe nu au încă nume|Einige Gruppen haben noch keine Namen
Something looks wrong?|Quelque chose est faux ?|Ceva pare greșit?|Stimmt etwas nicht?
St Andrew's Day|Saint-André|Sfântul Andrei|Andreastag
Starts|Début|Începe|Beginn
Street map of Bucharest with the teaching places|Plan de Bucarest avec les lieux de cours|Harta Bucureștiului cu locurile de curs|Stadtplan von Bukarest mit den Kursorten
student.|étudiant.|student.|Person.
Students (#)|Étudiants (#)|Studenți (#)|Studierende (#)
Students need #% of the practicals. The limit is counted from the timetable. Check with the secretariat before you tell someone.|Il faut # % des TP. La limite est calculée d'après l'emploi du temps. Vérifie au secrétariat avant de le dire à quelqu'un.|E nevoie de #% din lucrări. Limita se calculează din orar. Verifică la secretariat înainte să spui cuiva.|Nötig sind # % der Praktika. Das Limit wird aus dem Stundenplan berechnet. Frag im Sekretariat nach, bevor du es jemandem sagst.
students never absent|étudiants jamais absents|studenți fără absențe|Studierende ohne Fehlzeit
Students see it in Tomorrow and in Week.|Les étudiants le voient dans Demain et dans Semaine.|Studenții îl văd la Mâine și la Săptămâna.|Alle sehen es unter Morgen und unter Woche.
students.|étudiants.|studenți.|Studierende.
Subject|Matière|Materie|Fach
Summer break|Vacances d'été|Vacanța de vară|Sommerferien
Summer exam session, no classes|Session d'été, pas de cours|Sesiunea de vară, fără cursuri|Sommerprüfungen, keine Kurse
Summer exams end:|Fin des examens d'été :|Se termină sesiunea de vară:|Sommerprüfungen enden:
Summer exams end|Fin des examens d'été|Se termină sesiunea de vară|Sommerprüfungen enden
Summer exams start:|Début des examens d'été :|Începe sesiunea de vară:|Sommerprüfungen beginnen:
Summer exams start|Début des examens d'été|Începe sesiunea de vară|Sommerprüfungen beginnen
Summer exams|Examens d'été|Examenele de vară|Sommerprüfungen
Sun|Dim|Dum|So
Sunday|Dimanche|Duminică|Sonntag
Swap the two weeks|Échanger les deux semaines|Schimbă săptămânile între ele|Die zwei Wochen tauschen
Table|Tableau|Tabel|Tabelle
Take me there|M'y emmener|Du-mă acolo|Bring mich hin
Take|Noter|Fă prezența|Eintragen
Tap a class to change or cancel it.|Touche un cours pour le modifier ou l'annuler.|Atinge un curs ca să-l schimbi sau să-l anulezi.|Tippe auf einen Kurs, um ihn zu ändern oder abzusagen.
Tap a class, then tap who is absent.|Touche un cours, puis touche les absents.|Atinge un curs, apoi atinge cine lipsește.|Tippe auf einen Kurs, dann auf die Abwesenden.
Tap a day to see what is on.|Touche un jour pour voir ce qu'il y a.|Atinge o zi ca să vezi ce ai.|Tippe auf einen Tag, um zu sehen, was los ist.
Tap a question.|Touche une question.|Atinge o întrebare.|Tippe auf eine Frage.
Tap an exam to see more.|Touche un examen pour en voir plus.|Atinge un examen pentru detalii.|Tippe auf eine Prüfung, um mehr zu sehen.
Tap what you do|Touche ce dont tu n'as|Atinge cursurile de care|Tippe auf das, was du
Tap|Touche|Atinge|Tippe auf
Tell your group leader first. Then ask your faculty what paper you need.|Préviens d'abord ton responsable de groupe. Demande ensuite à ta faculté quel papier il faut.|Spune-i întâi șefului de grupă. Apoi întreabă la facultate ce act îți trebuie.|Sag zuerst deiner Gruppenleitung Bescheid. Frag dann deine Fakultät, welches Papier du brauchst.
Tell your group leader. Only the group leader can change the timetable.|Dis-le à ton responsable de groupe. Lui seul peut modifier l'emploi du temps.|Spune-i șefului de grupă. Doar șeful de grupă poate schimba orarul.|Sag es deiner Gruppenleitung. Nur sie kann den Stundenplan ändern.
Tell your group leader.|Préviens ton responsable de groupe.|Spune-i șefului de grupă.|Sag deiner Gruppenleitung Bescheid.
The {} starts at {}, when the {} lecture starts too.|{} commence à {}, en même temps que le cours de {}.|{} începe la {}, odată cu cursul de {}.|{} beginnt um {}, gleichzeitig mit der Vorlesung {}.
The account, its group and its choices are deleted. This cannot be undone.|Le compte, son groupe et ses choix sont supprimés. C'est définitif.|Contul, grupa și alegerile lui se șterg. Nu se mai poate anula.|Das Konto, die Gruppe und die Auswahl werden gelöscht. Das lässt sich nicht rückgängig machen.
The accounts could not be loaded. Try again.|Les comptes n'ont pas pu être chargés. Réessaie.|Conturile nu s-au putut încărca. Încearcă din nou.|Die Konten konnten nicht geladen werden. Versuch es noch einmal.
The class file is dated # by mistake. The faculty timetable confirms {}.|Le fichier de la promo est daté # par erreur. L'emploi du temps de la faculté confirme le {}.|Fișierul seriei are din greșeală anul #. Orarul facultății confirmă {}.|Die Datei des Jahrgangs trägt aus Versehen die Zahl #. Der Plan der Fakultät bestätigt den {}.
the class file says {}, but the faculty says {}. Ask your group leader before you go.|le fichier de la promo dit {}, mais la faculté dit {}. Demande au responsable de groupe avant d'y aller.|fișierul seriei zice {}, dar facultatea zice {}. Întreabă șeful de grupă înainte să mergi.|in der Datei des Jahrgangs steht {}, die Fakultät sagt aber {}. Frag deine Gruppenleitung, bevor du losgehst.
The classes of #-# show here when the university publishes them.|Les cours de #-# apparaîtront ici quand l'université les publiera.|Cursurile din #-# apar aici când le publică universitatea.|Die Kurse für #-# stehen hier, sobald die Universität sie veröffentlicht.
The clinical schedule gives the teacher but no hospital.|Le planning des stages donne le professeur mais pas l'hôpital.|Programul stagiilor dă profesorul, dar nu și spitalul.|Der Plan nennt die Lehrperson, aber kein Krankenhaus.
The clinical schedule has no E55. It has a group called E56 instead, and the site uses that line for E55.|Le planning des stages n'a pas de E55. Il a un groupe E56 à la place, et le site utilise cette ligne pour E55.|Programul stagiilor nu are E55. Are în schimb o grupă E56, iar site-ul folosește acel rând pentru E55.|Im Plan der klinischen Praktika fehlt E55. Stattdessen gibt es eine Gruppe E56, und die Seite nutzt diese Zeile für E55.
The dates must go from early to late.|Les dates doivent aller de la première à la dernière.|Datele trebuie puse în ordine.|Die Termine müssen der Reihe nach stehen.
The end must be after the start.|La fin doit être après le début.|Sfârșitul trebuie să fie după început.|Das Ende muss nach dem Beginn liegen.
The faculty file has none for {}, and two for {} ({} and {}). One of them may be for {}.|Le fichier de la faculté n'en a pas pour {}, et deux pour {} ({} et {}). L'un d'eux est peut-être pour {}.|Fișierul facultății nu are niciuna pentru {} și are două pentru {} ({} și {}). Una poate fi pentru {}.|Die Datei der Fakultät hat keins für {} und zwei für {} ({} und {}). Eins davon könnte für {} sein.
The faculty has not published this year's clinical practice schedule for {}. The site shows the hours, not the hospital.|La faculté n'a pas publié le planning des stages de cette année pour {}. Le site montre les heures, pas l'hôpital.|Facultatea nu a publicat programul stagiilor de anul acesta pentru {}. Site-ul arată orele, nu și spitalul.|Die Fakultät hat den Plan der klinischen Praktika für {} noch nicht veröffentlicht. Die Seite zeigt die Zeiten, nicht das Krankenhaus.
The faculty page only has last year's for {}. When you have it, add the hospital to each morning.|La page de la faculté a seulement celui de l'an dernier pour la {}. Quand tu l'as, ajoute l'hôpital à chaque matinée.|Pagina facultății îl are doar pe cel de anul trecut pentru {}. Când îl ai, adaugă spitalul la fiecare dimineață.|Auf der Seite der Fakultät steht für {} nur der Plan vom letzten Jahr. Wenn du ihn hast, trag bei jedem Vormittag das Krankenhaus ein.
The faculty posted it for #-#, but its title still says #-#. Ask if it is the right one.|La faculté l'a publié pour #-#, mais son titre dit encore #-#. Demande si c'est le bon.|Facultatea l-a publicat pentru #-#, dar titlul spune încă #-#. Întreabă dacă e cel corect.|Die Fakultät hat ihn für #-# veröffentlicht, im Titel steht aber noch #-#. Frag, ob er der richtige ist.
The file could not be saved here. Try from a browser on a computer.|Le fichier n'a pas pu être enregistré ici. Essaie depuis un navigateur sur ordinateur.|Fișierul nu s-a putut salva aici. Încearcă dintr-un browser pe calculator.|Die Datei konnte hier nicht gespeichert werden. Versuch es im Browser am Computer.
The file could not be saved here.|Le fichier n'a pas pu être enregistré ici.|Fișierul nu s-a putut salva aici.|Die Datei konnte hier nicht gespeichert werden.
The file draws them every # weeks, but it does not say which weeks. They are set from the drawing, so check them.|Le fichier les dessine toutes les # semaines, sans dire lesquelles. Ils sont placés d'après le dessin, alors vérifie-les.|Fișierul le arată la # săptămâni, dar nu spune care. Sunt puse după desen, deci verifică-le.|Die Datei zeichnet sie alle # Wochen ein, sagt aber nicht welche. Sie stammen aus der Zeichnung, also prüf sie.
The file gives no address. Add it as a note on the class.|Le fichier ne donne pas d'adresse. Ajoute-la comme note sur le cours.|Fișierul nu dă nicio adresă. Adaug-o ca notă la curs.|Die Datei nennt keine Adresse. Trag sie als Notiz beim Kurs ein.
The file only says IOR2. It is optional and is not in the winter exam list.|Le fichier dit seulement IOR2. C'est facultatif et absent de la liste des examens d'hiver.|Fișierul spune doar IOR2. Este opțional și nu apare în lista examenelor de iarnă.|Die Datei sagt nur IOR2. Es ist freiwillig und steht nicht in der Liste der Winterprüfungen.
The file only says Medlife. The exam of Pediatric Surgery is at “Nord Hospital”, also without an address.|Le fichier dit seulement Medlife. L'examen de Pediatric Surgery est à « Nord Hospital », aussi sans adresse.|Fișierul spune doar Medlife. Examenul de Pediatric Surgery e la „Nord Hospital”, tot fără adresă.|Die Datei sagt nur Medlife. Die Prüfung Pediatric Surgery ist im „Nord Hospital“, auch ohne Adresse.
The file only says Provita Nord Hospital. Add the address as a note on the class.|Le fichier dit seulement Provita Nord Hospital. Ajoute l'adresse comme note sur le cours.|Fișierul spune doar Provita Nord Hospital. Adaugă adresa ca notă la curs.|Die Datei sagt nur Provita Nord Hospital. Trag die Adresse als Notiz beim Kurs ein.
The file shows it every # weeks: odd weeks for {} and {}, even weeks for {} and {}, but it does not say so in words.|Le fichier le montre toutes les # semaines : semaines impaires pour {} et {}, paires pour {} et {}, mais il ne l'écrit pas.|Fișierul o arată la # săptămâni: săptămâni impare pentru {} și {}, pare pentru {} și {}, dar nu o spune în cuvinte.|Die Datei zeigt es alle # Wochen: ungerade Wochen für {} und {}, gerade für {} und {}, schreibt es aber nicht dazu.
The file shows the lecture ({}) and the practicals every # weeks, but it does not say which weeks. The practicals are set from the drawing, so check them.|Le fichier montre le cours ({}) et les TP toutes les # semaines, sans dire lesquelles. Les TP sont placés d'après le dessin, alors vérifie-les.|Fișierul arată cursul ({}) și lucrările la # săptămâni, dar nu spune care. Lucrările sunt puse după desen, deci verifică-le.|Die Datei zeigt die Vorlesung ({}) und die Praktika alle # Wochen, sagt aber nicht welche. Die Praktika stammen aus der Zeichnung, also prüf sie.
The first one is in # days.|Le premier est dans # jours.|Primul este în # zile.|Die erste ist in # Tagen.
The first one is today.|Le premier est aujourd'hui.|Primul este azi.|Die erste ist heute.
The first one is tomorrow.|Le premier est demain.|Primul este mâine.|Die erste ist morgen.
The group leader of this class has not added the schedule yet.|Le responsable de cette promo n'a pas encore ajouté l'emploi du temps.|Șeful de grupă nu a adăugat încă orarul acestei serii.|Die Leitung dieses Jahrgangs hat den Stundenplan noch nicht eingetragen.
The new timetable is not here yet|Le nouvel emploi du temps n'est pas encore là|Orarul nou nu este încă aici|Der neue Stundenplan ist noch nicht da
The new timetable is not out yet.|Le nouvel emploi du temps n'est pas encore sorti.|Orarul nou nu a apărut încă.|Der neue Stundenplan ist noch nicht da.
The new timetable is not out yet|Le nouvel emploi du temps n'est pas encore sorti|Orarul nou nu a apărut încă|Der neue Stundenplan ist noch nicht da
The recap only counts classes where you took attendance.|Le bilan compte seulement les cours où tu as noté les présences.|Rezumatul numără doar cursurile la care ai făcut prezența.|Die Übersicht zählt nur Kurse, bei denen du die Anwesenheit eingetragen hast.
The school year ends soon|L'année se termine bientôt|Anul universitar se termină în curând|Das Studienjahr endet bald
the time is not known yet.|l'heure n'est pas encore connue.|ora nu se știe încă.|die Uhrzeit ist noch nicht bekannt.
The whole day|Toute la journée|Toată ziua|Den ganzen Tag
Then the secretariat|Ensuite le secrétariat|Apoi secretariatul|Dann das Sekretariat
Then you choose your group. If you finished, your account is deleted after {}.|Ensuite, tu choisis ton groupe. Si tu as terminé, ton compte est supprimé après le {}.|Apoi îți alegi grupa. Dacă ai terminat, contul se șterge după {}.|Danach wählst du deine Gruppe. Wenn du fertig bist, wird dein Konto nach dem {} gelöscht.
Then you choose your group. The classes you added or took out last year are cleared.|Ensuite, tu choisis ton groupe. Les cours ajoutés ou retirés l'an dernier sont effacés.|Apoi îți alegi grupa. Cursurile adăugate sau scoase anul trecut se șterg.|Danach wählst du deine Gruppe. Kurse, die du letztes Jahr hinzugefügt oder entfernt hast, werden gelöscht.
There are no more classes or exams to save.|Il n'y a plus de cours ni d'examens à enregistrer.|Nu mai sunt cursuri sau examene de salvat.|Es gibt keine Kurse oder Prüfungen mehr zu speichern.
There are no names yet.|Il n'y a pas encore de noms.|Nu sunt încă nume.|Es gibt noch keine Namen.
There is more than one Medlife hospital. Ask your group leader which one.|Il y a plusieurs hôpitaux Medlife. Demande lequel au responsable de groupe.|Sunt mai multe spitale Medlife. Întreabă șeful de grupă care.|Es gibt mehrere Medlife-Krankenhäuser. Frag deine Gruppenleitung, welches gemeint ist.
There is more than one Nord hospital. Ask your group leader which one.|Il y a plusieurs hôpitaux Nord. Demande lequel au responsable de groupe.|Sunt mai multe spitale Nord. Întreabă șeful de grupă care.|Es gibt mehrere Nord-Krankenhäuser. Frag deine Gruppenleitung, welches gemeint ist.
There is school|Il y a cours|Sunt cursuri|Es ist Unterricht
They share {}. The file shows them every # weeks, but it does not say which one is first.|Ils partagent {}. Le fichier les montre toutes les # semaines, sans dire lequel est le premier.|Împart {}. Fișierul le arată la # săptămâni, dar nu spune care e primul.|Sie teilen sich {}. Die Datei zeigt sie alle # Wochen, sagt aber nicht, welches zuerst kommt.
Third instalment|Troisième tranche|A treia rată|Dritte Rate
third|troisième|a treia|dritte
This changes it for {}.|Cela change pour {}.|Se schimbă pentru {}.|Das ändert es für {}.
This changes it for the whole class.|Cela change pour toute la promo.|Se schimbă pentru toată seria.|Das ändert es für den ganzen Jahrgang.
This did not work. Check your email address.|Cela n'a pas marché. Vérifie ton adresse email.|Nu a mers. Verifică adresa de email.|Das hat nicht geklappt. Prüf deine E-Mail-Adresse.
This email already has an account. Sign in instead.|Cet email a déjà un compte. Connecte-toi.|Acest email are deja un cont. Intră în cont.|Diese E-Mail hat schon ein Konto. Melde dich an.
This is for {}.|C'est pour {}.|Este pentru {}.|Das gilt für {}.
This is for the whole class.|C'est pour toute la promo.|Este pentru toată seria.|Das gilt für den ganzen Jahrgang.
This is not tomorrow. You have {} on {}.|Ce n'est pas demain. Tu as {} le {}.|Nu este mâine. Ai {} {}.|Das ist nicht morgen. Du hast {} am {}.
This is not tomorrow. You have # class on {}.|Ce n'est pas demain. Tu as # cours le {}.|Nu este mâine. Ai # curs {}.|Das ist nicht morgen. Du hast # Kurs am {}.
This is not tomorrow. You have # classes on {}.|Ce n'est pas demain. Tu as # cours le {}.|Nu este mâine. Ai # cursuri {}.|Das ist nicht morgen. Du hast # Kurse am {}.
This is not tomorrow. You have # exam on {}.|Ce n'est pas demain. Tu as # examen le {}.|Nu este mâine. Ai # examen {}.|Das ist nicht morgen. Du hast # Prüfung am {}.
This is not tomorrow. You have # exams on {}.|Ce n'est pas demain. Tu as # examens le {}.|Nu este mâine. Ai # examene {}.|Das ist nicht morgen. Du hast # Prüfungen am {}.
This is school week #, an even week, counting from {}. This only matters for classes that happen every # weeks.|C'est la semaine #, une semaine paire, en comptant depuis le {}. Cela compte seulement pour les cours toutes les # semaines.|Este săptămâna #, una pară, numărând de {}. Contează doar pentru cursurile ținute la # săptămâni.|Das ist Woche #, eine gerade Woche, gezählt ab {}. Das ist nur für Kurse wichtig, die alle # Wochen stattfinden.
This is school week #, an odd week, counting from {}. This only matters for classes that happen every # weeks.|C'est la semaine #, une semaine impaire, en comptant depuis le {}. Cela compte seulement pour les cours toutes les # semaines.|Este săptămâna #, una impară, numărând de {}. Contează doar pentru cursurile ținute la # săptămâni.|Das ist Woche #, eine ungerade Woche, gezählt ab {}. Das ist nur für Kurse wichtig, die alle # Wochen stattfinden.
This page is for the group leader. Everyone can use the message below.|Cette page est pour le responsable de groupe. Tout le monde peut utiliser le message ci-dessous.|Această pagină este pentru șeful de grupă. Oricine poate folosi mesajul de mai jos.|Diese Seite ist für die Gruppenleitung. Die Nachricht unten können alle verwenden.
This page is only for the admin of the site.|Cette page est réservée à l'admin du site.|Această pagină este doar pentru adminul site-ului.|Diese Seite ist nur für den Admin.
This password is too easy. Choose a longer one.|Ce mot de passe est trop simple. Choisis-en un plus long.|Parola e prea ușoară. Alege una mai lungă.|Dieses Passwort ist zu einfach. Wähle ein längeres.
This semester has not started yet.|Ce semestre n'a pas encore commencé.|Acest semestru nu a început încă.|Dieses Semester hat noch nicht begonnen.
This semester is not over yet. These are the numbers so far.|Ce semestre n'est pas encore fini. Voici les chiffres jusqu'ici.|Acest semestru nu s-a terminat. Acestea sunt cifrele de până acum.|Dieses Semester ist noch nicht vorbei. Das sind die Zahlen bis jetzt.
This week|Cette semaine|Săptămâna asta|Diese Woche
Thu|Jeu|Joi|Do
Thursday|Jeudi|Joi|Donnerstag
Time not known yet.|Heure pas encore connue.|Ora nu se știe încă.|Zeit noch nicht bekannt.
Time not known yet|Heure pas encore connue|Ora nu se știe încă|Zeit noch nicht bekannt
Time?|Heure ?|Ora?|Zeit?
Timetable|Emploi du temps|Orar|Stundenplan
To {}|À {}|La {}|Nach {}
To do one again, ask the secretariat when. It costs # lei each.|Pour en rattraper un, demande la date au secrétariat. Chacun coûte # lei.|Ca să recuperezi una, întreabă la secretariat când. Costă # lei fiecare.|Zum Nachholen frag im Sekretariat nach dem Termin. Es kostet jeweils # Lei.
To do|À faire|De făcut|Zu tun
To|À|Până la|Bis
Today: {}. {} on {}, {}.|Aujourd'hui : {}. {} le {}, {}.|Azi: {}. {} {}, {}.|Heute: {}. {} am {}, {}.
Today: Semester # classes. {} start on {}, {}.|Aujourd'hui : cours du semestre #. {} : {}, {}.|Azi: cursurile semestrului #. {}: {}, {}.|Heute: Kurse im Semester #. {}: {}, {}.
Today: Semester # classes. {} starts on {}, {}.|Aujourd'hui : cours du semestre #. {} : {}, {}.|Azi: cursurile semestrului #. {}: {}, {}.|Heute: Kurse im Semester #. {}: {}, {}.
Today:|Aujourd'hui :|Azi:|Heute:
Today's classes|Cours d'aujourd'hui|Cursurile de azi|Kurse heute
today|aujourd'hui|azi|heute
Today|Aujourd'hui|Azi|Heute
Tomorrow:|Demain :|Mâine:|Morgen:
tomorrow|demain|mâine|morgen
Tomorrow|Demain|Mâine|Morgen
Too long.|Trop long.|Prea lung.|Zu lang.
Too many new accounts right now. Try again later.|Trop de nouveaux comptes en ce moment. Réessaie plus tard.|Prea multe conturi noi acum. Încearcă mai târziu.|Gerade zu viele neue Konten. Versuch es später noch einmal.
Too many tries. Wait a few minutes.|Trop d'essais. Attends quelques minutes.|Prea multe încercări. Așteaptă câteva minute.|Zu viele Versuche. Warte ein paar Minuten.
Tue|Mar|Mar|Di
Tuesday|Mardi|Marți|Dienstag
Two practical tests: ECG and spirometry|Deux tests pratiques : ECG et spirométrie|Două teste practice: ECG și spirometrie|Zwei praktische Tests: EKG und Spirometrie
Undo the change|Annuler le changement|Anulează schimbarea|Änderung rückgängig machen
Undo the last weekly change|Annuler le dernier changement hebdomadaire|Anulează ultima schimbare săptămânală|Letzte wöchentliche Änderung zurücknehmen
Undo|Annuler|Anulează|Rückgängig
Undone.|Annulé.|Anulat.|Rückgängig gemacht.
Union of the Romanian Principalities|Union des principautés roumaines|Unirea Principatelor Române|Vereinigung der rumänischen Fürstentümer
university regulation on student activity|règlement de l'université sur l'activité des étudiants|regulamentul universității privind activitatea studenților|Ordnung der Universität zum Studium
University regulation, art. #: missed labs are normally made up in the last three teaching weeks, for a fee. This year's fee is # lei per lab.|Règlement de l'université, art. # : les TP manqués se rattrapent normalement dans les trois dernières semaines de cours, contre paiement. Cette année : # lei par TP.|Regulamentul universității, art. #: lucrările lipsă se recuperează de obicei în ultimele trei săptămâni de cursuri, contra cost. Anul acesta: # lei pe lucrare.|Ordnung der Universität, Art. #: Verpasste Praktika werden normalerweise in den letzten drei Kurswochen gegen Gebühr nachgeholt. Dieses Jahr: # Lei pro Praktikum.
Use a password that you do not use anywhere else. We keep your email, your group and your choices. Your classmates cannot see them. The admin of this site can see your email, class and group, and can delete your account if you ask. After {} your account is deleted by itself, # months after the school year ends.|Prends un mot de passe que tu n'utilises nulle part ailleurs. Nous gardons ton email, ton groupe et tes choix. Tes camarades ne les voient pas. L'admin du site peut voir ton email, ta promo et ton groupe, et supprimer ton compte si tu le demandes. Après la {}, ton compte est supprimé tout seul, # mois après la fin de l'année.|Alege o parolă pe care nu o folosești în altă parte. Păstrăm emailul, grupa și alegerile tale. Colegii nu le pot vedea. Adminul site-ului îți poate vedea emailul, seria și grupa și îți poate șterge contul dacă ceri. După {}, contul se șterge singur, la # luni după sfârșitul anului.|Nimm ein Passwort, das du sonst nirgends benutzt. Wir speichern deine E-Mail, deine Gruppe und deine Auswahl. Die anderen können das nicht sehen. Der Admin sieht deine E-Mail, deinen Jahrgang und deine Gruppe und kann dein Konto löschen, wenn du darum bittest. Nach {} wird dein Konto von selbst gelöscht, # Monate nach dem Ende des Studienjahrs.
Want a reminder on your phone?|Tu veux un rappel sur ton téléphone ?|Vrei un memento pe telefon?|Möchtest du eine Erinnerung auf dem Handy?
Wed|Mer|Mie|Mi
Wednesday|Mercredi|Miercuri|Mittwoch
Week of {}|Semaine du {}|Săptămâna din {}|Woche vom {}
Week pattern to confirm|Rythme des semaines à confirmer|Ritmul săptămânilor, de confirmat|Wochenrhythmus zu bestätigen
Week|Semaine|Săptămâna|Woche
What about the years after that?|Et les années d'après ?|Dar anii următori?|Und die Jahre danach?
What do E, C and V mean?|Que veulent dire E, C et V ?|Ce înseamnă E, C și V?|Was bedeuten E, C und V?
What do you need help with?|Tu as besoin d'aide pour quoi ?|La ce ai nevoie de ajutor?|Wobei brauchst du Hilfe?
What do you want to put here?|Que veux-tu mettre ici ?|Ce vrei să pui aici?|Was möchtest du hier eintragen?
What kind of exam|Type d'examen|Tipul examenului|Art der Prüfung
What needs doing|Ce qu'il faut faire|Ce e de făcut|Was zu tun ist
What:|Quoi :|Ce:|Was:
What|Quoi|Ce|Was
When a professor changes a room or hour: change it here first, then post it.|Quand un professeur change une salle ou une heure : modifie-la d'abord ici, puis préviens la promo.|Când un profesor schimbă sala sau ora: schimb-o întâi aici, apoi anunță.|Wenn ein Professor Raum oder Zeit ändert: Ändere es zuerst hier, dann gib es weiter.
When do I pay for school?|Quand payer les frais ?|Când plătesc taxa?|Wann bezahle ich die Gebühren?
When|Quand|Când|Wann
Where do I go?|Où aller ?|Unde merg?|Wo muss ich hin?
Where it is|Où c'est|Unde este|Wo es ist
Where:|Où :|Unde:|Wo:
Which class are you in now?|Dans quelle promo es-tu maintenant ?|În ce serie ești acum?|In welchem Jahrgang bist du jetzt?
Which class are you in?|Dans quelle promo es-tu ?|În ce serie ești?|In welchem Jahrgang bist du?
Which group are you in?|Dans quel groupe es-tu ?|În ce grupă ești?|In welcher Gruppe bist du?
Who argues which side on {}, {}.|Qui défend quel camp sur {}, le {}.|Cine susține ce tabără la {}, {}.|Wer welche Seite bei {} vertritt, {}.
Who can I ask?|À qui demander ?|Pe cine întreb?|Wen kann ich fragen?
Who|Qui|Cine|Wer
Whole class, {} to {}|Toute la promo, du {} au {}|Toată seria, {} - {}|Ganzer Jahrgang, {} bis {}
Whole class:|Toute la promo :|Toată seria:|Ganzer Jahrgang:
whole class|toute la promo|toată seria|ganzer Jahrgang
Whole class|Toute la promo|Toată seria|Ganzer Jahrgang
whole day|toute la journée|toată ziua|ganzer Tag
Whole year|Toute l'année|Tot anul|Ganzes Jahr
Why|Pourquoi|De ce|Warum
Winter break starts:|Début des vacances d'hiver :|Începe vacanța de iarnă:|Winterferien beginnen:
Winter break starts|Début des vacances d'hiver|Începe vacanța de iarnă|Winterferien beginnen
Winter break|Vacances d'hiver|Vacanța de iarnă|Winterferien
Winter exam session, no classes|Session d'hiver, pas de cours|Sesiunea de iarnă, fără cursuri|Winterprüfungen, keine Kurse
Winter exams end:|Fin des examens d'hiver :|Se termină sesiunea de iarnă:|Winterprüfungen enden:
Winter exams end|Fin des examens d'hiver|Se termină sesiunea de iarnă|Winterprüfungen enden
Winter exams start:|Début des examens d'hiver :|Începe sesiunea de iarnă:|Winterprüfungen beginnen:
Winter exams start|Début des examens d'hiver|Începe sesiunea de iarnă|Winterprüfungen beginnen
Winter exams|Examens d'hiver|Examenele de iarnă|Winterprüfungen
within # working days|dans les # jours ouvrables|în # zile lucrătoare|innerhalb von # Werktagen
Write the note first.|Écris d'abord la note.|Scrie întâi nota.|Schreib zuerst die Notiz.
Wrong email or password.|Email ou mot de passe incorrect.|Email sau parolă greșită.|E-Mail oder Passwort falsch.
Year tutor:|Tuteur de l'année :|Tutorele anului:|Tutorin oder Tutor des Jahrgangs:
Yes, I am in {}|Oui, je suis en {}|Da, sunt în {}|Ja, ich bin im {}
Yes, I finished|Oui, j'ai terminé|Da, am terminat|Ja, abgeschlossen
Yes, remind me|Oui, rappelle-moi|Da, amintește-mi|Ja, erinnere mich
Yes|Oui|Da|Ja
you also have {} at that time. Ask your group leader.|tu as aussi {} à cette heure. Demande au responsable de groupe.|ai și {} la ora aceea. Întreabă șeful de grupă.|du hast um diese Zeit auch {}. Frag deine Gruppenleitung.
You are looking at|Tu regardes|Te uiți la|Du siehst gerade
You are signed in as admin.|Tu es connecté comme admin.|Ești conectat ca admin.|Du bist als Admin angemeldet.
You are signed in as|Tu es connecté avec|Ești conectat ca|Du bist angemeldet als
You are signed in.|Tu es connecté.|Ești conectat.|Du bist angemeldet.
You are the admin|Tu es l'admin|Ești admin|Du bist der Admin
You are the group leader|Tu es responsable de groupe|Ești șef de grupă|Du bist die Gruppenleitung
You can edit now.|Tu peux modifier maintenant.|Poți face schimbări acum.|Du kannst jetzt Änderungen machen.
You can miss # of the # practicals (#% rule).|Tu peux manquer # des # TP (règle des # %).|Poți lipsi la # din cele # lucrări (regula de #%).|Du darfst # der # Praktika verpassen (#-%-Regel).
You can open and change every class, and see every account.|Tu peux ouvrir et modifier toutes les promos, et voir tous les comptes.|Poți deschide și schimba orice serie și poți vedea toate conturile.|Du kannst jeden Jahrgang öffnen und ändern und alle Konten sehen.
You can take it again in the next resit session.|Tu peux le repasser à la prochaine session de rattrapage.|Îl poți da din nou în următoarea sesiune de restanțe.|Du kannst sie in der nächsten Wiederholungsrunde noch einmal machen.
You can try again in up to # subjects a year. It costs # lei each.|Tu peux réessayer dans # matières par an au maximum. Chacune coûte # lei.|Poți încerca din nou la cel mult # materii pe an. Costă # lei fiecare.|Du kannst es in bis zu # Fächern pro Jahr noch einmal versuchen. Es kostet jeweils # Lei.
You do not need one. With an account, your group and your choices are the same on your phone and your computer.|Ce n'est pas obligatoire. Avec un compte, ton groupe et tes choix sont les mêmes sur ton téléphone et ton ordinateur.|Nu e obligatoriu. Cu un cont, grupa și alegerile tale sunt aceleași pe telefon și pe calculator.|Du brauchst keins. Mit einem Konto sind deine Gruppe und deine Auswahl auf Handy und Computer gleich.
You finished {}|Tu as terminé la {}|Ai terminat {}|Du hast {} abgeschlossen
You have {}|Tu as {}|Ai {}|Du hast {}
You have here:|Tu as ici :|Ai aici:|Du hast hier:
You have too many classes of your own. Delete one first.|Tu as trop de cours ajoutés. Supprime-en un d'abord.|Ai prea multe cursuri adăugate de tine. Șterge întâi unul.|Du hast zu viele eigene Kurse. Lösch zuerst einen.
You must go to|Tu dois aller à|Trebuie să mergi la|Nötig sind
You need|Il te faut|Ai nevoie de|Du brauchst
You only choose once. You can change it later at the top.|Tu choisis une seule fois. Tu peux changer plus tard en haut.|Alegi o singură dată. Poți schimba mai târziu, sus.|Du wählst nur einmal. Später kannst du es oben ändern.
You only do this once.|Tu le fais une seule fois.|Faci asta o singură dată.|Das machst du nur einmal.
You pick # topics and write about them|Tu tires # sujets et tu écris dessus|Tragi # subiecte și scrii despre ele|Du ziehst # Themen und schreibst darüber
You took some classes out of your schedule. They are not counted here.|Tu as retiré des cours de ton emploi du temps. Ils ne comptent pas ici.|Ai scos unele cursuri din orar. Nu sunt numărate aici.|Du hast Kurse aus deinem Stundenplan entfernt. Sie zählen hier nicht.
you upload it only once, from your university email. At most #% may match other texts on the first check, and #% on the second.|tu le déposes une seule fois, depuis ton email universitaire. Au maximum # % peut ressembler à d'autres textes au premier contrôle, et # % au second.|o încarci o singură dată, de pe emailul universitar. Cel mult #% poate semăna cu alte texte la prima verificare și #% la a doua.|Du lädst sie nur einmal hoch, mit deiner Uni-E-Mail. Höchstens # % dürfen bei der ersten Prüfung mit anderen Texten übereinstimmen, bei der zweiten # %.
Your account is deleted after|Ton compte est supprimé après le|Contul tău se șterge după|Dein Konto wird gelöscht nach dem
Your account|Ton compte|Contul tău|Dein Konto
Your choice is saved on this device only.|Ton choix est enregistré seulement sur cet appareil.|Alegerea ta e salvată doar pe acest dispozitiv.|Deine Auswahl ist nur auf diesem Gerät gespeichert.
Your exam|Ton examen|Examenul tău|Deine Prüfung
Your first class is online:|Ton premier cours est en ligne :|Primul tău curs e online:|Dein erster Kurs ist online:
your group leader.|ton responsable de groupe.|șeful tău de grupă.|deine Gruppenleitung.
Your last year|Ta dernière année|Ultimul tău an|Dein letztes Jahr
Your name|Ton nom|Numele tău|Dein Name
Zoom in|Agrandir|Mărește|Vergrößern
Zoom out|Réduire|Micșorează|Verkleinern
`;
LANG.start?.();
