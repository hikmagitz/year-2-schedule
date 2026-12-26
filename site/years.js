// Years I and III to VI, read from the faculty's own files (semester 1, 2026-2027):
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

/* ---------- Years IV to VI ----------
   https://www.utm.ro/wp-content/uploads/2026/10/MG.ME-An-4-Sem-1-2025_2026-Rev-1.pdf (2026-2027 inside)
   https://www.utm.ro/wp-content/uploads/2026/10/MG.ME-An-4-Sem-1-CLINICAL-PRACTICE-2026_2027-Rev-2.pdf (its title still says 2025-2026)
   https://www.utm.ro/wp-content/uploads/2026/10/MG.ME-An-5-Sem-1-2026_2027-Rev-1.pdf
   https://www.utm.ro/wp-content/uploads/2026/10/MG.ME-An-5-Sem-1-CLINICAL-PRACTICE-2026_2027-Rev-2.pdf (it calls E55 "E56")
   https://www.utm.ro/wp-content/uploads/2026/11/MG.EN-An-6-Sem-1-2026_2027-Rev-3-1.pdf
   Weeks "w5-6" means teaching weeks 5 to 6. The Year VI clinical practice schedule for this year is not published. */
Object.assign(PLACES,{
 pon:{sh:"Ponderas",n:"Ponderas Hospital",a:"Strada Nicolae G. Caramfil 85A, Sector 1",q:"Ponderas Academic Hospital, Strada Nicolae G. Caramfil 85A, București"},
 col:{sh:"Colentina",n:"Colentina Hospital",a:"Șoseaua Ștefan cel Mare 19-21, Sector 2",q:"Spitalul Clinic Colentina, Șoseaua Ștefan cel Mare 19-21, București"},
 san:{sh:"Sanador",n:"Sanador Hospital",a:"Strada Doctor Sergiu Dumitru 26-28, Sector 1",q:"Spitalul Clinic Sanador, București"},
 ilf:{sh:"Ilfov Hospital",n:"Ilfov County Hospital",a:"Bulevardul Basarabia 49-51, Sector 2",q:"Spitalul Clinic Județean de Urgență Ilfov, Bulevardul Basarabia 49-51, București"},
 mon:{sh:"Monza",n:"Monza Hospital",a:"Strada Tony Bulandra 27, Sector 2",q:"Spitalul Monza, Strada Tony Bulandra 27, București"},
 aer:{sh:"INMAS",n:"National Institute of Aerospace Medicine (INMAS)",a:"Strada Mircea Vulcănescu 88, inside the Central Military Hospital",q:"Institutul Național de Medicină Aeronautică și Spațială, Strada Mircea Vulcănescu 88, București"},
 mlf:{sh:"Medlife",n:"Medlife Hospital",a:"There is more than one Medlife hospital. Ask your group leader which one."},
 pal:{sh:"Pallady",n:"Imaging Center Pallady",a:"Address not in the timetable. Ask your group leader."}});
