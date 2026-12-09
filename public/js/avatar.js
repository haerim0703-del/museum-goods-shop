// 아바타 그리기 (SVG)
const AV = (() => {
  const skins = ['#FFE3CF', '#FBD0AE', '#EDB98A', '#D4956B', '#A86F4C', '#7A4E33'];
  const hairColors = ['#2B2B2B', '#6B4226', '#A0703C', '#E8C15A', '#C0502E', '#F29CB8', '#6FA8DC', '#9B7FD1'];
  const outfitColors = ['#FF8A80', '#FFB74D', '#FFE066', '#8BD17C', '#5EC8C0', '#64B5F6', '#9FA8DA', '#CE93D8', '#F48FB1', '#8D6E63'];
  const labels = {
    skin: ['', '', '', '', '', ''],
    face: ['방긋', '활짝', '윙크', '깜짝', '냥냥', '싱글'],
    hair: ['짧은 머리', '단발', '긴 머리', '양갈래', '삐죽 머리', '똥머리', '곱슬', '까까머리'],
    hairColor: ['', '', '', '', '', '', '', ''],
    outfit: ['티셔츠', '후드티', '한복', '원피스', '멜빵바지', '도슨트 조끼'],
    outfitColor: ['', '', '', '', '', '', '', '', '', ''],
    acc: ['없음', '안경', '리본', '모자', '갓', '금관', '꽃 머리띠', '별 핀']
  };
  const sizes = { skin: 6, face: 6, hair: 8, hairColor: 8, outfit: 6, outfitColor: 10, acc: 8 };

  function shade(hex, amt) {
    const n = parseInt(hex.slice(1), 16);
    let r = (n >> 16) + amt, g = ((n >> 8) & 255) + amt, b = (n & 255) + amt;
    r = Math.max(0, Math.min(255, r)); g = Math.max(0, Math.min(255, g)); b = Math.max(0, Math.min(255, b));
    return '#' + ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1);
  }
  const rnd = (n) => Math.floor(Math.random() * n);
  function random() { const a = {}; for (const k in sizes) a[k] = rnd(sizes[k]); if (Math.random() < 0.4) a.acc = 0; return a; }
  function norm(a) { const o = {}; for (const k in sizes) o[k] = Math.max(0, Math.min(sizes[k] - 1, (a && a[k]) | 0)); return o; }

  function backHair(h, c) {
    switch (h) {
      case 1: return `<path d="M21 44 Q21 15 50 15 Q79 15 79 44 L80 70 Q50 77 20 70 Z" fill="${c}"/>`;
      case 2: return `<path d="M20 44 Q20 13 50 13 Q80 13 80 44 L83 94 Q66 100 50 97 Q34 100 17 94 Z" fill="${c}"/>`;
      case 3: return `<circle cx="17" cy="56" r="10" fill="${c}"/><circle cx="83" cy="56" r="10" fill="${c}"/><path d="M12 62 Q8 78 16 84 Q20 74 22 64Z M88 62 Q92 78 84 84 Q80 74 78 64Z" fill="${c}"/><path d="M22 44 Q22 16 50 16 Q78 16 78 44Z" fill="${c}"/>`;
      case 5: return `<circle cx="50" cy="13" r="11" fill="${c}"/><path d="M22 44 Q22 16 50 16 Q78 16 78 44Z" fill="${c}"/>`;
      case 6: return `<path d="M20 50 Q18 16 50 14 Q82 16 80 50 Z" fill="${c}"/>`;
      default: return '';
    }
  }
  function frontHair(h, c) {
    switch (h) {
      case 0: return `<path d="M22 40 Q24 15 50 14 Q76 15 78 40 Q66 29 50 31 Q34 29 22 40Z" fill="${c}"/>`;
      case 1: return `<path d="M21 43 Q22 15 50 15 Q78 15 79 43 L74 36 Q50 27 26 36 Z" fill="${c}"/>`;
      case 2: return `<path d="M21 47 Q20 14 50 14 Q80 14 79 47 Q72 30 56 25 Q40 34 21 47Z" fill="${c}"/>`;
      case 3: return `<path d="M22 41 Q24 16 50 15 Q76 16 78 41 Q66 28 52 29 L50 22 L48 29 Q34 28 22 41Z" fill="${c}"/>`;
      case 4: return `<path d="M22 40 L19 21 L30 27 L32 10 L42 23 L50 6 L58 23 L68 10 L70 27 L81 21 L78 40 Q50 27 22 40Z" fill="${c}"/>`;
      case 5: return `<path d="M22 40 Q24 17 50 16 Q76 17 78 40 Q50 25 22 40Z" fill="${c}"/>`;
      case 6: return [[23, 36], [28, 24], [38, 17], [50, 14], [62, 17], [72, 24], [77, 36]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="9" fill="${c}"/>`).join('');
      case 7: return `<path d="M23 37 Q26 17 50 17 Q74 17 77 37 Q50 26 23 37Z" fill="${c}" opacity=".8"/>`;
    }
    return '';
  }
  function face(f) {
    const ink = '#3B2A22';
    const eye = (x) => `<ellipse cx="${x}" cy="46" rx="3.3" ry="3.8" fill="${ink}"/><circle cx="${x + 1.2}" cy="44.6" r="1.1" fill="#fff"/>`;
    const blush = `<ellipse cx="32" cy="53" rx="4.5" ry="2.8" fill="#FF8FA3" opacity=".45"/><ellipse cx="68" cy="53" rx="4.5" ry="2.8" fill="#FF8FA3" opacity=".45"/>`;
    const st = `stroke="${ink}" stroke-width="2.2" fill="none" stroke-linecap="round"`;
    switch (f) {
      case 1: return blush + `<path d="M35 47 Q39 42 43 47" ${st}/><path d="M57 47 Q61 42 65 47" ${st}/><path d="M43 54 Q50 65 57 54 Z" fill="#8B3A3A"/><path d="M46 59 Q50 62 54 59" fill="#FF8A80"/>`;
      case 2: return blush + eye(39) + `<path d="M57 47 Q61 43 65 47" ${st}/><path d="M44 55 Q50 61 56 55" ${st}/><path d="M50 58 Q53 62 55 57" fill="#FF8A80"/>`;
      case 3: return blush + `<circle cx="39" cy="46" r="4.2" fill="${ink}"/><circle cx="61" cy="46" r="4.2" fill="${ink}"/><circle cx="40.5" cy="44.5" r="1.4" fill="#fff"/><circle cx="62.5" cy="44.5" r="1.4" fill="#fff"/><ellipse cx="50" cy="57" rx="3" ry="3.6" fill="#8B3A3A"/>`;
      case 4: return blush + eye(39) + eye(61) + `<path d="M44 55 Q47 58.5 50 55 Q53 58.5 56 55" ${st}/>`;
      case 5: return blush + `<path d="M35 45 Q39 49 43 45" ${st}/><path d="M57 45 Q61 49 65 45" ${st}/><path d="M44 55 Q50 60 56 55" ${st}/>`;
      default: return blush + eye(39) + eye(61) + `<path d="M44 55 Q50 61 56 55" ${st}/>`;
    }
  }
  function outfit(o, c, c2, skin) {
    const d = shade(c, -30);
    const sleeve = (col) => `<path d="M31 79 Q23 87 25 98" stroke="${col}" stroke-width="10" fill="none" stroke-linecap="round"/><path d="M69 79 Q77 87 75 98" stroke="${col}" stroke-width="10" fill="none" stroke-linecap="round"/>`;
    const hands = `<circle cx="25" cy="100" r="5" fill="${skin}"/><circle cx="75" cy="100" r="5" fill="${skin}"/>`;
    const torso = (col) => `<path d="M29 112 Q28 75 50 72 Q72 75 71 112 Z" fill="${col}"/>`;
    switch (o) {
      case 1: return sleeve(c) + hands + torso(c) + `<path d="M33 75 Q50 63 67 75 Q50 84 33 75Z" fill="${d}"/><rect x="39" y="93" width="22" height="10" rx="4" fill="${d}"/><path d="M46 78 L45 88 M54 78 L55 88" stroke="#fff" stroke-width="1.6"/>`;
      case 2: return sleeve(c) + hands + `<path d="M25 112 Q29 91 50 90 Q71 91 75 112Z" fill="${c2}"/>` + `<path d="M31 94 Q29 75 50 72 Q71 75 69 94 Z" fill="${c}"/><path d="M42 73 L50 86 L58 73" stroke="#fff" stroke-width="4" fill="none" stroke-linejoin="round"/><path d="M50 86 L44 96 M50 86 L57 98" stroke="#D84343" stroke-width="3" stroke-linecap="round"/><circle cx="50" cy="86" r="3" fill="#D84343"/>`;
      case 3: return sleeve(c) + hands + `<path d="M35 75 Q50 70 65 75 L77 112 L23 112 Z" fill="${c}"/><rect x="34" y="88" width="32" height="4" rx="2" fill="#fff" opacity=".9"/><path d="M44 73 Q50 78 56 73" stroke="${skin}" stroke-width="3" fill="none"/>`;
      case 4: return sleeve('#FFFFFF') + hands + torso('#FFFFFF') + `<rect x="38" y="82" width="24" height="18" rx="3" fill="${c}"/><path d="M30 98 L70 98 L72 112 L28 112Z" fill="${c}"/><path d="M38 84 L33 74 M62 84 L67 74" stroke="${c}" stroke-width="3.5"/><circle cx="41" cy="86" r="1.8" fill="#FFE066"/><circle cx="59" cy="86" r="1.8" fill="#FFE066"/>`;
      case 5: return sleeve('#FFFFFF') + hands + torso('#FFFFFF') + `<path d="M29 112 Q28 77 43 73 L47 112Z" fill="${c}"/><path d="M71 112 Q72 77 57 73 L53 112Z" fill="${c}"/><rect x="31" y="86" width="11" height="7" rx="1.5" fill="#FFE066"/><path d="M47 73 L50 80 L53 73" fill="#D84343"/>`;
      default: return sleeve(c) + hands + torso(c) + `<path d="M44 73 Q50 79 56 73" stroke="${d}" stroke-width="2.5" fill="none"/><circle cx="50" cy="94" r="4" fill="#fff" opacity=".55"/>`;
    }
  }
  function acc(a, hairC) {
    switch (a) {
      case 1: return `<g stroke="#333" stroke-width="1.8" fill="rgba(255,255,255,.25)"><circle cx="39" cy="46" r="7.5"/><circle cx="61" cy="46" r="7.5"/></g><path d="M46.5 46 L53.5 46" stroke="#333" stroke-width="1.8"/>`;
      case 2: return `<path d="M70 20 L60 12 L60 28 Z M70 20 L80 12 L80 28 Z" fill="#FF5E7E"/><circle cx="70" cy="20" r="4" fill="#E0435F"/>`;
      case 3: return `<path d="M20 35 Q21 9 50 9 Q79 9 80 35 Z" fill="#E8704A"/><path d="M50 31 L92 33 Q90 38 50 37Z" fill="#C4552F"/><circle cx="50" cy="10" r="3" fill="#F2C14E"/>`;
      case 4: return `<ellipse cx="50" cy="22" rx="40" ry="6.5" fill="#1F1F1F" opacity=".92"/><rect x="35" y="1" width="30" height="21" rx="6" fill="#1F1F1F" opacity=".88"/><path d="M22 26 Q24 60 34 72 M78 26 Q76 60 66 72" stroke="#1F1F1F" stroke-width="1.3" fill="none" opacity=".7"/>`;
      case 5: return `<g fill="#F2C14E" stroke="#C99A2E" stroke-width="1"><rect x="23" y="19" width="54" height="8" rx="2"/><path d="M33 19 L33 4 M33 12 L28 7 M33 9 L38 4" stroke-width="3" fill="none" stroke="#F2C14E"/><path d="M50 19 L50 0 M50 11 L44 5 M50 7 L56 1" stroke-width="3" fill="none" stroke="#F2C14E"/><path d="M67 19 L67 4 M67 12 L72 7 M67 9 L62 4" stroke-width="3" fill="none" stroke="#F2C14E"/></g><g fill="#4FB477"><circle cx="30" cy="23" r="2"/><circle cx="42" cy="23" r="2"/><circle cx="58" cy="23" r="2"/><circle cx="70" cy="23" r="2"/><circle cx="50" cy="5" r="2"/></g>`;
      case 6: return `<path d="M22 34 Q50 8 78 34" stroke="#8BD17C" stroke-width="4" fill="none"/>` + [[30, 23], [50, 14], [70, 23]].map(([x, y]) => `<g><circle cx="${x - 4}" cy="${y}" r="4" fill="#FF9EB5"/><circle cx="${x + 4}" cy="${y}" r="4" fill="#FF9EB5"/><circle cx="${x}" cy="${y - 4}" r="4" fill="#FF9EB5"/><circle cx="${x}" cy="${y + 4}" r="4" fill="#FF9EB5"/><circle cx="${x}" cy="${y}" r="3" fill="#FFE066"/></g>`).join('');
      case 7: return `<path d="M72 17 L74.5 23 L81 23.5 L76 27.5 L77.8 34 L72 30.3 L66.2 34 L68 27.5 L63 23.5 L69.5 23Z" fill="#FFD43B" stroke="#E0A800" stroke-width="1"/>`;
    }
    return '';
  }
  function svg(a0) {
    const a = norm(a0);
    const skin = skins[a.skin], hc = hairColors[a.hairColor], oc = outfitColors[a.outfitColor], oc2 = outfitColors[(a.outfitColor + 4) % 10];
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 120">` +
      backHair(a.hair, hc) +
      `<rect x="38" y="106" width="10" height="11" rx="4" fill="#4A4458"/><rect x="52" y="106" width="10" height="11" rx="4" fill="#4A4458"/>` +
      outfit(a.outfit, oc, oc2, skin) +
      `<rect x="45" y="64" width="10" height="10" fill="${shade(skin, -18)}"/>` +
      `<ellipse cx="50" cy="44" rx="29" ry="27" fill="${skin}"/>` +
      `<ellipse cx="21.5" cy="47" rx="4" ry="5" fill="${skin}"/><ellipse cx="78.5" cy="47" rx="4" ry="5" fill="${skin}"/>` +
      face(a.face) + frontHair(a.hair, hc) + acc(a.acc, hc) + `</svg>`;
  }
  const url = (a) => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg(a));
  const cache = new Map();
  function image(a) {
    const k = JSON.stringify(norm(a));
    let img = cache.get(k);
    if (!img) { img = new Image(); img.src = url(a); cache.set(k, img); }
    return img;
  }
  return { skins, hairColors, outfitColors, labels, sizes, svg, url, image, random, norm };
})();
