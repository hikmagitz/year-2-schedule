// Years I and III, read from the faculty's own files (semester 1, 2026-2027):
// https://www.utm.ro/wp-content/uploads/2026/10/MG.ME-An-1-Sem-1-2026_2027-Rev-1-Website.pdf
// https://www.utm.ro/wp-content/uploads/2026/11/MG.EN-An-3-Sem-1-2026_2027-Rev-1-1.pdf
// Exams are from SRC.ex. "odd?" and "even?" are read from the position of the text in a divided box, so the leader should confirm them.
Object.assign(PLACES,{
 obr:{sh:"Obregia",n:"Obregia Hospital",a:"Șoseaua Berceni 10, Sector 4",q:"Spitalul Clinic de Psihiatrie Prof. Dr. Alexandru Obregia, Șoseaua Berceni 10, București"},
 caj:{sh:"N. Cajal",n:"\u201cN. Cajal\u201d Institute",a:"Address not in the timetable. Ask your group leader."},
 wit:{sh:"Witting",n:"Witting Hospital",a:"Calea Plevnei 142-144, Sector 6",q:"Spitalul Clinic CF 1 Witting, Calea Plevnei 142-144, București"},
 mil:{sh:"Military",n:"Central Military Hospital",a:"Calea Plevnei 134",q:"Spitalul Universitar de Urgență Militar Central Dr. Carol Davila, București"},
 nord:{sh:"Provita Nord",n:"Provita Nord Hospital",a:"There is more than one Nord hospital. Ask your group leader which one."}});
Object.assign(SUBJ,{
 gen:["Genetics","#d9f2d0",""],an1:["Anatomy and Embryology","#fbe3d6",""],mib:["Medical Informatics and Biostatistics","#b4c6e7",""],
 eth:["Medical Etymology and Terminology","#e59edd",""],ro1:["Romanian Language","#d9d9d9",""],bch:["Biochemistry","#ffe08a",""],
 mcb:["Molecular and Cellular Biology","#9df0e8",""],pe:["Physical Education","#e4e0ee",""],
 mse:["Medical Semiology","#a5f3f5","Lecturer Simona Soare"],sse:["Surgical Semiology","#ffd466","Assoc. Prof. Cosmin Moldovan"],pha:["Pharmacology","#bdd6ee","Assoc. Prof. Corina Seiman"],
 fex:["Functional Explorations","#e4e0ee",""],all:["Allergology and Clinical Immunology","#cfcfcf","Dr. Moicianu Șovărel"],pph:["Physiopathology","#ffb8ff","Prof. R. Nemes"],
 pan:["Pathological Anatomy","#b5dc8a","Lecturer Cătălin Pechianu"],hyg:["Hygiene","#ffff66","Prof. D. Manastireanu"]});
Object.assign(BRIEF,{gen:"Genetics",an1:"Anatomy",mib:"Med Info",eth:"Etymo",ro1:"Romanian",bch:"Biochem",mcb:"Cell Bio",pe:"Phys. Ed.",mse:"Med Semio",sse:"Surg Semio",pha:"Pharma",fex:"Funct. Expl.",all:"Allergo",pph:"Physio-path",pan:"Path Anat",hyg:"Hygiene"});

// weekday, start, end, subject, type, place, room, groups, weeks, elective, who teaches it
const rowsTT=l=>l.map(r=>({wd:r[0],s:r[1],e:r[2],subj:r[3],type:r[4],place:r[5],room:r[6],g:r[7].split(" "),wk:r[8]||"",el:!!r[9],by:r[10]||"",sid:[r[0],r[1].replace(":",""),r[3],r[7].replace(/ /g,"-")].join("_")}));
const rowsEX=l=>l.map(r=>({id:r[0],date:r[1],s:r[2],e:r[3],subj:r[4],title:r[5],fmt:"",place:r[6],room:r[7],warn:"",info:r[8]||""}));
const rowsTK=l=>l.map(r=>({id:r[0],due:r[1],title:r[2],note:r[3]}));
const G1="E11 E12 E13 E14",G3="E31 E32 E33 E34 E35",AMPH="Amphitheatre, floor 3";
const shared=TASKS.filter(t=>["fees","inst3","inst4","sem2"].includes(t.id)).map(t=>[t.id,t.due,t.title,t.note]);