Object.assign(SUBJ,{
 int:["Internal Medicine","#a5f3f5","Assoc. Prof. Alice Munteanu"],por:["Pediatric Orthopedics","#d9f2d0","Lecturer C. Vlad"],gsu:["General Surgery","#ffd466",""],psy:["Psychiatry","#e59edd","Lecturer Andrei Bondar"],
 psu:["Pediatric Surgery","#ffb8ff","Dr. Denisa Maria Cănuț"],oph:["Ophthalmology","#bdd6ee","Lecturer Daniela Manasia"],onc:["Medical Oncology","#b5dc8a","Dr. Andrei Popescu"],plc:["Palliative Care","#fbe3d6","Lecturer Alin Kraft"],
 pls:["Plastic Surgery and Reconstructive Microsurgery","#fbe3d6","Lecturer Dan Stana"],nsu:["Neurosurgery","#e59edd","Lecturer Dan Benția"],rad:["Radiology and Medical Imaging","#bdd6ee","Lecturer Dragoș Cuzino"],
 reh:["Physical and Rehabilitation Medicine","#b5dc8a","Assoc. Prof. Diana Lidia Tache Codreanu"],omf:["Oral and Maxillofacial Surgery","#ffb8ff","Prof. Ana Căruntu"],mis:["Minimally Invasive Surgery","#a5f3f5","Lecturer Alin Kraft"],sms:["Surgical Skills, module 2","#d9d9d9",""],
 cli:["Clinical Practice","#d9d9d9",""],ped:["Pediatrics","#ffb8ff","Lecturer Laura Ion"],gyn:["Gynecology","#e59edd","Assoc. Prof. Ovidiu Nicodin"],frm:["Forensic Medicine","#bdd6ee","Lecturer Horia Rață"],hem:["Hematology","#ffb3a7","Assoc. Prof. M. Andreescu"],
 aic:["Intensive Care and Anesthesiology","#a5f3f5","Assoc. Prof. Gorecki"],fam:["Family Medicine","#b5dc8a","Dr. Cătălina Chirulescu"],rsm:["Scientific and Research Methodology","#ffd466","Dr. Gavan"],eac:["Ethics and Academic Integrity","#fbe3d6","Assoc. Prof. Elena Rusu"]});
Object.assign(BRIEF,{int:"Internal Med",por:"Ped Ortho",gsu:"Gen Surg",psy:"Psychiatry",psu:"Ped Surg",oph:"Ophthal",onc:"Oncology",plc:"Palliative",pls:"Plastic Surg",nsu:"Neuro-surg",rad:"Radiology",reh:"Rehab",omf:"Maxillo-facial",mis:"Min. Inv. Surg",sms:"Surg Skills",cli:"Clinical",ped:"Pediatrics",gyn:"Gyneco",frm:"Forensic",hem:"Hemato",aic:"Intensive Care",fam:"Family Med",rsm:"Research",eac:"Ethics"});
const G4="E41 E42 E43 E44 E45",G5="E51 E52 E53 E54 E55",G6="E61 E62 E63 E64 E65";
// clinical practice in the mornings: [weekday, end] and, for each group, "weeks subject place teacher"
const rota=(days,o)=>Object.entries(o).flatMap(([g,l])=>l.flatMap(x=>{const[w,sj,pl,...by]=x.split(" ");return days.map(([d,e])=>[d,"08:00",e,sj,P,pl==="-"?"":pl,"",g,"w"+w,"",by.join(" ")])}));
const longTasks=l=>rowsTK([...shared,...l]);

