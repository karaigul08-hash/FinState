export const LEVELS=[{name:'Новичок',min:0,k:1},{name:'Участник',min:75,k:1.05},{name:'Активист',min:200,k:1.08},{name:'Лидер',min:400,k:1.12},{name:'Амбассадор',min:700,k:1.15}];
export const ACTIVITIES=[
 {id:'task',name:'Небольшая задача команды',base:20,xp:20},
 {id:'community',name:'Вклад в жизнь университета',base:25,xp:25},
 {id:'material',name:'Учебный материал',base:40,xp:40},
 {id:'mentor',name:'Наставничество',base:45,xp:45},
 {id:'lecture',name:'Передача знаний',base:50,xp:50},
 {id:'research',name:'Этап исследования / бизнес-кейса',base:100,xp:80},
 {id:'solution',name:'Решение для внедрения',base:400,xp:100,bonus:true},
 {id:'module',name:'Переработка учебного модуля',base:450,xp:120,bonus:true},
 {id:'mvp',name:'Работающий MVP',base:600,xp:150,bonus:true}
];
export const level=xp=>[...LEVELS].reverse().find(x=>xp>=x.min)||LEVELS[0];
export function award(base,xp,I=0,P=0,S=0){return Math.floor(base*Math.round(level(xp).k*100)/100)+Math.floor(base*I*(25+15*P+10*S)/100);}
export function semesterOf(date=new Date()){
 const d=new Date(date),y=d.getFullYear(),m=d.getMonth();
 return m>=8?`${y}-fall`:m===0?`${y-1}-fall`:`${y}-spring`;
}
export function semesterAchievements(items,now=new Date()){
 return items.filter(a=>a.date&&semesterOf(a.date+'T12:00:00')===semesterOf(now));
}
export function rating(items,now=new Date()){
 const weights=[.30,.30,.15,.15,.10],current=semesterAchievements(items,now);
 return Math.round(weights.reduce((s,w,c)=>s+w*Math.min(100,current.filter(x=>x.category===c&&x.status==='approved').map(x=>x.points||30).sort((a,b)=>b-a).slice(0,3).reduce((a,b)=>a+b,0)),0)*100)/100;
}
export const dateKey=d=>{const x=new Date(d);return `${x.getFullYear()}-${String(x.getMonth()+1).padStart(2,'0')}-${String(x.getDate()).padStart(2,'0')}`;};
export function nextLesson(lessons,subject,date){return lessons.filter(x=>x.subject===subject&&x.date>date).sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time))[0]||null;}
export function approveAchievement(state,id){
 const a=state.achievements.find(x=>x.id===id);
 if(!a||a.status!=='pending')throw Error('Этот результат уже рассмотрен');
 const kind=ACTIVITIES.find(x=>x.id===a.type);if(!kind)throw Error('Неизвестный вид результата');
 const fc=a.portfolioOnly?0:award(kind.base,state.xp),xp=a.portfolioOnly?0:kind.xp;
 a.status='approved';a.points=a.points||30;a.reviewedAt=new Date().toISOString();a.fc=fc;
 if(!a.portfolioOnly){state.balance+=fc;state.xp+=xp;state.transactions.unshift({id:'award-'+id,title:a.title,amount:fc,xp,date:dateKey(new Date()),detail:`${kind.base} FC × ${level(state.xp-xp).k.toFixed(2)} · подтверждено преподавателем`,achievementId:id});}
 return {fc,xp};
}
export function purchase(state,item,period){
 if(!item)throw Error('Товар не найден');
 if(item.singleAccess&&state.purchases.some(p=>p.itemId===item.id))throw Error('Доступ уже приобретён');
 if(!Number.isFinite(item.price)||item.price<=0)throw Error('Неверная стоимость');
 if(state.balance<item.price)throw Error('Недостаточно FinCoin');
 if(item.stock<=0)throw Error('Места закончились');
 const used=state.purchases.filter(x=>x.itemId===item.id&&(item.period==='year'?x.year===period.year:x.semester===period.semester)).length;
 if(item.limit&&used>=item.limit)throw Error('Личный лимит на этот период исчерпан');
 const record={id:crypto.randomUUID(),itemId:item.id,title:item.name,price:item.price,date:dateKey(new Date()),semester:period.semester,year:period.year};
 state.balance-=item.price;item.stock--;state.purchases.unshift(record);
 state.transactions.unshift({id:'buy-'+record.id,title:item.name,amount:-item.price,xp:0,date:record.date,detail:'Выдано в учебном каталоге'});return record;
}
export function matchScore(profile,project){
 if(profile.hours<3||profile.hours<project.hours||project.joined>=project.capacity)return null;
 const overlap=project.tags.filter(x=>profile.interests.includes(x)).length/Math.max(1,project.tags.length);
 const axes=project.competencies||[0,1],skills=axes.reduce((sum,k)=>sum+(profile.skills?.[k]||0),0)/Math.max(1,axes.length);const readiness=Math.min(1,skills/(project.difficulty==='Базовый'?60:85))*30;return Math.round(overlap*50+readiness+(1-project.joined/project.capacity)*20);
}
export const escapeHTML=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

