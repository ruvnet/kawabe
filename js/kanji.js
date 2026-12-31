// Japanese lettering to set beside a heading (docs/adr/0036). A valley's name is written in Roman letters. One the game knows is given its characters;
// one made up of common place-words is put together from them; anything else is spelled out in kana, which is always a true reading of it.
const KNOWN = { kawabe: '川辺', shirase: '白瀬', mizunara: '水楢', tsukimino: '月見野', aokawa: '青川', kirigaoka: '霧が丘', fuyuno: '冬野', sasahara: '笹原', wakasugi: '若杉', kazemachi: '風待', kumozawa: '雲沢', hanamori: '花森', tanigawa: '谷川', usugiri: '薄霧', yamabuki: '山吹', nezasa: '根笹', otowa: '音羽', takenomori: '竹の森' };
const WORDS = { take: '竹', mori: '森', kawa: '川', gawa: '川', yama: '山', tani: '谷', dani: '谷', sawa: '沢', zawa: '沢', hara: '原', bara: '原', wara: '原', sato: '里', zato: '里', mura: '村', hashi: '橋', bashi: '橋', tsuki: '月', zuki: '月', hana: '花', bana: '花', kaze: '風',
  yuki: '雪', matsu: '松', sugi: '杉', kaede: '楓', sakura: '桜', zakura: '桜', ume: '梅', ike: '池', numa: '沼', taki: '滝', daki: '滝', ishi: '石', iwa: '岩', mizu: '水', kiri: '霧', giri: '霧', kumo: '雲', gumo: '雲', hoshi: '星', boshi: '星', oka: '丘', saka: '坂', zaka: '坂',
  shima: '島', jima: '島', hama: '浜', ura: '浦', haru: '春', natsu: '夏', aki: '秋', fuyu: '冬', asa: '朝', yoru: '夜', kusa: '草', sasa: '笹', zasa: '笹', hayashi: '林', bayashi: '林', mine: '峰', tera: '寺', dera: '寺', miya: '宮', kane: '鐘', oto: '音', shiro: '白', kuro: '黒',
  aka: '赤', ao: '青', midori: '緑', hotaru: '蛍', tori: '鳥', tsuru: '鶴', zuru: '鶴', shika: '鹿', kitsune: '狐', kiku: '菊', fuji: '藤', yanagi: '柳', kuri: '栗', momo: '桃', ina: '稲', michi: '道', tsuka: '塚', zuka: '塚', yado: '宿', kita: '北', minami: '南', higashi: '東',
  nishi: '西', naka: '中', kami: '上', shimo: '下', waka: '若', usu: '薄', no: 'の', ga: 'が' };
const KANA = { a: 'あ', i: 'い', u: 'う', e: 'え', o: 'お', ka: 'か', ki: 'き', ku: 'く', ke: 'け', ko: 'こ', sa: 'さ', shi: 'し', su: 'す', se: 'せ', so: 'そ', ta: 'た', chi: 'ち', tsu: 'つ', te: 'て', to: 'と', na: 'な', ni: 'に', nu: 'ぬ', ne: 'ね', no: 'の',
  ha: 'は', hi: 'ひ', fu: 'ふ', he: 'へ', ho: 'ほ', ma: 'ま', mi: 'み', mu: 'む', me: 'め', mo: 'も', ya: 'や', yu: 'ゆ', yo: 'よ', ra: 'ら', ri: 'り', ru: 'る', re: 'れ', ro: 'ろ', wa: 'わ', wo: 'を', ga: 'が', gi: 'ぎ', gu: 'ぐ', ge: 'げ', go: 'ご', za: 'ざ', ji: 'じ', zu: 'ず',
  ze: 'ぜ', zo: 'ぞ', da: 'だ', de: 'で', do: 'ど', ba: 'ば', bi: 'び', bu: 'ぶ', be: 'べ', bo: 'ぼ', pa: 'ぱ', pi: 'ぴ', pu: 'ぷ', pe: 'ぺ', po: 'ぽ', kya: 'きゃ', kyu: 'きゅ', kyo: 'きょ', sha: 'しゃ', shu: 'しゅ', sho: 'しょ', cha: 'ちゃ', chu: 'ちゅ', cho: 'ちょ',
  nya: 'にゃ', nyu: 'にゅ', nyo: 'にょ', hya: 'ひゃ', hyu: 'ひゅ', hyo: 'ひょ', mya: 'みゃ', myu: 'みゅ', myo: 'みょ', rya: 'りゃ', ryu: 'りゅ', ryo: 'りょ', gya: 'ぎゃ', gyu: 'ぎゅ', gyo: 'ぎょ', ja: 'じゃ', ju: 'じゅ', jo: 'じょ', bya: 'びゃ', byu: 'びゅ', byo: 'びょ', pya: 'ぴゃ', pyu: 'ぴゅ', pyo: 'ぴょ' };
export const GLYPHS = [...new Set(Object.values(KNOWN).join('') + Object.values(WORDS).join('') + Object.values(KANA).join('') + '野んっ')].join('');

// spelled out: "Takenomori" is たけのもり. Nothing comes back for a name that is not made of Japanese syllables
export function kana(name) {
  const s = String(name).toLowerCase().replace(/[\s\-']/g, '').replace(/ō/g, 'ou').replace(/ū/g, 'uu').replace(/ā/g, 'aa').replace(/ē/g, 'ee').replace(/ī/g, 'ii'); let out = '', i = 0;
  while (i < s.length) {
    const c = s[i], d = s[i + 1];
    if (c === d && 'kstpgzjdbcfhmr'.includes(c)) { out += 'っ'; i++; continue; }
    if (c === 't' && d === 'c') { out += 'っ'; i++; continue; }
    const three = KANA[s.slice(i, i + 3)], two = KANA[s.slice(i, i + 2)], one = KANA[c];
    if (three) { out += three; i += 3; } else if (two) { out += two; i += 2; } else if (c === 'n' || c === 'm' && d && 'bpm'.includes(d)) { out += 'ん'; i++; } else if (one) { out += one; i++; } else return '';
  }
  return out;
}
// put together from place-words, the fewest that will do: take-no-mori is 竹の森. A name that ends in -no ends in a field
function built(s) {
  const best = Array(s.length + 1).fill(null); best[0] = [];
  for (let i = 0; i < s.length; i++) { if (!best[i]) continue; for (let l = 2; l <= 7 && i + l <= s.length; l++) { const w = s.slice(i, i + l); if (WORDS[w] && (!best[i + l] || best[i + l].length > best[i].length + 1)) best[i + l] = [...best[i], w]; } }
  const t = best[s.length]; if (!t || t.length < 2 || t.length > 4 || t[0] === 'no' || t[0] === 'ga' || t[t.length - 1] === 'ga') return '';
  return t.map((w, i) => (w === 'no' && i === t.length - 1 ? '野' : WORDS[w])).join('');
}
/* the lettering for a place's name, or '' */
export function lettering(name) { const s = String(name || '').toLowerCase().replace(/[^a-z]/g, ''); return KNOWN[s] || built(s) || kana(name); }
