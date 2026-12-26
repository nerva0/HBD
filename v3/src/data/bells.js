// Три главы между прежними зонами. Старые ID остаются ключами сида и сохранений.
export const ROUTE = [0, 5, 1, 6, 2, 7, 3, 4];
export const ECHO = { cooldown: 12, upgraded: 8, range: 7, stagger: 2, duration: 0.6 };
export const WARDEN = { id: 'bell_warden', hp: 260, damage: 22, speed: 2.45,
  scale: 1.38, radius: 5.5, windup: 1.65, interval: 7, furyInterval: 4, shock: 24 };
export const CHAPTERS = {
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
    backExit: { room: 'hall', fx: .5, fy: .92, toZone: id - 5, label: ['В темницу','В склепы','В катакомбы'][id - 5] },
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
