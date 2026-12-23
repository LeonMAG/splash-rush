// Small original emblems for the five competitions. Each remains legible at touch size.
const images=[
  `<g transform="rotate(-16 50 40)">
  <circle cx="50" cy="40" r="32" fill="#fffffc"/>
  <path d="M37 11q21 4 22 26Q71 22 68 14Q54 3 37 11Z" fill="#ffd426"/>
  <path d="M28 17Q48 16 53 39L42 55Q54 31 28 17Z" fill="#124edd"/>
  <path d="M18 45Q28 61 48 52Q31 75 20 52Z" fill="#ffbf13"/>
  <path d="M30 65Q52 65 60 39Q68 56 48 72Z" fill="#1151eb"/>
  <path d="M58 39Q69 23 80 30L81 42Q68 34 58 39Z" fill="#ffd521"/>
  <path d="M59 40Q77 40 77 57L68 65Q71 51 59 40Z" fill="#164bee"/>
  <circle cx="50" cy="40" r="32" fill="none" stroke="#122d60" stroke-width="2.6"/>
  <path d="M21 37Q26 12 53 11" fill="none" stroke="#fff" stroke-width="3"/></g>`,
  `<g transform="rotate(-14 50 40)" fill="#081f55" stroke="#081f55" stroke-width="2.4" stroke-linejoin="round"><circle cx="50" cy="40" r="32" fill="white"/><path d="m50 27 13 9-5 15H42l-5-15zM37 12l13 6 13-6Q50 4 37 12ZM18 33l11-2 2-14q-10 7-13 16M19 48l14 7 3 13Q23 62 19 48M81 33l-11-3-1-13q11 6 12 16M81 48l-14 7-3 13q13-7 17-20M41 71l9-7 9 7z"/><path d="M50 28V15M38 36 27 30M63 36l9-7M41 50l-9 6m26-6 10 6M34 55l16 9 17-9" fill="none"/></g>`,
  `<g transform="rotate(13 50 39)"><path d="M40 11h20l-1-8H41z" fill="#ebfbff" stroke="#152553" stroke-width="3"/><path d="m69 23 8-8 6 5-9 9" fill="#ffcd00"/><circle cx="50" cy="43" r="30" fill="#ffa219" stroke="#152553" stroke-width="3"/><circle cx="50" cy="42" r="26" fill="#fff032"/><circle cx="50" cy="42" r="21" fill="#09317e"/><path d="M50 25v5m17 12h-5m-12 17v-5M33 42h5" stroke="#bcfaff" stroke-width="3"/><path d="m47 38 16-10-10 17-10 4z" fill="white"/><circle cx="50" cy="42" r="4" fill="#ff5c46"/></g><path d="M8 32h22M3 42h23M6 52h24" stroke="white" stroke-width="4" stroke-linecap="round"/>`,
  `<g stroke="#0a235c" stroke-width="2.5" stroke-linejoin="round">
    <g transform="rotate(-14 42 46)"><rect x="17" y="46" width="57" height="21" rx="4" fill="#ff462d"/><path d="M20 50h50" stroke="#ffb778" stroke-width="4"/><path d="M42 46v21"/><rect x="9" y="27" width="44" height="19" rx="4" fill="#ff8132"/><path d="M12 31h37" stroke="#ffdc96" stroke-width="3"/></g>
    <g transform="rotate(22 66 27)"><rect x="56" y="14" width="32" height="21" rx="4" fill="#06cfff"/><path d="M59 18h25" stroke="#a3ffff" stroke-width="3"/></g>
    <path d="m44 1 17 2-14 26 15 1-28 37 7-28-14 1z" fill="#ffff2a" stroke-width="3"/>
    <path d="m73 41 13-2-2 9-9 1zm-62-14-6-9 8-4 5 10z" fill="white"/></g>`,
  `<g transform="rotate(-14 50 46)"><ellipse cx="49" cy="49" rx="39" ry="19" fill="#0b205e" stroke="#091b52" stroke-width="4"/><ellipse cx="49" cy="44" rx="39" ry="19" fill="#ff5a47" stroke="#0b205e" stroke-width="3"/><ellipse cx="49" cy="43" rx="32" ry="14" fill="#ffdc19"/><ellipse cx="49" cy="43" rx="22" ry="9" fill="#002463"/><path d="M15 39 28 45M71 41l12 6M45 28v8M52 51v9" stroke="#fff" stroke-width="9"/></g><g transform="translate(52 0) scale(.43)" fill="#071f54" stroke="#061448" stroke-width="5"><circle cx="50" cy="40" r="33" fill="white"/><path d="M50 27 63 36 58 51H42L37 36Z M50 27V9M37 36l-17-6M63 36l17-6M58 51l10 15M42 51 33 67"/></g><path d="M13 68q18-10 34 0t38-2" stroke="#94f9ff" fill="none" stroke-width="4" stroke-linecap="round"/>`,
  `<g stroke="#0a1853" stroke-width="4" stroke-linejoin="round"><path d="M37 18H9Q7 49 40 48M63 18H91Q93 49 60 48" fill="none" stroke="#ffd842" stroke-width="8"/><path d="M23 8H77Q76 45 56 50V60L71 65V72H29V65L44 60V50Q23 44 23 8Z" fill="#ffb310"/><path d="M23 9H72Q62 44 45 46Q26 39 23 9" stroke="none" fill="#ffed4e"/><path d="M50 12L55 22L67 23L58 32L60 43L50 37L40 43L42 32L33 23L45 22Z" fill="#fff" stroke-width="2.3"/><path d="M28 66H72V73H28Z" fill="#39e5ff"/><path d="M32 13L38 32" stroke="#fff" stroke-width="4" stroke-linecap="round"/></g>`
];
export const sportArt=i=>'<svg aria-hidden="true" class="emblem" viewBox="0 0 100 80">'+images[i]+'</svg>';
