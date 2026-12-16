import {rating,purchase} from './core.js';
const TOPIC_NAMES={python:['Типы данных и коллекции','Функции и обработка ошибок','Анализ таблиц с pandas'],sql:['Модель данных и SELECT','Объединение таблиц: JOIN','Группировка и аналитические запросы'],math:['Пределы и непрерывность','Производные и оптимизация','Матрицы и системы уравнений'],finance:['Доходность и риск','Финансовые показатели','Моделирование сценариев']};
export const DORM_INFO={
 balt:{type:'Смешанный тип',metro:'Сокол',directions:'От метро «Сокол» — в сторону Балтийской улицы, далее через улицу Усиевича к 1-му Балтийскому переулку.'},
 gal:{type:'Блочный тип',metro:'ВДНХ',directions:'От метро «ВДНХ» — в сторону Ярославской улицы; общежитие расположено на улице Бориса Галушкина, 11.'},
 but:{type:'Квартирный тип',metro:'Дмитровская',directions:'Выход из первого вагона метро «Дмитровская». Общежитие расположено у пересечения Бутырской и 1-й Хуторской улиц.'},
 ker:{type:'Блочный тип',metro:'Зюзино',directions:'От выхода № 1 станции «Зюзино» — вдоль Каховки до Керченской улицы, затем налево к дому 1А.'},
 kol:{type:'Комнатный тип',metro:'Коломенская / Каширская',directions:'Общежитие расположено на Коломенском проезде, 17, рядом с остановкой «Электромеханический колледж».'},
 len51:{type:'Блочный тип',metro:'Аэропорт',directions:'От метро «Аэропорт» — к учебному комплексу на Ленинградском проспекте, затем во двор к корпусам 2 и 3 дома 51.'},
 len55:{type:'Блочный тип',metro:'Аэропорт',directions:'Общежитие находится в учебно-бытовом комплексе на Ленинградском проспекте, 55.'},
 nov:{type:'Блочный тип',metro:'Сокол / Аэропорт',directions:'От метро «Аэропорт» — через Чапаевский парк к улице Луиджи Лонго, затем в квартал к Новопесчаной улице.'}
};
export function ensureAcademic(s){
 for(const idea of s.initiatives||[]){
  if(idea.owner!=='student')continue;
  idea.votes=Math.max(1,(idea.votes||0)+(idea.voted?0:1));
  idea.voted=true;
 }
 // Rename keys instead of resetting journals, homework, messages or grades.
 for(const field of ['groupGrades','groupAttendance','lessonScores']){s[field]??={};for(const key of Object.keys(s[field]))if(key.startsWith('ПМ26-4б|')){const renamed=key.replace('ПМ26-4б|','ПМ26-4|');if(!(renamed in s[field]))s[field][renamed]=s[field][key];delete s[field][key];}}
 if(s.profile.group==='ПМ26-4б')s.profile.group='ПМ26-4';
 for(const key of ['lessons','homework'])for(const x of s[key]||[])if(x.group==='ПМ26-4б')x.group='ПМ26-4';
 s.topics??=[];
 for(const subject of s.subjects){if(!s.topics.some(x=>x.subject===subject.id))s.topics.push(...(TOPIC_NAMES[subject.id]||['Введение','Методы','Практическое применение']).map((name,k)=>({id:subject.id+'-topic-'+(k+1),subject:subject.id,title:name,order:k+1,lecture:{body:k===0?'Изучите материал по теме, затем переходите к семинару.':'Основные понятия, примеры и вопросы для самостоятельной подготовки.',note:'',files:[],online:false,video:null},seminar:{body:'Практическая работа по теме: разберите пример и объясните полученный результат.',note:'',files:[]}})));
 }
 const inferTopic=(subject,text)=>{const t=String(text).toLowerCase();return subject+'-topic-'+(subject==='python'&&/pandas|датасет|пропуск/.test(t)?3:subject==='sql'&&/join|объедин/.test(t)?2:subject==='math'&&/производн|оптимизац/.test(t)?2:1);};
 for(const m of s.materials){m.topicId??=inferTopic(m.subject,m.title+' '+m.body);m.unit??=m.kind==='Лекция'?'lecture':'seminar';}
 for(const h of s.homework)if(h.author==='teacher')h.topicId??=inferTopic(h.subject,h.text);
 s.bills??=[];
 s.residence.contract??={number:'FS-2026-001',date:'2026-09-01',monthlyAmount:1800};
 if(!s.shopContentRevision){
 const names={module:['Анализ таблиц и подготовка презентаций','Тематический модуль · 6–10 академических часов'],practicum:['SQL для проектной аналитики','Серия практикумов · 12–20 часов'],distance:['Прикладной анализ данных','Дистанционный курс вуза · 24–36 часов с учебным проектом'],advanced:['Финансовое моделирование','Продвинутый курс вуза · 48–72 часа с итоговым проектом'],partner:['SQL для работы с данными и аналитики · Яндекс Практикум','Короткий курс внешнего партнёра · программа по SQL'],extended:['Расширенная программа по цифровому маркетингу','Расширенная программа партнёра · длительное обучение'],books:['Электронные и аудиокниги','Код на 30 дней доступа'],ticket:['Билет на выставку, спектакль или матч','Вход на мероприятие из каталога']};
 for(const c of s.catalog)if(names[c.id]){c.name=names[c.id][0];c.description=names[c.id][1];}s.shopContentRevision=2;
 }
 return ensureStore(s);
}
export function assignmentStatus(s,assignment,day){
 const submission=s.submissions.find(x=>x.assignmentId===assignment.id);
 if(submission?.status==='approved')return {label:'Сдано',grade:submission.grade,color:'',submission};
 if(submission?.status==='pending')return {label:'На проверке',color:'amber',submission};
 return {label:assignment.due<day?'Просрочено':'Не сдано',color:assignment.due<day?'red':'gray',submission};
}
export function ensureBill(s,day){
 if(s.residence.stage!=='resident')return null;
 const month=day.slice(0,7);let bill=s.bills.find(x=>x.month===month&&x.dormId===s.residence.dormId);
 if(!bill){const legacy=(s.requests||[]).find(r=>r.type==='dorm-payment'&&r.period===month);bill={id:s.residence.dormId+'-'+month,dormId:s.residence.dormId,month,due:month+'-10',amount:s.residence.contract.monthlyAmount,status:legacy?'paid':'unpaid',...(legacy?{paidAt:legacy.date,receipt:'FS-'+legacy.id}:{})};s.bills.push(bill);}
 return bill;
}
export function settleBill(s,id,day){
 const b=s.bills.find(x=>x.id===id);if(!b||s.residence.stage!=='resident'||b.dormId!==s.residence.dormId)throw Error('Счёт не найден');
 if(b.status==='paid')throw Error('Этот счёт уже оплачен');
 b.status='paid';b.paidAt=day;b.receipt='FS-'+b.id;return b;
}
export function rankingRows(s,scope){
 const peers=[
 {id:'r1',name:'Кузнецов Михаил',group:'ПМ26-4',stream:'ПМИ · 1 курс',score:64.5},
 {id:'r2',name:'Смирнова Дарья',group:'ПМ26-4',stream:'ПМИ · 1 курс',score:71.25},
 {id:'r3',name:'Никитин Артём',group:'ПМ26-4',stream:'ПМИ · 1 курс',score:42},
 {id:'r4',name:'Иванова Анна',group:'ПМ26-5',stream:'ПМИ · 1 курс',score:82.5},
 {id:'r5',name:'Морозова Елена',group:'ПМ26-5',stream:'ПМИ · 1 курс',score:69},
 {id:'r6',name:'Егоров Кирилл',group:'ПМ26-6',stream:'ПМИ · 1 курс',score:58.75},
 {id:'r7',name:'Александрова Мария',group:'ФЭФ26-1',stream:'Финансы · 1 курс',score:89.25},
 {id:'r8',name:'Соколов Дмитрий',group:'ЭБ25-2',stream:'Экономика · 2 курс',score:76.5},
 {id:'self',name:s.profile.fullName,group:s.profile.group,stream:'ПМИ · 1 курс',score:rating(s.achievements)}];
 const rows=peers.filter(x=>scope==='Вуз'||scope==='Поток'&&x.stream==='ПМИ · 1 курс'||scope==='Группа'&&x.group===s.profile.group).sort((a,b)=>b.score-a.score||a.name.localeCompare(b.name,'ru'));
 return rows.map((x,k)=>({...x,rank:k&&rows[k-1].score===x.score?rows.findIndex(y=>y.score===x.score)+1:k+1}));
}