FILES["medicine-en-4"]={SUBJ:["int","por","gsu","psy","psu","oph","onc","plc"],INSTAL,COST:["10,000","12,000"],DATES:{back:"2027-01-04"},
 UP:["Year V","240","285 for Year VI"],EXNOTE:" It does not list tests for the practicals.",
 TT:rowsTT([
 [1,"12:00","14:00","plc",P,"aer","","E41 E42","odd?"],[1,"12:00","14:00","plc",P,"aer","","E43","even?"],[1,"16:00","18:00","int",L,"mil","Main Hall",G4],[1,"18:00","20:00","por",L,"gom","Amphitheatre",G4],
 [2,"18:00","20:00","gsu",L,"wit","Amphitheatre",G4,"","","Assoc. Prof. Cosmin Moldovan"],
 [3,"13:00","15:00","psy",L,"gom","G2 amphitheatre",G4],[3,"17:30","19:00","psu",L,"pon","Amphitheatre",G4],
 [4,"14:00","16:00","oph",L,"wit","Amphitheatre",G4],
 [5,"08:00","10:00","plc",P,"aer","","E45","odd?"],[5,"08:00","10:00","plc",P,"aer","","E44","even?"],[5,"15:00","17:00","onc",L,"ior","IOR2, hall A203",G4],[5,"18:00","19:00","plc",L,"ior","IOR2, hall A302",G4],
 ...rota([[1,"11:00"],[2,"12:00"],[3,"12:00"],[4,"11:00"]],{
 E41:["1-2 psy mlf Lecturer A. Bondar","3-4 psu pon Dr. D. Cănuț","5-6 gsu wit Assoc. Prof. C. Moldovan","7-8 por gom Lecturer C. Vlad","9-10 int mil Dr. A. Popescu","11-12 oph wit Lecturer D. Manasia","13-14 onc col Dr. A. Popescu"],
 E42:["1-2 onc col Dr. A. Popescu","3-4 por gom Lecturer C. Vlad","5-6 oph wit Lecturer D. Manasia","7-8 gsu wit Assoc. Prof. C. Moldovan","9-10 psu pon Dr. D. Cănuț","11-12 psy mlf Lecturer A. Bondar","13-14 int mil Assoc. Prof. A. Munteanu"],
 E43:["1-2 psy mlf Lecturer A. Bondar","3-4 onc col Dr. A. Popescu","5-6 int mil Assoc. Prof. A. Munteanu","7-8 psu pon Dr. D. Cănuț","9-10 por gom Dr. S. Carp","11-12 gsu wit Assoc. Prof. C. Moldovan","13-14 oph gom Lecturer O. Merticariu"],
 E44:["1-2 int mil Assoc. Prof. A. Munteanu","3-4 gsu san Lecturer D. Romanescu","5-6 psu pon Dr. D. Cănuț","7-8 onc col Dr. A. Popescu","9-10 oph gom Lecturer O. Merticariu","11-12 psy mlf Lecturer A. Bondar","13-14 por gom Dr. C. Vreme"],
 E45:["1-2 oph wit Lecturer D. Manasia","3-4 int mil Assoc. Prof. L. Chiriac","5-6 onc col Dr. A. Popescu","7-8 psy mlf Lecturer A. Bondar","9-10 gsu wit Assoc. Prof. C. Moldovan","11-12 por gom Lecturer C. Vlad","13-14 psu pon Dr. D. Cănuț"]})]),
 EXAMS:rowsEX([
 ["int","2027-01-18","16:00","18:00","int","Internal Medicine","mil",""],
 ["psu","2027-01-20","14:00","16:00","psu","Pediatric Surgery","nord",""],
 ["plc","2027-01-22","17:00","19:00","plc","Palliative Care","ior","Hall A103"],
 ["por","2027-01-25","16:00","18:00","por","Pediatric Orthopedics","ior","Hall A103"],
 ["psy","2027-01-27","15:00","17:00","psy","Psychiatry","ior","Hall A103"],
 ["onc","2027-01-29","15:00","17:00","onc","Medical Oncology","ior","Hall A103"],
 ["gsu","2027-02-01","14:30","16:30","gsu","General Surgery","wit",""],
 ["oph","2027-02-03","11:00","13:00","oph","Ophthalmology","wit",""]]),
 TASKS:longTasks([
 ["clinyr","2027-01-08","Check the clinical practice schedule","The faculty posted it for 2026-2027, but its title still says 2025-2026. Ask if it is the right one."],
 ["plcwk","2027-01-08","Ask which weeks the Palliative Care practicals are on","The file draws them every 2 weeks, but it does not say which weeks. They are set from the drawing, so check them."],
 ["psuhr","2027-01-08","Check the hours of the Pediatric Surgery lecture","Wednesday, 17:30 to 19:00 is read from the drawing. The file gives no exact hour."],
 ["medl","2027-01-08","Find out which Medlife hospital Psychiatry uses","The file only says Medlife. The exam of Pediatric Surgery is at \u201cNord Hospital\u201d, also without an address."],
 ["credits","2027-09-06","Remind everyone about the credit deadline","240 credits in total by 20 September to move to Year V."]])};

