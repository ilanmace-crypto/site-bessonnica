/* ===== BESSONNICA · актуальное меню (кухня + бар) =====
   Единственный источник правды: из него наполняется БД (scripts/reseed-menu.js)
   и он же служит фолбэком на страницах, если API недоступен. */
const MENU_DATA = [
  /* ---------- КУХНЯ ---------- */
  { name: 'Холодные закуски', type: 'food', items: [
    { name: 'Овощное плато', description: 'свежий огурец, свежий томат, болгарский перец, чесночный соус', weight: '240 г', price: '13.00' },
    { name: 'Мясная нарезка с горчичным соусом и хлебом', description: 'буженина из свиной шеи, колбаса с/к, карбонад из куриного филе, горчичный соус, тёмный хлеб', weight: '300 г', price: '17.00' },
    { name: 'Сырное плато', description: 'маринованная фета, камамбер, маасдам, рокфор, маринованные оливки, мёд', weight: '200 г', price: '21.00' },
    { name: 'Тартар из говядины с бородинским хлебом', description: 'вырезка говядины, маринованный огурец, красный лук, каперсы, французская горчица, вустерский соус, соус чили, оливковое масло, желток, пармезан, зелень, бородинский хлеб', weight: '220 г', price: '23.00' }
  ]},
  { name: 'Салаты', type: 'food', items: [
    { name: 'Овощной салат с оливковой заправкой и фетой', description: 'свежий огурец, свежий томат, болгарский перец, маринованный лук, фета, оливки, соевый соус, оливковое масло, бальзамический уксус', weight: '250 г', price: '17.00' },
    { name: 'Салат с копчёной говядиной и ореховой заправкой', description: 'говядина с/к, айсберг, томаты черри, копчёный перец, ореховая заправка, пармезан', weight: '240 г', price: '23.00' },
    { name: 'Салат с куриными стрипсами и чипсами из бекона', description: 'айсберг, томаты черри, куриные стрипсы, пармезан, чипсы из бекона, соус цезарь', weight: '260 г', price: '17.00' },
    { name: 'Салат с креветками в панировке и соусом цезарь', description: 'айсберг, томаты черри, креветки в панировке, пармезан, соус цезарь', weight: '240 г', price: '19.00' },
    { name: 'Картофельный салат с рёберным мясом', description: 'картофельные дольки, рёберное мясо, зелёный горошек, маринованный огурец, соус bbq, медово-горчичная заправка, зелень, майонез', weight: '320 г', price: '18.00' }
  ]},
  { name: 'Горячие блюда', type: 'food', items: [
    { name: 'Стейк из свиной шеи с запечённым картофелем и сырным соусом', description: 'стейк из свиной шеи, запечённый картофель, маринованные огурцы, соус bbq, сырный соус', weight: '420 г', price: '24.00' },
    { name: 'Свиные рёбра в вишнёвой bbq-глазировке с картофелем фри и сырным соусом', description: '', weight: '400 г', price: '25.00' },
    { name: 'Томлёные говяжьи щёчки с картофельным пюре', description: '', weight: '320 г', price: '25.00' },
    { name: 'Медальоны из куриного филе с картофельным пюре', description: 'куриное филе в маринаде карри, сливочный соус с каперсами, картофельное пюре, хрустящий лук', weight: '320 г', price: '21.00' },
    { name: 'Форель в лимонно-укропном сливочном соусе с овощами гриль', description: '', weight: '370 г', price: '34.00' }
  ]},
  { name: 'Паста', type: 'food', items: [
    { name: 'Паста с куриным филе и грибами', description: 'феттучини, куриное филе, шампиньоны, пармезан, сливочный соус', weight: '300 г', price: '22.00' },
    { name: 'Паста с креветками в соусе том-ям', description: 'феттучини, креветки, шампиньоны, томаты черри, сливочный соус, паста том-ям, пармезан', weight: '360 г', price: '25.00' }
  ]},
  { name: 'Горячие закуски', type: 'food', items: [
    { name: 'Пикантные крылышки в bbq соусе', description: '', weight: '280 г', price: '15.00' },
    { name: 'Куриные стрипсы с соусом', description: '', weight: '300 г', price: '16.00' },
    { name: 'Гренки с чесночным соусом', description: '', weight: '250 г', price: '8.00' },
    { name: 'Креветки в хрустящей панировке с соусом том-ям', description: '', weight: '200 г', price: '22.00' },
    { name: 'Луковые кольца с соусом тар-тар', description: '', weight: '170 г', price: '11.00' },
    { name: 'Картофель фри с соусом', description: '', weight: '180 г', price: '8.00' },
    { name: 'Картофельные дольки с соусом', description: '', weight: '180 г', price: '8.00' },
    { name: 'Пивная тарелка', description: 'луковые кольца, чесночные гренки, картофель фри, куриные стрипсы, охотничьи колбаски, 2 вида соуса', weight: '750 г', price: '37.00' }
  ]},
  { name: 'Супы', type: 'food', items: [
    { name: 'Суп дня', description: 'подаётся с хлебом', weight: '350 г', price: '9.00' }
  ]},
  { name: 'Бургеры', type: 'food', items: [
    { name: 'Шефбургер с рёберным мясом и вишнёвым bbq соусом', description: 'булочка, рёберное свиное мясо, чеддер, маринованный огурец, красный лук, вишнёвый bbq соус, соус бургер', weight: '310 г', price: '17.00' },
    { name: 'Сырный бургер в сливочно-сырном соусе', description: 'булочка, говяжья котлета, чеддер, маринованный огурец, бекон, сырный соус, соус бургер, сливочно-сырный соус', weight: '300 г', price: '18.00' }
  ]},
  { name: 'Пиццы', type: 'food', items: [
    { name: 'Мясная', description: 'кетчуп, чесночный соус, курица, грудинка, охотничьи колбаски, моцарелла, лук фри, соус bbq', weight: '490 г', price: '24.00' },
    { name: 'Пепперони', description: 'кетчуп, томатный соус, пепперони, моцарелла, орегано', weight: '470 г', price: '23.00' },
    { name: 'Барбекю', description: 'кетчуп, чесночный соус, грудинка, маринованный огурец, красный лук, моцарелла, горчичный соус, соус bbq', weight: '490 г', price: '22.00' },
    { name: 'Бургер-пицца', description: 'кетчуп, томатный соус, моцарелла, говяжий фарш, маринованный огурец, чеддер, красный лук, соус бургер', weight: '590 г', price: '25.00' }
  ]},
  { name: 'Десерты', type: 'food', items: [
    { name: 'Шоколадный фондан', description: '', weight: '', price: '12.00' },
    { name: 'Наполеон', description: '', weight: '', price: '10.00' },
    { name: 'Мороженое', description: '', weight: '120 г', price: '5.00' }
  ]},

  /* ---------- БАР ---------- */
  { name: 'Авторские коктейли', type: 'bar', items: [
    { name: 'Похоть (для плохих девочек)', description: 'джин, сироп арбуза, сироп бабл гам, сухое игристое, сок лимона', weight: '150 мл', price: '20.00' },
    { name: 'Лень', description: 'виски, кордиал абрикос-попкорн, персиковая пена', weight: '120 мл', price: '17.00' },
    { name: 'Гнев', description: 'текила, ликёр лимончелло, сироп персика, сок лимона', weight: '120 мл', price: '18.00' },
    { name: 'Жадность', description: 'ванильная водка, пюре маракуйи, игристое полусладкое, ваниль', weight: '160 мл', price: '20.00' },
    { name: 'Зависть', description: 'ром, кордиал манго-маракуйя-кокос, ананасовый сок, содовая', weight: '230 мл', price: '20.00' },
    { name: 'Гордыня', description: 'ром белый, сироп клубники, карамельный сироп, молоко', weight: '160 мл', price: '18.00' },
    { name: 'Чревоугодие', description: 'настойка малины на джине, игристое вино, содовая', weight: '250 мл', price: '18.00' }
  ]},
  { name: 'Классические коктейли', type: 'bar', items: [
    { name: 'Джин-тоник', description: 'джин, швепс', weight: '200 мл', price: '12.00' },
    { name: 'Виски-кола', description: 'виски, кола', weight: '200 мл', price: '12.00' },
    { name: 'Ром-кола', description: 'ром, кола', weight: '200 мл', price: '12.00' },
    { name: 'Б-53', description: 'кофейный ликёр, бэйлис, абсент', weight: '60 мл', price: '13.00' },
    { name: 'Пина колада', description: 'ром, кокосовый ликёр, ананасовый сок, кокосовый сироп, сливки', weight: '290 мл', price: '15.00' },
    { name: 'Апероль шприц', description: 'апероль, игристое вино, содовая', weight: '250 мл', price: '17.00' },
    { name: 'Лонг-айленд', description: 'ром, джин, водка, текила, трипл сек, сок лимона, кола', weight: '300 мл', price: '20.00' },
    { name: 'Грейхаунд', description: 'водка, грейпфрутовый сок', weight: '200 мл', price: '10.00' }
  ]},
  { name: 'Белое вино', type: 'bar', items: [
    { name: 'Freschello (п/сух, Италия)', description: '', weight: '750 мл', price: '40.00' },
    { name: 'Freschello (п/сух, Италия)', description: 'бокал', weight: '150 мл', price: '8.00' },
    { name: 'Алазанская долина (п/сл, Грузия)', description: '', weight: '750 мл', price: '45.00' },
    { name: 'Алазанская долина (п/сл, Грузия)', description: 'бокал', weight: '150 мл', price: '9.00' },
    { name: 'Chablis (сух, Франция)', description: '', weight: '750 мл', price: '200.00' }
  ]},
  { name: 'Красное вино', type: 'bar', items: [
    { name: 'Freschello (п/сух, Италия)', description: '', weight: '750 мл', price: '40.00' },
    { name: 'Freschello (п/сух, Италия)', description: 'бокал', weight: '150 мл', price: '8.00' },
    { name: 'Алазанская долина (п/сл, Грузия)', description: '', weight: '750 мл', price: '45.00' },
    { name: 'Алазанская долина (п/сл, Грузия)', description: 'бокал', weight: '150 мл', price: '9.00' }
  ]},
  { name: 'Игристое вино и шампанское', type: 'bar', items: [
    { name: 'San Remino', description: '', weight: '750 мл', price: '22.00' },
    { name: "Baron d'Arignac (п/сл)", description: '', weight: '750 мл', price: '25.00' },
    { name: 'Grand de Luxe (брют)', description: '', weight: '750 мл', price: '28.00' },
    { name: 'Bosca (п/сл, Италия)', description: '', weight: '750 мл', price: '30.00' },
    { name: 'Furmint (брют, Венгрия)', description: '', weight: '750 мл', price: '38.00' },
    { name: 'Astoria Prosecco (Италия)', description: '', weight: '750 мл', price: '70.00' },
    { name: 'Dulong Cremant de Bordeaux (брют, Франция)', description: '', weight: '750 мл', price: '80.00' },
    { name: 'Moet Chandon Imperial Brut (Франция)', description: '', weight: '750 мл', price: '350.00' }
  ]},
  { name: 'Ликёр', type: 'bar', items: [
    { name: 'Sambuca', description: '', weight: '50 мл', price: '10.00' },
    { name: 'Jagermeister', description: '', weight: '50 мл', price: '11.00' }
  ]},
  { name: 'Абсент', type: 'bar', items: [
    { name: 'Absenthe', description: '', weight: '50 мл', price: '15.00' }
  ]},
  { name: 'Коньяк', type: 'bar', items: [
    { name: 'Араспел 5 лет (РБ)', description: '', weight: '50 мл', price: '5.50' },
    { name: 'Taros (в ассортименте)', description: '', weight: '50 мл', price: '9.00' }
  ]},
  { name: 'Текила', type: 'bar', items: [
    { name: 'Pancho', description: '', weight: '50 мл', price: '10.00' }
  ]},
  { name: 'Ром', type: 'bar', items: [
    { name: 'Captain Morgan White', description: '', weight: '50 мл', price: '9.00' },
    { name: 'Captain Morgan Black', description: '', weight: '50 мл', price: '9.00' },
    { name: 'Havana Club Cuban Spiced', description: '', weight: '50 мл', price: '10.00' }
  ]},
  { name: 'Виски', type: 'bar', items: [
    { name: 'Jim Beam (американский)', description: '', weight: '50 мл', price: '10.00' },
    { name: 'Ballantines (купажированный, шотландский)', description: '', weight: '50 мл', price: '10.00' },
    { name: 'Jameson 3 (ирландский)', description: '', weight: '50 мл', price: '12.00' },
    { name: 'Jack Daniels (американский)', description: '', weight: '50 мл', price: '13.00' },
    { name: 'Macallan 12 (односолодовый, шотландский)', description: '', weight: '50 мл', price: '29.00' }
  ]},
  { name: 'Водка', type: 'bar', items: [
    { name: 'Гринлайн мягкая', description: '', weight: '50 мл', price: '2.80' },
    { name: 'Бульбаш Nano', description: '', weight: '50 мл', price: '2.80' },
    { name: 'Danzka (клюква)', description: '', weight: '50 мл', price: '7.00' },
    { name: 'Absolut', description: '', weight: '50 мл', price: '10.00' }
  ]},
  { name: 'Пиво бутылочное', type: 'bar', items: [
    { name: 'Garage (в ассортименте)', description: '', weight: '0,4 л', price: '5.00' },
    { name: 'Tuborg', description: '', weight: '0,5 л', price: '5.00' },
    { name: 'Аливария Портер', description: '', weight: '0,45 л', price: '5.00' }
  ]},
  { name: 'Пиво разливное', type: 'bar', items: [
    { name: 'Белое золото (нефильтрованное)', description: '', weight: '0,5 л', price: '5.00' },
    { name: 'Премиум (светлое)', description: '', weight: '0,5 л', price: '5.00' }
  ]},
  { name: 'Безалкогольные коктейли', type: 'bar', items: [
    { name: 'Мохито', description: '', weight: '200 мл', price: '10.00' },
    { name: 'Апероль шприц', description: '', weight: '250 мл', price: '12.00' },
    { name: 'Пина колада', description: '', weight: '250 мл', price: '12.00' }
  ]},
  { name: 'Безалкогольные напитки', type: 'bar', items: [
    { name: 'Сок (в ассортименте)', description: '', weight: '1 л', price: '8.00' },
    { name: 'Сок (в ассортименте)', description: '', weight: '250 мл', price: '2.00' },
    { name: 'Cola / Fanta / Sprite', description: '', weight: '1 л', price: '8.00' },
    { name: 'Cola / Fanta / Sprite', description: '', weight: '0,5 л', price: '4.00' },
    { name: 'Cola / Fanta / Sprite', description: '', weight: '330 мл', price: '3.00' },
    { name: 'Bonaqua', description: '', weight: '500 мл', price: '3.00' },
    { name: 'Динамит', description: '', weight: '0,5 л', price: '5.00' }
  ]},
  { name: 'Кофе и чай', type: 'bar', items: [
    { name: 'Эспрессо', description: '', weight: '35 мл', price: '4.00' },
    { name: 'Американо', description: '', weight: '180 мл', price: '4.00' },
    { name: 'Капучино', description: '', weight: '250 мл', price: '5.00' },
    { name: 'Латте', description: '', weight: '300 мл', price: '6.00' },
    { name: 'Раф', description: '', weight: '250 мл', price: '7.00' },
    { name: 'Флэт-уайт', description: '', weight: '250 мл', price: '7.00' },
    { name: 'Чай листовой (в чайнике)', description: '', weight: '400 мл', price: '7.00' },
    { name: 'Чайный напиток (в чайнике, в ассортименте)', description: '', weight: '600 мл', price: '9.00' }
  ]},
  { name: 'Лимонады', type: 'bar', items: [
    { name: 'Киви-базилик', description: '', weight: '300 мл', price: '8.00' },
    { name: 'Персик-белый шоколад', description: '', weight: '300 мл', price: '8.00' },
    { name: 'Маракуйя-малина', description: '', weight: '300 мл', price: '8.00' }
  ]},
  { name: 'Bubble tea', type: 'bar', items: [
    { name: 'Манго-маракуйя', description: '', weight: '300 мл', price: '8.00' },
    { name: 'Персик', description: '', weight: '300 мл', price: '8.00' }
  ]}
];
if (typeof module !== 'undefined' && module.exports) module.exports = MENU_DATA;