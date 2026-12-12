// Campus state transitions are independent of rendering and use absolute deadlines.
export const DORMS=[
 {id:'balt',name:'На Балтийской',address:'ул. Балтийская, 10',photo:'assets/dorm-balt.jpg',photoSource:"https://msk1.ru/text/education/2025/11/16/76104238/",photoCredit:"Яндекс Карты / MSK1.RU"},
 {id:'gal',name:'На Бориса Галушкина',address:'ул. Бориса Галушкина, 11',photo:'assets/dorm-gal.jpg',photoSource:"https://zaprosotvet.ru/Organizations/y130327879044",photoCredit:"Яндекс Карты"},
 {id:'but',name:'На Бутырской',address:'ул. Бутырская, 79',photo:'assets/dorm-but.jpg',photoSource:"https://msk1.ru/text/education/2025/11/16/76104238/",photoCredit:"Яндекс Карты / MSK1.RU"},
 {id:'ker',name:'На Керченской',address:'ул. Керченская, 1А',photo:'assets/dorm-ker.jpg',photoSource:"https://msk1.ru/text/education/2025/11/16/76104238/",photoCredit:"Яндекс Карты / MSK1.RU"},
 {id:'kol',name:'На Коломенском проезде',address:'Коломенский проезд, 17',photo:'assets/dorm-kol.jpg',photoSource:"https://msk1.ru/text/education/2025/11/16/76104238/",photoCredit:"Яндекс Карты / MSK1.RU"},
 {id:'len51',name:'На Ленинградском проспекте, 51',address:'Ленинградский проспект, 51, корп. 2, 3',photo:'assets/dorm-len51.jpg',photoSource:"https://msk1.ru/text/education/2025/11/16/76104238/",photoCredit:"Яндекс Карты / MSK1.RU"},
 {id:'len55',name:'На Ленинградском проспекте, 55',address:'Ленинградский проспект, 55',photo:'assets/dorm-len55.jpg',photoSource:"https://msk1.ru/text/education/2025/11/16/76104238/",photoCredit:"Яндекс Карты / MSK1.RU"},
 {id:'nov',name:'На Новопесчаной',address:'ул. Новопесчаная, 15А',photo:'assets/dorm-nov.jpg',photoSource:"https://msk1.ru/text/education/2025/11/16/76104238/",photoCredit:"Яндекс Карты / MSK1.RU"}
];
export const GROUPS=['ПМ26-4б','ПМ26-5','ПМ26-6'];
export const FACULTIES=[['it','Информационные технологии и анализ больших данных'],['finance','Финансовый факультет'],['economics','Экономика и бизнес']];
export const SPACES=[
 {id:'it-data',faculty:'it',name:'Коворкинг «Данные»',capacity:28},
 {id:'it-team',faculty:'it',name:'Коворкинг «Команда»',capacity:16},
 {id:'it-library',faculty:'it',name:'Библиотека ИТиАБД',capacity:24},
 {id:'finance-team',faculty:'finance',name:'Коворкинг финансового факультета',capacity:20},
 {id:'economics-team',faculty:'economics',name:'Коворкинг экономики и бизнеса',capacity:18}
];
export const OPEN_COURSES=[
 {name:'Основы работы с базами данных и SQL',provider:'Яндекс Практикум',url:'https://start.practicum.yandex/sql-database-basics/',description:'Первое знакомство с SQL и запросами к базам данных.',price:'Бесплатно'},
 {name:'Основы Python-разработки',provider:'Яндекс Практикум',url:'https://start.practicum.yandex/python-free/',description:'Основы языка и практика в интерактивном тренажёре.',price:'Бесплатно'},
 {name:'SQL для работы с данными и аналитики',provider:'Яндекс Практикум',url:'https://practicum.yandex.ru/sql-data-analyst/',description:'Программа для развития навыков анализа данных. Условия и стоимость — на сайте курса.',price:'Условия провайдера'}
];
export function ensureServices(s,now=Date.now()){
 if(s.profile?.group==='ПМ26-4')s.profile.group=GROUPS[0];
 s.residence??={stage:'visitor'};
 s.laundry??={machines:Array.from({length:7},(_,k)=>({id:'machine-'+k,kind:k<5?'wash':'dry',number:k<5?k+1:k-4,price:k<5?200:100,owner:k===0||k===5?null:'other',phase:k===0||k===5?'free':'running',until:k===0||k===5?0:now+(k+1)*60000})),queue:[],sequence:0};
 for(const l of s.lessons||[])if(l.group==='ПМ26-4')l.group=GROUPS[0];
 s.groupGrades??={};s.groupAttendance??={};s.lessonScores??={};
 return s;
}
function serviceNotice(s,text,target={}){s.notifications.unshift({id:'service-'+(++s.laundry.sequence)+'-'+Date.now(),text,page:'dorm',role:'student',read:false,...target});}
export function applyForDorm(s,dormId,now=Date.now()){
 ensureServices(s,now);if(s.residence.stage!=='visitor')throw Error('Заявление уже принято');
 if(!DORMS.some(d=>d.id===dormId))throw Error('Выберите общежитие');
 s.residence={stage:'queued',dormId,position:1,acceptedAt:now,allocationAt:now+60000};
 serviceNotice(s,'Заявление на общежитие принято. Вы в очереди № 1.');
}
export function tickServices(s,now=Date.now()){
 ensureServices(s,now);let changed=false;
 if(s.residence.stage==='queued'&&now>=s.residence.allocationAt){s.residence={...s.residence,stage:'resident',position:0,room:'314',assignedAt:now};serviceNotice(s,'Вам назначены общежитие и комната. Откройте «Общежития».');changed=true;}
 for(const m of s.laundry.machines){if(m.owner&&m.until<=now){if(m.owner==='student')serviceNotice(s,m.phase==='held'?'Время брони машины истекло. Можно занять её снова.':'Цикл завершён: заберите вещи из машины № '+m.number,{action:'laundry'});m.owner=null;m.phase='free';m.until=0;changed=true;}}
 for(const kind of ['wash','dry']){const q=s.laundry.queue.find(x=>x.kind===kind);const m=s.laundry.machines.find(x=>x.kind===kind&&!x.owner);if(q&&m){s.laundry.queue=s.laundry.queue.filter(x=>x!==q);m.owner='student';m.phase='held';m.until=now+600000;serviceNotice(s,(kind==='wash'?'Стиральная':'Сушильная')+' машина № '+m.number+' освободилась. У вас 10 минут, чтобы прийти.',{action:'laundry'});changed=true;}}
 return changed;
}
export function laundryAction(s,action,id,now=Date.now()){
 ensureServices(s,now);tickServices(s,now);if(s.residence.stage!=='resident')throw Error('Сервис доступен после заселения');
 const l=s.laundry,m=l.machines.find(x=>x.id===id);
 if(action==='queue'){
  if(!['wash','dry'].includes(id))throw Error('Неизвестный тип машины');
  if(l.machines.some(x=>x.kind===id&&!x.owner))throw Error('Есть свободная машина — нажмите «Занять»');
  if(l.queue.some(x=>x.kind===id)||l.machines.some(x=>x.kind===id&&x.owner==='student'))throw Error('У вас уже есть бронь или место в очереди');
  l.queue.push({kind:id,joinedAt:now});return;
 }
 if(!m)throw Error('Машина не найдена');
 if(action==='reserve'){
  if(m.owner)throw Error('Эта машина уже занята');
  if(l.machines.some(x=>x.kind===m.kind&&x.owner==='student'))throw Error('У вас уже есть машина этого типа');
  l.queue=l.queue.filter(x=>x.kind!==m.kind);m.owner='student';m.phase='held';m.until=now+600000;
 }else if(action==='start'){
  if(m.owner!=='student'||m.phase!=='held')throw Error('Бронь истекла или цикл уже запущен');
  m.phase='running';m.until=now+(m.kind==='wash'?60:45)*60000;
 }else if(action==='release'){
  if(m.owner!=='student')throw Error('Это не ваша бронь');
  m.owner=null;m.phase='free';m.until=0;tickServices(s,now);
 }else throw Error('Неизвестное действие');
}
export function availableSeats(s,spaceId,date,slot){
 const space=SPACES.find(x=>x.id===spaceId);if(!space)return 0;
 const [start,end]=slot.split('–');if(!start||!end)return 0;
 return Math.max(0,space.capacity-s.bookings.filter(b=>!b.cancelled&&b.spaceId===spaceId&&b.date===date&&b.slot.split('–')[0]<end&&b.slot.split('–')[1]>start).reduce((n,b)=>n+Number(b.seats||1),0));
}
export function bookSpace(s,{spaceId,faculty,date,slot,seats},today){
 const space=SPACES.find(x=>x.id===spaceId&&x.faculty===faculty);const count=Number(seats);
 if(!space||!Number.isInteger(count)||count<1)throw Error('Выберите пространство и количество мест');
 if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||date<today)throw Error('Выберите дату не раньше сегодняшней');
 if(!/^\d{2}:\d{2}–\d{2}:\d{2}$/.test(slot)||slot.split('–')[0]>=slot.split('–')[1])throw Error('Выберите интервал времени');
 if(count>availableSeats(s,spaceId,date,slot))throw Error('На это время недостаточно свободных мест');
 return {id:crypto.randomUUID(),spaceId,resource:space.name,faculty,date,slot,seats:count,category:'campus',type:'coworking',cancelled:false};
}
