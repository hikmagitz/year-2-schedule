// Everything read from the documents lives here. Dates are YYYY-MM-DD, times HH:MM, Bucharest time.
const SRC={ex:"https://www.utm.ro/wp-content/uploads/2026/12/sesiunea-I-2026-2027_MLE.pdf",
 page:"https://www.utm.ro/en/faculty-of-medicine/secretarial-information/",
 fees:"https://www.utm.ro/wp-content/uploads/2026/07/Regulamentul-privind-nomenclatorul-de-taxe-pentru-anul-universitar-2026-2027.pdf",
 ects:"https://www.utm.ro/wp-content/uploads/2023/10/Regulation-ECTS_en.pdf"};

const PLACES={
 ior:{sh:"IOR",n:"IOR campus",a:"Strada Gheorghe Petrașcu 67A, Sector 3",ll:[44.43008,26.15202],side:"b",q:"Universitatea Titu Maiorescu, Strada Gheorghe Petrașcu 67A, București",i:"Faculty of Medicine: IOR1 and IOR2, Palade hall, anatomy lab, and the secretariat."},
 gom:{sh:"Gomoiu",n:"Gomoiu Hospital",a:"Bulevardul Basarabia 21, Sector 2",ll:[44.43297,26.14212],side:"t",q:"Spitalul Clinic de Copii Dr. Victor Gomoiu, Bulevardul Basarabia 21, București",i:"G2 hall and amphitheatre, inside the children's hospital."},
 tn:{sh:"Timpuri Noi",n:"Timpuri Noi, M Building",l:"M Building",a:"Calea Văcărești 189, Sector 4",ll:[44.4138,26.1150],side:"b",q:"Universitatea Titu Maiorescu, Calea Văcărești 189, București",i:"Halls M111 (floor 1) and M207 (floor 2). Media hall is on floor 3."},
 dorm:{sh:"Dormitory",n:"UTM Dormitory",a:"Bulevardul Gheorghe Șincai 16, Sector 4",ll:[44.41568,26.11085],side:"t",q:"Cămin Universitatea Titu Maiorescu, Bulevardul Gheorghe Șincai 16, București",i:"Physical education. The university lists dormitories C3 and C5 here, both with a gym."}};

// Subject colours follow the class timetable.
const SUBJ={
 sbs:["Social and Behavioural Sciences","#d9f2d0","Dr Andrei Bondar"],
 phy:["Physiology","#f2ceef","Pr. Ioana Munteanu"],
 bac:["Bacteriology","#caedfb","Pr. Magdalena Mitache"],
 ana:["Anatomy and Embryology","#fbe3d6","Pr. Sorin Tudorache"],
 his:["Histology","#ffff66","Pr. Laura Georgiana Necula"],
 phc:["Primary Health Care","#ff9933","Pr. Musat Simona"],
 hp:["Health Promotion","#c08000","Pr. Elena Rusu"],
 deo:["Deontology","#e4e0ee","Pr. Roxana Maria Nemes"],
 ro:["Romanian Language","#d9d9d9","Pr. Iulia Buza"],
 slp:["Sleep Physiology","#e59edd","Pr. Ioana Munteanu"]};