const STORE_UNITS={"module": [["Анализ таблицы", "Соберите таблицу расходов со столбцами дата, категория, сумма. Проверьте типы данных и удалите дубликаты.", "Опишите найденные ошибки и способ проверки."], ["Сводные показатели", "Сгруппируйте расходы по категориям. Для каждой группы найдите сумму и средний чек.", "Приведите пример исходных строк и результат группировки."], ["График для презентации", "Для сравнения категорий используйте столбцы, для динамики — линию. Подпишите единицы измерения и период.", "Выберите график для своего набора данных и объясните выбор."], ["Выводы на слайде", "Один слайд должен раскрывать один вывод. Укажите источник данных, ключевое число и ограничение анализа.", "Подготовьте текст слайда с выводом и рекомендацией."]], "practicum": [["SELECT и фильтрация", "SELECT category, amount FROM expenses WHERE amount > 1000; выбирает крупные расходы. NULL проверяется через IS NULL.", "Составьте запрос с двумя условиями."], ["Группировка", "SELECT category, SUM(amount) FROM expenses GROUP BY category; суммирует расходы. HAVING фильтрует результат группировки.", "Найдите категории с суммой больше 5000."], ["JOIN", "Соединяйте transactions и clients по client_id. LEFT JOIN сохраняет строки без найденного клиента.", "Объясните, когда INNER JOIN потеряет строки."], ["Оконные функции", "SUM(amount) OVER (PARTITION BY client_id ORDER BY date) считает накопительную сумму отдельно для каждого клиента.", "Опишите проверку накопительной суммы на трёх строках."]], "distance": [["Постановка задачи", "Определите, какое решение должен поддержать анализ. Зафиксируйте период и единицу наблюдения.", "Сформулируйте вопрос и критерий ответа."], ["Подготовка данных", "Проверьте пропуски, дубликаты и крайние значения. Сохраните исходные данные отдельно от очищенных.", "Опишите журнал преобразований."], ["Проверка гипотезы", "Сравнивайте сопоставимые группы. Разница средних сама по себе не доказывает причинную связь.", "Предложите альтернативное объяснение результата."], ["Учебный проект", "Соедините постановку задачи, обработку данных, вывод и ограничения в воспроизводимый отчёт.", "Опишите результат проекта и способ его воспроизведения."]], "advanced": [["Финансовые показатели", "Выручка равна цене, умноженной на объём. Маржа — разница между выручкой и переменными затратами.", "Рассчитайте маржу для цены 500, объёма 100 и затрат 300 на единицу."], ["Модель затрат", "Отделяйте постоянные расходы от переменных. Точка безубыточности — постоянные расходы, делённые на маржу единицы.", "Рассчитайте точку безубыточности при постоянных расходах 20000."], ["Сценарный анализ", "Меняйте цену и объём отдельно. Сопоставьте базовый, оптимистичный и осторожный сценарии.", "Объясните, какой параметр сильнее влияет на результат."], ["Итоговая модель", "Укажите допущения и источники входных данных. Проверьте формулы и чувствительность результата.", "Опишите модель и её ограничения."]], "partner": [["Основы SQL", "SELECT задаёт столбцы, FROM — таблицу, WHERE — условия отбора. ORDER BY управляет сортировкой.", "Напишите запрос для пяти крупнейших платежей."], ["Агрегации", "COUNT считает строки, SUM — сумму, AVG — среднее. Проверяйте влияние пропусков на результат.", "Сравните COUNT(*) и COUNT(amount)."], ["Связи таблиц", "Для соединения таблиц используйте устойчивый ключ. Связь многие-ко-многим может увеличивать число строк.", "Предложите проверку результата JOIN."], ["Практический запрос", "Постройте отчёт по месяцам и категориям, затем сверьте итог с исходной таблицей.", "Приведите запрос и контрольное равенство сумм."]], "extended": [["Цель кампании", "Выберите измеримую цель и целевую аудиторию. Различайте охват, переходы и покупки.", "Сформулируйте цель и метрику."], ["Воронка", "CTR — доля кликов от показов, конверсия — доля целевых действий от визитов. Указывайте знаменатель.", "Рассчитайте CTR для 200 кликов и 10000 показов."], ["Экономика канала", "Стоимость привлечения — расходы канала, делённые на число новых клиентов. Сравнивайте одинаковые периоды.", "Рассчитайте стоимость привлечения для расходов 30000 и 50 клиентов."], ["План эксперимента", "В A/B-тесте изменяйте один существенный фактор. Заранее задайте метрику и срок эксперимента.", "Опишите эксперимент и правило принятия решения."]]};

