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
 return Math.round(overlap*50+(project.difficulty==='Базовый'?30:15)+(1-project.joined/project.capacity)*20);
}
export const escapeHTML=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
