// 학생 화면
(() => {
  const app = $('#app-student') || $('#app');
  const qs = new URLSearchParams(location.search);
  let CODE = (window.MGS_CODE || qs.get('c') || qs.get('code') || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  const sessKey = (c) => 'mgs:student:' + c;
  const ARTIFACTS = ['금동 미륵보살 반가사유상', '경천사지 십층석탑', '청자 투각 칠보무늬 향로', '백자 달항아리', '빗살무늬토기', '농경문 청동기', '황남대총 북분 금관', '기마인물형 토기', '단원 풍속도첩', '감산사 석조 미륵보살 입상', '산수무늬 벽돌', '청자 참외 모양 병', '분청사기 철화 물고기무늬 병'];
  const EMOTES = ['😀', '😍', '👍', '👏', '🎉', '😮', '😂', '🥰', '🤔', '💯', '✨', '🙌'];
  const REACTS = ['😍', '👍', '👏', '😮', '💯'];

  // ---------------- 1. 입장 코드 ----------------
  function screenCode(msg) {
    const inp = h('input', { class: 'input code-input', maxlength: 6, placeholder: 'ABC123', autocomplete: 'off', value: CODE });
    const err = h('div', { class: 'err' }, msg || '');
    const go = async () => {
      const c = inp.value.toUpperCase().replace(/[^A-Z0-9]/g, '');
      if (c.length !== 6) { err.textContent = '입장 코드 6자리를 적어 주세요.'; return; }
      const r = await api('/api/room/' + c);
      if (!r.ok) { err.textContent = r.msg || '입장 코드를 다시 확인해 주세요.'; return; }
      CODE = c; history.replaceState(null, '', '/?c=' + c);
      start();
    };
    inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') go(); });
    app.replaceChildren(h('div', { class: 'center-screen' }, h('div', { class: 'card' },
      h('div', { class: 'logo' }, h('div', { class: 'emb' }, '🏛️'), h('h1', null, '박물관 굿즈샵'), h('p', null, '선생님이 알려 준 입장 코드를 적어 주세요')),
      inp, h('div', { style: 'height:12px' }), h('button', { class: 'btn block', onclick: go }, '입장하기'), err,
      h('div', { class: 'foot-link' }, h('a', { href: '/teacher' }, '👩‍🏫 선생님 관리자 화면'))
    )));
    setTimeout(() => inp.focus(), 50);
  }

  // ---------------- 2. 닉네임 ----------------
  let draft = { name: '', avatar: AV.random() };
  function screenName(room, opts = {}) {
    const name = h('input', { class: 'input', maxlength: 10, placeholder: '예) 반짝이는 청자', value: draft.name });
    const keyWrap = h('div', { class: opts.needKey ? '' : 'hidden' },
      h('label', { class: 'lbl' }, '🔑 내 비밀번호 4자리'),
      h('input', { class: 'input', id: 'rejoinKey', inputmode: 'numeric', maxlength: 4, placeholder: '0000' }),
      h('div', { class: 'hint' }, '예전에 쓰던 닉네임으로 다시 들어올 때만 필요해요. 모르면 선생님께 물어보세요.'));
    const err = h('div', { class: 'err' }, opts.msg || '');
    const next = () => {
      const v = name.value.trim();
      if (!v) { err.textContent = '닉네임을 적어 주세요.'; return; }
      draft.name = v;
      const key = $('#rejoinKey') && $('#rejoinKey').value.trim();
      if (opts.needKey && key) return join(room, key);
      screenAvatar(room);
    };
    name.addEventListener('keydown', (e) => { if (e.key === 'Enter') next(); });
    app.replaceChildren(h('div', { class: 'center-screen' }, h('div', { class: 'card' },
      h('div', { class: 'logo' }, h('div', { class: 'emb' }, '🎟️'), h('h1', null, room.title), h('p', null, '입장 코드 ' + CODE)),
      h('label', { class: 'lbl' }, '나의 닉네임 (10자 이내)'), name,
      h('div', { class: 'hint' }, '🙋 친구들이 알아볼 수 있는 별명을 적어요. 전화번호나 주소 같은 개인정보는 적지 않아요.'),
      keyWrap,
      h('div', { style: 'height:16px' }), h('button', { class: 'btn block', onclick: next }, opts.needKey ? '다음 (새 닉네임이면 이름을 바꿔 주세요)' : '다음: 아바타 꾸미기 →'), err,
      h('div', { class: 'foot-link' }, h('a', { href: '#', onclick: (e) => { e.preventDefault(); CODE = ''; history.replaceState(null, '', '/'); screenCode(); } }, '다른 입장 코드 쓰기'))
    )));
    setTimeout(() => name.focus(), 50);
  }

  // ---------------- 3. 아바타 꾸미기 ----------------
  function avatarEditor(initial, onDone, doneLabel, nameLabel) {
    const a = AV.norm(initial);
    const tabs = [['face', '😊 얼굴'], ['skin', '🎨 피부'], ['hair', '💇 머리'], ['hairColor', '🌈 머리색'], ['outfit', '👕 옷'], ['outfitColor', '🖍️ 옷 색'], ['acc', '👑 소품']];
    let tab = 'face';
    const prevImg = h('img', { alt: '내 아바타' });
    const opts = h('div', { class: 'am-opts' });
    const tabBar = h('div', { class: 'am-tabs' });
    const swatch = { skin: AV.skins, hairColor: AV.hairColors, outfitColor: AV.outfitColors };
    function render() {
      prevImg.src = AV.url(a);
      tabBar.replaceChildren(...tabs.map(([k, l]) => h('button', { class: k === tab ? 'on' : '', onclick: () => { tab = k; render(); } }, l)));
      const n = AV.sizes[tab];
      opts.replaceChildren(...Array.from({ length: n }, (_, i) => {
        const on = a[tab] === i;
        let inner;
        if (swatch[tab]) inner = h('div', { class: 'sw', style: `background:${swatch[tab][i]}` });
        else { const t = { ...a, [tab]: i }; inner = [h('img', { src: AV.url(t), alt: '' }), AV.labels[tab][i]]; }
        return h('button', { class: 'am-opt' + (on ? ' on' : ''), onclick: () => { a[tab] = i; render(); } }, inner);
      }));
    }
    render();
    return h('div', { class: 'am-wrap' },
      h('div', { class: 'am-preview' }, prevImg, h('div', { class: 'nm' }, nameLabel || ''),
        h('button', { class: 'btn ghost small', style: 'margin-top:10px', onclick: () => { Object.assign(a, AV.random()); render(); } }, '🎲 무작위로 꾸미기')),
      h('div', null, tabBar, opts, h('div', { style: 'height:14px' }), h('button', { class: 'btn block', onclick: (e) => onDone({ ...a }, e.currentTarget) }, doneLabel)));
  }
  function screenAvatar(room) {
    const err = h('div', { class: 'err' });
    app.replaceChildren(h('div', { class: 'center-screen' }, h('div', { class: 'card avatar-maker' },
      h('h2', { style: 'font-size:24px;margin-bottom:12px' }, '👕 나만의 아바타 꾸미기'),
      avatarEditor(draft.avatar, (a, btn) => { draft.avatar = a; btn.disabled = true; join(room).finally(() => { btn.disabled = false; }); }, '🏛️ 굿즈샵 입장하기', draft.name),
      err,
      h('div', { class: 'foot-link' }, h('a', { href: '#', onclick: (e) => { e.preventDefault(); screenName(room); } }, '← 닉네임 바꾸기'))
    )));
  }
  async function join(room, key) {
    const r = await api('/api/join', { code: CODE, name: draft.name, avatar: draft.avatar, key });
    if (r.ok) { store.set(sessKey(CODE), { token: r.token, id: r.id }); startGame(); return; }
    if (r.needKey) { screenName(room, { needKey: true, msg: r.msg }); return; }
    screenName(room, { msg: r.msg });
  }

  async function start() {
    if (!CODE) return screenCode();
    const r = await api('/api/room/' + CODE);
    if (!r.ok) { CODE = ''; return screenCode(r.msg); }
    if (store.get(sessKey(CODE))) return startGame();
    screenName(r);
  }

  // ---------------- 4. 게임 ----------------
  let S = null; // 게임 상태
  function startGame() {
    const sess = store.get(sessKey(CODE));
    if (!sess) return start();
    S = { room: null, me: null, players: new Map(), goods: new Map(), bySlot: {}, chat: [], chatTo: null, keys: {}, path: null, target: null, arrive: null, lastSent: 0, sentX: 0, sentY: 0, wasWalking: false, cam: { x: 0, y: 0, s: 1 }, modal: null, detailId: null, highlight: null, ready: false };
    buildGameDom();
    S.live = new Live({ t: 'hello', role: 'student', code: CODE, token: sess.token }, onMsg, (ok) => { const d = $('#netdot'); if (d) d.className = 'dot' + (ok ? '' : ' off'); });
    requestAnimationFrame(loop);
  }

  function nameOf(id) { const p = S.players.get(id); return p ? p.name : '(떠난 친구)'; }
  function meP() { return S.players.get(S.me.id); }

  function buildGameDom() {
    const cv = h('canvas', { id: 'cv' });
    const emoteBar = h('div', { class: 'emote-bar hidden', id: 'emoteBar' }, ...EMOTES.map((e) => h('button', { onclick: () => { S.live.send({ t: 'emote', e }); emoteBar.classList.add('hidden'); } }, e)));
    app.replaceChildren(h('div', { id: 'game' }, cv,
      h('div', { class: 'topbar' },
        h('div', { class: 'chip title', id: 'roomTitle' }, '🏛️ 불러오는 중…'),
        h('div', { class: 'chip' }, h('span', { class: 'dot', id: 'netdot' }), h('span', { id: 'onlineN' }, '0'), '명'),
        h('div', { class: 'spacer' }),
        h('div', { class: 'chip', style: 'background:#FFF1CC' }, '🪙 ', h('span', { id: 'myPoints' }, '0'), 'P')),
      h('div', { class: 'side-tools' },
        h('button', { class: 'tool-btn main', onclick: openUpload, title: '굿즈 등록' }, '➕', h('small', null, '굿즈 등록')),
        h('button', { class: 'tool-btn', onclick: openGoodsList, title: '작품 보기' }, '🖼️', h('small', null, '작품 보기')),
        h('button', { class: 'tool-btn', onclick: openRanking, title: '순위' }, '🏆', h('small', null, '순위')),
        h('button', { class: 'tool-btn', onclick: openBag, title: '내 가방' }, '🎒', h('small', null, '내 가방')),
        h('button', { class: 'tool-btn', onclick: openAvatarChange, title: '아바타' }, '👕', h('small', null, '아바타')),
        h('button', { class: 'tool-btn', onclick: openHelp, title: '도움말' }, '❓', h('small', null, '도움말'))),
      h('div', { class: 'notice hidden', id: 'notice' }),
      h('div', { class: 'chat-dock' },
        emoteBar,
        h('div', { class: 'row' },
          h('button', { class: 'btn small ghost', style: 'font-size:16px', onclick: () => emoteBar.classList.toggle('hidden') }, '😀 감정 표현'),
          h('div', { class: 'chip', style: 'font-weight:400;font-size:13px' }, '💬 감상평은 작품을 눌러 남겨요')))
    ));
    resize(); addEventListener('resize', resize);
    cv.addEventListener('pointerdown', onTap);
    addEventListener('keydown', onKey); addEventListener('keyup', onKey);
    addEventListener('blur', () => { S.keys = {}; });
  }

  function resize() {
    const cv = $('#cv'); if (!cv) return;
    const dpr = Math.min(2, devicePixelRatio || 1);
    const r = $('#game').getBoundingClientRect();
    S.vw = r.width || innerWidth; S.vh = r.height || innerHeight;
    cv.width = S.vw * dpr; cv.height = S.vh * dpr;
    S.dpr = dpr;
    S.cam.s = Math.max(0.7, Math.min(1.05, Math.min(S.vw / 760, S.vh / 620)));
  }

  // ----- 서버 메시지 -----
  function onMsg(m) {
    switch (m.t) {
      case 'init': {
        S.room = m.room; S.me = m.me;
        const keep = S.players.get(m.me.id);
        S.players.clear();
        for (const p of m.students) addPlayer(p);
        if (keep && S.ready) { const p = meP(); p.x = p.rx = keep.x; p.y = p.ry = keep.y; }
        else { const p = meP(); if (p && MAP.blocked(p.x, p.y)) { p.x = p.rx = 550; p.y = p.ry = 785; } }
        S.goods.clear(); for (const g of m.goods) S.goods.set(g.id, g); reindex();
        S.ready = true; renderHud(); renderRoomState();
        if (!store.get('mgs:helped:' + CODE)) { store.set('mgs:helped:' + CODE, 1); openHelp(); }
        break;
      }
      case 'player': {
        const p = S.players.get(m.p.id);
        if (p) { const isMe = p.id === S.me.id; Object.assign(p, { name: m.p.name, avatar: m.p.avatar, online: m.p.online, muted: m.p.muted }); if (!isMe && m.p.online && !p.online) { p.x = p.rx = m.p.x; p.y = p.ry = m.p.y; } }
        else if (!m.p.banned) addPlayer(m.p);
        if (m.p.banned) S.players.delete(m.p.id);
        renderHud(); refreshDetail();
        break;
      }
      case 'playerDel': S.players.delete(m.id); renderHud(); break;
      case 'moves':
        for (const [id, x, y, d, w] of m.m) {
          if (id === S.me.id) continue;
          const p = S.players.get(id); if (!p) continue;
          p.tx = x; p.ty = y; p.d = d; p.online = true;
        }
        break;
      case 'me': S.me = m.me; renderHud(); refreshDetail(); if (S.bagRender) S.bagRender(); break;
      case 'goods': S.goods.set(m.g.id, m.g); reindex(); refreshDetail(); if (S.listRender) S.listRender(); if (S.rankRender) S.rankRender(); break;
      case 'goodsDel': S.goods.delete(m.gid); reindex(); if (S.detailId === m.gid && S.modal) S.modal.close(); if (S.listRender) S.listRender(); break;
      case 'goodsResult': if (S.onGoodsResult) S.onGoodsResult(m); break;
      case 'emote': { const p = S.players.get(m.id); if (p) p.emote = { e: m.e, until: performance.now() + 2200 }; break; }
      case 'room': S.room = m.room; renderHud(); renderRoomState(); break;
      case 'notice': showNotice(m.text); break;
      case 'toast': toast(m.msg); break;
      case 'error':
        if (m.code === 'nostudent') { store.del(sessKey(CODE)); S.live.stop(); toast(m.msg); start(); }
        else if (m.code === 'noroom') { store.del(sessKey(CODE)); S.live.stop(); CODE = ''; screenCode(m.msg); }
        else if (m.code === 'banned') { S.live.stop(); app.replaceChildren(h('div', { class: 'center-screen' }, h('div', { class: 'card', style: 'text-align:center' }, h('div', { style: 'font-size:50px' }, '🙅'), h('h2', null, m.msg)))); }
        else toast(m.msg);
        break;
    }
  }
  function addPlayer(p) { S.players.set(p.id, { ...p, rx: p.x, ry: p.y, tx: p.x, ty: p.y }); }
  function reindex() { S.bySlot = {}; for (const g of S.goods.values()) S.bySlot[g.slot] = g; }

  function renderHud() {
    if (!S.me) return;
    $('#roomTitle').textContent = '🏛️ ' + (S.room ? S.room.title : '');
    $('#myPoints').textContent = S.me.points.toLocaleString();
    $('#onlineN').textContent = [...S.players.values()].filter((p) => p.online).length;
  }
  function renderRoomState() {
    let ov = $('#closedOv');
    if (S.room && !S.room.open) {
      if (!ov) { ov = h('div', { class: 'closed-banner', id: 'closedOv' }, h('div', null, '🔒', h('br'), '선생님이 공간을 잠시 닫았어요', h('br'), h('span', { style: 'font-size:16px;font-family:Gowun Dodum' }, '다시 열리면 자동으로 이어져요'))); $('#game').append(ov); }
    } else if (ov) ov.remove();
  }
  let noticeTimer;
  function showNotice(text) { const n = $('#notice'); n.textContent = '📢 선생님: ' + text; n.classList.remove('hidden'); clearTimeout(noticeTimer); noticeTimer = setTimeout(() => n.classList.add('hidden'), 9000); }

  // ----- 조작 -----
  const KEYMAP = { ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right' };
  function onKey(e) {
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
    if (e.key === 'Escape' && S.modal && e.type === 'keydown') { S.modal.close(); return; }
    if (S.modal) return;
    const k = KEYMAP[e.code]; if (!k) return;
    S.keys[k] = e.type === 'keydown'; e.preventDefault();
  }
  function toWorld(cx, cy) { const r = $('#game').getBoundingClientRect(); return [S.cam.x + (cx - r.left) / S.cam.s, S.cam.y + (cy - r.top) / S.cam.s]; }
  function walkTo(x, y, arrive) {
    const p = meP(); if (!p) return;
    const pts = MAP.path(p.x, p.y, x, y);
    if (!pts) { toast('그곳으로는 갈 수 없어요.'); return; }
    S.path = pts; S.target = pts.length ? pts[pts.length - 1] : null; S.arrive = arrive || null;
    if (!pts.length && arrive) { S.arrive = null; arrive(); }
  }
  function goToSlot(slot, then) { const s = MAP.slots[slot]; S.highlight = S.bySlot[slot] && S.bySlot[slot].id; setTimeout(() => { S.highlight = null; }, 6000); walkTo(s.x, s.y + 40, then); }
  function onTap(e) {
    if (!S.ready) return;
    $('#emoteBar').classList.add('hidden');
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    const [wx, wy] = toWorld(e.clientX, e.clientY);
    // 친구
    for (const p of S.players.values()) {
      if (p.id === S.me.id || !p.online) continue;
      if (Math.abs(wx - p.rx) < 24 && wy < p.ry + 6 && wy > p.ry - 66) { openProfile(p); return; }
    }
    const slot = MAP.slotAt(wx, wy);
    if (slot) {
      const g = S.bySlot[slot.i];
      if (g) { openDetail(g.id); goToSlot(slot.i); return; }
      walkTo(slot.x, slot.y + 40);
      return;
    }
    const b = MAP.boardAt(wx, wy);
    if (b) { openInfo(b); return; }
    walkTo(wx, wy);
  }

  // ----- 루프 -----
  const SPEED = 240;
  let last = performance.now();
  function loop(t) {
    if (!S) return;
    const dt = Math.min(0.05, (t - last) / 1000); last = t;
    if (S.ready) { update(dt, t); draw(); }
    requestAnimationFrame(loop);
  }
  function update(dt, t) {
    const p = meP(); if (!p) return;
    let dx = 0, dy = 0;
    const k = S.keys;
    if (k.left) dx--; if (k.right) dx++; if (k.up) dy--; if (k.down) dy++;
    if (dx || dy) { S.path = null; S.target = null; S.arrive = null; const l = Math.hypot(dx, dy); dx = dx / l * SPEED * dt; dy = dy / l * SPEED * dt; }
    else if (S.path && S.path.length) {
      const [tx, ty] = S.path[0]; const ex = tx - p.x, ey = ty - p.y, d = Math.hypot(ex, ey), step = SPEED * dt;
      if (d <= step) { dx = ex; dy = ey; S.path.shift(); } else { dx = ex / d * step; dy = ey / d * step; }
      if (!S.path.length) { S.path = null; S.target = null; const a = S.arrive; S.arrive = null; if (a) setTimeout(a, 0); }
    }
    if (dx || dy) {
      const ok = MAP.move(p, dx, dy);
      if (!ok && S.path) { S.stuck = (S.stuck || 0) + 1; if (S.stuck > 15) { S.path = null; S.target = null; S.stuck = 0; } } else S.stuck = 0;
      p.d = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 3 : 2) : (dy > 0 ? 0 : 1);
      p.walking = ok;
    } else p.walking = false;
    p.rx = p.x; p.ry = p.y;
    const nowMs = t;
    if ((Math.round(p.x) !== S.sentX || Math.round(p.y) !== S.sentY) && nowMs - S.lastSent > 80) {
      S.sentX = Math.round(p.x); S.sentY = Math.round(p.y); S.lastSent = nowMs;
      S.live.send({ t: 'move', x: S.sentX, y: S.sentY, d: p.d, w: p.walking ? 1 : 0 });
    }
    for (const o of S.players.values()) {
      if (o.id === S.me.id) continue;
      const ex = o.tx - o.rx, ey = o.ty - o.ry, d = Math.hypot(ex, ey);
      if (d > 300) { o.rx = o.tx; o.ry = o.ty; }
      else { const f = Math.min(1, dt * 10); o.rx += ex * f; o.ry += ey * f; }
      o.walking = d > 1.5;
    }
    // 카메라
    if (!S.vw) resize(); const vw = S.vw / S.cam.s, vh = S.vh / S.cam.s;
    const cx = vw >= MAP.W ? (MAP.W - vw) / 2 : Math.max(0, Math.min(MAP.W - vw, p.x - vw / 2));
    const cy = vh >= MAP.H ? (MAP.H - vh) / 2 : Math.max(0, Math.min(MAP.H - vh, p.y - 30 - vh / 2));
    S.cam.x += (cx - S.cam.x) * Math.min(1, dt * 8); S.cam.y += (cy - S.cam.y) * Math.min(1, dt * 8);
  }
  function draw() {
    const cv = $('#cv'); const ctx = cv.getContext('2d');
    const s = S.cam.s * S.dpr;
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = '#D9BF98'; ctx.fillRect(0, 0, cv.width, cv.height);
    ctx.setTransform(s, 0, 0, s, -S.cam.x * s, -S.cam.y * s);
    const players = [...S.players.values()].filter((p) => p.online || p.id === S.me.id);
    MAP.draw(ctx, S.cam, { goodsBySlot: S.bySlot, players, mine: S.me.id, nameOf, title: S.room && S.room.title, highlight: S.highlight, target: S.target });
  }

  // ----- 모달 -----
  function openModal(title, opts = {}) {
    if (S.modal) S.modal.close();
    const bd = h('div', { class: 'modal-bd' });
    const ttl = h('h2', null, title);
    const bg = h('div', { class: 'modal-bg' }, h('div', { class: 'modal' + (opts.wide ? ' wide' : '') },
      h('button', { class: 'modal-x', onclick: () => m.close(), 'aria-label': '닫기' }, '✕'),
      h('div', { class: 'modal-hd' }, ttl), bd));
    bg.addEventListener('pointerdown', (e) => { if (e.target === bg) m.close(); });
    const m = { bd, ttl, close() { bg.remove(); if (S.modal === m) S.modal = null; if (opts.onClose) opts.onClose(); } };
    S.keys = {}; S.modal = m; document.body.append(bg);
    return m;
  }

  function openInfo(b) {
    const m = openModal(b.kind === 'desk' ? 'ℹ️ ' + b.title : '🪧 ' + b.title);
    m.bd.append(h('div', { class: 'gd-desc' }, b.text));
    if (b.kind === 'desk') m.bd.append(h('button', { class: 'btn block teal', onclick: () => { m.close(); openHelp(); } }, '❓ 사용 방법 자세히 보기'));
  }

  function openHelp() {
    const m = openModal('❓ 굿즈샵 사용 방법');
    const items = [
      ['🚶', '돌아다니기', '가고 싶은 곳을 화면에서 누르면 걸어가요. 컴퓨터에서는 방향키나 W·A·S·D도 쓸 수 있어요.'],
      ['➕', '굿즈 등록', '내가 만든 굿즈 사진을 찍어 올리고, 이름·활용한 유물·디자인 의도를 적어요. 빈 전시대에 자동으로 전시돼요.'],
      ['🖼️', '작품 감상', '전시대의 굿즈를 누르거나 [작품 보기]에서 골라요. ❤️와 반응, 감상평을 남겨 보세요.'],
      ['🪙', '포인트로 사기', '친구의 굿즈를 포인트로 살 수 있어요. 산 굿즈는 [내 가방]에 모여요. 진짜 돈이 아닌 수업용 포인트예요.'],
      ['🔍', '크게 보기', '작품 설명 창에서 사진이나 [🔍 크게 보기]를 누르면 사진과 설명을 크게 볼 수 있어요.'],
      ['🏆', '순위', '가장 많이 팔린 굿즈와 좋아요를 많이 받은 굿즈 순위를 볼 수 있어요.'],
      ['😀', '감정 표현', '왼쪽 아래 버튼으로 내 아바타 위에 이모티콘을 띄울 수 있어요.'],
      ['🔑', '내 비밀번호', `다른 기기에서 다시 들어올 때 같은 닉네임과 비밀번호(${S.me ? S.me.key : '----'})를 쓰면 돼요.`]
    ];
    m.bd.append(...items.map(([i, t, d]) => h('div', { class: 'cmt', style: 'display:flex;gap:12px;align-items:flex-start' }, h('div', { style: 'font-size:26px' }, i), h('div', null, h('b', null, t), h('div', null, d)))),
      h('button', { class: 'btn block', style: 'margin-top:8px', onclick: () => m.close() }, '알겠어요!'));
  }

  function openAvatarChange() {
    const m = openModal('👕 아바타 바꾸기', { wide: true });
    m.bd.append(avatarEditor(S.me.avatar, (a) => { S.live.send({ t: 'avatar', avatar: a }); m.close(); toast('아바타를 바꿨어요!'); }, '이대로 저장하기', S.me.name));
  }

  function openProfile(p) {
    const m = openModal('👋 ' + p.name);
    const mine = [...S.goods.values()].filter((g) => g.owner === p.id);
    m.bd.append(h('div', { style: 'display:flex;gap:16px;align-items:center' }, h('img', { src: AV.url(p.avatar), style: 'width:90px;height:108px', alt: '' }),
      h('div', null, h('div', { class: 'jua', style: 'font-size:22px' }, p.name), h('div', { class: 'hint' }, `전시한 굿즈 ${mine.length}개`),
        h('div', { style: 'display:flex;gap:6px;margin-top:8px;flex-wrap:wrap' },
          ...['👋', '😀', '👍'].map((e) => h('button', { class: 'btn small ghost', onclick: () => { S.live.send({ t: 'emote', e }); m.close(); } }, e))))));
    if (mine.length) m.bd.append(h('h3', { class: 'section-title', style: 'font-size:18px' }, '전시한 굿즈'), goodsGrid(mine, (g) => openDetail(g.id)));
  }

  function goodsGrid(list, onPick) {
    return h('div', { class: 'goods-grid' }, ...list.map((g) => h('div', { class: 'gcard', onclick: () => onPick(g) },
      h('img', { src: g.img, alt: g.name, loading: 'lazy' }),
      h('div', { class: 'gi' }, h('div', { class: 'gn' }, g.name), h('div', { class: 'gs' }, '🏛️ ' + g.artifact), h('div', { class: 'gs' }, `${nameOf(g.owner)} · ❤️${g.likes.length} · 💬${g.comments.length}`)))));
  }

  // ----- 작품 상세 -----
  let commentDraft = '', buyArmed = false, buyTimer;
  function openDetail(gid) {
    const m = openModal('🖼️ 작품 보기', { onClose: () => { S.detailId = null; } });
    S.detailId = gid; commentDraft = ''; buyArmed = false;
    renderDetail();
  }
  function refreshDetail() { if (S.detailId && S.modal) renderDetail(); }
  function renderDetail() {
    const g = S.goods.get(S.detailId); const m = S.modal; if (!g || !m) return;
    const focused = document.activeElement && document.activeElement.id === 'cmtIn';
    const owner = S.players.get(g.owner); const mine = g.owner === S.me.id;
    const bought = S.me.bag.some((b) => b.gid === g.id);
    m.ttl.textContent = '🖼️ ' + g.name;
    const liked = g.likes.includes(S.me.id);
    let buyBtn;
    if (mine) buyBtn = h('button', { class: 'btn teal', onclick: () => openEdit(g.id) }, '✏️ 고치기');
    else if (bought) buyBtn = h('button', { class: 'btn ghost', disabled: true }, '✅ 이미 샀어요');
    else if (!g.forSale) buyBtn = h('button', { class: 'btn ghost', disabled: true }, '전시만 해요');
    else if (g.stock <= 0) buyBtn = h('button', { class: 'btn ghost', disabled: true }, '품절');
    else buyBtn = h('button', { class: 'btn' + (buyArmed ? ' gold' : ''), onclick: () => {
      if (S.me.points < g.price) { toast('포인트가 부족해요.'); return; }
      if (!buyArmed) { buyArmed = true; renderDetail(); clearTimeout(buyTimer); buyTimer = setTimeout(() => { buyArmed = false; refreshDetail(); }, 3500); return; }
      buyArmed = false; S.live.send({ t: 'buy', gid: g.id });
    } }, buyArmed ? '한 번 더 누르면 구매!' : `🛍️ ${g.price}P로 사기`);
    const cmtIn = h('input', { class: 'input', id: 'cmtIn', maxlength: 120, placeholder: S.me.muted ? '글쓰기가 제한되었어요' : '감상평을 남겨 주세요 (예: 색이 정말 예뻐요!)', value: commentDraft });
    cmtIn.addEventListener('input', () => { commentDraft = cmtIn.value; });
    const sendCmt = () => { const t = cmtIn.value.trim(); if (!t) return; S.live.send({ t: 'comment', gid: g.id, text: t }); commentDraft = ''; cmtIn.value = ''; };
    cmtIn.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter' && !e.isComposing) sendCmt(); });
    m.bd.replaceChildren(
      h('img', { class: 'gd-img', src: g.img, alt: g.name, style: 'cursor:zoom-in', onclick: () => openZoom(g, nameOf(g.owner)) }),
      h('div', null, h('span', { class: 'gd-tag' }, '🏛️ 활용한 유물: ' + g.artifact), g.sold ? h('span', { class: 'gd-tag gold' }, `🛍️ ${g.sold}개 팔림`) : null),
      h('button', { class: 'btn teal block', style: 'margin-top:10px', onclick: () => openZoom(g, nameOf(g.owner)) }, '🔍 사진과 설명 크게 보기'),
      h('div', { class: 'gd-owner' }, owner ? h('img', { src: AV.url(owner.avatar), alt: '' }) : null, h('b', null, nameOf(g.owner)), mine ? h('span', { class: 'badge on' }, '내 작품') : null),
      h('div', { class: 'gd-desc' }, h('b', null, '💡 아이디어와 디자인 의도'), h('br'), g.desc || '(설명이 아직 없어요)'),
      h('div', { class: 'react-row' },
        h('button', { class: liked ? 'on' : '', onclick: () => S.live.send({ t: 'like', gid: g.id }) }, (liked ? '❤️' : '🤍') + ' 좋아요 ' + g.likes.length),
        ...REACTS.map((e) => { const a = (g.reacts[e] || []); return h('button', { class: a.includes(S.me.id) ? 'on' : '', onclick: () => S.live.send({ t: 'react', gid: g.id, e }) }, `${e} ${a.length}`); })),
      h('div', { class: 'buy-box' },
        h('div', null, h('div', { class: 'price' }, g.forSale ? `🪙 ${g.price}P` : '🖼️ 전시 전용'), h('div', { class: 'hint' }, g.forSale ? `남은 수량 ${g.stock}개 · 팔린 수 ${g.sold}개` : '판매하지 않는 작품이에요')),
        h('div', { class: 'spacer' }), buyBtn,
        h('button', { class: 'btn ghost small', onclick: () => { S.modal.close(); goToSlot(g.slot); } }, '📍 전시대로')),
      h('h3', { class: 'jua', style: 'font-size:18px;margin-top:6px' }, `💬 감상평 ${g.comments.length}`),
      h('div', { class: 'comments' }, ...(g.comments.length ? g.comments.map((c) => h('div', { class: 'cmt' },
        c.by === S.me.id ? h('button', { class: 'x', onclick: () => S.live.send({ t: 'delComment', gid: g.id, cid: c.id }) }, '지우기') : null,
        h('b', null, nameOf(c.by)), ' ', c.text, h('span', { class: 'hint', style: 'margin-left:6px' }, fmtTime(c.ts)))) : [h('div', { class: 'hint' }, '첫 번째 감상평을 남겨 보세요!')])),
      h('div', { class: 'row', style: 'margin-top:8px' }, cmtIn, h('button', { class: 'btn small teal', onclick: sendCmt }, '남기기'))
    );
    if (focused) { cmtIn.focus(); cmtIn.setSelectionRange(cmtIn.value.length, cmtIn.value.length); }
  }

  // ----- 굿즈 등록 / 고치기 -----
  function resizeImage(file, max = 900) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file); const im = new Image();
      im.onload = () => {
        const sc = Math.min(1, max / Math.max(im.width, im.height));
        const c = document.createElement('canvas'); c.width = Math.round(im.width * sc); c.height = Math.round(im.height * sc);
        const ctx = c.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height); ctx.drawImage(im, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url); resolve(c.toDataURL('image/jpeg', 0.82));
      };
      im.onerror = () => { URL.revokeObjectURL(url); reject(new Error('이미지를 열 수 없어요')); };
      im.src = url;
    });
  }
  function goodsForm(g) {
    const f = {
      name: h('input', { class: 'input', maxlength: 24, placeholder: '예) 반가사유상 미니 무드등', value: g ? g.name : '' }),
      artifact: h('input', { class: 'input', maxlength: 30, placeholder: '유물 이름을 직접 적어요', autocomplete: 'off', value: g ? g.artifact : '' }),
      desc: h('textarea', { class: 'input', rows: 4, maxlength: 300, placeholder: '이 유물을 고른 까닭, 굿즈에 담은 아이디어, 디자인에서 신경 쓴 점을 적어 보세요.' }, g ? g.desc : ''),
      price: h('input', { type: 'range', min: 10, max: 500, step: 10, value: g ? g.price : 100 }),
      stock: h('input', { type: 'range', min: 1, max: 20, step: 1, value: g ? Math.max(1, g.stock) : 5 }),
      forSale: h('input', { type: 'checkbox', checked: g ? g.forSale : true })
    };
    const pv = h('span', null, f.price.value + 'P'), sv = h('span', null, f.stock.value + '개');
    f.price.addEventListener('input', () => { pv.textContent = f.price.value + 'P'; });
    f.stock.addEventListener('input', () => { sv.textContent = f.stock.value + '개'; });
    for (const el of [f.name, f.artifact, f.desc]) el.addEventListener('keydown', (e) => e.stopPropagation());
    const el = h('div', null,
      h('label', { class: 'lbl' }, '🏷️ 굿즈 이름'), f.name,
      h('label', { class: 'lbl' }, '🏛️ 활용한 국립중앙박물관 유물'), f.artifact,
      h('div', { class: 'hint' }, '어떤 유물이든 직접 적으면 돼요. 아래 예시를 눌러 넣을 수도 있어요.'),
      h('div', { class: 'filter-row', style: 'margin-top:6px' }, ...ARTIFACTS.map((a) => h('button', { type: 'button', style: 'font-size:13px;padding:5px 10px', onclick: () => { f.artifact.value = a; } }, a))),
      h('label', { class: 'lbl' }, '💡 아이디어와 디자인 의도'), f.desc,
      h('label', { class: 'lbl', style: 'display:flex;align-items:center;gap:8px' }, f.forSale, '포인트로 판매하기'),
      h('label', { class: 'lbl' }, '🪙 가격: ', pv), f.price,
      h('label', { class: 'lbl' }, '📦 판매 수량: ', sv), f.stock);
    return { el, f, values: () => ({ name: f.name.value.trim(), artifact: f.artifact.value.trim(), desc: f.desc.value.trim(), price: +f.price.value, stock: +f.stock.value, forSale: f.forSale.checked }) };
  }
  function openUpload() {
    if (!S.ready) return;
    const myCount = [...S.goods.values()].filter((g) => g.owner === S.me.id).length;
    const max = S.room.settings.maxGoods;
    const m = openModal('➕ 내 굿즈 전시하기', { onClose: () => { S.onGoodsResult = null; } });
    if (myCount >= max) { m.bd.append(h('div', { class: 'empty' }, `굿즈는 한 사람당 ${max}개까지 전시할 수 있어요.`, h('br'), '[내 가방 → 내 굿즈]에서 고치거나 내릴 수 있어요.')); return; }
    let dataUrl = null;
    const file = h('input', { type: 'file', accept: 'image/*', class: 'hidden' });
    const drop = h('div', { class: 'drop', onclick: () => file.click() }, h('div', { style: 'font-size:40px' }, '📷'), h('b', null, '눌러서 굿즈 사진 올리기'), h('div', { class: 'hint' }, '사진을 찍거나 앨범에서 골라요'));
    file.addEventListener('change', async () => {
      const fl = file.files[0]; if (!fl) return;
      drop.replaceChildren('사진을 준비하는 중…');
      try { dataUrl = await resizeImage(fl); drop.replaceChildren(h('img', { src: dataUrl, alt: '미리보기' })); }
      catch (e) { drop.replaceChildren('이 사진은 열 수 없어요. 다른 사진을 골라 주세요.'); dataUrl = null; }
    });
    const form = goodsForm(null);
    const err = h('div', { class: 'err' });
    const btn = h('button', { class: 'btn block', style: 'margin-top:16px', onclick: () => {
      const v = form.values();
      if (!dataUrl) { err.textContent = '굿즈 사진을 올려 주세요.'; return; }
      if (!v.name || !v.artifact) { err.textContent = '굿즈 이름과 유물 이름을 적어 주세요.'; return; }
      btn.disabled = true; btn.textContent = '올리는 중…';
      S.onGoodsResult = (r) => {
        btn.disabled = false; btn.textContent = '🖼️ 전시대에 올리기';
        if (!r.ok) { err.textContent = r.msg; return; }
        S.onGoodsResult = null; m.close(); toast('🎉 ' + r.msg);
        const g = S.goods.get(r.gid); if (g) goToSlot(g.slot);
      };
      if (!S.live.send({ t: 'goodsAdd', img: dataUrl, ...v })) { btn.disabled = false; btn.textContent = '🖼️ 전시대에 올리기'; err.textContent = '연결이 끊겼어요. 잠시 후 다시 눌러 주세요.'; }
    } }, '🖼️ 전시대에 올리기');
    m.bd.append(file, drop, h('div', { class: 'hint' }, `지금까지 ${myCount}개 / 최대 ${max}개`), form.el, btn, err);
  }
  function openEdit(gid) {
    const g = S.goods.get(gid); if (!g) return;
    const m = openModal('✏️ 굿즈 고치기');
    const form = goodsForm(g);
    let delArmed = false;
    const del = h('button', { class: 'btn ghost block', style: 'margin-top:10px;color:#C9473A', onclick: () => {
      if (!delArmed) { delArmed = true; del.textContent = '정말 내릴까요? 한 번 더 누르세요'; return; }
      S.live.send({ t: 'goodsDel', gid }); m.close(); toast('굿즈를 내렸어요.');
    } }, '🗑️ 전시에서 내리기');
    m.bd.append(h('img', { class: 'gd-img', src: g.img, style: 'max-height:200px', alt: '' }), form.el,
      h('button', { class: 'btn block', style: 'margin-top:16px', onclick: () => { const v = form.values(); if (!v.name || !v.artifact) { toast('굿즈 이름과 유물 이름을 적어 주세요.'); return; } S.live.send({ t: 'goodsEdit', gid, ...v }); m.close(); } }, '저장하기'), del);
  }

  // ----- 작품 목록 -----
  function openGoodsList() {
    let filter = 'all', q = '';
    const m = openModal('🖼️ 전체 작품 보기', { wide: true, onClose: () => { S.listRender = null; } });
    const search = h('input', { class: 'input', placeholder: '🔍 굿즈·유물·친구 이름으로 찾기' });
    search.addEventListener('input', () => { q = search.value.trim(); render(); });
    search.addEventListener('keydown', (e) => e.stopPropagation());
    const bar = h('div', { class: 'filter-row' }); const grid = h('div');
    function render() {
      const f = [['all', '전체'], ['mine', '⭐ 내 작품'], ['popular', '❤️ 좋아요순'], ['sold', '🛍️ 많이 팔린 순']];
      bar.replaceChildren(...f.map(([k, l]) => h('button', { class: filter === k ? 'on' : '', onclick: () => { filter = k; render(); } }, l)));
      let list = [...S.goods.values()];
      if (filter === 'mine') list = list.filter((g) => g.owner === S.me.id);
      if (q) list = list.filter((g) => (g.name + g.artifact + nameOf(g.owner)).toLowerCase().includes(q.toLowerCase()));
      list.sort(filter === 'popular' ? (a, b) => b.likes.length - a.likes.length : filter === 'sold' ? rankSold : (a, b) => a.slot - b.slot);
      grid.replaceChildren(list.length ? goodsGrid(list, (g) => openDetail(g.id)) : h('div', { class: 'empty' }, '아직 전시된 굿즈가 없어요. ➕ 버튼으로 첫 굿즈를 올려 보세요!'));
    }
    S.listRender = render; render();
    m.bd.append(search, h('div', { style: 'height:10px' }), bar, grid);
  }

  // ----- 순위 -----
  function openRanking() {
    let tab = 'sold';
    const m = openModal('🏆 굿즈 순위', { wide: true, onClose: () => { S.rankRender = null; } });
    function render() {
      const list = rankList([...S.goods.values()], tab);
      m.bd.replaceChildren(
        h('div', { class: 'filter-row' }, ...[['sold', '🛍️ 많이 팔린 굿즈'], ['likes', '❤️ 좋아요 많은 굿즈']].map(([k, l]) => h('button', { class: tab === k ? 'on' : '', onclick: () => { tab = k; render(); } }, l))),
        list.length ? rankTable(list, tab, nameOf, (g) => openDetail(g.id), S.me.id) : h('div', { class: 'empty' }, '아직 전시된 굿즈가 없어요.'));
    }
    S.rankRender = render; render();
  }

  // ----- 내 가방 -----
  function openBag() {
    let tab = 'bag';
    const m = openModal('🎒 내 가방', { wide: true, onClose: () => { S.bagRender = null; } });
    function render() {
      const tabs = [['bag', '🛍️ 산 굿즈'], ['mine', '⭐ 내 굿즈'], ['trades', '📒 거래 내역']];
      const body = h('div');
      if (tab === 'bag') {
        body.append(S.me.bag.length ? h('div', { class: 'goods-grid' }, ...S.me.bag.slice().reverse().map((b) => h('div', { class: 'gcard', onclick: () => { if (S.goods.get(b.gid)) openDetail(b.gid); } },
          h('img', { src: b.img, alt: b.name }), h('div', { class: 'gi' }, h('div', { class: 'gn' }, b.name), h('div', { class: 'gs' }, `${nameOf(b.from)}에게서 · ${b.price}P`)))))
          : h('div', { class: 'empty' }, '아직 산 굿즈가 없어요. 마음에 드는 친구의 굿즈를 찾아보세요!'));
      } else if (tab === 'mine') {
        const mine = [...S.goods.values()].filter((g) => g.owner === S.me.id);
        body.append(mine.length ? h('div', null, ...mine.map((g) => h('div', { class: 'cmt', style: 'display:flex;gap:10px;align-items:center' },
          h('img', { src: g.img, style: 'width:56px;height:56px;object-fit:cover;border-radius:10px', alt: '' }),
          h('div', { style: 'flex:1;min-width:0' }, h('b', null, g.name), h('div', { class: 'hint' }, `❤️${g.likes.length} · 💬${g.comments.length} · 팔린 수 ${g.sold} · 남은 수량 ${g.stock}`)),
          h('button', { class: 'btn small ghost', onclick: () => openDetail(g.id) }, '보기'),
          h('button', { class: 'btn small teal', onclick: () => openEdit(g.id) }, '고치기'))))
          : h('div', { class: 'empty' }, '아직 전시한 굿즈가 없어요.'));
      } else {
        const tr = S.me.trades.slice().reverse();
        body.append(tr.length ? h('div', null, ...tr.map((t) => {
          const buy = t.buyer === S.me.id;
          return h('div', { class: 'cmt' }, buy ? `🛍️ ${nameOf(t.seller)}의 "${t.gname}"을(를) 샀어요 ` : `🎉 ${nameOf(t.buyer)}이(가) 내 "${t.gname}"을(를) 샀어요 `,
            h('b', { style: `color:${buy ? '#C9473A' : '#2F8F83'}` }, (buy ? '-' : '+') + t.price + 'P'), h('span', { class: 'hint', style: 'margin-left:6px' }, fmtDate(t.ts)));
        })) : h('div', { class: 'empty' }, '아직 거래 내역이 없어요.'));
      }
      m.bd.replaceChildren(
        h('div', { class: 'buy-box' }, h('img', { src: AV.url(S.me.avatar), style: 'width:54px;height:65px', alt: '' }),
          h('div', null, h('div', { class: 'jua', style: 'font-size:20px' }, S.me.name), h('div', { class: 'hint' }, '🔑 내 비밀번호: ', h('b', null, S.me.key), ' (다른 기기에서 다시 들어올 때 필요해요)')),
          h('div', { class: 'spacer' }), h('div', { class: 'price' }, `🪙 ${S.me.points.toLocaleString()}P`)),
        h('div', { class: 'filter-row' }, ...tabs.map(([k, l]) => h('button', { class: tab === k ? 'on' : '', onclick: () => { tab = k; render(); } }, l))), body);
    }
    S.bagRender = render; render();
  }

  start();
})();