export function ensureStore(s){
 for(const item of s.catalog){
  if(!STORE_UNITS[item.id])continue;
  item.courseId='shop-'+item.id;
  item.singleAccess=true;
  for(const course of s.courses.filter(c=>c.item===item.id&&!c.storeOnly)){course.name=item.name;course.description=item.description;course.price=item.price;course.units=STORE_UNITS[item.id];}
  if(!s.courses.some(c=>c.id===item.courseId))s.courses.push({id:item.courseId,name:item.name,description:item.description,price:item.price,item:item.id,skill:['practicum','partner'].includes(item.id)?'SQL':item.id==='advanced'?'Финансы':'Визуализация',hours:16,lessons:4,storeOnly:true,units:STORE_UNITS[item.id]});
 }
 for(const order of s.purchases){
  const item=s.catalog.find(c=>c.id===order.itemId);
  if(!item?.singleAccess)continue;
  if(!order.courseId)order.courseId=s.enrollments.find(en=>s.courses.find(c=>c.id===en.courseId)?.item===item.id)?.courseId||item.courseId;
  if(!s.enrollments.some(en=>en.courseId===order.courseId))s.enrollments.push({courseId:order.courseId,progress:0,status:'active',reflections:[]});
 }
 return s;
}
export function ownedCourse(s,item){return s.enrollments.find(en=>s.courses.find(c=>c.id===en.courseId)?.item===item.id);}
export function buyCourse(s,item,period){
 if(!item)throw Error('Товар не найден');
 if(item.singleAccess&&ownedCourse(s,item))throw Error('Доступ уже приобретён. Откройте курс.');
 const order=purchase(s,item,period);
 if(item.singleAccess){order.courseId=item.courseId;s.enrollments.push({courseId:item.courseId,progress:0,status:'active',reflections:[]});}
 return order;
}