// The class timetable, from the file "Schedule y2s1". Deontology and Physical Education have no dates yet: the leader adds them on the site.
// weekday(1=Mon), start, end, subject, type, place, room, groups, weeks(odd/even/some), elective
const ALL="E21 E22 E23 E24",A="E21 E23",B="E22 E24",P="Practical",L="Lecture",S="Seminar";
const TT=[
[1,"13:00","15:00","sbs",L,"gom","",ALL],[1,"15:00","17:00","sbs",P,"gom","",ALL],[1,"17:00","19:00","phy",L,"gom","",ALL],
[2,"16:00","18:00","bac",L,"ior","",ALL],[2,"18:00","20:00","phy",P,"gom","",ALL],
[3,"08:00","10:00","hp",L,"ior","IOR2, hall A203",ALL,"","EL"],[3,"10:00","12:00","ana",L,"ior","IOR2, hall A402",ALL],
[3,"14:00","16:00","ana",P,"ior","IOR1, lab D06",A],[3,"16:00","17:30","his",P,"ior","IOR2, lab D01",A],
[3,"12:00","14:00","ana",P,"ior","IOR1, lab D06",B],[3,"14:30","16:00","his",P,"ior","IOR2, lab D01",B],
[3,"17:30","20:00","his",L,"ior","",ALL],
[4,"14:30","16:00","slp",L,"ior","",ALL,"","EL"],[4,"16:00","17:00","phc",L,"ior","",ALL],[4,"17:00","19:00","phc",P,"ior","",ALL],
[5,"08:00","10:00","bac",P,"ior","IOR2, lab L501",A],[5,"10:00","12:00","ana",P,"ior","IOR1, lab D06",A],
[5,"08:00","10:00","ana",P,"ior","IOR1, lab D06",B],[5,"10:00","12:00","bac",P,"ior","IOR2, lab L501",B]
].map(r=>({wd:r[0],s:r[1],e:r[2],subj:r[3],type:r[4],place:r[5],room:r[6],g:r[7].split(" "),wk:r[8]||"",el:!!r[9],sid:[r[0],r[1].replace(":",""),r[3],r[7].replace(/ /g,"-")].join("_")}));

// Short names for the small phone timetable.
const BRIEF={sbs:"Behav. Sci.",phy:"Physio",bac:"Bacterio",ana:"Anatomy",his:"Histo",phc:"PHC",hp:"Health Promo",deo:"Deonto",ro:"Romanian",slp:"Sleep"};

const EXAMS=[
["phypa","2027-01-12","16:00","","phy","Physiology practical","Two practical tests: ECG and spirometry","ior",""],
["anapa","2027-01-13","","","ana","Anatomy practical","Laboratory test","ior","Anatomy lab"],
["hispa","2027-01-13","15:00","","his","Histology practical","Recognise the type of cell and describe its features","ior",""],
["bacpa","2027-01-15","","","bac","Bacteriology practical","MCQ. A mark of 9 or 10 gives an extra point for the final","ior",""],
["phc","2027-01-18","17:00","19:00","phc","Primary Health Care","10 MCQ and 1 open question about the lecture","ior","Palade hall, IOR2"],
["sbs","2027-01-19","15:00","17:00","sbs","Behavioural Sciences","3 open questions","gom","","the class file says IOR, but the faculty says Gomoiu Hospital. Ask your group leader before you go."],
["ana","2027-01-23","08:00","15:00","ana","Anatomy","You pick 3 topics and write about them","ior","Anatomy lab","","If you are taking this exam again, come at 15:00."],
["his","2027-01-25","12:00","14:00","his","Histology","MCQ","ior","Palade hall, IOR2"],
["slp","2027-01-26","16:00","17:00","slp","Sleep Physiology","MCQ","ior","Hall S001","Health Promotion is at the same time."],
["hp","2027-01-26","16:00","18:00","hp","Health Promotion","1 presentation and 1 open question about the lecture","ior","Hall A203","Sleep Physiology is at the same time."],
["deo","2027-01-27","15:00","17:00","deo","Deontology","Choose a side and share your point of view. Topic: Beginning of life","tn","Media hall, floor 3"],
["bac","2027-01-29","12:00","14:00","bac","Bacteriology","MCQ","ior","Hall A103"],
["phy","2027-02-01","16:00","18:00","phy","Physiology","MCQ","ior","Hall A203"],
["ro","2027-02-02","17:00","19:00","ro","Romanian","Romanian exam for English speakers, essay for Romanians","ior","Hall A103","","The class file is dated 2026 by mistake. The faculty timetable confirms 2 February 2027."]
].map(r=>({id:r[0],date:r[1],s:r[2],e:r[3],subj:r[4],title:r[5],fmt:r[6],place:r[7],room:r[8],warn:r[9]||"",info:r[10]||""}));

