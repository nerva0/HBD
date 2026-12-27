// Три главы между прежними зонами. Старые ID остаются ключами сида и сохранений.
export const ROUTE = [0, 5, 1, 6, 2, 8, 7, 9, 3, 4];
export const ECHO = { cooldown: 12, upgraded: 8, range: 7, stagger: 2, duration: 0.6 };
export const WARDEN = { id: 'bell_warden', hp: 260, damage: 22, speed: 2.45,
  scale: 1.38, radius: 5.5, windup: 1.65, interval: 7, furyInterval: 4, shock: 24 };
export const RESCUE = { range: 3.2, window: 4, flag: 'warden_released' };
export const CHAPTERS = {
  8: { color:0x68ffd3, title:'Школа под плотиной', task:'Восстанови связь с башней',
    names:['Повернуть вентиль западной трубы','Повернуть вентиль восточной трубы'],
    reward:'Вода уходит из трубы. Два удара. Пауза. Ещё два. Теперь ты знаешь, как ответить. Прерви круговую атаку Смотрителя Отзвуком [R] вблизи и подойди к нему [E].',
    lines:['На двери мелом выведено «Сегодня уроков нет».','К парте привязана лодка. В ней тридцать одна пара сухих башмаков.','Из трубы под доской доносится стук.'] },
  5: { color: 0x78edff, title: 'Затопленная звонница', task: 'Раскачай оба малых колокола',
    names: ['Западный колокол', 'Восточный колокол'], reward: 'Отзвук [R] оглушает врагов в радиусе семи метров.',
    lines: ['Из-под воды доносится стук.', 'Два удара. Пауза. Ещё два.', 'Кто-то всё ещё ждёт ответа.'] },
  6: { color: 0xff8945, title: 'Литейный двор', task: 'Запусти горны по порядку',
    names: ['Медь', 'Олово', 'Серебро'], order: [0, 2, 1], reward: 'Отзвук восстанавливается за восемь секунд.',
    lines: ['На стенке формы остался след детской ладони.', 'Под ним нацарапано одно слово.', '«Громче».'] },
  7: { color: 0xdab1ff, title: 'Обсерватория пепла', task: 'Останови Смотрителя', names: [],
    reward: 'Смотритель пал. Прочти письмо у выхода.',
    lines: ['Стрелка застыла на часе эвакуации.', 'Смотритель до сих пор стоит у ворот.', 'На груди у него висит связка детских ключей.'] },
};

export const LETTERS = [
  ['Книга дежурств', 'На рассвете вода дошла до ступеней школы. Я ударил в большой колокол. Никто не вышел. Тогда Лина взяла ложку и дважды стукнула по трубе. Из-под пола ей ответили.'],
  ['Записка на промасленной ткани', 'Лина, я оставил тебе верёвки в боковых приделах. Дёрни обе. Звон подхватит свод. Если в темноте что-то двинется, ударь в пряжку на ремне. На пару секунд оно замрёт. Беги.'],
  ['Заказ на переплавку', 'Сдать дворцовой страже все колокола нижнего города. Снять языки, верёвки сжечь. С этого дня тревогу разрешено объявлять только с королевской башни.'],
  ['Три горна', 'Я перепутал таблички, чтобы солдаты не запустили печь. Запомни, Лина. Сначала медь, потом бабушкина серебряная ложка. Олово клади последним, иначе выгорит.'],
  ['Список вышедших', 'Тридцать одна фамилия. Возле каждой стоит отпечаток мокрого пальца. Последняя строка выскоблена ножом. На обороте листа детской рукой выведено «Папа остался у трубы».'],
  ['Письмо без адреса', 'Папа, мы все вышли. Я считала на лестнице два раза, как ты учил. Из-за ворот было слышно, как ты стучишь. Я ответила, но труба уже была полна воды.\n\nЕсли ты ещё там, можешь перестать. Я теперь сама звоню по утрам.\n\nЛина'],
  ['Задача на вычитание', 'В классе тридцать один ученик. В лодке десять мест. Сколько рейсов? Лина зачеркнула мою четвёрку. «Пять. На последнем заберём вас и папу».'],
  ['Две трубы', 'Отец Лины отдал мне ключи от школы. Свои, от башни, оставил на шее. Сказал, что не сойдёт с поста, пока я не отстучу ему отбой. Обе трубы затоплены. Вентили по разные стороны класса.'],
  ['Сигнальщик','Когда вода доходит до колен, оставляй груз. Держись высоких площадок у маяков. Между волнами можно успеть от рынка до башни.'],
  ['Лоцманская книга','Принял на борт двенадцать человек. Плата — клетка с канарейкой. На берегу все спорили, кому достанется птица. Я открыл дверцу.'],
];
export const BELL_NOTES = Object.fromEntries(LETTERS.map(([title, text], i) =>
  ['bell' + i, { cat: 'optional', title, text, author: 'Архив нижнего города' }]));

