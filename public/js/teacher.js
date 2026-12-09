// 교사 관리자 화면
(() => {
  const app = $('#app-teacher') || $('#app');
  const qs = new URLSearchParams(location.search);
  const ROOMS_KEY = 'mgs:teacher:rooms';
  const rooms = () => store.get(ROOMS_KEY, []);
  function saveRoom(code, title, token) {
    const list = rooms().filter((r) => r.code !== code);
    list.unshift({ code, title, token, ts: Date.now() });
    store.set(ROOMS_KEY, list.slice(0, 10));
  }
  const tokenOf = (code) => (rooms().find((r) => r.code === code) || {}).token;

  // ---------------- 로그인 / 공간 만들기 ----------------
  function screenLogin(msg) {
    history.replaceState(null, '', '/teacher');
    const title = h('input', { class: 'input', maxlength: 30, placeholder: '예) 5학년 1반 박물관 굿즈샵' });
    const pin = h('input', { class: 'input', type: 'password', inputmode: 'numeric', maxlength: 8, placeholder: '숫자 4~8자리' });
    const pin2 = h('input', { class: 'input', type: 'password', inputmode: 'numeric', maxlength: 8, placeholder: '한 번 더' });
    const err1 = h('div', { class: 'err' }, msg || '');
    const create = async (e) => {
      if (!/^\d{4,8}$/.test(pin.value)) { err1.textContent = '관리자 PIN은 숫자 4~8자리로 정해 주세요.'; return; }
      if (pin.value !== pin2.value) { err1.textContent = 'PIN 두 개가 서로 달라요.'; return; }
      const btn = e.currentTarget; btn.disabled = true;
      const r = await api('/api/room', { title: title.value.trim(), pin: pin.value });
      btn.disabled = false;
      if (!r.ok) { err1.textContent = r.msg; return; }
      saveRoom(r.code, title.value.trim() || '우리 반 박물관 굿즈샵', r.token);
      openDash(r.code);
    };
    const code = h('input', { class: 'input code-input', maxlength: 6, placeholder: 'ABC123' });
    const lpin = h('input', { class: 'input', type: 'password', inputmode: 'numeric', maxlength: 8, placeholder: '관리자 PIN' });
    const err2 = h('div', { class: 'err' });
    const login = async () => {
      const c = code.value.toUpperCase().trim();
      const r = await api('/api/teacher/login', { code: c, pin: lpin.value });
      if (!r.ok) { err2.textContent = r.msg; return; }
      const info = await api('/api/room/' + c);
      saveRoom(c, info.title || c, r.token); openDash(c);
    };
    lpin.addEventListener('keydown', (e) => { if (e.key === 'Enter') login(); });
    const recent = rooms();
    app.replaceChildren(h('div', { class: 'center-screen' }, h('div', { style: 'width:100%;max-width:900px' },
      h('div', { class: 'logo' }, h('div', { class: 'emb' }, '👩‍🏫'), h('h1', null, '박물관 굿즈샵 · 선생님 관리자'), h('p', null, '가상 굿즈샵 공간을 만들고 학생들의 활동을 관리해요')),
      recent.length ? h('div', { class: 'card', style: 'max-width:none;margin-bottom:16px' }, h('h2', { style: 'font-size:20px;margin-bottom:10px' }, '📂 최근에 만든 공간'),
        h('div', { style: 'display:flex;gap:8px;flex-wrap:wrap' }, ...recent.map((r) => h('button', { class: 'btn ghost small', onclick: () => openDash(r.code) }, `${r.title} (${r.code})`)))) : null,
      h('div', { class: 't-grid2' },
        h('div', { class: 'card', style: 'max-width:none' }, h('h2', { style: 'font-size:22px' }, '✨ 새 공간 만들기'),
          h('label', { class: 'lbl' }, '공간 이름'), title,
          h('label', { class: 'lbl' }, '관리자 PIN 정하기'), pin, h('div', { style: 'height:8px' }), pin2,
          h('div', { class: 'hint' }, '다른 기기에서 관리자 화면에 들어올 때 입장 코드와 함께 필요해요. 잊지 않게 적어 두세요.'),
          h('div', { style: 'height:14px' }), h('button', { class: 'btn block', onclick: create }, '공간 열기'), err1),
        h('div', { class: 'card', style: 'max-width:none' }, h('h2', { style: 'font-size:22px' }, '🔑 이미 만든 공간에 다시 들어가기'),
          h('div', { class: 'hint' }, '처음이라면 왼쪽에서 공간을 만드세요. 입장 코드는 공간을 만들면 자동으로 생겨요.'),
          h('label', { class: 'lbl' }, '입장 코드'), code, h('label', { class: 'lbl' }, '관리자 PIN'), lpin,
          h('div', { style: 'height:14px' }), h('button', { class: 'btn teal block', onclick: login }, '관리자 화면 열기'), err2)),
      restoreCard()
    )));
  }

  function restoreCard() {
    const file = h('input', { type: 'file', accept: '.json,application/json', class: 'input' });
    const rpin = h('input', { class: 'input', type: 'password', inputmode: 'numeric', maxlength: 8, placeholder: '그 공간의 관리자 PIN' });
    const err = h('div', { class: 'err' });
    const go = async (e) => {
      const f = file.files[0]; if (!f) { err.textContent = '백업 파일을 골라 주세요.'; return; }
      const btn = e.currentTarget; btn.disabled = true; btn.textContent = '되살리는 중…';
      let backup; try { backup = JSON.parse(await f.text()); } catch (x) { err.textContent = '백업 파일을 읽을 수 없어요.'; btn.disabled = false; btn.textContent = '되살리기'; return; }
      const r = await api('/api/restore', { backup, pin: rpin.value });
      btn.disabled = false; btn.textContent = '되살리기';
      if (!r.ok) { err.textContent = r.msg; return; }
      saveRoom(r.code, r.title, r.token); toast('공간을 되살렸어요! 학생들은 같은 입장 코드로 그대로 들어오면 돼요.'); openDash(r.code);
    };
    return h('div', { class: 'card', style: 'max-width:none;margin-top:16px' }, h('h2', { style: 'font-size:20px' }, '💾 백업 파일로 공간 되살리기'),
      h('div', { class: 'hint' }, '무료 서버가 잠들어 기록이 사라졌을 때, 지난 시간에 내려받은 백업 파일로 학생·굿즈·포인트를 그대로 되살려요. 입장 코드도 그대로예요.'),
      h('div', { class: 'row', style: 'margin-top:10px;flex-wrap:wrap' }, file, rpin, h('button', { class: 'btn gold', onclick: go }, '되살리기')), err);
  }

  // ---------------- 대시보드 ----------------
  let T = null;
  function openDash(code) {
    const token = tokenOf(code);
    if (!token) return screenLogin('이 기기에 저장된 관리자 정보가 없어요. PIN으로 로그인해 주세요.');
    history.replaceState(null, '', '/teacher?c=' + code);
    if (T && T.live) T.live.stop();
    T = { code, room: null, students: new Map(), goods: new Map(), chat: [], trades: [], log: [], tab: 'enter', ready: false };
    app.replaceChildren(h('div', { class: 't-shell' },
      h('div', { class: 't-head' },
        h('h1', { id: 'tTitle' }, '불러오는 중…'), h('span', { class: 'code' }, code),
        h('label', { class: 'switch' }, h('input', { type: 'checkbox', id: 'openSw', onchange: (e) => T.live.send({ t: 'roomOpen', open: e.target.checked }) }), h('span', { class: 'tr' }), h('span', { id: 'openLbl' }, '')),
        h('span', { class: 'chip', style: 'color:var(--ink)' }, h('span', { class: 'dot', id: 'tnetdot' }), ' 접속 ', h('b', { id: 'onN' }, '0'), '명'),
        h('div', { class: 'spacer' }),
        h('a', { class: 'btn small gold', href: '/?c=' + code, target: '_blank', rel: 'noopener' }, '👀 학생 화면 열기'),
        h('button', { class: 'btn small ghost', onclick: () => { T.live.stop(); T = null; screenLogin(); } }, '나가기')),
      h('div', { class: 't-tabs', id: 'tabs' }),
      h('div', { class: 't-body' }, h('div', { class: 't-panel', id: 'panel' }))));
    T.live = new Live({ t: 'hello', role: 'teacher', code, token }, onMsg, (ok) => { const d = $('#tnetdot'); if (d) d.className = 'dot' + (ok ? '' : ' off'); });
    renderTabs();
  }

  const TABS = [['enter', '📱 입장 안내'], ['map', '🗺️ 실시간 공간'], ['students', '👩‍🎓 학생'], ['goods', '🖼️ 굿즈'], ['rank', '🏆 순위'], ['comments', '💬 감상평·공지'], ['trades', '🪙 포인트·거래'], ['settings', '⚙️ 설정·기록']];
  function renderTabs() {
    $('#tabs').replaceChildren(...TABS.map(([k, l]) => h('button', { class: T.tab === k ? 'on' : '', onclick: () => { T.tab = k; renderTabs(); mountTab(); } }, l)));
  }

  function onMsg(m) {
    switch (m.t) {
      case 'init':
        T.room = m.room; T.students.clear(); for (const s of m.students) T.students.set(s.id, { ...s, rx: s.x, ry: s.y, tx: s.x, ty: s.y });
        T.goods.clear(); for (const g of m.goods) T.goods.set(g.id, g);
        T.chat = m.chat; T.trades = m.trades; T.log = m.log; T.ready = true;
        saveRoom(T.code, T.room.title, tokenOf(T.code));
        renderHead(); mountTab(); break;
      case 'room': T.room = m.room; renderHead(); upd('settings'); break;
      case 'player': { const old = T.students.get(m.p.id); T.students.set(m.p.id, old ? Object.assign(old, m.p) : { ...m.p, rx: m.p.x, ry: m.p.y, tx: m.p.x, ty: m.p.y }); renderHead(); upd('students', 'enter'); break; }
      case 'playerDel': T.students.delete(m.id); renderHead(); upd('students'); break;
      case 'moves': for (const [id, x, y] of m.m) { const s = T.students.get(id); if (s) { s.tx = x; s.ty = y; s.x = x; s.y = y; } } break;
      case 'goods': T.goods.set(m.g.id, m.g); upd('goods', 'students', 'rank', 'comments'); if (T.goodsModal === m.g.id) renderGoodsModal(); break;
      case 'goodsDel': T.goods.delete(m.gid); upd('goods', 'students', 'rank', 'comments'); if (T.goodsModal === m.gid && T.modal) T.modal.close(); break;
      case 'chat': T.chat.push(m.msg); if (T.chat.length > 500) T.chat.shift(); upd('chat', 'students'); if (m.msg.flagged) toast('⚠️ 걸러진 채팅이 있어요: ' + nameOf(m.msg.from)); { const s = T.students.get(m.msg.from); if (s) s.bubble = { text: m.msg.text, until: performance.now() + 5500, whisper: !!m.msg.to }; } break;
      case 'chatDel': T.chat = T.chat.filter((x) => x.id !== m.mid); upd('chat'); break;
      case 'chatClear': T.chat = []; upd('chat'); break;
      case 'trade': T.trades.push(m.trade); upd('trades', 'students', 'rank'); break;
      case 'log': T.log.push(m.e); if (T.log.length > 400) T.log.shift(); upd('settings'); if (m.e.text.startsWith('⚠️')) toast('⚠️ 걸러진 감상평이 있어요. [감상평·공지]에서 확인하세요.'); break;
      case 'emote': { const s = T.students.get(m.id); if (s) s.emote = { e: m.e, until: performance.now() + 2200 }; break; }
      case 'toast': toast(m.msg); break;
      case 'error':
        if (m.code === 'auth' || m.code === 'noroom') { store.set(ROOMS_KEY, rooms().filter((r) => r.code !== T.code)); T.live.stop(); screenLogin(m.msg); }
        else toast(m.msg);
        break;
    }
  }
  const nameOf = (id) => (T.students.get(id) || {}).name || '(지워진 학생)';
  let updQueued = new Set(), updRaf = 0;
  function upd(...tabs) {
    if (!tabs.includes(T.tab) || !T.view) return;
    updQueued.add(T.tab);
    if (!updRaf) updRaf = requestAnimationFrame(() => { updRaf = 0; if (T && T.view && updQueued.has(T.tab)) T.view.update(); updQueued.clear(); });
  }
  function renderHead() {
    if (!T.room) return;
    $('#tTitle').textContent = '🏛️ ' + T.room.title;
    document.title = T.room.title + ' · 관리자';
    $('#openSw').checked = T.room.open;
    $('#openLbl').textContent = T.room.open ? '공간 열림' : '공간 닫힘';
    $('#onN').textContent = [...T.students.values()].filter((s) => s.online).length;
  }

  function mountTab() {
    if (!T.ready) return;
    if (T.view && T.view.unmount) T.view.unmount();
    const panel = $('#panel');
    const view = VIEWS[T.tab]();
    T.view = view; panel.replaceChildren(view.el); view.update();
  }

  // 두 번 눌러 확인하는 버튼
  function confirmBtn(label, confirmLabel, cls, fn) {
    let armed = false, timer;
    const b = h('button', { class: cls, onclick: () => {
      if (!armed) { armed = true; b.textContent = confirmLabel; clearTimeout(timer); timer = setTimeout(() => { armed = false; b.textContent = label; }, 3000); return; }
      armed = false; b.textContent = label; fn();
    } }, label);
    return b;
  }
  function openModal(title, opts = {}) {
    if (T.modal) T.modal.close();
    const bd = h('div', { class: 'modal-bd' }); const ttl = h('h2', null, title);
    const bg = h('div', { class: 'modal-bg' }, h('div', { class: 'modal' + (opts.wide ? ' wide' : '') }, h('button', { class: 'modal-x', onclick: () => m.close() }, '✕'), h('div', { class: 'modal-hd' }, ttl), bd));
    bg.addEventListener('pointerdown', (e) => { if (e.target === bg) m.close(); });
    const m = { bd, ttl, close() { bg.remove(); if (T.modal === m) T.modal = null; if (opts.onClose) opts.onClose(); } };
    T.modal = m; document.body.append(bg); return m;
  }

  function studentStats() {
    const st = {};
    for (const s of T.students.values()) st[s.id] = { goods: 0, likes: 0, comments: 0, wrote: 0, bought: 0, sold: 0, earned: 0 };
    for (const g of T.goods.values()) {
      const o = st[g.owner]; if (o) { o.goods++; o.likes += g.likes.length; o.comments += g.comments.length; }
      for (const c of g.comments) if (st[c.by]) st[c.by].wrote++;
    }
    for (const t of T.trades) { if (st[t.buyer]) st[t.buyer].bought++; if (st[t.seller]) { st[t.seller].sold++; st[t.seller].earned += t.price; } }
    return st;
  }
  function download(name, rows) {
    const csv = '﻿' + rows.map((r) => r.map((v) => '"' + String(v ?? '').replace(/"/g, '""') + '"').join(',')).join('\r\n');
    const a = h('a', { href: URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' })), download: name });
    document.body.append(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }

  const VIEWS = {
    // ----- 입장 안내 -----
    enter() {
      const url = location.origin + '/?c=' + T.code;
      const qr = h('div', { id: 'qr' });
      const panel = h('div', { class: 'qr-panel' }, qr, h('div', null,
        h('div', { class: 'hint', style: 'font-size:16px' }, '📱 카메라로 QR 코드를 찍거나, 아래 주소에서 입장 코드를 적어요'),
        h('div', { class: 'big-code' }, T.code),
        h('div', { class: 'url-box' }, url),
        h('div', { style: 'display:flex;gap:8px;flex-wrap:wrap' },
          h('button', { class: 'btn teal', onclick: () => { navigator.clipboard && navigator.clipboard.writeText(url).then(() => toast('주소를 복사했어요.'), () => toast('복사하지 못했어요. 주소를 직접 선택해 주세요.')); } }, '🔗 주소 복사'),
          h('button', { class: 'btn gold', onclick: () => { (panel.requestFullscreen || panel.webkitRequestFullscreen || (() => {})).call(panel); } }, '🖥️ 크게 띄우기')),
        h('div', { id: 'joinCount', class: 'hint', style: 'margin-top:14px;font-size:16px' })));
      const draw = () => {
        if (window.QRCode) { qr.replaceChildren(); new QRCode(qr, { text: url, width: 520, height: 520, correctLevel: QRCode.CorrectLevel.M }); }
        else { qr.replaceChildren(h('div', { style: 'width:260px;height:260px;display:flex;align-items:center;justify-content:center;text-align:center;color:#8A7564' }, 'QR 코드를 불러오는 중이에요…', h('br'), '(인터넷 연결을 확인해 주세요)')); setTimeout(() => { if (T && T.tab === 'enter' && document.contains(qr)) draw(); }, 1500); }
      };
      draw();
      const el = h('div', null, panel,
        h('h3', { class: 'section-title' }, '👣 학생 입장 순서'),
        h('div', { class: 'stats' }, ...[['1', 'QR 코드를 찍거나 주소에 들어가요'], ['2', '닉네임을 정해요'], ['3', '아바타를 꾸며요'], ['4', '굿즈샵에 입장!']].map(([n, l]) => h('div', { class: 'stat' }, h('div', { class: 'n' }, n), h('div', { class: 'l', style: 'font-size:15px' }, l)))));
      return { el, update() { const all = T.students.size, on = [...T.students.values()].filter((s) => s.online).length; $('#joinCount').textContent = `지금 ${on}명 접속 중 · 지금까지 ${all}명 입장`; } };
    },

    // ----- 실시간 공간 -----
    map() {
      const cv = h('canvas');
      const wrap = h('div', { class: 'live-map' }, cv, h('button', { class: 'btn small gold fs-btn', onclick: () => (wrap.requestFullscreen || wrap.webkitRequestFullscreen || (() => {})).call(wrap) }, '🖥️ 크게 보기'));
      let raf = 0, last = performance.now();
      const bySlot = () => { const o = {}; for (const g of T.goods.values()) o[g.slot] = g; return o; };
      function frame(t) {
        const dt = Math.min(0.05, (t - last) / 1000); last = t;
        const rect = wrap.getBoundingClientRect(); const dpr = Math.min(2, devicePixelRatio || 1);
        let w = rect.width, hh = w * MAP.H / MAP.W;
        if (document.fullscreenElement === wrap) { hh = rect.height; w = rect.width; }
        if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(hh * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(hh * dpr); cv.style.height = hh + 'px'; }
        const s = Math.min(w / MAP.W, hh / MAP.H) * dpr;
        const ox = (cv.width - MAP.W * s) / 2, oy = (cv.height - MAP.H * s) / 2;
        const ctx = cv.getContext('2d');
        ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = '#D9BF98'; ctx.fillRect(0, 0, cv.width, cv.height);
        ctx.setTransform(s, 0, 0, s, ox, oy);
        const players = [];
        for (const p of T.students.values()) {
          if (!p.online || p.banned) continue;
          const ex = p.tx - p.rx, ey = p.ty - p.ry, d = Math.hypot(ex, ey);
          if (d > 300) { p.rx = p.tx; p.ry = p.ty; } else { const f = Math.min(1, dt * 10); p.rx += ex * f; p.ry += ey * f; }
          p.walking = d > 1.5; players.push(p);
        }
        MAP.draw(ctx, null, { goodsBySlot: bySlot(), players, mine: null, nameOf, title: T.room.title });
        raf = requestAnimationFrame(frame);
      }
      raf = requestAnimationFrame(frame);
      const el = h('div', null, h('div', { class: 'hint', style: 'margin-bottom:8px;font-size:15px' }, '학생들의 아바타가 움직이는 모습을 실시간으로 볼 수 있어요. TV나 전자칠판에 띄워 두면 좋아요.'), wrap);
      return { el, update() {}, unmount() { cancelAnimationFrame(raf); } };
    },

    // ----- 학생 -----
    students() {
      const stats = h('div', { class: 'stats' });
      const body = h('div');
      const el = h('div', null, stats,
        h('div', { class: 'row', style: 'margin-bottom:10px;flex-wrap:wrap' }, h('div', { class: 'hint', style: 'flex:1' }, '🔑 비밀번호: 학생이 다른 기기로 같은 닉네임을 쓰고 다시 들어올 때 필요해요.'),
          h('button', { class: 'btn small ghost', onclick: exportStudents }, '📥 활동 현황 CSV')),
        body);
      function exportStudents() {
        const st = studentStats();
        download(`활동현황_${T.code}.csv`, [['닉네임', '포인트', '전시 굿즈', '받은 좋아요', '받은 감상평', '쓴 감상평', '산 굿즈', '판 굿즈', '번 포인트', '글쓰기 제한', '처음 입장'],
          ...[...T.students.values()].map((s) => { const x = st[s.id]; return [s.name, s.points, x.goods, x.likes, x.comments, x.wrote, x.bought, x.sold, x.earned, s.muted ? 'O' : '', fmtDate(s.joinedAt)]; })]);
      }
      return { el, update() {
        const list = [...T.students.values()].sort((a, b) => (b.online - a.online) || a.name.localeCompare(b.name));
        const st = studentStats();
        const on = list.filter((s) => s.online).length;
        stats.replaceChildren(...[[on + ' / ' + list.length, '접속 중 / 전체 학생'], [T.goods.size, '전시된 굿즈'], [[...T.goods.values()].reduce((a, g) => a + g.comments.length, 0), '감상평'], [T.trades.length, '거래']].map(([n, l]) => h('div', { class: 'stat' }, h('div', { class: 'n' }, n), h('div', { class: 'l' }, l))));
        if (!list.length) { body.replaceChildren(h('div', { class: 'empty' }, '아직 입장한 학생이 없어요. [입장 안내] 화면의 QR 코드를 보여 주세요.')); return; }
        body.replaceChildren(h('div', { class: 'tbl-wrap' }, h('table', { class: 'tbl' },
          h('thead', null, h('tr', null, ...['', '닉네임', '상태', '포인트', '굿즈', '받은 ❤️', '쓴 감상평', '산/판', '번 포인트', '비밀번호', '관리'].map((x) => h('th', null, x)))),
          h('tbody', null, ...list.map((s) => { const x = st[s.id]; return h('tr', null,
            h('td', null, h('img', { class: 'av', src: AV.url(s.avatar), alt: '' })),
            h('td', null, h('b', null, s.name)),
            h('td', null, h('span', { class: 'badge' + (s.online ? ' on' : '') }, s.online ? '접속' : '나감'), s.muted ? h('span', { class: 'badge red', style: 'margin-left:4px' }, '글쓰기 제한') : null, s.banned ? h('span', { class: 'badge red', style: 'margin-left:4px' }, '차단') : null),
            h('td', null, h('b', null, s.points), 'P'),
            h('td', null, x.goods), h('td', null, x.likes), h('td', null, x.wrote), h('td', null, `${x.bought}/${x.sold}`), h('td', null, x.earned + 'P'),
            h('td', null, h('code', null, s.key)),
            h('td', { style: 'white-space:nowrap' },
              h('button', { class: 'btn small ' + (s.muted ? 'teal' : 'ghost'), onclick: () => T.live.send({ t: 'mute', sid: s.id, muted: !s.muted }) }, s.muted ? '✍️ 글쓰기 허용' : '🔇 글쓰기 제한'), ' ',
              h('button', { class: 'btn small ghost', onclick: () => T.live.send({ t: 'points', sid: s.id, delta: 50 }) }, '+50P'), ' ',
              h('button', { class: 'btn small ghost', onclick: () => T.live.send({ t: 'points', sid: s.id, delta: -50 }) }, '−50P'), ' ',
              s.banned ? h('button', { class: 'btn small teal', onclick: () => T.live.send({ t: 'ban', sid: s.id, banned: false }) }, '입장 허용')
                : confirmBtn('⛔ 차단', '정말 차단?', 'btn small ghost', () => T.live.send({ t: 'ban', sid: s.id, banned: true })), ' ',
              confirmBtn('🗑️', '굿즈까지 삭제?', 'btn small ghost', () => T.live.send({ t: 'removeStudent', sid: s.id }))));
          })))));
      } };
    },

    // ----- 굿즈 -----
    goods() {
      const body = h('div');
      const el = h('div', null, h('div', { class: 'row', style: 'margin-bottom:12px' }, h('div', { class: 'hint', style: 'flex:1;font-size:15px' }, '굿즈를 누르면 설명과 감상평을 보고 관리할 수 있어요.'),
        h('button', { class: 'btn small ghost', onclick: () => download(`굿즈목록_${T.code}.csv`, [['순서', '굿즈 이름', '활용한 유물', '아이디어와 디자인 의도', '만든 학생', '가격', '팔린 수', '좋아요', '감상평 수'], ...[...T.goods.values()].sort((a, b) => a.slot - b.slot).map((g) => [g.slot + 1, g.name, g.artifact, g.desc, nameOf(g.owner), g.price, g.sold, g.likes.length, g.comments.length])]) }, '📥 굿즈 목록 CSV')), body);
      return { el, update() {
        const list = [...T.goods.values()].sort((a, b) => a.slot - b.slot);
        body.replaceChildren(list.length ? h('div', { class: 'goods-grid' }, ...list.map((g) => h('div', { class: 'gcard', onclick: () => { T.goodsModal = g.id; openModal('🖼️ ' + g.name, { onClose: () => { T.goodsModal = null; } }); renderGoodsModal(); } },
          h('img', { src: g.img, alt: g.name, loading: 'lazy' }),
          h('div', { class: 'gi' }, h('div', { class: 'gn' }, g.name), h('div', { class: 'gs' }, '🏛️ ' + g.artifact), h('div', { class: 'gs' }, `${nameOf(g.owner)} · ❤️${g.likes.length} · 💬${g.comments.length} · 🛍️${g.sold}`)))))
          : h('div', { class: 'empty' }, '아직 전시된 굿즈가 없어요.'));
      } };
    },

    // ----- 순위 -----
    rank() {
      let tab = 'sold';
      const bar = h('div', { class: 'filter-row' });
      const box = h('div');
      const stage = h('div', { class: 'rank-stage' }, h('div', { class: 'row', style: 'margin-bottom:14px;flex-wrap:wrap' }, h('h2', { style: 'font-size:28px;flex:1' }, '🏆 굿즈 순위'),
        h('button', { class: 'btn small gold', onclick: () => { try { (stage.requestFullscreen || stage.webkitRequestFullscreen).call(stage); } catch (e) {} } }, '🖥️ 크게 띄우기')), bar, box);
      const el = h('div', null, h('div', { class: 'hint', style: 'margin-bottom:10px;font-size:15px' }, '거래가 생기면 순위가 바로 바뀌어요. 활동이 끝나면 TV에 크게 띄워 시상해 보세요.'), stage);
      const self = { el, update() {
        bar.replaceChildren(...[['sold', '🛍️ 많이 팔린 굿즈'], ['likes', '❤️ 좋아요 많은 굿즈'], ['earn', '🪙 많이 판 학생']].map(([k, l]) => h('button', { class: tab === k ? 'on' : '', onclick: () => { tab = k; self.update(); } }, l)));
        if (tab === 'earn') {
          const st = studentStats();
          const rows = [...T.students.values()].map((s) => ({ s, ...st[s.id] })).sort((a, b) => (b.earned - a.earned) || (b.sold - a.sold));
          const medal = ['🥇', '🥈', '🥉'];
          box.replaceChildren(rows.length ? h('div', { class: 'rank-list' }, ...rows.map((r, i) => h('div', { class: 'rank-row' + (i < 3 && r.earned ? ' top' : '') },
            h('div', { class: 'rank-n' }, i < 3 && r.earned ? medal[i] : i + 1), h('img', { src: AV.url(r.s.avatar), alt: '', style: 'object-fit:contain;background:#FDEBD3' }),
            h('div', { class: 'rank-t' }, h('b', null, r.s.name), h('div', { class: 'hint' }, `굿즈 ${r.goods}개 · ${r.sold}개 팔림`)),
            h('div', { class: 'rank-v' }, `${r.earned}P`)))) : h('div', { class: 'empty' }, '아직 학생이 없어요.'));
          return;
        }
        const list = rankList([...T.goods.values()], tab);
        if (!list.length) { box.replaceChildren(h('div', { class: 'empty' }, '아직 전시된 굿즈가 없어요.')); return; }
        const val = (g) => (tab === 'likes' ? g.likes.length : g.sold);
        const top = list.slice(0, 3).filter((g) => val(g) > 0);
        const open = (g) => { T.goodsModal = g.id; openModal('🖼️ ' + g.name, { onClose: () => { T.goodsModal = null; } }); renderGoodsModal(); };
        const pod = (g, i) => h('div', { class: 'pod p' + (i + 1), onclick: () => open(g) }, h('div', { class: 'md' }, ['🥇', '🥈', '🥉'][i]), h('img', { src: g.img, alt: '' }),
          h('div', { class: 'nm' }, g.name), h('div', { class: 'hint' }, nameOf(g.owner)), h('div', { class: 'vv' }, tab === 'likes' ? `❤️ ${val(g)}` : `${val(g)}개 팔림`));
        const order = top.length === 3 ? [1, 0, 2] : top.map((_, i) => i);
        box.replaceChildren(top.length ? h('div', { class: 'podium' }, ...order.map((i) => pod(top[i], i))) : h('div', { class: 'empty' }, tab === 'likes' ? '아직 좋아요가 없어요.' : '아직 팔린 굿즈가 없어요.'),
          rankTable(list, tab, nameOf, open, null));
      } };
      return self;
    },

    // ----- 감상평·공지 -----
    comments() {
      let filter = 'all';
      const notice = h('input', { class: 'input', maxlength: 100, placeholder: '모든 학생 화면에 띄울 공지 (예: 5분 뒤에 정리합니다!)' });
      const sendNotice = () => { const v = notice.value.trim(); if (!v) return; T.live.send({ t: 'notice', text: v }); notice.value = ''; toast('공지를 보냈어요.'); };
      notice.addEventListener('keydown', (e) => { if (e.key === 'Enter') sendNotice(); });
      const fbar = h('div', { class: 'filter-row' });
      const list = h('div', { class: 'chat-admin' });
      const el = h('div', null,
        h('h3', { class: 'jua', style: 'font-size:18px;margin-bottom:8px' }, '📢 공지 보내기'),
        h('div', { class: 'row', style: 'margin-bottom:18px' }, notice, h('button', { class: 'btn teal', onclick: sendNotice }, '보내기')),
        h('h3', { class: 'jua', style: 'font-size:18px;margin-bottom:6px' }, '💬 감상평 관리'),
        h('div', { class: 'hint', style: 'margin-bottom:8px' }, '욕설·비속어는 자동으로 💙로 가려져요. 원문은 [설정·기록]의 활동 기록에서 볼 수 있어요. 학생의 글쓰기는 [학생] 탭에서 제한할 수 있어요.'),
        fbar, list);
      const self = { el, update() {
        const all = [];
        for (const g of T.goods.values()) for (const c of g.comments) all.push({ g, c });
        all.sort((a, b) => b.c.ts - a.c.ts);
        const nFlag = all.filter((x) => x.c.flagged).length;
        fbar.replaceChildren(...[['all', `전체 ${all.length}`], ['flag', `⚠️ 걸러진 감상평 ${nFlag}`]].map(([k, l]) => h('button', { class: filter === k ? 'on' : '', onclick: () => { filter = k; self.update(); } }, l)));
        const rows = filter === 'flag' ? all.filter((x) => x.c.flagged) : all;
        list.replaceChildren(...(rows.length ? rows.map(({ g, c }) => h('div', { class: 'cm' + (c.flagged ? ' flag' : '') },
          h('img', { src: g.img, alt: '', style: 'width:40px;height:40px;object-fit:cover;border-radius:8px;flex:none' }),
          h('div', { class: 'txt' }, h('b', null, nameOf(c.by)), ` → "${g.name}" `, h('span', { class: 'hint' }, fmtTime(c.ts)), h('div', null, c.text)),
          h('button', { class: 'btn small ghost', onclick: () => T.live.send({ t: 'delComment', gid: g.id, cid: c.id }) }, '삭제'),
          h('button', { class: 'btn small ghost', onclick: () => { const s = T.students.get(c.by); if (s) T.live.send({ t: 'mute', sid: s.id, muted: !s.muted }); } }, (T.students.get(c.by) || {}).muted ? '✍️ 허용' : '🔇 제한')))
          : [h('div', { class: 'empty' }, '감상평이 없어요.')]));
      } };
      return self;
    },

    // ----- 포인트·거래 -----
    trades() {
      const amt = h('input', { class: 'input', type: 'number', value: 100, style: 'max-width:140px' });
      const body = h('div');
      const el = h('div', null,
        h('div', { class: 'card', style: 'max-width:none;margin-bottom:16px' }, h('h3', { class: 'jua', style: 'font-size:18px' }, '🪙 모든 학생에게 포인트 주기'),
          h('div', { class: 'row', style: 'margin-top:10px' }, amt, h('span', null, 'P'),
            h('button', { class: 'btn teal', onclick: () => { const v = Math.round(+amt.value); if (!v) return; T.live.send({ t: 'pointsAll', delta: v }); } }, '모두에게 주기'),
            h('div', { class: 'spacer' })),
          h('div', { class: 'hint' }, '빼려면 음수(예: -100)를 적어요. 학생 한 명씩은 [학생] 탭에서 조정해요. 진짜 돈과 연결되지 않는 수업용 포인트예요.')),
        h('div', { class: 'row', style: 'margin-bottom:10px' }, h('h3', { class: 'jua', style: 'font-size:18px;flex:1' }, '📒 거래 내역'),
          h('button', { class: 'btn small ghost', onclick: () => download(`거래내역_${T.code}.csv`, [['시간', '산 학생', '판 학생', '굿즈', '가격'], ...T.trades.map((t) => [fmtDate(t.ts), nameOf(t.buyer), nameOf(t.seller), t.gname, t.price])]) }, '📥 거래 내역 CSV')),
        body);
      return { el, update() {
        const tr = T.trades.slice().reverse();
        body.replaceChildren(tr.length ? h('div', { class: 'tbl-wrap' }, h('table', { class: 'tbl' }, h('thead', null, h('tr', null, ...['시간', '산 학생', '판 학생', '굿즈', '가격'].map((x) => h('th', null, x)))),
          h('tbody', null, ...tr.map((t) => h('tr', null, h('td', null, fmtDate(t.ts)), h('td', null, nameOf(t.buyer)), h('td', null, nameOf(t.seller)), h('td', null, t.gname), h('td', null, t.price + 'P'))))))
          : h('div', { class: 'empty' }, '아직 거래가 없어요.'));
      } };
    },

    // ----- 설정·기록 -----
    settings() {
      const st = T.room.settings;
      const title = h('input', { class: 'input', maxlength: 30, value: T.room.title });
      const sp = h('input', { class: 'input', type: 'number', min: 0, value: st.startPoints });
      const mg = h('input', { class: 'input', type: 'number', min: 1, max: 10, value: st.maxGoods });
      const words = h('textarea', { class: 'input', rows: 4, placeholder: '쉼표나 줄바꿈으로 구분 (예: 바보, 멍청이)' }, (st.customWords || []).join(', '));
      const log = h('div', { class: 'log-list' });
      const el = h('div', { class: 't-grid2' },
        h('div', { class: 'card', style: 'max-width:none' }, h('h3', { class: 'jua', style: 'font-size:20px' }, '⚙️ 공간 설정'),
          h('label', { class: 'lbl' }, '공간 이름'), title,
          h('label', { class: 'lbl' }, '새로 들어오는 학생의 처음 포인트'), sp,
          h('label', { class: 'lbl' }, '학생 한 명이 전시할 수 있는 굿즈 수 (1~10, 전시대는 모두 30칸)'), mg,
          h('label', { class: 'lbl' }, '🚫 추가 금지어'), words, h('div', { class: 'hint' }, '기본 욕설·비속어 목록은 이미 들어 있어요. 우리 반에서 더 막고 싶은 말을 적어 주세요.'),
          h('div', { style: 'height:14px' }),
          h('button', { class: 'btn block', onclick: () => { T.live.send({ t: 'settings', settings: { title: title.value, startPoints: +sp.value, maxGoods: +mg.value, customWords: words.value.split(/[,\n]/).map((w) => w.trim()).filter(Boolean) } }); toast('설정을 저장했어요.'); } }, '저장하기'),
          h('div', { style: 'height:18px' }),
          h('h3', { class: 'jua', style: 'font-size:20px' }, '💾 백업'),
          h('div', { class: 'hint' }, '학생·아바타·굿즈 사진·감상평·포인트를 파일 하나로 저장해요. 무료 서버를 쓰면 수업이 끝날 때마다 꼭 내려받아 두세요. 처음 화면의 [백업 파일로 공간 되살리기]에서 되살릴 수 있어요.'),
          h('a', { class: 'btn teal block', style: 'display:block;text-align:center;text-decoration:none;margin-top:8px', href: `/api/backup?code=${T.code}&token=${encodeURIComponent(tokenOf(T.code))}`, download: `museum-backup-${T.code}.json` }, '💾 백업 파일 내려받기'),
          h('div', { class: 'hint', style: 'margin-top:14px' }, '💡 수업이 끝나면 위쪽의 [공간 열림] 스위치를 꺼서 공간을 닫아요. 학생 화면에 "닫혔어요" 안내가 뜨고, 다시 켜면 이어서 쓸 수 있어요.')),
        h('div', null, h('h3', { class: 'jua', style: 'font-size:20px;margin-bottom:10px' }, '📝 활동 기록'), log));
      return { el, update() {
        log.replaceChildren(...(T.log.length ? T.log.slice().reverse().map((e) => h('div', null, h('span', { class: 'hint' }, fmtDate(e.ts) + '  '), e.text)) : [h('div', { class: 'empty' }, '기록이 없어요.')]));
      } };
    }
  };

  function renderGoodsModal() {
    const g = T.goods.get(T.goodsModal); const m = T.modal; if (!g || !m) return;
    m.ttl.textContent = '🖼️ ' + g.name;
    m.bd.replaceChildren(
      h('img', { class: 'gd-img', src: g.img, alt: g.name, style: 'cursor:zoom-in', onclick: () => openZoom(g, nameOf(g.owner)) }),
      h('div', null, h('span', { class: 'gd-tag' }, '🏛️ ' + g.artifact), h('span', { class: 'gd-tag' }, '만든 학생: ' + nameOf(g.owner))),
      h('button', { class: 'btn teal block', style: 'margin-top:10px', onclick: () => openZoom(g, nameOf(g.owner)) }, '🔍 사진과 설명 크게 보기 (TV용)'),
      h('div', { class: 'gd-desc' }, g.desc || '(설명 없음)'),
      h('div', { class: 'hint' }, `가격 ${g.price}P · 남은 수량 ${g.stock} · 팔린 수 ${g.sold} · ❤️ ${g.likes.length} · ${g.forSale ? '판매 중' : '전시 전용'}`),
      h('h3', { class: 'jua', style: 'font-size:18px;margin:14px 0 8px' }, `💬 감상평 ${g.comments.length}`),
      ...(g.comments.length ? g.comments.map((c) => h('div', { class: 'cmt' }, h('button', { class: 'x', onclick: () => T.live.send({ t: 'delComment', gid: g.id, cid: c.id }) }, '삭제'), h('b', null, nameOf(c.by)), ' ', c.text)) : [h('div', { class: 'hint' }, '감상평이 없어요.')]),
      h('div', { style: 'height:14px' }),
      confirmBtn('🗑️ 이 굿즈 내리기', '정말 내릴까요? 한 번 더 누르세요', 'btn ghost block', () => { T.live.send({ t: 'delGoods', gid: g.id }); }));
  }

  const c = (window.MGS_CODE || qs.get('c') || '').toUpperCase();
  if (c && tokenOf(c)) openDash(c); else screenLogin();
})();