FILES["medicine-en-1"]={SUBJ:["gen","an1","mib","eth","ro1","bch","mcb","pe"],INSTAL:[["2026-09-25","First instalment (7 August if you were admitted in the first session)"],...INSTAL.slice(1)],COST:["13,500","16,500"],DATES:{back:"2027-01-04"},
 UP:["Year II","45","120 for Year III, 165 for Year IV, 240 for Year V, 285 for Year VI"],EXNOTE:" It does not list tests for the practicals.",
 TT:rowsTT([
 [1,"08:00","09:00","gen",L,"obr","Main Hall",G1],[1,"09:00","11:00","gen",P,"obr","","E11 E12"],[1,"11:00","13:00","gen",P,"obr","","E13 E14"],
 [1,"12:00","15:00","an1",P,"ior","IOR1, lab D06","E11"],[1,"15:00","18:00","an1",P,"ior","IOR1, lab D06","E12"],
 [1,"14:00","16:00","mib",P,"tn","M203","E14"],[1,"16:00","18:00","pe","Other","dorm","","E13 E14","even?"],
 [2,"08:00","10:00","mib",P,"tn","M203","E11","","","Assoc. Prof. C. Apostolescu"],[2,"10:00","12:00","mib",P,"tn","M203","E12","","","Assoc. Prof. C. Apostolescu"],
 [2,"14:00","16:00","eth",L,"ior","",G1,"","EL"],[2,"16:00","17:00","ro1",S,"tn",AMPH,"E11 E12"],[2,"17:00","18:00","ro1",S,"tn",AMPH,"E13 E14"],[2,"18:00","19:00","ro1",L,"tn","",G1],
 [3,"08:00","10:00","an1",L,"ior","IOR2, hall A302",G1],[3,"10:00","12:00","bch",L,"ior","IOR2, hall A302",G1],[3,"12:00","14:00","bch",P,"ior","IOR, lab 503","E11"],
 [4,"08:00","10:00","mib",P,"tn","M203","E14"],[4,"10:00","12:00","mib",L,"tn","Hall M104",G1,"odd"],[4,"10:00","12:00","mcb",L,"tn","Hall M104",G1,"even"],
 [4,"12:00","14:00","mcb",P,"caj","Cell Biology lab","E14"],[4,"14:00","16:00","mcb",P,"caj","Cell Biology lab","E12"],[4,"16:00","18:00","mcb",P,"caj","Cell Biology lab","E11"],[4,"18:00","20:00","mcb",P,"caj","Cell Biology lab","E13"],
 [4,"14:00","17:00","an1",P,"ior","IOR2, lab D06","E13"],
 [5,"08:00","10:00","bch",P,"ior","IOR2, lab L502","E12"],[5,"10:00","12:00","bch",P,"ior","IOR2, lab L502","E13"],[5,"12:00","14:00","bch",P,"ior","IOR2, lab L502","E14"],
 [5,"14:00","16:00","pe","Other","dorm","","E11 E12","odd?","","Asist. Dr. B. Urichianu"],[5,"16:00","19:00","an1",P,"ior","IOR2, lab D06","E14"]]),
 EXAMS:rowsEX([
 ["mib","2027-01-18","10:00","11:00","mib","Medical Informatics and Biostatistics","ior","Hall A103"],
 ["ro1","2027-01-19","16:30","18:00","ro1","Romanian","ior","Hall A103"],
 ["an1","2027-01-24","08:00","","an1","Anatomy","ior","Anatomy lab","If you are taking this exam again, come at 16:00."],
 ["bch","2027-01-27","17:00","18:00","bch","Biochemistry","ior","Lab 502"],
 ["gen","2027-02-01","08:00","10:00","gen","Genetics","obr",""],
 ["mcb","2027-02-02","10:00","12:00","mcb","Molecular and Cellular Biology","tn","M204"]]),
 TASKS:rowsTK([...shared,
 ["mib13","2027-01-08","Ask about the Medical Informatics practical of E13","The faculty file has none for E13, and two for E14 (Monday 14:00 and Thursday 08:00). One of them may be for E13."],
 ["pewk","2027-01-08","Check the weeks of Physical Education","The file shows it every 2 weeks: odd weeks for E11 and E12, even weeks for E13 and E14, but it does not say so in words."],
 ["cajal","2027-01-08","Find out where the N. Cajal Institute lab is","The file gives no address. Add it as a note on the class."],
 ["ethex","2027-01-08","Ask how Medical Etymology is marked","It is optional and is not in the winter exam list."],
 ["credits","2027-09-06","Remind everyone about the credit deadline","At least 45 credits by 20 September to move to Year II."]])};