FILES["medicine-en-5"]={SUBJ:["pls","nsu","rad","gsu","reh","omf","mis","sms"],INSTAL,COST:["8,500","10,000"],DATES:{back:"2027-01-04"},
 UP:["Year VI","285",""],EXNOTE:" It does not list tests for the practicals.",
 TT:rowsTT([
 [1,"12:00","14:00","pls",L,"ior","IOR2, lab L201",G5],[1,"18:00","20:00","nsu",L,"ior","IOR2, hall A402",G5],
 [2,"14:00","16:00","rad",L,"ior","IOR2, hall A402",G5],[2,"16:00","18:00","gsu",L,"ior","IOR2, hall A402",G5,"","","Assoc. Prof. Florin Botea"],
 [3,"15:00","17:00","reh",L,"ior","IOR2, hall A402",G5],[4,"16:00","18:00","omf",L,"aer","",G5,"w3-9"],[5,"15:00","17:00","mis",L,"wit","",G5],
 ...rota([[1,"12:00"],[2,"12:00"],[3,"11:00"],[4,"11:00"]],{
 E51:["1-2 sms nord Assoc. Prof. D. Ulmeanu","3-4 rad pal Lecturer D. Cuzino","5-6 pls - Lecturer M. Stana","7-8 reh ilf Dr. T. Dermengiu","9-10 gsu san Lecturer D. Romanescu","11-12 mis nord Lecturer C. Boru","14-14 nsu san Lecturer R. Benția"],
 E52:["1-1 nsu san Lecturer R. Benția","3-4 mis aer Lecturer A. Kraft","5-6 rad pal Lecturer D. Cuzino","7-8 gsu san Assoc. Prof. F. Botea","9-10 reh ilf Lecturer C. Blendea","11-12 sms col Assoc. Prof. D. Potecă","13-14 pls - Lecturer M. Stana"],
 E53:["1-2 gsu san Assoc. Prof. F. Botea","3-4 reh col Assoc. Prof. D. Tache","5-6 mis aer Lecturer A. Kraft","7-7 nsu san Lecturer R. Benția","9-10 sms col Assoc. Prof. D. Potecă","11-12 pls - Lecturer M. Stana","13-14 rad pal Lecturer D. Cuzino"],
 E54:["2-2 nsu san Lecturer R. Benția","3-4 pls - Lecturer M. Stana","5-6 sms aer Lecturer A. Kraft","7-8 reh col Assoc. Prof. D. Tache","9-10 rad pal Lecturer D. Cuzino","11-12 gsu san Lecturer D. Romanescu","13-14 mis aer Lecturer A. Kraft"],
 E55:["1-2 sms aer Lecturer A. Kraft","3-4 gsu san Assoc. Prof. F. Botea","5-6 reh col Assoc. Prof. D. Tache","7-8 mis nord Lecturer C. Boru","9-10 pls - Lecturer M. Stana","11-12 rad pal Lecturer D. Cuzino","13-13 nsu san Lecturer R. Benția"]})]),
 EXAMS:rowsEX([
 ["reh","2027-01-18","14:00","15:30","reh","Medical Rehabilitation","ior","Palade hall, IOR2"],
 ["mis","2027-01-21","15:00","16:00","mis","Minimally Invasive Surgery","wit",""],
 ["gsu","2027-01-22","12:00","14:00","gsu","General Surgery","ior","Palade hall, IOR2"],
 ["rad","2027-01-25","14:00","16:00","rad","Radiology and Medical Imaging","ior","Hall A103"],
 ["nsu","2027-01-29","16:00","18:00","nsu","Neurosurgery","ior","Hall A302"],
 ["omf","2027-02-01","16:00","18:00","omf","Oral and Maxillofacial Surgery","ior","Hall A302"],
 ["pls","2027-02-05","10:00","12:00","pls","Plastic Surgery and Reconstructive Microsurgery","ior","Hall A103"]]),
 TASKS:longTasks([
 ["e56","2027-01-08","Check the clinical practice of E55","The clinical schedule has no E55. It has a group called E56 instead, and the site uses that line for E55."],
 ["plsw","2027-01-08","Find out where the Plastic Surgery practice is","The clinical schedule gives the teacher but no hospital."],
 ["pally","2027-01-08","Get the missing addresses","Imaging Center Pallady and Provita Nord Hospital have no address in the file."],
 ["credits","2027-09-06","Remind everyone about the credit deadline","285 credits in total by 20 September to move to Year VI."]])};