function room(id, name, x, y, w, h, elev, ceil, kind) {
  return { id, name, x, y, w, h, elev, ceil, kind, fixed: true, vault: ceil > 6 ? 1.6 : 0 };
}
function chapter(id, palette, rooms, links, cells, foes, secret) {
  const spec = CHAPTERS[id], key = 'bell' + id;
  const name = spec.title.toUpperCase();
  const entry = rooms[0], center = Math.floor(entry.x + entry.w / 2);
  return {
    id, key, name, zoneTitle: name, palette, w: 40, h: 36, bossStage: 0, rooms, links,
    spawn: { room: 'hall', fx: .5, fy: .74 },
    backExit: { room: 'hall', fx: .5, fy: .92, toZone: id === 7 ? 8 : id - 5, label: id === 7 ? 'В школу под плотиной' : ['В темницу','В склепы','В катакомбы'][id - 5] },
    exit: { room: 'exit', fx: .5, fy: .24, toZone: id - 4, label: ['В склепы','В катакомбы','В руины'][id - 5] },
    pickups: ['hall', id === 7 ? 'exit' : 'west'].map((room, i) => ({
      id: key + '_p' + i, kind: 'note', ref: 'bell' + ((id - 5) * 2 + i), room, fx: i ? .35 : .5, fy: i ? .65 : .69,
    })),
    props: cells.map((cell, index) => ({ type: 'resonator', index, cell, name: spec.names[index] })),
    chests: ['west','east'].map(room => ({ id: key + room, room, fx: .73, fy: .28 })),
    enemies: foes.map(([type, room, fx, fy, name], i) => ({ id: name || key + '_e' + i, type, room, fx, fy })),
    altars: id===5 || id===7 ? [{ id:key+'_rest',room:id===5?'drain':'dial', name:'Алтарь нижнего города',fx:.5,fy:.48 }] : [], statues: [], barriers: [], secretRooms: [secret], secretLoot: { amount: 20 },
    landmark: [center, Math.floor(entry.y + entry.h / 2)],
  };
}
export const BELL_ZONES = [
  chapter(5, 'tide', [
    room('hall','Неф',14,11,11,15,0,12,'hall'), room('exit','Хоры',16,2,7,5,1.3,5),
    room('west','Западный придел',2,14,7,9,.8,6), room('east','Восточный придел',30,14,7,9,-.9,6),
    room('bridge','Галерея',29,2,7,6,1,4),
    room('drain','Насосная',2,27,8,7,-1.2,5),
    room('basin','Отстойник',29,27,8,7,-1.6,4),
  ], [['hall','west'],['hall','east'],['hall','exit'],['east','bridge'],['bridge','exit'],['west','drain'],['drain','basin','v'],['basin','east']], [[5,18],[33,18]],
  [['shadow','west',.22,.42],['shadow','east',.66,.6],['hound','bridge',.3,.3],['shadow','basin',.7,.3]],
  { id:'bell_drain',name:'Слив',x:3,y:3,w:5,h:5,parent:'west',elev:-1,ceil:3 }),
  chapter(6, 'forge', [
    room('hall','Разливочная',15,15,9,13,0,10,'hall'), room('exit','Плавильня',15,2,9,8,1,7),
    room('west','Медный цех',2,7,8,9,.5,6), room('east','Оловянный цех',29,7,8,9,-.6,6),
    room('silver','Тигель',29,22,8,8,1,5), room('store','Склад',2,22,8,7,-.8,4),
  ], [['hall','store','h'],['store','west'],['west','exit','v'],['exit','east','h'],['east','silver'],['silver','hall','v'],['hall','exit'],['west','hall','v'],['east','hall','v']],
  [[6,11],[33,11],[33,26]],
  [['guard','west',.45,.8],['shadow','store',.2,.35],['alchemist','east',.3,.5],['hound','silver',.4,.4],['shadow','exit',.4,.6]],
  { id:'bell_mould',name:'Форма',x:16,y:31,w:6,h:4,parent:'hall',elev:-.4,ceil:3 }),
  chapter(7, 'astral', [
    room('hall','Планетарий',12,10,15,17,0,14,'hall'), room('exit','Часовой пост',16,1,7,6,1.5,5),
    room('west','Картографическая',2,6,6,11,1,6), room('east','Маятник',31,17,6,12,-1,7),
    room('loft','Голубятня',2,23,6,8,1.4,5),
    room('dial','Солнечные часы',13,30,13,5,-.8,5),
  ], [['hall','exit'],['hall','east'],['hall','west'],['west','loft'],['loft','hall','h'],['loft','dial','v'],['dial','east','h']],
  [], [['guard','hall',.5,.4,WARDEN.id],['wraith','west',.4,.5],['alchemist','east',.5,.5],['hound','loft',.3,.5]],
  { id:'bell_star',name:'Звёздный колодец',x:31,y:4,w:6,h:6,parent:'east',elev:-.7,ceil:4 }),
];

