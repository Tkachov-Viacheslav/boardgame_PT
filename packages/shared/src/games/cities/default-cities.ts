import type { CityEntry } from './types';

function city(
  id: string,
  nameUk: string,
  countryCode: string,
  population: number,
  aliases?: readonly string[],
): CityEntry {
  return aliases ? { id, nameUk, countryCode, population, aliases } : { id, nameUk, countryCode, population };
}

/**
 * Компактний резервний словник для тестів і фолбеку без серверного файлу.
 * Покриває всі активні українські літери.
 */
export const DEFAULT_CITIES: readonly CityEntry[] = [
  // А
  city('ua-alchevsk', 'Алчевськ', 'UA', 106000),
  city('nl-amsterdam', 'Амстердам', 'NL', 872000),
  city('gr-athens', 'Афіни', 'GR', 664000),
  city('tr-ankara', 'Анкара', 'TR', 5663000),
  // Б
  city('ua-bila-tserkva', 'Біла Церква', 'UA', 208000),
  city('ua-brovary', 'Бровари', 'UA', 109000),
  city('ua-brody', 'Броди', 'UA', 23000),
  city('de-berlin', 'Берлін', 'DE', 3645000),
  city('es-barcelona', 'Барселона', 'ES', 1620000),
  // В
  city('ua-vinnytsia', 'Вінниця', 'UA', 370000),
  city('pl-warsaw', 'Варшава', 'PL', 1790000),
  city('at-vienna', 'Відень', 'AT', 1911000),
  city('us-washington', 'Вашингтон', 'US', 689000),
  // Г / Ґ
  city('ua-horlivka', 'Горлівка', 'UA', 241000),
  city('ua-hadiach', 'Гадяч', 'UA', 23000),
  city('de-hamburg', 'Гамбург', 'DE', 1841000),
  city('pl-gdansk', 'Гданськ', 'PL', 470000, ['Ґданськ']),
  // Д
  city('ua-dnipro', 'Дніпро', 'UA', 980000, ['Дніпропетровськ']),
  city('ua-drohobych', 'Дрогобич', 'UA', 74000),
  city('ie-dublin', 'Дублін', 'IE', 592000),
  city('ae-dubai', 'Дубай', 'AE', 3331000),
  // Е
  city('ua-enerhodar', 'Енергодар', 'UA', 52000),
  city('gb-edinburgh', 'Единбург', 'GB', 506000),
  // Є
  city('ua-yevpatoria', 'Євпаторія', 'UA', 107000),
  city('am-yerevan', 'Єреван', 'AM', 1075000),
  city('il-jerusalem', 'Єрусалим', 'IL', 936000),
  // Ж
  city('ua-zhytomyr', 'Житомир', 'UA', 263000),
  city('ua-zhmerynka', 'Жмеринка', 'UA', 34000),
  city('ch-geneva', 'Женева', 'CH', 203000),
  // З
  city('ua-zaporizhzhia', 'Запоріжжя', 'UA', 710000),
  city('hr-zagreb', 'Загреб', 'HR', 767000),
  // І
  city('ua-ivano-frankivsk', 'Івано-Франківськ', 'UA', 238000),
  city('ua-izmail', 'Ізмаїл', 'UA', 70000),
  city('ua-irpin', 'Ірпінь', 'UA', 62000),
  city('tr-istanbul', 'Стамбул', 'TR', 15460000),
  // Ї
  city('ua-yizhakivka', 'Їжаківка', 'UA', 400),
  // К
  city('ua-kyiv', 'Київ', 'UA', 2952000),
  city('ua-kropyvnytskyi', 'Кропивницький', 'UA', 222000, ['Кіровоград']),
  city('ua-kamianets-podilskyi', "Кам'янець-Подільський", 'UA', 97000),
  city('ua-kryvyi-rih', 'Кривий Ріг', 'UA', 612000),
  city('pl-krakow', 'Краків', 'PL', 779000),
  city('eg-cairo', 'Каїр', 'EG', 9540000),
  // Л
  city('ua-lviv', 'Львів', 'UA', 717000),
  city('ua-lutsk', 'Луцьк', 'UA', 217000),
  city('gb-london', 'Лондон', 'GB', 8982000),
  city('pt-lisbon', 'Лісабон', 'PT', 504000),
  // М
  city('ua-mykolaiv', 'Миколаїв', 'UA', 476000),
  city('ua-mariupol', 'Маріуполь', 'UA', 431000),
  city('es-madrid', 'Мадрид', 'ES', 3223000),
  city('it-milan', 'Мілан', 'IT', 1396000),
  // Н
  city('ua-nizhyn', 'Ніжин', 'UA', 67000),
  city('ua-nikopol', 'Нікополь', 'UA', 107000),
  city('us-new-york', 'Нью-Йорк', 'US', 8336000),
  city('it-naples', 'Неаполь', 'IT', 967000),
  // О
  city('ua-odesa', 'Одеса', 'UA', 1010000),
  city('ua-okhtyrka', 'Охтирка', 'UA', 47000),
  city('no-oslo', 'Осло', 'NO', 697000),
  city('ca-ottawa', 'Оттава', 'CA', 1017000),
  // П
  city('ua-poltava', 'Полтава', 'UA', 283000),
  city('ua-pryluky', 'Прилуки', 'UA', 52000),
  city('fr-paris', 'Париж', 'FR', 2161000),
  city('cz-prague', 'Прага', 'CZ', 1335000),
  // Р
  city('ua-rivne', 'Рівне', 'UA', 245000),
  city('it-rome', 'Рим', 'IT', 2873000),
  city('lv-riga', 'Рига', 'LV', 614000),
  // С
  city('ua-sumy', 'Суми', 'UA', 259000),
  city('ua-sloviansk', "Слов'янськ", 'UA', 106000),
  city('au-sydney', 'Сідней', 'AU', 5312000),
  city('kr-seoul', 'Сеул', 'KR', 9776000),
  // Т
  city('ua-ternopil', 'Тернопіль', 'UA', 225000),
  city('jp-tokyo', 'Токіо', 'JP', 13960000),
  city('ca-toronto', 'Торонто', 'CA', 2930000),
  city('ee-tallinn', 'Таллінн', 'EE', 437000),
  // У
  city('ua-uzhhorod', 'Ужгород', 'UA', 115000),
  city('ua-uman', 'Умань', 'UA', 82000),
  // Ф
  city('ua-fastiv', 'Фастів', 'UA', 44000),
  city('it-florence', 'Флоренція', 'IT', 382000),
  city('de-frankfurt', 'Франкфурт', 'DE', 753000),
  // Х
  city('ua-kharkiv', 'Харків', 'UA', 1421000),
  city('ua-kherson', 'Херсон', 'UA', 283000),
  city('ua-khmelnytskyi', 'Хмельницький', 'UA', 274000),
  city('fi-helsinki', 'Гельсінкі', 'FI', 656000),
  city('us-houston', "Х'юстон", 'US', 2320000),
  // Ц
  city('ua-tsarychanka', 'Царичанка', 'UA', 7400),
  city('ch-zurich', 'Цюрих', 'CH', 421000),
  // Ч
  city('ua-chernihiv', 'Чернігів', 'UA', 285000),
  city('ua-cherkasy', 'Черкаси', 'UA', 272000),
  city('ua-chernivtsi', 'Чернівці', 'UA', 265000),
  city('us-chicago', 'Чикаго', 'US', 2693000),
  // Ш
  city('ua-shostka', 'Шостка', 'UA', 73000),
  city('cn-shanghai', 'Шанхай', 'CN', 24870000),
  // Щ
  city('ua-shchastia', 'Щастя', 'UA', 11500),
  city('pl-szczecin', 'Щецин', 'PL', 398000),
  // Ю
  city('ua-yuzhne', 'Південне', 'UA', 32000, ['Южне']),
  city('ua-yuzhnoukrainsk', 'Південноукраїнськ', 'UA', 39000, ['Южноукраїнськ']),
  // Я
  city('ua-yalta', 'Ялта', 'UA', 78000),
  city('ua-yaremche', 'Яремче', 'UA', 8000),
];