FILES["medicine-en-6"]={SUBJ:["cli","ped","rsm","eac","gyn","frm","hem","aic","fam"],INSTAL,COST:["8,000","9,500"],DATES:{back:"2027-01-04"},UP:[],EXNOTE:" It does not list tests for the practicals.",
 MISSING:"The faculty has not published this year's clinical practice schedule for Year VI. The site shows the hours, not the hospital.",
 TT:rowsTT([
 [1,"08:00","12:00","cli",P,"","",G6],[1,"12:00","14:00","ped",L,"pon","Main Amphitheatre",G6],[1,"16:00","18:00","rsm",L,"tn","",G6,"odd?"],[1,"16:00","18:00","eac",L,"tn","",G6,"even?"],
 [2,"08:00","12:00","cli",P,"","",G6],[2,"14:00","16:00","gyn",L,"wit","Amphitheatre",G6],
 [3,"08:00","11:00","cli",P,"","",G6],[3,"12:00","14:00","frm",L,"ior","IOR2, hall A302",G6],[3,"14:00","16:00","frm",S,"ior","IOR2, lab L102","E61 E62"],[3,"16:00","18:00","frm",S,"ior","IOR2, lab L102","E63 E64"],[3,"18:00","20:00","frm",S,"ior","IOR2, lab L102","E65","","","Dr. Iustin Dragomir"],
 [4,"08:00","11:00","cli",P,"","",G6],[4,"14:00","16:00","hem",L,"ior","IOR2, lab L403",G6],[4,"17:00","19:00","aic",L,"mon","Amphitheatre",G6],
 [5,"07:00","14:00","cli",P,"","",G6],[5,"16:00","18:00","fam",L,"ior","IOR2, hall A302",G6]]),
 EXAMS:rowsEX([
 ["gyn","2027-01-18","16:00","18:00","gyn","Gynecology","wit",""],
 ["hem","2027-01-21","14:00","16:00","hem","Hematology","ior","Palade hall, IOR2"],
 ["ped","2027-01-25","16:00","18:00","ped","Pediatrics","ior","Hall A203"],
 ["aic","2027-01-28","17:00","19:00","aic","Intensive Care and Anesthesiology","mon",""],
 ["fam","2027-02-02","16:00","18:00","fam","Family Medicine","ior","Palade hall, IOR2"],
 ["frm","2027-02-04","14:00","16:00","frm","Forensic Medicine","ior","Hall A302"]]),
 TASKS:longTasks([
 ["clin6","2027-01-08","Get this year's clinical practice schedule","The faculty page only has last year's for Year VI. When you have it, add the hospital to each morning."],
 ["ethwk","2027-01-08","Check the weeks of Research Methodology and Ethics","They share Monday 16:00. The file shows them every 2 weeks, but it does not say which one is first."],
 ["tnhall","2027-01-08","Get the hall at Timpuri Noi","Research Methodology and Ethics only say Timpuri Noi."]])};
const yr=(n,r,g)=>({id:"medicine-en-"+n,name:"Medicine in English, Year "+r,short:"Year "+r,groups:g.split(" ")});
const BUILTIN=[yr(1,"I",G1),HOME,yr(3,"III",G3),yr(4,"IV",G4),yr(5,"V",G5),yr(6,"VI",G6)];