// Школа стоит между катакомбами и башней. Через класс можно пройти напрямую.
const school = chapter(8,'school',[
  room('hall','Класс навигации',14,10,11,15,0,11,'hall'),
  room('west','Старая котельная',2,14,7,7,-.8,5),
  room('east','Речная станция',30,13,7,9,-1,6),
  room('exit','Крытая пристань',16,1,7,5,.9,6),
  room('berth','Спальня смотрителя',3,3,6,6,.45,4),
  room('attic','Чертёжная',30,3,7,6,.5,4),
  room('drain','Донный шлюз',12,29,15,5,-1.3,5),
], [['hall','west'],['hall','east'],['hall','exit'],['west','berth'],['berth','exit','h'],
  ['exit','attic','h'],['attic','east'],['west','drain','v'],['drain','east','h'],['hall','drain']],
  [[5,17],[33,17]], [['wraith','west',.24,.31],['guard','east',.6,.8],['hound','drain',.4,.5],['shadow','berth',.3,.3]],
  {id:'school_charts',name:'Капитанская каюта',x:31,y:28,w:5,h:5,parent:'drain',elev:-.4,ceil:4});
Object.assign(school.backExit,{toZone:2,label:'В катакомбы'});
Object.assign(school.exit,{toZone:7,label:'Подняться в обсерваторию'});
school.pickups[1].room='hall';
school.pickups[1].fx=.28;
school.pickups[1].fy=.32;
BELL_ZONES.push(school);

export const FLOOD={ period:32, crest:1.04, bottom:-1.64, drain:.45, damage:8, interval:2, depth:.48 };
CHAPTERS[9]={color:0xffbc56,title:'Крыши Вальдхейма',task:'Зажги огни на обоих берегах',
  names:['Западный маяк','Восточный маяк'],reward:'На реке разворачиваются лодки. Кормчие видят оба берега. Теперь можно спускаться в руины.',
  lines:['За двадцать лет река поднялась до окон третьего этажа.','На крышах машут белыми тряпками. На воде гаснут огни.','— Покажи им фарватер! Когда вода пойдёт вверх, держись башен.']};
const quay=chapter(9,'quay',[
  room('hall','Южный мол',15,25,9,9,2,9),room('west','Дозорная башня',2,14,7,7,2,9),
  room('east','Рыбный рынок',30,14,7,7,2,9),room('exit','Приют',16,2,7,6,2,9),
  room('square','Затопленная площадь',16,14,7,7,0,9),room('dock','Кран',3,26,6,6,0,9),
  room('wharf','Паром',30,26,6,6,0,9),room('lock','Шлюз',3,3,6,6,0,9),
  room('gates','Ворота',30,3,6,6,0,9)
],[['hall','square'],['hall','dock'],['hall','wharf'],['dock','west'],['wharf','east'],['west','square'],['square','east'],['square','exit'],['west','lock'],['lock','exit'],['east','gates'],['gates','exit']],
 [[5,17],[33,17]],[['alchemist','square',.6,.3],['hound','dock',.35,.2],['wraith','wharf',.5,.4],['guard','lock',.6,.7],['shadow','gates',.45,.5]],
 {id:'barge',name:'Баржа',x:10,y:10,w:4,h:3,parent:'west',elev:1.5,ceil:5});
Object.assign(quay.backExit,{toZone:7,label:'К Смотрителю'});
Object.assign(quay.exit,{toZone:3,label:'Спуститься в руины'});
Object.assign(BELL_ZONES.find(z=>z.id===7).exit,{toZone:9,label:'Выйти на крыши'});
BELL_ZONES.push(quay);