export const SKILLS=['Python','SQL','Математика','Machine Learning','Визуализация','Финансы'];
export const STRATEGIES=[
 {id:'analyst',name:'Аналитик данных в финтехе',target:[85,90,75,55,90,85],interests:['Анализ данных','Финтех'],priority:['SQL','Финансы','Математика']},
 {id:'ml',name:'Исследователь машинного обучения',target:[90,75,90,90,75,70],interests:['Машинное обучение','Анализ данных'],priority:['Математика','SQL','Финансы']},
 {id:'engineer',name:'Инженер данных',target:[90,95,65,55,75,60],interests:['Продуктовая разработка','Анализ данных'],priority:['SQL','Математика','Финансы']}
];
export function applyStrategy(profile,id){const strategy=STRATEGIES.find(s=>s.id===id);if(!strategy)throw Error('Выберите направление развития');profile.strategy=id;profile.target=[...strategy.target];profile.interests=[...new Set([...strategy.interests,...profile.interests])].slice(0,8);return profile;}
export function recommendedCourses(profile,courses){const st=STRATEGIES.find(s=>s.id===profile.strategy)||STRATEGIES[0];return [...courses].sort((a,b)=>{const score=c=>Math.max(0,profile.target[SKILLS.indexOf(c.skill)]-profile.skills[SKILLS.indexOf(c.skill)])+(3-st.priority.indexOf(c.skill))*15;return score(b)-score(a);});}
export function confirmSkill(state,index,amount,source,ref,type='submission'){if(!Number.isInteger(index)||index<0||index>=SKILLS.length||!Number.isFinite(amount))return;state.profile.skillHistory??=[];if(state.profile.skillHistory.some(x=>x.ref===ref&&x.type===type))return;const before=state.profile.skills[index];state.profile.skills[index]=Math.min(100,before+amount);state.profile.skillHistory.push({index,amount:state.profile.skills[index]-before,source,ref,type,date:dateKey(new Date())});}
export function demoLessons(today){const out=[],subjects=['python','math','finance','sql'],patterns={0:[],1:[0],2:[0,3],3:[1,0,3,2],4:[3,0,1],5:[1,0,2],6:[2,3]};for(let d=-14;d<45;d++){const x=new Date(today+'T12:00:00');x.setDate(x.getDate()+d);const date=dateKey(x);patterns[x.getDay()].forEach((s,k)=>out.push({id:`l-${date}-${k}`,date,time:['09:00','10:40','13:00','14:40'][k],end:['10:30','12:10','14:30','16:10'][k],subject:subjects[s],room:['Ауд. 312','Ауд. 405','Ауд. 208','Ауд. 312'][s],type:k===0?'Лекция':'Семинар',group:'ПМ26-4'}));}return out;}
export function migrateState(s,today=dateKey(new Date())){if(!s?.profile)return s;s.profile.extraSkills??=[];s.profile.skillHistory??=[];if(!s.profile.strategy){s.profile.strategy='analyst';s.profile.target=[...STRATEGIES[0].target];}if(!s.uiRevision){s.lessons=demoLessons(today);s.uiRevision=2;}return s;}
export function notificationTarget(n,state){
 if(n.action)return {page:n.page,action:n.action,ref:n.ref,tab:n.tab,date:n.date,role:n.role};
 const text=n.text||'';let record;
 if(/Новая работа|Проверена работа/.test(text)){record=state.submissions.find(x=>text.endsWith(x.title));return {page:/Новая/.test(text)?'reviews':'learning',action:record?(/Новая/.test(text)?'review-submission':'submission-result'):null,ref:record?.id,role:/Новая/.test(text)?'teacher':'student'};}
 if(/материал|pandas|лекци/i.test(text)){record=state.materials.find(x=>text.endsWith(x.title))||state.materials.find(x=>x.id==='mat1');return {page:'learning',tab:'Библиотека',action:record?'read-material':null,ref:record?.id,role:'student'};}
 return {page:n.page,role:n.role||(n.page==='reviews'?'teacher':'student'),tab:n.page==='career'?'Проекты':n.page==='profile'?'Достижения':null};
}