FILES["medicine-en-3"]={SUBJ:["mse","sse","pha","fex","all","pph","pan","hyg"],INSTAL,COST:["11,000","14,000"],DATES:{back:"2027-01-04"},
 UP:["Year IV","165","240 for Year V, 285 for Year VI"],EXNOTE:" It does not list tests for the practicals.",
 TT:rowsTT([
 [1,"08:00","12:00","mse",P,"mil","","E31","","","Lecturer Alice Munteanu"],[1,"08:00","12:00","sse",P,"wit","","E32","","","Assoc. Prof. Cosmin Moldovan"],[1,"08:00","12:00","mse",P,"mil","","E33","","","Univ. Assist. Dr. Alexandru Popescu"],
 [1,"15:00","16:00","fex",L,"ior","IOR2",G3,"","EL"],[1,"16:00","17:00","pha",S,"ior","IOR2, lab L202","E31","","","Assoc. Prof. Corina Seiman"],[1,"17:00","18:00","pha",S,"ior","IOR2, lab L202","E33 E35","","","Assoc. Prof. Corina Seiman"],[1,"18:00","20:00","pha",L,"ior","IOR2, hall A302",G3],
 [2,"10:00","12:00","all",P,"ior","IOR2, lab L101","E31","odd?"],[2,"10:00","12:00","all",P,"ior","IOR2, lab L101","E32","even?"],[2,"08:00","10:00","all",P,"ior","IOR2, lab L102","E33","odd?"],[2,"08:00","10:00","all",P,"ior","IOR2, lab L102","E35","even?"],
 [2,"08:00","12:00","sse",P,"nord","","E34","","","Lecturer Cristian Boru"],[2,"18:00","20:00","pph",L,"tn","Media Hall, floor 3",G3],
 [3,"08:00","10:00","all",L,"ior","IOR2, hall A402",G3,"some"],[3,"10:00","12:00","all",P,"ior","IOR2, lab L102","E34","odd?"],
 [3,"14:00","16:00","mse",L,"wit","Hospital hall",G3],[3,"16:00","18:00","sse",L,"wit","Hospital hall",G3],[3,"18:00","20:00","pan",L,"wit","Hospital hall",G3],
 [4,"08:00","10:00","hyg",P,"ior","IOR2, lab L202","E33 E34 E35","","","Prof. D. Manastireanu"],[4,"10:00","11:00","hyg",L,"ior","IOR2, hall A402",G3],[4,"11:00","13:00","hyg",P,"ior","IOR2, lab L202","E31 E32","","","Prof. D. Manastireanu"],
 [4,"14:00","18:00","mse",P,"mil","","E32","","","Lecturer Alice Munteanu"],[4,"14:00","18:00","sse",P,"wit","","E35","","","Assoc. Prof. Cosmin Moldovan"],
 [4,"14:00","16:00","pan",P,"ior","IOR2, lab D02","E33","","","Univ. Assist. Andreea Iorgescu"],[4,"16:00","18:00","pan",P,"ior","IOR2, lab D02","E34","","","Univ. Assist. Andreea Iorgescu"],[4,"18:00","20:00","pan",P,"ior","IOR2, lab D02","E31","","","Dr. E. Stoica Mustafa"],
 [4,"16:00","18:00","pph",P,"ior","IOR2, lab L101","E31","","","Prof. R. Nemes"],[4,"18:00","20:00","pph",P,"ior","IOR2, lab L101","E34","","","Prof. R. Nemes"],
 [5,"08:00","12:00","sse",P,"wit","","E31","","","Assoc. Prof. Cosmin Moldovan"],[5,"12:00","16:00","sse",P,"wit","","E33","","","Assoc. Prof. Cosmin Moldovan"],
 [5,"11:00","12:00","pha",S,"ior","IOR2, lab L303","E32 E34","","","Univ. Assist. Andrada Toma"],
 [5,"08:00","12:00","mse",P,"mil","","E35","","","Assoc. Prof. Alice Munteanu"],[5,"14:00","18:00","mse",P,"mil","","E34","","","Univ. Assist. Dr. Alexandru Popescu"],
 [5,"14:00","16:00","pph",P,"ior","IOR2, lab L202","E35"],[5,"16:00","18:00","pph",P,"ior","IOR2, lab L202","E33"],[5,"18:00","20:00","pph",P,"ior","IOR2, lab L202","E32"],
 [5,"16:00","18:00","pan",P,"ior","IOR2, lab D03","E32 E35","","","Lecturer Cătălin Pechianu"]]),
 EXAMS:rowsEX([
 ["pha","2027-01-18","17:00","19:00","pha","Pharmacology","ior","Hall A203"],
 ["pph","2027-01-19","18:00","20:00","pph","Physiopathology","tn","Media Hall, floor 3"],
 ["mse","2027-01-22","12:00","14:00","mse","Medical Semiology","wit",""],
 ["pan","2027-01-27","18:00","20:00","pan","Pathological Anatomy","wit",""],
 ["hyg","2027-01-29","12:00","14:00","hyg","Hygiene","ior","Hall A302"],
 ["sse","2027-02-02","16:00","18:00","sse","Surgical Semiology","wit",""],
 ["all","2027-02-04","12:00","13:00","all","Allergology","ior","Hall A302"]]),
 TASKS:rowsTK([...shared,
 ["allwk","2027-01-08","Ask which weeks Allergology is on","The file shows the lecture (Wednesday 08:00) and the practicals every 2 weeks, but it does not say which weeks. The practicals are set from the drawing, so check them."],
 ["hygwk","2027-01-08","Ask if the Hygiene practicals are every week","E33, E34 and E35 have the same lab at the same hour, so they may take turns."],
 ["nord","2027-01-08","Find out which Nord hospital E34 goes to","The file only says Provita Nord Hospital. Add the address as a note on the class."],
 ["fexhall","2027-01-08","Get the hall for Functional Explorations","The file only says IOR2. It is optional and is not in the winter exam list."],
 ["credits","2027-09-06","Remind everyone about the credit deadline","165 credits in total by 20 September to move to Year IV."]])};
const BUILTIN=[{id:"medicine-en-1",name:"Medicine in English, Year I",short:"Year I",groups:G1.split(" ")},HOME,{id:"medicine-en-3",name:"Medicine in English, Year III",short:"Year III",groups:G3.split(" ")}];