const HOL={"2026-11-30":"St Andrew's Day","2026-12-01":"National Day","2026-12-25":"Christmas","2026-12-26":"Christmas","2027-01-01":"New Year","2027-01-02":"New Year","2027-01-06":"Baptism of Jesus Christ","2027-01-07":"Saint John the Baptist","2027-01-24":"Union of the Romanian Principalities","2027-04-30":"Orthodox Good Friday","2027-05-01":"International Labour Day","2027-05-02":"Orthodox Easter","2027-05-03":"Orthodox Easter","2027-06-01":"Children's Day"};
// Dates the leader can change: winter break, back to school, exams, semester 2, summer exams.
// The academic calendar has classes on 4 and 5 January. The class starts again on 8 January.
const DATES={wb:"2026-12-24",back:"2027-01-08",ex1:"2027-01-18",ex1e:"2027-02-07",s2:"2027-02-15",ex2:"2027-05-24",ex2e:"2027-06-13"};

const TASKS=[
["where","2027-01-11","Confirm where the Behavioural Sciences exam is","19 January, 15:00. The class file says IOR, the faculty timetable says Gomoiu Hospital."],
["hours","2027-01-08","Get the missing hours for two practical tests","Anatomy (13 January) and Bacteriology (15 January) have no hour in the class file."],
["parooms","2027-01-08","Get the rooms for the practical tests","Physiology, Histology and Bacteriology only say IOR."],
["phyclash","2027-01-08","Ask about the clash on 12 January","The Physiology practical starts at 16:00, when the Bacteriology lecture starts too."],
["slphp","2027-01-11","Find out who takes both Sleep Physiology and Health Promotion","Both exams start at 16:00 on 26 January. If anyone takes both, ask the secretariat."],
["labs","2027-01-08","Collect the names of people with missed labs","University regulation, art. 36: missed labs are normally made up in the last three teaching weeks, for a fee. This year's fee is 600 lei per lab."],
["fees","2027-01-15","Remind everyone about fees before the session","Only people who have paid the instalments due so far can sit the winter exams. The second one was due on 11 December. Resits from previous years cost 600 lei and differences 500 lei per exam. Email the receipt to the secretariat before the exam starts."],
["hplist","2027-01-20","Make the list of Health Promotion presentations","Name, topic and order for 26 January."],
["deolist","2027-01-20","Make the list of sides for Deontology","Who argues which side on Beginning of life, 27 January."],
["anaorder","2027-01-18","Ask how people are called for the Anatomy exam","It runs 08:00 to 15:00 on 23 January, so people may be able to come in turns."],
["inst3","2027-03-02","Remind everyone about the third tuition instalment","It is due on 9 March. After that, a penalty of 0.1% is added for each day."],
["inst4","2027-04-29","Remind everyone about the fourth tuition instalment","It is due on 7 May. All four must be paid to sit the summer exams."],
["credits","2027-09-06","Remind everyone about the credit deadline","120 credits in total by 20 September to move to Year III."],
["sem2","2027-02-10","Check for the semester 2 timetable","Classes restart on Monday 15 February. Send the new file to Claude or add the classes here."]
].map(r=>({id:r[0],due:r[1],title:r[2],note:r[3]}));

const INSTAL=[["2026-09-25","First instalment"],["2026-12-11","Second instalment"],["2027-03-09","Third instalment"],["2027-05-07","Fourth instalment"]];
const FEES=[["Resit this year, session I","250 lei"],["Resit this year, session II","500 lei"],["Exam failed or not taken in a previous year","600 lei"],["Difference exam","500 lei"],["Exam to improve a mark","500 lei"],["Redoing one practical lab","600 lei"]];

// The built-in classes. Years I and III are in years.js. Other classes are rows in the schedule_classes table; their leaders fill them in on the site.
const HOME={id:"medicine-en-2",name:"Medicine in English, Year II",short:"Year II",groups:["E21","E22","E23","E24"]};
const FILES={[HOME.id]:{TT,EXAMS,TASKS,INSTAL,SUBJ:Object.keys(SUBJ),COST:["12,500","15,500"],UP:["Year III","120","165 for Year IV, 240 for Year V, 285 for Year VI"],
  MISSING:"Deontology and Physical Education have no dates yet. They will show here when your group leader adds them.",EXNOTE:" The practical tests are only in the class file.",TUTOR:'<p><b>Year tutor:</b> Dr Ioana Munteanu, <a href="mailto:ioana.munteanu@prof.utm.ro">ioana.munteanu@prof.utm.ro</a> (from last year\'s list)</p>'}},NOFILES={TT:[],EXAMS:[],TASKS:[],INSTAL:[],SUBJ:[],COST:[],UP:[]};
