export const posterLibrary = [
  {
    key: '100-gecs-afterparty',
    test: /100\s*(?:0{2,3}\s*)?GECS.*(?:AFTERPARTY|АФТЕРПАТИ)|AFTERPARTY.*100\s*GECS/i,
    img: '/posters/100-gecs-afterparty.webp',
    tag: 'AFTERPARTY / SPECIAL GUESTS',
    date: '18 июня 2027',
    short: '100 000 GECS AFTERPARTY'
  },
  {
    key: '100-gecs-comeback',
    test: /100\s*(?:0{2,3}\s*)?GECS/i,
    img: '/posters/100-gecs-comeback.webp',
    tag: 'HYPERPOP / COMEBACK TOUR',
    date: '18 июня 2027',
    short: '100 000 GECS — COMEBACK TOUR'
  },
  {
    key: 'kai-angel',
    test: /KAI\s*ANGEL/i,
    img: '/posters/kai-angel.webp',
    tag: 'АЛЬТЕРНАТИВНЫЙ ХИП-ХОП',
    date: '11 декабря 2027',
    short: 'KAI ANGEL'
  },
  {
    key: 'bruno',
    test: /4 ПОЗИЦИИ БРУНО/i,
    img: '/posters/bruno.webp',
    tag: 'ЭКСПЕРИМЕНТАЛЬНАЯ ЭЛЕКТРОНИКА',
    date: '20 февраля 2027',
    short: '4 ПОЗИЦИИ БРУНО'
  },
  {
    key: 'ovsyankin',
    test: /ОВСЯНКИН/i,
    img: '/posters/ovsyankin.webp',
    tag: 'АНДЕГРАУНДНЫЙ ХИП-ХОП',
    date: '12 июня 2027',
    short: 'ОВСЯНКИН'
  },
  {
    key: 'travis',
    test: /TRAVIS SCOTT/i,
    img: '/posters/travis.webp',
    tag: 'ХИП-ХОП / TRAP',
    date: '18 сентября 2027',
    short: 'TRAVIS SCOTT'
  },
  {
    key: 'dj-stonik',
    test: /DJ STONIK.?1917/i,
    img: '/posters/dj-stonik.webp',
    tag: 'HOUSE / ЭЛЕКТРОНИКА',
    date: '25 сентября 2027',
    short: 'DJ STONIK1917'
  },
  {
    key: 'asap-rocky',
    test: /A\$AP ROCKY|ASAP ROCKY/i,
    img: '/posters/asap-rocky.webp',
    tag: 'ХИП-ХОП',
    date: '21 сентября 2027',
    short: 'A$AP ROCKY'
  },
  {
    key: 'tyler',
    test: /TYLER, THE CREATOR/i,
    img: '/posters/tyler.webp',
    tag: 'АЛЬТЕРНАТИВНЫЙ ХИП-ХОП',
    date: '24 августа 2027',
    short: 'TYLER, THE CREATOR'
  },
  {
    key: 'young-thug',
    test: /YOUNG THUG/i,
    img: '/posters/young-thug.webp',
    tag: 'TRAP / ХИП-ХОП',
    date: '16 октября 2027',
    short: 'YOUNG THUG'
  },
  {
    key: 'lineup',
    test: /SALUKI|PITBULL/i,
    img: '/posters/lineup.webp',
    tag: 'ФЕСТИВАЛЬ',
    date: '13–15 августа 2027',
    short: 'ХАСКИ / SALUKI / PITBULL'
  },
  {
    key: 'park-live',
    test: /PARK LIVE/i,
    img: '/posters/park-live.webp',
    tag: 'ФЕСТИВАЛЬ',
    date: '21–23 августа 2027',
    short: 'PARK LIVE ALMATY'
  },
  {
    key: 'porez',
    test: /ПОРЕЗ НА СОБАКЕ/i,
    img: '/posters/porez.webp',
    tag: 'ЭКСПЕРИМЕНТАЛЬНАЯ МУЗЫКА',
    date: '18 апреля 2027',
    short: 'ПОРЕЗ НА СОБАКЕ'
  },
  {
    key: 'husky',
    test: /ХАСКИ/i,
    img: '/posters/husky.webp',
    tag: 'ХИП-ХОП',
    date: '14 мая 2027',
    short: 'ХАСКИ'
  },
  {
    key: 'death-grips',
    test: /DEATH GRIPS/i,
    img: '/posters/death-grips.webp',
    tag: 'ЭКСПЕРИМЕНТАЛЬНЫЙ ХИП-ХОП',
    date: '16 марта 2027',
    short: 'DEATH GRIPS'
  },
  {
    key: 'carti',
    test: /PLAYBOI CARTI/i,
    img: '/posters/carti.webp',
    tag: 'ХИП-ХОП',
    date: '24 января 2027',
    short: 'PLAYBOI CARTI'
  },
  {
    key: 'ye',
    test: /YE LIVE|KANYE/i,
    img: '/posters/ye.webp',
    tag: 'ХИП-ХОП',
    date: '26–27 июня 2027',
    short: 'YE LIVE IN ALMATY'
  },
];

export function posterMeta(event) {
  const label = `${event.title || ''} ${event.artist?.name || ''}`;
  if (/100\s*gecs/i.test(event.artist?.name || '') && /motor/i.test(event.venue?.name || '')) {
    return posterLibrary.find(p => p.key === '100-gecs-afterparty') || null;
  }
  const direct = posterLibrary.find(p => p.test.test(label));
  if (direct) {
    return direct;
  }
  if (/jpegmafia/i.test(event.artist?.name || '')) {
    return posterLibrary.find(p => p.key === 'park-live') || null;
  }
  return null;
}
export function poster(event) {
  const customPoster = typeof event.posterUrl === 'string' ? event.posterUrl.trim() : '';
  return customPoster || posterMeta(event)?.img || null;
}
