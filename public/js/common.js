// 공통 도구
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
function h(tag, attrs, ...kids) {
  const el = document.createElement(tag);
  if (attrs) for (const k in attrs) {
    const v = attrs[k];
    if (v === undefined || v === null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'style') el.style.cssText = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'html') el.innerHTML = v; // 고정 문자열에만 사용
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const c of kids.flat()) if (c !== null && c !== undefined && c !== false) el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  return el;
}
async function api(path, body) {
  try {
    const r = await fetch(path, body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {});
    return await r.json();
  } catch (e) { return { ok: false, msg: '서버에 연결할 수 없어요. 인터넷 연결을 확인해 주세요.' }; }
}
function toast(msg, ms = 2600) {
  let box = $('#toasts'); if (!box) { box = h('div', { id: 'toasts' }); document.body.append(box); }
  const t = h('div', { class: 'toast' }, msg); box.append(t);
  setTimeout(() => t.classList.add('out'), ms); setTimeout(() => t.remove(), ms + 400);
}
const fmtTime = (ts) => { const d = new Date(ts); return `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`; };
const fmtDate = (ts) => { const d = new Date(ts); return `${d.getMonth() + 1}/${d.getDate()} ${fmtTime(ts)}`; };
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} },
  del(k) { try { localStorage.removeItem(k); } catch (e) {} }
};

// 실시간 연결 (자동 재연결)
class Live {
  constructor(hello, onMsg, onStatus) { this.hello = hello; this.onMsg = onMsg; this.onStatus = onStatus || (() => {}); this.delay = 800; this.stopped = false; this.connect(); }
  connect() {
    const ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`);
    this.ws = ws;
    ws.onopen = () => { this.delay = 800; ws.send(JSON.stringify(this.hello)); this.onStatus(true); };
    clearInterval(this.pinger);
    this.pinger = setInterval(() => this.send({ t: 'ping' }), 50000); // 무료 호스팅이 잠들지 않도록
    ws.onmessage = (e) => { let m; try { m = JSON.parse(e.data); } catch (x) { return; } if (m.t === 'error' && ['banned', 'nostudent', 'auth', 'noroom'].includes(m.code)) this.stopped = true; this.onMsg(m); };
    ws.onclose = () => { this.onStatus(false); if (this.stopped) return; setTimeout(() => this.connect(), this.delay); this.delay = Math.min(6000, this.delay * 1.6); };
    ws.onerror = () => {};
  }
  send(obj) { if (this.ws && this.ws.readyState === 1) { this.ws.send(JSON.stringify(obj)); return true; } return false; }
  stop() { this.stopped = true; clearInterval(this.pinger); try { this.ws.close(); } catch (e) {} }
}

// 순위
const rankSold = (a, b) => (b.sold - a.sold) || (b.likes.length - a.likes.length) || (a.ts - b.ts);
const rankLikes = (a, b) => (b.likes.length - a.likes.length) || (b.sold - a.sold) || (a.ts - b.ts);
function rankList(goods, tab) { return goods.slice().sort(tab === 'likes' ? rankLikes : rankSold); }
function rankTable(list, tab, nameOf, onPick, mineId) {
  const medal = ['🥇', '🥈', '🥉'];
  let place = 0, prev = null;
  return h('div', { class: 'rank-list' }, ...list.map((g, i) => {
    const v = tab === 'likes' ? g.likes.length : g.sold;
    if (v !== prev) { place = i + 1; prev = v; }
    const top = place <= 3 && v > 0;
    return h('div', { class: 'rank-row' + (top ? ' top' : '') + (g.owner === mineId ? ' mine' : ''), onclick: () => onPick(g) },
      h('div', { class: 'rank-n' }, top ? medal[place - 1] : v > 0 ? place : '–'),
      h('img', { src: g.img, alt: '' }),
      h('div', { class: 'rank-t' }, h('b', null, g.name), h('div', { class: 'hint' }, `${nameOf(g.owner)} · 🏛️ ${g.artifact}`)),
      h('div', { class: 'rank-v' }, tab === 'likes' ? `❤️ ${v}` : `${v}개`, tab === 'likes' ? null : h('div', { class: 'hint' }, `${(g.sold * g.price).toLocaleString()}P 판매`)));
  }));
}

// 사진과 설명 크게 보기
function openZoom(g, ownerName) {
  let zoom = 1, font = 24;
  const img = h('img', { src: g.img, alt: g.name });
  const imgBox = h('div', { class: 'zoom-img' }, img);
  const text = h('div', { class: 'zoom-text' },
    h('h2', null, g.name),
    h('div', { class: 'zoom-meta' }, `🏛️ ${g.artifact} · 만든 친구: ${ownerName}`),
    h('div', { class: 'zoom-desc' }, h('b', null, '💡 아이디어와 디자인 의도'), h('br'), g.desc || '(설명이 아직 없어요)'));
  const apply = () => { img.style.width = (zoom * 100) + '%'; img.style.maxWidth = zoom === 1 ? '100%' : 'none'; img.style.maxHeight = zoom === 1 ? '62vh' : 'none'; text.style.fontSize = font + 'px'; zl.textContent = Math.round(zoom * 100) + '%'; };
  const zl = h('span', { class: 'zoom-lv' });
  img.addEventListener('click', () => { zoom = zoom === 1 ? 2 : 1; apply(); });
  const bg = h('div', { class: 'zoom-bg' },
    h('div', { class: 'zoom-bar' },
      h('span', { class: 'zoom-grp' }, '🖼️ 사진', h('button', { onclick: () => { zoom = Math.max(1, zoom - 0.5); apply(); } }, '－'), zl, h('button', { onclick: () => { zoom = Math.min(4, zoom + 0.5); apply(); } }, '＋')),
      h('span', { class: 'zoom-grp' }, '가 글자', h('button', { onclick: () => { font = Math.max(16, font - 4); apply(); } }, '작게'), h('button', { onclick: () => { font = Math.min(56, font + 4); apply(); } }, '크게')),
      h('button', { class: 'zoom-x', onclick: () => close(), 'aria-label': '닫기' }, '✕ 닫기')),
    h('div', { class: 'zoom-body' }, imgBox, text));
  const onKey = (e) => { if (e.key === 'Escape') { e.stopPropagation(); close(); } };
  function close() { bg.remove(); removeEventListener('keydown', onKey, true); }
  addEventListener('keydown', onKey, true);
  document.body.append(bg); apply();
}
