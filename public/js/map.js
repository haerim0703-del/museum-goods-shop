// 박물관 공간: 배치, 충돌, 길찾기, 그리기
const MAP = (() => {
  const W = 1100, H = 860;
  const COLS = 6, ROWS = 5;
  const slots = [];
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) slots.push({ i: slots.length, x: 150 + c * 160, y: 240 + r * 122 });
  const walls = [[0, 0, W, 50], [0, 820, W, 40], [0, 0, 40, H], [W - 40, 0, 40, H]];
  const boards = [
    { x: 550, y: 112, w: 220, h: 34, kind: 'desk', title: '안내 데스크', text: '어서 오세요! 국립중앙박물관 굿즈샵입니다.\n· 화면을 누르면 그곳으로 걸어가요. (PC는 방향키/WASD)\n· 전시대의 굿즈를 누르면 작품 설명을 볼 수 있어요. 🔍 크게 보기로 확대할 수 있어요.\n· 마음에 드는 굿즈에 ❤️와 감상평을 남겨 보세요.\n· 포인트로 친구의 굿즈를 살 수 있어요. 🏆 순위에서 가장 많이 팔린 굿즈를 확인해요.' },
    { x: 400, y: 795, w: 34, h: 20, kind: 'sign', title: '굿즈샵 이용 약속', text: '· 감상평은 친구가 기분 좋아지는 고운 말로 써요.\n· 굿즈 사진에 얼굴이나 이름이 나오지 않게 해요.\n· 포인트는 진짜 돈이 아닌 수업용 포인트예요.' }
  ];
  const plants = [[75, 85], [1025, 85], [75, 790], [1025, 790]];
  const obstacles = [...walls.map(([x, y, w, h]) => ({ x, y, w, h }))];
  for (const s of slots) obstacles.push({ x: s.x - 26, y: s.y - 12, w: 52, h: 24 });
  for (const b of boards) obstacles.push({ x: b.x - b.w / 2, y: b.y - b.h / 2, w: b.w, h: b.h });
  for (const [x, y] of plants) obstacles.push({ x: x - 14, y: y - 10, w: 28, h: 20 });
  const R = 12;
  function blocked(x, y, r = R) {
    if (x < r || y < r || x > W - r || y > H - r) return true;
    for (const o of obstacles) if (x + r > o.x && x - r < o.x + o.w && y + r > o.y && y - r < o.y + o.h) return true;
    return false;
  }
  function move(p, dx, dy) {
    let moved = false;
    if (dx && !blocked(p.x + dx, p.y)) { p.x += dx; moved = true; }
    if (dy && !blocked(p.x, p.y + dy)) { p.y += dy; moved = true; }
    return moved;
  }

  // 길찾기 (격자 A*)
  const CELL = 16, GW = Math.ceil(W / CELL), GH = Math.ceil(H / CELL);
  const grid = new Uint8Array(GW * GH);
  for (let gy = 0; gy < GH; gy++) for (let gx = 0; gx < GW; gx++) grid[gy * GW + gx] = blocked(gx * CELL + CELL / 2, gy * CELL + CELL / 2, R + 1) ? 1 : 0;
  function nearestFree(gx, gy) {
    if (gx >= 0 && gy >= 0 && gx < GW && gy < GH && !grid[gy * GW + gx]) return [gx, gy];
    for (let r = 1; r < 12; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      const x = gx + dx, y = gy + dy;
      if (x >= 0 && y >= 0 && x < GW && y < GH && !grid[y * GW + x]) return [x, y];
    }
    return null;
  }
  function path(sx, sy, tx, ty) {
    const s = nearestFree(Math.floor(sx / CELL), Math.floor(sy / CELL));
    const t = nearestFree(Math.floor(tx / CELL), Math.floor(ty / CELL));
    if (!s || !t) return null;
    const N = GW * GH, g = new Float32Array(N).fill(Infinity), from = new Int32Array(N).fill(-1), closed = new Uint8Array(N);
    const si = s[1] * GW + s[0], ti = t[1] * GW + t[0];
    const heap = [];
    const push = (i, f) => { heap.push([f, i]); let k = heap.length - 1; while (k > 0) { const p = (k - 1) >> 1; if (heap[p][0] <= heap[k][0]) break; [heap[p], heap[k]] = [heap[k], heap[p]]; k = p; } };
    const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let k = 0; for (;;) { const l = 2 * k + 1, r = l + 1; let m = k; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === k) break; [heap[m], heap[k]] = [heap[k], heap[m]]; k = m; } } return top; };
    const hfn = (i) => { const x = i % GW, y = (i / GW) | 0; const dx = Math.abs(x - t[0]), dy = Math.abs(y - t[1]); return Math.max(dx, dy) + 0.414 * Math.min(dx, dy); };
    g[si] = 0; push(si, hfn(si));
    const dirs = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.414], [1, -1, 1.414], [-1, 1, 1.414], [-1, -1, 1.414]];
    let found = false;
    while (heap.length) {
      const [, i] = pop(); if (closed[i]) continue; closed[i] = 1;
      if (i === ti) { found = true; break; }
      const x = i % GW, y = (i / GW) | 0;
      for (const [dx, dy, c] of dirs) {
        const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= GW || ny >= GH) continue;
        const ni = ny * GW + nx; if (grid[ni] || closed[ni]) continue;
        if (dx && dy && (grid[y * GW + nx] || grid[ny * GW + x])) continue;
        const ng = g[i] + c; if (ng < g[ni]) { g[ni] = ng; from[ni] = i; push(ni, ng + hfn(ni)); }
      }
    }
    if (!found) return null;
    const pts = []; for (let i = ti; i !== -1 && i !== si; i = from[i]) pts.push([(i % GW) * CELL + CELL / 2, ((i / GW) | 0) * CELL + CELL / 2]);
    pts.reverse();
    // 직선으로 갈 수 있는 점은 건너뛰기
    const out = []; let cx = sx, cy = sy, k = 0;
    while (k < pts.length) {
      let far = k;
      for (let j = pts.length - 1; j > k; j--) if (clearLine(cx, cy, pts[j][0], pts[j][1])) { far = j; break; }
      out.push(pts[far]); [cx, cy] = pts[far]; k = far + 1;
    }
    if (!blocked(tx, ty)) out.push([tx, ty]);
    return out;
  }
  function clearLine(x1, y1, x2, y2) {
    const d = Math.hypot(x2 - x1, y2 - y1), n = Math.ceil(d / 6);
    for (let i = 1; i <= n; i++) if (blocked(x1 + (x2 - x1) * i / n, y1 + (y2 - y1) * i / n, R + 1)) return false;
    return true;
  }

  // ---------- 그리기 ----------
  const imgCache = new Map();
  function img(url) {
    let im = imgCache.get(url);
    if (!im) { im = new Image(); im.src = url; imgCache.set(url, im); }
    return im;
  }
  function rr(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, y, w, h, r) : ctx.rect(x, y, w, h); }
  function pill(ctx, text, x, y, bg, fg, size = 13) {
    ctx.font = `600 ${size}px "Gowun Dodum", "Apple SD Gothic Neo", sans-serif`;
    const w = ctx.measureText(text).width + 14, h = size + 9;
    ctx.fillStyle = bg; rr(ctx, x - w / 2, y - h / 2, w, h, h / 2); ctx.fill();
    ctx.fillStyle = fg; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(text, x, y + 1);
  }
  function wrap(ctx, text, maxW) {
    const lines = []; let line = '';
    for (const ch of [...text]) { if (ctx.measureText(line + ch).width > maxW && line) { lines.push(line); line = ch; } else line += ch; }
    if (line) lines.push(line); return lines.slice(0, 3);
  }

  let floorCache = null;
  function drawStatic() {
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#F6E8D2'; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = 'rgba(120,90,60,.08)'; ctx.lineWidth = 1;
    for (let x = 40; x < W; x += 40) { ctx.beginPath(); ctx.moveTo(x, 50); ctx.lineTo(x, 820); ctx.stroke(); }
    for (let y = 50; y < H; y += 40) { ctx.beginPath(); ctx.moveTo(40, y); ctx.lineTo(W - 40, y); ctx.stroke(); }
    // 가운데 붉은 카펫
    ctx.fillStyle = '#D9674F'; ctx.globalAlpha = .22; ctx.fillRect(512, 135, 76, 685); ctx.globalAlpha = 1;
    ctx.strokeStyle = 'rgba(201,71,58,.35)'; ctx.lineWidth = 2; ctx.strokeRect(512, 135, 76, 685);
    for (const [x, y, w, hh] of walls) {
      ctx.fillStyle = '#9C7B66'; ctx.fillRect(x, y, w, hh);
      ctx.fillStyle = '#B99A84'; ctx.fillRect(x, y, w, Math.min(8, hh));
    }
    const dc = ['#C9473A', '#2F8F83', '#F2C14E', '#3D6FB6', '#2F8F83'];
    for (let x = 40, i = 0; x < W - 40; x += 18, i++) { ctx.fillStyle = dc[i % dc.length]; ctx.fillRect(x, 38, 14, 8); }
    for (let x = 40, i = 0; x < W - 40; x += 18, i++) { ctx.fillStyle = dc[i % dc.length]; ctx.fillRect(x, 824, 14, 6); }
    ctx.fillStyle = '#6E4F3E'; rr(ctx, 490, 820, 120, 40, 6); ctx.fill();
    ctx.fillStyle = '#F2C14E'; ctx.font = '700 15px Jua, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('입 구', 550, 842);
    for (const [x, y] of plants) {
      ctx.fillStyle = 'rgba(0,0,0,.12)'; ctx.beginPath(); ctx.ellipse(x, y + 10, 18, 6, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#B5653E'; rr(ctx, x - 12, y - 6, 24, 18, 4); ctx.fill();
      ctx.fillStyle = '#5BAA6A'; for (const [dx, dy, r] of [[-8, -14, 10], [8, -14, 10], [0, -24, 11], [0, -10, 9]]) { ctx.beginPath(); ctx.arc(x + dx, y + dy, r, 0, 7); ctx.fill(); }
    }
    return c;
  }

  function drawPedestal(ctx, s, g, o) {
    const x = s.x, y = s.y;
    ctx.fillStyle = 'rgba(80,50,30,.15)'; ctx.beginPath(); ctx.ellipse(x, y + 12, 32, 8, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#E8DCC8'; rr(ctx, x - 26, y - 6, 52, 18, 3); ctx.fill();
    ctx.fillStyle = '#FFF9EF'; rr(ctx, x - 28, y - 14, 56, 10, 3); ctx.fill();
    const fx = x - 32, fy = y - 82, fs = 64;
    if (g) {
      ctx.fillStyle = 'rgba(0,0,0,.12)'; rr(ctx, fx + 2, fy + 4, fs, fs, 6); ctx.fill();
      ctx.fillStyle = o.highlight === g.id ? '#E8704A' : '#E2B64A'; rr(ctx, fx - 3, fy - 3, fs + 6, fs + 6, 8); ctx.fill();
      ctx.fillStyle = '#fff'; rr(ctx, fx, fy, fs, fs, 5); ctx.fill();
      const im = img(g.img);
      if (im.complete && im.naturalWidth) {
        const sc = Math.max(fs / im.naturalWidth, fs / im.naturalHeight), iw = im.naturalWidth * sc, ih = im.naturalHeight * sc;
        ctx.save(); rr(ctx, fx, fy, fs, fs, 5); ctx.clip(); ctx.drawImage(im, fx + (fs - iw) / 2, fy + (fs - ih) / 2, iw, ih); ctx.restore();
      }
      if (g.stock <= 0) { ctx.fillStyle = 'rgba(201,71,58,.9)'; rr(ctx, fx + 6, fy + fs - 18, fs - 12, 16, 4); ctx.fill(); ctx.fillStyle = '#fff'; ctx.font = '700 11px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('품절', x, fy + fs - 10); }
      if (g.likes.length) { pill(ctx, `❤️${g.likes.length}`, fx + fs - 2, fy + 2, 'rgba(255,255,255,.95)', '#C9473A', 10); }
      const owner = o.nameOf(g.owner);
      pill(ctx, owner, x, y + 24, o.mine === g.owner ? '#E8704A' : 'rgba(74,58,46,.82)', '#fff', 11);
    } else {
      ctx.setLineDash([5, 4]); ctx.strokeStyle = 'rgba(140,110,80,.35)'; ctx.lineWidth = 2; rr(ctx, fx + 6, fy + 6, fs - 12, fs - 12, 6); ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = 'rgba(140,110,80,.35)'; ctx.font = '700 22px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('+', x, fy + fs / 2);
    }
  }

  function drawPlayer(ctx, p, o, t) {
    const x = p.rx, y = p.ry;
    const bob = p.walking ? Math.abs(Math.sin(t / 90)) * 3 : 0;
    ctx.globalAlpha = p.online === false ? 0.35 : 1;
    ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.beginPath(); ctx.ellipse(x, y, 16, 5, 0, 0, 7); ctx.fill();
    const im = AV.image(p.avatar);
    if (im.complete) ctx.drawImage(im, x - 26, y - 62 - bob, 52, 62.4);
    ctx.globalAlpha = 1;
    const isMe = p.id === o.mine;
    pill(ctx, p.name, x, y - 72, isMe ? '#E8704A' : 'rgba(255,255,255,.95)', isMe ? '#fff' : '#4A3A2E', 12);
    if (isMe) { ctx.fillStyle = '#E8704A'; ctx.beginPath(); ctx.moveTo(x - 6, y - 92); ctx.lineTo(x + 6, y - 92); ctx.lineTo(x, y - 85); ctx.fill(); }
    const now = performance.now();
    let top = y - 88;
    if (p.bubble && p.bubble.until > now) {
      ctx.font = '500 13px "Gowun Dodum", sans-serif';
      const lines = wrap(ctx, p.bubble.text, 150);
      const w = Math.max(...lines.map((l) => ctx.measureText(l).width)) + 18, h = lines.length * 17 + 10;
      const bx = x - w / 2, by = top - h - (isMe ? 10 : 2);
      ctx.fillStyle = p.bubble.whisper ? '#FFE3EC' : '#fff'; ctx.strokeStyle = p.bubble.whisper ? '#F48FB1' : '#D8C6B0'; ctx.lineWidth = 1.5;
      rr(ctx, bx, by, w, h, 10); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x - 5, by + h - 1); ctx.lineTo(x + 5, by + h - 1); ctx.lineTo(x, by + h + 6); ctx.fill();
      ctx.fillStyle = '#4A3A2E'; ctx.textAlign = 'center'; ctx.textBaseline = 'top';
      lines.forEach((l, i) => ctx.fillText(l, x, by + 6 + i * 17));
      top = by;
    }
    if (p.emote && p.emote.until > now) {
      const k = 1 - (p.emote.until - now) / 2200;
      ctx.globalAlpha = Math.min(1, (1 - k) * 3);
      ctx.font = '30px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
      ctx.fillText(p.emote.e, x + 26, y - 50 - k * 30);
      ctx.globalAlpha = 1;
    }
  }

  function drawBoard(ctx, b) {
    if (b.kind === 'desk') {
      ctx.fillStyle = 'rgba(0,0,0,.12)'; rr(ctx, b.x - b.w / 2 + 3, b.y - b.h / 2 + 6, b.w, b.h, 8); ctx.fill();
      ctx.fillStyle = '#8B5E3C'; rr(ctx, b.x - b.w / 2, b.y - b.h / 2, b.w, b.h, 8); ctx.fill();
      ctx.fillStyle = '#A9744E'; rr(ctx, b.x - b.w / 2, b.y - b.h / 2, b.w, 10, 6); ctx.fill();
      pill(ctx, 'ℹ️ 안내 데스크 (눌러 보세요)', b.x, b.y + 4, '#F2C14E', '#4A3A2E', 12);
    } else {
      ctx.fillStyle = '#6E4F3E'; ctx.fillRect(b.x - 2, b.y - 30, 4, 34);
      ctx.fillStyle = '#2F8F83'; rr(ctx, b.x - 17, b.y - 52, 34, 26, 5); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.font = '700 16px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('i', b.x, b.y - 39);
    }
  }

  // o: {goodsBySlot, players:[], mine, nameOf, title, highlight}
  function draw(ctx, cam, o) {
    if (!floorCache) floorCache = drawStatic();
    ctx.drawImage(floorCache, 0, 0);
    ctx.fillStyle = '#fff'; ctx.font = '700 22px Jua, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('🏛️ ' + (o.title || '박물관 굿즈샵'), 550, 22);
    const t = performance.now();
    const items = [];
    for (const s of slots) items.push({ y: s.y, f: () => drawPedestal(ctx, s, o.goodsBySlot[s.i], o) });
    for (const b of boards) items.push({ y: b.y + b.h / 2, f: () => drawBoard(ctx, b) });
    for (const p of o.players) items.push({ y: p.ry, f: () => drawPlayer(ctx, p, o, t) });
    items.sort((a, b) => a.y - b.y);
    for (const it of items) it.f();
    if (o.target) { ctx.strokeStyle = 'rgba(232,112,74,.7)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(o.target[0], o.target[1], 12 + Math.sin(t / 150) * 2, 5, 0, 0, 7); ctx.stroke(); }
  }

  function slotAt(wx, wy) {
    for (const s of slots) if (wx > s.x - 36 && wx < s.x + 36 && wy > s.y - 86 && wy < s.y + 14) return s;
    return null;
  }
  function boardAt(wx, wy) {
    for (const b of boards) {
      if (b.kind === 'desk' && Math.abs(wx - b.x) < b.w / 2 + 6 && Math.abs(wy - b.y) < b.h / 2 + 10) return b;
      if (b.kind === 'sign' && Math.abs(wx - b.x) < 22 && wy > b.y - 56 && wy < b.y + 10) return b;
    }
    return null;
  }
  return { W, H, slots, boards, blocked, move, path, draw, slotAt, boardAt, img };
})();
