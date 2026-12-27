import type { PetId } from './petCatalog';

export type PetSpeechKind = 'click' | 'drag' | 'treat';

const PET_SPEECH: Record<PetId, Record<PetSpeechKind, readonly string[]>> = {
  'snowy-owl': {
    click: ['Угу-у!', 'Зіграємо в шахи?', 'Тихо, я думаю…', 'Гарний день для партії!'],
    drag: ['Обережно, крила!', 'Політ нормальний!', 'Куди це ми?'],
    treat: ['О, смакота!', 'Дякую, друже!', 'Ммм, чудово!'],
  },
  'royal-owl': {
    click: ['До ваших послуг!', 'Королівський вибір!', 'Може, турнір?', 'Честь маю!'],
    drag: ['Не чіпай корону!', 'Його Величність летить!', 'Акуратніше!'],
    treat: ['Королівський смак!', 'Щедро! Дякую!', 'Вишукано!'],
  },
  beaver: {
    click: ['Хрум-хрум!', 'Час будувати греблю!', 'Міцні зуби!', 'Йдемо в гру?'],
    drag: ['Тримай за хвіст!', 'Я ще не добудував!', 'Ого, високо!'],
    treat: ['О, гілочка-смакота!', 'Хрум! Те що треба!', 'Сили на нову греблю!'],
  },
  horse: {
    click: ['Іго-го! На чілі!', 'Заціниш риф?', 'Погнали в партію!', 'Спокійно, брате!'],
    drag: ['Гей, копитця!', 'Летимо на концерт!', 'Не кидай бас!'],
    treat: ['О, морквинка!', 'Хрусткий кайф!', 'Дякую, бро!'],
  },
  cat: {
    click: ['Мур-р-р…', 'Де тут картки?', 'Погладь ще!', 'Мяу! Зіграємо?'],
    drag: ['Няв! Пусти!', 'Я сам по собі!', 'Мур… ну гаразд'],
    treat: ['Мур-мяу! Моє!', 'Рибка! Дякую!', 'Найкращий день!'],
  },
};

const PET_TREAT_EMOJIS: Record<PetId, readonly string[]> = {
  'snowy-owl': ['🍪', '🫐'],
  'royal-owl': ['🍇', '🧁'],
  beaver: ['🍎', '🪵'],
  horse: ['🥕', '🍏'],
  cat: ['🐟', '🧶'],
};

export function pickPetSpeech(petId: PetId, kind: PetSpeechKind): string {
  const list = PET_SPEECH[petId][kind];
  return list[Math.floor(Math.random() * list.length)];
}

export function pickPetTreatEmoji(petId: PetId): string {
  const list = PET_TREAT_EMOJIS[petId];
  return list[Math.floor(Math.random() * list.length)];
}
