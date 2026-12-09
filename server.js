// 국립중앙박물관 굿즈샵 - 학급용 실시간 멀티플레이 서버
// Node.js 18 이상, 외부 패키지 없이 실행됩니다:  node server.js
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const PORT = process.env.PORT || 3000;
const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, 'data');
const UP_DIR = path.join(DATA_DIR, 'uploads');
const PUBLIC_DIR = path.join(__dirname, 'public');
const DB_FILE = path.join(DATA_DIR, 'db.json');
fs.mkdirSync(UP_DIR, { recursive: true });

// ---------- 공간(맵) 설정: public/js/map.js 와 같은 값 ----------
const WORLD = { w: 1100, h: 860 };
const MAX_SLOTS = 30;
const EMOTES = ['😀', '😍', '👍', '👏', '🎉', '😮', '😂', '🥰', '🤔', '💯', '✨', '🙌'];
const REACTS = ['😍', '👍', '👏', '😮', '💯'];

// ---------- 저장 ----------
let db = { rooms: {} };
try { db = JSON.parse(fs.readFileSync(DB_FILE, 'utf8')); } catch (e) { /* 처음 실행 */ }
let saveTimer = null;
function save() {
  if (saveTimer) return;
  saveTimer = setTimeout(() => {
    saveTimer = null;
    try {
      const tmp = DB_FILE + '.tmp';
      fs.writeFileSync(tmp, JSON.stringify(db));
      fs.renameSync(tmp, DB_FILE);
    } catch (e) { console.error('저장 실패', e); }
  }, 1500);
}

// ---------- 도구 ----------
const rid = (n = 10) => crypto.randomBytes(n).toString('base64url').slice(0, n);
const now = () => Date.now();
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
function newCode() {
  for (;;) {
    let c = '';
    for (let i = 0; i < 6; i++) c += CODE_CHARS[crypto.randomInt(CODE_CHARS.length)];
    if (!db.rooms[c]) return c;
  }
}
const hashPin = (salt, pin) => crypto.createHash('sha256').update(salt + ':' + pin).digest('hex');
const str = (v, max) => (typeof v === 'string' ? v : '').replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, max);
const int = (v, lo, hi, def) => { const n = Math.round(Number(v)); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : def; };

// ---------- 비속어 필터 ----------
const BAD_WORDS = [
  '시발', '씨발', '씨빨', '시바', '씨바', '쉬발', '슈발', '시팔', '씨팔', 'ㅅㅂ', 'ㅆㅂ', 'ㅅ ㅂ', '십새', '씹',
  '병신', '븅신', '빙신', 'ㅂㅅ', '등신', '개새끼', '개새', '개색', '개세끼', '새끼', '새기', 'ㅅㄲ', '개같', '개놈', '개년',
  '미친놈', '미친년', '미친', '미쳤냐', 'ㅁㅊ', '존나', '졸라', '존니', 'ㅈㄴ', '좆', '좃', 'ㅈ같', '지랄', 'ㅈㄹ',
  '닥쳐', '닥치', '꺼져', '엿먹', '염병', '느금', '니애미', '니엄마', '니미', '애미', '애비', '느그', '찐따', '장애인같',
  '죽어', '죽을래', '뒤져', '뒤질', '디져', '자살', '섹스', '야동', '한남', '한녀', '틀딱', '급식충', '충이',
  'fuck', 'shit', 'bitch', 'asshole', 'damn', 'sex', 'porn', 'stupid', 'idiot'
];
const SEP = '[^가-힣ㄱ-ㅎㅏ-ㅣa-zA-Z]*';
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
function buildFilter(extra) {
  const words = [...BAD_WORDS, ...(extra || [])].map((w) => w.replace(/\s+/g, '')).filter(Boolean);
  words.sort((a, b) => b.length - a.length);
  return new RegExp(words.map((w) => [...w].map(esc).join(SEP)).join('|'), 'gi');
}
const filterCache = new Map();
function cleanText(room, text) {
  const key = (room.settings.customWords || []).join('|');
  let re = filterCache.get(key);
  if (!re) { re = buildFilter(room.settings.customWords); filterCache.set(key, re); }
  re.lastIndex = 0;
  let flagged = false;
  const out = text.replace(re, (m) => { flagged = true; return '💙'.repeat(Math.min(3, Math.max(1, [...m].length))); });
  return { text: out, flagged };
}

// ---------- 방 데이터 ----------
function defaultSettings() {
  return { chatOff: true, whisperOn: false, startPoints: 1000, maxGoods: 1, customWords: [] };
}
function pubStudent(s) {
  return { id: s.id, name: s.name, avatar: s.avatar, x: s.x, y: s.y, d: s.d, online: !!rt(s.room).online.get(s.id), muted: !!s.muted, banned: !!s.banned };
}
function teacherStudent(s) {
  return { ...pubStudent(s), points: s.points, key: s.key, joinedAt: s.joinedAt, lastSeen: s.lastSeen, bag: s.bag.length };
}
function meView(room, s) {
  const trades = room.trades.filter((t) => t.buyer === s.id || t.seller === s.id).slice(-60);
  return { id: s.id, name: s.name, avatar: s.avatar, points: s.points, key: s.key, muted: !!s.muted, bag: s.bag, trades };
}
function roomInfo(room) {
  return { code: room.code, title: room.title, open: room.open, settings: { ...room.settings, customWords: undefined } };
}

// ---------- 실시간 런타임 ----------
const runtimes = {};
function rt(code) {
  return runtimes[code] || (runtimes[code] = { conns: new Set(), online: new Map(), moves: new Map() });
}
function send(conn, obj) { conn.send(obj); }
function broadcast(room, studentMsg, teacherMsg, onlyTo) {
  const r = rt(room.code);
  for (const c of r.conns) {
    if (c.role === 'teacher') { if (teacherMsg !== null) c.send(teacherMsg || studentMsg); }
    else if (studentMsg && (!onlyTo || onlyTo.has(c.sid))) c.send(studentMsg);
  }
}
function toStudent(room, sid, msg) {
  for (const c of rt(room.code).conns) if (c.sid === sid) c.send(msg);
}
function pushPlayer(room, s) {
  broadcast(room, { t: 'player', p: pubStudent(s) }, { t: 'player', p: teacherStudent(s) });
}
function pushMe(room, s) { toStudent(room, s.id, { t: 'me', me: meView(room, s) }); }
function pushGoods(room, g) { broadcast(room, { t: 'goods', g }); }

setInterval(() => {
  for (const code in runtimes) {
    const r = runtimes[code];
    if (!r.moves.size) continue;
    const m = [...r.moves.values()];
    r.moves.clear();
    const data = JSON.stringify({ t: 'moves', m });
    for (const c of r.conns) c.sendRaw(data);
  }
}, 100);

// ---------- WebSocket (RFC 6455 최소 구현) ----------
class Conn {
  constructor(socket) {
    this.s = socket; this.buf = Buffer.alloc(0); this.alive = true; this.frag = null;
    this.role = null; this.code = null; this.sid = null; this.lastChat = 0; this.lastComment = 0;
    socket.on('data', (d) => this.onData(d));
    socket.on('close', () => this.onClose());
    socket.on('error', () => {});
  }
  onData(d) {
    this.alive = true;
    this.buf = this.buf.length ? Buffer.concat([this.buf, d]) : d;
    for (;;) {
      if (this.buf.length < 2) return;
      const b0 = this.buf[0], b1 = this.buf[1];
      const fin = b0 & 0x80, op = b0 & 0x0f, masked = b1 & 0x80;
      let len = b1 & 0x7f, off = 2;
      if (len === 126) { if (this.buf.length < 4) return; len = this.buf.readUInt16BE(2); off = 4; }
      else if (len === 127) { if (this.buf.length < 10) return; len = this.buf.readUInt32BE(2) * 4294967296 + this.buf.readUInt32BE(6); off = 10; }
      if (len > 4 * 1024 * 1024) { this.close(); return; }
      const mOff = off; if (masked) off += 4;
      if (this.buf.length < off + len) return;
      let payload = Buffer.from(this.buf.subarray(off, off + len));
      if (masked) { const m = this.buf.subarray(mOff, mOff + 4); for (let i = 0; i < payload.length; i++) payload[i] ^= m[i & 3]; }
      this.buf = this.buf.subarray(off + len);
      if (op === 8) { this.close(); return; }
      if (op === 9) { this.frame(10, payload); continue; }
      if (op === 10) continue;
      if (op === 1 || op === 2) { if (fin) this.onText(payload); else this.frag = [payload]; }
      else if (op === 0 && this.frag) { this.frag.push(payload); if (fin) { const p = Buffer.concat(this.frag); this.frag = null; this.onText(p); } }
    }
  }
  onText(buf) {
    let msg; try { msg = JSON.parse(buf.toString('utf8')); } catch (e) { return; }
    if (!msg || typeof msg.t !== 'string') return;
    try { handle(this, msg); } catch (e) { console.error('처리 오류', msg.t, e); }
  }
  frame(op, payload) {
    if (this.s.destroyed || !this.s.writable) return;
    const len = payload.length; let h;
    if (len < 126) h = Buffer.from([0x80 | op, len]);
    else if (len < 65536) { h = Buffer.alloc(4); h[0] = 0x80 | op; h[1] = 126; h.writeUInt16BE(len, 2); }
    else { h = Buffer.alloc(10); h[0] = 0x80 | op; h[1] = 127; h.writeUInt32BE(Math.floor(len / 4294967296), 2); h.writeUInt32BE(len >>> 0, 6); }
    this.s.write(Buffer.concat([h, payload]));
  }
  sendRaw(text) { this.frame(1, Buffer.from(text)); }
  send(obj) { this.sendRaw(JSON.stringify(obj)); }
  close() { try { this.frame(8, Buffer.alloc(0)); } catch (e) {} this.s.end(); setTimeout(() => this.s.destroy(), 500); }
  onClose() {
    if (!this.code) return;
    const r = rt(this.code); r.conns.delete(this);
    const room = db.rooms[this.code];
    if (this.role === 'student' && room) {
      const n = (r.online.get(this.sid) || 1) - 1;
      if (n <= 0) r.online.delete(this.sid); else r.online.set(this.sid, n);
      const s = room.students[this.sid];
      if (s) { s.lastSeen = now(); if (n <= 0) pushPlayer(room, s); save(); }
    }
  }
}
const allConns = new Set();
setInterval(() => {
  for (const c of allConns) {
    if (c.s.destroyed) { allConns.delete(c); continue; }
    if (!c.alive) { c.s.destroy(); allConns.delete(c); continue; }
    c.alive = false; c.frame(9, Buffer.alloc(0));
  }
}, 25000);

// ---------- 메시지 처리 ----------
function handle(c, m) {
  if (m.t === 'ping') { c.send({ t: 'pong' }); return; }
  if (m.t === 'hello') return hello(c, m);
  const room = c.code && db.rooms[c.code];
  if (!room) return;
  if (c.role === 'teacher') return teacherMsg(c, room, m);
  const s = room.students[c.sid];
  if (!s || s.banned) return;
  studentMsg(c, room, s, m);
}

function hello(c, m) {
  const code = str(m.code, 8).toUpperCase();
  const room = db.rooms[code];
  if (!room) { c.send({ t: 'error', code: 'noroom', msg: '공간을 찾을 수 없어요.' }); return; }
  if (m.role === 'teacher') {
    if (!m.token || m.token !== room.teacherToken) { c.send({ t: 'error', code: 'auth', msg: '관리자 인증이 만료되었어요. PIN으로 다시 로그인하세요.' }); return; }
    c.role = 'teacher'; c.code = code; rt(code).conns.add(c);
    c.send({
      t: 'init', role: 'teacher', room: { ...roomInfo(room), settings: room.settings },
      students: Object.values(room.students).map(teacherStudent),
      goods: Object.values(room.goods), chat: room.chat.slice(-300), trades: room.trades.slice(-300), log: room.log.slice(-200)
    });
    return;
  }
  const s = Object.values(room.students).find((x) => x.token === m.token);
  if (!s) { c.send({ t: 'error', code: 'nostudent', msg: '다시 입장해 주세요.' }); return; }
  if (s.banned) { c.send({ t: 'error', code: 'banned', msg: '선생님이 입장을 막았어요. 선생님께 말씀드리세요.' }); return; }
  c.role = 'student'; c.code = code; c.sid = s.id;
  const r = rt(code); r.conns.add(c);
  r.online.set(s.id, (r.online.get(s.id) || 0) + 1);
  s.lastSeen = now();
  c.send({
    t: 'init', role: 'student', room: roomInfo(room), me: meView(room, s),
    students: Object.values(room.students).filter((x) => !x.banned).map(pubStudent),
    goods: Object.values(room.goods),
    chat: room.chat.filter((x) => !x.to || x.to === s.id || x.from === s.id).slice(-80).map(({ raw, flagged, ...x }) => x)
  });
  pushPlayer(room, s);
}

function addLog(room, text) {
  const e = { ts: now(), text };
  room.log.push(e); if (room.log.length > 400) room.log.splice(0, room.log.length - 400);
  broadcast(room, null, { t: 'log', e });
}

function studentMsg(c, room, s, m) {
  const name = s.name;
  switch (m.t) {
    case 'move': {
      const x = int(m.x, 20, WORLD.w - 20, s.x), y = int(m.y, 60, WORLD.h - 20, s.y), d = int(m.d, 0, 3, 0);
      s.x = x; s.y = y; s.d = d;
      rt(room.code).moves.set(s.id, [s.id, x, y, d, m.w ? 1 : 0]);
      return;
    }
    case 'avatar': {
      if (m.avatar && typeof m.avatar === 'object') { s.avatar = sanitizeAvatar(m.avatar); pushPlayer(room, s); save(); }
      return;
    }
    case 'emote': {
      if (!EMOTES.includes(m.e)) return;
      if (now() - (c.lastEmote || 0) < 600) return; c.lastEmote = now();
      broadcast(room, { t: 'emote', id: s.id, e: m.e });
      return;
    }
    case 'chat': {
      return c.send({ t: 'toast', msg: '이 굿즈샵은 채팅 대신 감상평을 써요.' });
      if (!room.open) return c.send({ t: 'toast', msg: '지금은 공간이 닫혀 있어요.' });
      if (room.settings.chatOff) return c.send({ t: 'toast', msg: '선생님이 채팅을 잠시 멈췄어요.' });
      if (s.muted) return c.send({ t: 'toast', msg: '선생님이 내 채팅을 제한했어요.' });
      if (now() - c.lastChat < 1000) return c.send({ t: 'toast', msg: '조금 천천히 보내 주세요.' });
      const raw = str(m.text, 100); if (!raw) return;
      let to = null;
      if (m.to) {
        if (!room.settings.whisperOn) return c.send({ t: 'toast', msg: '지금은 귓속말을 쓸 수 없어요.' });
        const target = room.students[m.to]; if (!target || target.id === s.id) return; to = target.id;
      }
      c.lastChat = now();
      const f = cleanText(room, raw);
      const msg = { id: rid(8), from: s.id, to, text: f.text, ts: now(), flagged: f.flagged, raw: f.flagged ? raw : undefined };
      room.chat.push(msg); if (room.chat.length > 500) room.chat.splice(0, room.chat.length - 500);
      if (f.flagged) addLog(room, `⚠️ ${name}의 채팅에서 부적절한 표현이 걸러졌어요: "${raw}"`);
      const pub = { ...msg, flagged: undefined, raw: undefined };
      broadcast(room, { t: 'chat', msg: pub }, { t: 'chat', msg }, to ? new Set([to, s.id]) : null);
      save();
      return;
    }
    case 'goodsAdd': return goodsAdd(c, room, s, m);
    case 'goodsEdit': {
      const g = room.goods[m.gid]; if (!g || g.owner !== s.id) return;
      applyGoodsFields(room, g, m);
      pushGoods(room, g); save();
      c.send({ t: 'toast', msg: '굿즈 정보를 고쳤어요.' });
      return;
    }
    case 'goodsDel': {
      const g = room.goods[m.gid]; if (!g || g.owner !== s.id) return;
      removeGoods(room, g); addLog(room, `${name}이(가) 굿즈 "${g.name}"을(를) 내렸어요.`);
      return;
    }
    case 'like': {
      const g = room.goods[m.gid]; if (!g) return;
      const i = g.likes.indexOf(s.id);
      if (i >= 0) g.likes.splice(i, 1); else g.likes.push(s.id);
      pushGoods(room, g); save();
      return;
    }
    case 'react': {
      const g = room.goods[m.gid]; if (!g || !REACTS.includes(m.e)) return;
      for (const e of REACTS) { const a = g.reacts[e] || (g.reacts[e] = []); const i = a.indexOf(s.id); if (i >= 0) a.splice(i, 1); else if (e === m.e) a.push(s.id); }
      pushGoods(room, g); save();
      return;
    }
    case 'comment': {
      const g = room.goods[m.gid]; if (!g) return;
      if (s.muted) return c.send({ t: 'toast', msg: '선생님이 내 글쓰기를 제한했어요.' });
      if (now() - c.lastComment < 3000) return c.send({ t: 'toast', msg: '감상평은 3초에 한 번 쓸 수 있어요.' });
      const raw = str(m.text, 120); if (!raw) return;
      c.lastComment = now();
      const f = cleanText(room, raw);
      g.comments.push({ id: rid(8), by: s.id, text: f.text, ts: now(), flagged: f.flagged || undefined });
      if (g.comments.length > 100) g.comments.shift();
      if (f.flagged) addLog(room, `⚠️ ${name}의 감상평에서 부적절한 표현이 걸러졌어요: "${raw}"`);
      pushGoods(room, g); save();
      if (g.owner !== s.id) toStudent(room, g.owner, { t: 'toast', msg: `💬 ${name}님이 "${g.name}"에 감상평을 남겼어요!` });
      return;
    }
    case 'delComment': {
      const g = room.goods[m.gid]; if (!g) return;
      const i = g.comments.findIndex((x) => x.id === m.cid && (x.by === s.id));
      if (i >= 0) { g.comments.splice(i, 1); pushGoods(room, g); save(); }
      return;
    }
    case 'buy': return buy(c, room, s, m);
  }
}

function sanitizeAvatar(a) {
  const out = {};
  const keys = { skin: 6, face: 6, hair: 8, hairColor: 8, outfit: 6, outfitColor: 10, acc: 8 };
  for (const k in keys) out[k] = int(a[k], 0, keys[k] - 1, 0);
  return out;
}

function applyGoodsFields(room, g, m) {
  if (m.name !== undefined) { const v = str(m.name, 24); if (v) g.name = cleanText(room, v).text; }
  if (m.artifact !== undefined) { const v = str(m.artifact, 30); if (v) g.artifact = cleanText(room, v).text; }
  if (m.desc !== undefined) g.desc = cleanText(room, str(m.desc, 300)).text;
  if (m.price !== undefined) g.price = int(m.price, 10, 500, g.price || 100);
  if (m.stock !== undefined) g.stock = int(m.stock, 0, 20, g.stock || 5);
  if (m.forSale !== undefined) g.forSale = !!m.forSale;
}

function goodsAdd(c, room, s, m) {
  if (!room.open) return c.send({ t: 'toast', msg: '지금은 공간이 닫혀 있어요.' });
  const mine = Object.values(room.goods).filter((g) => g.owner === s.id).length;
  if (mine >= room.settings.maxGoods) return c.send({ t: 'goodsResult', ok: false, msg: `굿즈는 한 사람당 ${room.settings.maxGoods}개까지 전시할 수 있어요.` });
  const used = new Set(Object.values(room.goods).map((g) => g.slot));
  let slot = -1; for (let i = 0; i < MAX_SLOTS; i++) if (!used.has(i)) { slot = i; break; }
  if (slot < 0) return c.send({ t: 'goodsResult', ok: false, msg: '전시대가 모두 찼어요. 선생님께 말씀하세요.' });
  const name = str(m.name, 24), artifact = str(m.artifact, 30);
  if (!name || !artifact) return c.send({ t: 'goodsResult', ok: false, msg: '굿즈 이름과 유물 이름을 적어 주세요.' });
  const mt = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/.exec(m.img || '');
  if (!mt) return c.send({ t: 'goodsResult', ok: false, msg: '사진을 올려 주세요.' });
  const bin = Buffer.from(mt[2], 'base64');
  if (bin.length > 2.5 * 1024 * 1024) return c.send({ t: 'goodsResult', ok: false, msg: '사진이 너무 커요.' });
  const id = rid(10);
  const ext = mt[1] === 'jpeg' ? 'jpg' : mt[1];
  const dir = path.join(UP_DIR, room.code);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, id + '.' + ext), bin);
  const g = { id, owner: s.id, name: '', artifact: '', desc: '', img: `/uploads/${room.code}/${id}.${ext}`, price: 100, stock: 5, sold: 0, forSale: true, slot, likes: [], reacts: {}, comments: [], ts: now() };
  applyGoodsFields(room, g, { name, artifact, desc: m.desc, price: m.price, stock: m.stock, forSale: m.forSale !== false });
  room.goods[id] = g;
  pushGoods(room, g); save();
  addLog(room, `🖼️ ${s.name}이(가) 굿즈 "${g.name}"(${g.artifact})을(를) 전시했어요.`);
  c.send({ t: 'goodsResult', ok: true, gid: id, msg: '전시대에 굿즈를 올렸어요!' });
}

function removeGoods(room, g) {
  delete room.goods[g.id];
  try { fs.unlinkSync(path.join(UP_DIR, room.code, path.basename(g.img))); } catch (e) {}
  broadcast(room, { t: 'goodsDel', gid: g.id });
  save();
}

function buy(c, room, s, m) {
  const g = room.goods[m.gid];
  if (!g) return c.send({ t: 'toast', msg: '이 굿즈는 이제 없어요.' });
  if (!room.open) return c.send({ t: 'toast', msg: '지금은 공간이 닫혀 있어요.' });
  if (g.owner === s.id) return c.send({ t: 'toast', msg: '내 굿즈는 살 수 없어요.' });
  if (!g.forSale) return c.send({ t: 'toast', msg: '지금은 판매하지 않는 굿즈예요.' });
  if (g.stock <= 0) return c.send({ t: 'toast', msg: '품절이에요!' });
  if (s.bag.some((b) => b.gid === g.id)) return c.send({ t: 'toast', msg: '이미 산 굿즈예요. 다른 친구의 굿즈도 둘러보세요!' });
  if (s.points < g.price) return c.send({ t: 'toast', msg: '포인트가 부족해요.' });
  const seller = room.students[g.owner];
  s.points -= g.price; if (seller) seller.points += g.price;
  g.stock -= 1; g.sold += 1;
  const t = { id: rid(8), gid: g.id, gname: g.name, img: g.img, buyer: s.id, seller: g.owner, price: g.price, ts: now() };
  room.trades.push(t); if (room.trades.length > 2000) room.trades.shift();
  s.bag.push({ gid: g.id, name: g.name, img: g.img, from: g.owner, price: g.price, ts: t.ts });
  pushGoods(room, g); pushMe(room, s); if (seller) pushMe(room, seller);
  broadcast(room, null, { t: 'trade', trade: t });
  broadcast(room, null, { t: 'player', p: teacherStudent(s) });
  if (seller) broadcast(room, null, { t: 'player', p: teacherStudent(seller) });
  c.send({ t: 'toast', msg: `🛍️ "${g.name}"을(를) 샀어요! (-${g.price}P)` });
  if (seller) toStudent(room, seller.id, { t: 'toast', msg: `🎉 ${s.name}님이 "${g.name}"을(를) 샀어요! (+${g.price}P)` });
  addLog(room, `🛍️ ${s.name} → ${seller ? seller.name : '?'} : "${g.name}" ${g.price}P 거래`);
  save();
}

function teacherMsg(c, room, m) {
  const s = m.sid && room.students[m.sid];
  switch (m.t) {
    case 'roomOpen':
      room.open = !!m.open;
      broadcast(room, { t: 'room', room: roomInfo(room) }, { t: 'room', room: { ...roomInfo(room), settings: room.settings } });
      addLog(room, room.open ? '🔓 공간을 열었어요.' : '🔒 공간을 닫았어요.');
      break;
    case 'settings': {
      const st = room.settings, v = m.settings || {};
      if (v.chatOff !== undefined) st.chatOff = !!v.chatOff;
      if (v.whisperOn !== undefined) st.whisperOn = !!v.whisperOn;
      if (v.startPoints !== undefined) st.startPoints = int(v.startPoints, 0, 100000, 1000);
      if (v.maxGoods !== undefined) st.maxGoods = int(v.maxGoods, 1, 10, 1);
      if (Array.isArray(v.customWords)) st.customWords = v.customWords.map((w) => str(w, 20)).filter(Boolean).slice(0, 200);
      if (v.title !== undefined) { const t = str(v.title, 30); if (t) room.title = t; }
      broadcast(room, { t: 'room', room: roomInfo(room) }, { t: 'room', room: { ...roomInfo(room), settings: room.settings } });
      break;
    }
    case 'mute':
      if (!s) return; s.muted = !!m.muted; pushPlayer(room, s); pushMe(room, s);
      toStudent(room, s.id, { t: 'toast', msg: s.muted ? '선생님이 내 감상평 쓰기를 잠시 멈췄어요.' : '다시 감상평을 쓸 수 있어요!' });
      addLog(room, `${s.muted ? '🔇' : '✍️'} ${s.name} 글쓰기 ${s.muted ? '제한' : '허용'}`);
      break;
    case 'ban':
      if (!s) return; s.banned = !!m.banned;
      if (s.banned) {
        for (const x of rt(room.code).conns) if (x.sid === s.id) { x.send({ t: 'error', code: 'banned', msg: '선생님이 입장을 막았어요.' }); x.close(); }
      }
      pushPlayer(room, s);
      addLog(room, `${s.banned ? '⛔' : '✅'} ${s.name} 입장 ${s.banned ? '차단' : '허용'}`);
      break;
    case 'points':
      if (!s) return;
      s.points = Math.max(0, s.points + int(m.delta, -100000, 100000, 0));
      pushMe(room, s); broadcast(room, null, { t: 'player', p: teacherStudent(s) });
      toStudent(room, s.id, { t: 'toast', msg: `선생님이 포인트를 ${m.delta > 0 ? '주었어요 +' + m.delta : '조정했어요 ' + m.delta}P` });
      break;
    case 'pointsAll': {
      const delta = int(m.delta, -100000, 100000, 0);
      for (const x of Object.values(room.students)) { x.points = Math.max(0, x.points + delta); pushMe(room, x); broadcast(room, null, { t: 'player', p: teacherStudent(x) }); }
      broadcast(room, { t: 'toast', msg: `선생님이 모두에게 포인트 ${delta > 0 ? '+' : ''}${delta}P!` }, null);
      addLog(room, `💰 전체 포인트 ${delta > 0 ? '+' : ''}${delta}P`);
      break;
    }
    case 'delChat': {
      const i = room.chat.findIndex((x) => x.id === m.mid);
      if (i >= 0) { room.chat.splice(i, 1); broadcast(room, { t: 'chatDel', mid: m.mid }); }
      break;
    }
    case 'clearChat':
      room.chat = []; broadcast(room, { t: 'chatClear' }); addLog(room, '🧹 채팅을 모두 지웠어요.');
      break;
    case 'delGoods': {
      const g = room.goods[m.gid]; if (!g) return;
      removeGoods(room, g); toStudent(room, g.owner, { t: 'toast', msg: `선생님이 굿즈 "${g.name}"을(를) 내렸어요.` });
      addLog(room, `🗑️ 선생님이 굿즈 "${g.name}"을(를) 내렸어요.`);
      break;
    }
    case 'delComment': {
      const g = room.goods[m.gid]; if (!g) return;
      const i = g.comments.findIndex((x) => x.id === m.cid);
      if (i >= 0) { g.comments.splice(i, 1); pushGoods(room, g); }
      break;
    }
    case 'notice': {
      const text = str(m.text, 100); if (!text) return;
      broadcast(room, { t: 'notice', text });
      addLog(room, `📢 공지: ${text}`);
      break;
    }
    case 'rename': {
      if (!s) return; const n = str(m.name, 10); if (!n) return;
      if (Object.values(room.students).some((x) => x.id !== s.id && x.name.toLowerCase() === n.toLowerCase())) return c.send({ t: 'toast', msg: '같은 이름이 있어요.' });
      s.name = n; pushPlayer(room, s); pushMe(room, s);
      break;
    }
    case 'removeStudent': {
      if (!s) return;
      for (const x of rt(room.code).conns) if (x.sid === s.id) { x.send({ t: 'error', code: 'nostudent', msg: '선생님이 내 정보를 지웠어요. 다시 입장해 주세요.' }); x.close(); }
      for (const g of Object.values(room.goods)) if (g.owner === s.id) removeGoods(room, g);
      delete room.students[s.id];
      broadcast(room, { t: 'playerDel', id: s.id });
      addLog(room, `🗑️ 학생 ${s.name}의 정보를 지웠어요.`);
      break;
    }
  }
  save();
}

// ---------- HTTP ----------
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.json': 'application/json', '.ico': 'image/x-icon' };

function readJson(req, max = 64 * 1024) {
  return new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    req.on('data', (d) => { size += d.length; if (size > max) { reject(new Error('too big')); req.destroy(); } else chunks.push(d); });
    req.on('end', () => { try { resolve(JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}')); } catch (e) { reject(e); } });
    req.on('error', reject);
  });
}
function json(res, code, obj) { res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(obj)); }

const loginTries = new Map();
async function api(req, res, url) {
  const p = url.pathname;
  if (p === '/api/health') return json(res, 200, { ok: true });
  if (req.method === 'GET' && p.startsWith('/api/room/')) {
    const room = db.rooms[p.slice(10).toUpperCase()];
    if (!room) return json(res, 404, { ok: false, msg: '입장 코드를 다시 확인해 주세요.' });
    return json(res, 200, { ok: true, title: room.title, open: room.open, code: room.code });
  }
  if (req.method === 'GET' && p === '/api/backup') {
    const room = db.rooms[str(url.searchParams.get('code'), 8).toUpperCase()];
    if (!room || url.searchParams.get('token') !== room.teacherToken) return json(res, 403, { ok: false, msg: '관리자 인증이 필요해요.' });
    const images = {};
    try { for (const f of fs.readdirSync(path.join(UP_DIR, room.code))) images[f] = fs.readFileSync(path.join(UP_DIR, room.code, f)).toString('base64'); } catch (e) {}
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'Content-Disposition': `attachment; filename="museum-backup-${room.code}.json"` });
    res.end(JSON.stringify({ v: 1, savedAt: now(), room, images }));
    return;
  }
  if (req.method === 'POST' && p === '/api/restore') {
    let body; try { body = await readJson(req, 120 * 1024 * 1024); } catch (e) { return json(res, 400, { ok: false, msg: '백업 파일을 읽을 수 없어요.' }); }
    const b = body.backup || {}, r = b.room;
    if (!r || typeof r.code !== 'string' || !/^[A-Z0-9]{6}$/.test(r.code) || !r.salt || !r.pinHash || typeof r.students !== 'object') return json(res, 400, { ok: false, msg: '올바른 백업 파일이 아니에요.' });
    if (hashPin(r.salt, str(body.pin, 8)) !== r.pinHash) return json(res, 403, { ok: false, msg: '관리자 PIN이 백업 파일과 맞지 않아요.' });
    const old = db.rooms[r.code];
    if (old && old.pinHash !== r.pinHash) return json(res, 409, { ok: false, msg: '같은 입장 코드를 쓰는 다른 공간이 이미 있어요.' });
    const dir = path.join(UP_DIR, r.code); fs.mkdirSync(dir, { recursive: true });
    for (const [name, data] of Object.entries(b.images || {})) if (/^[\w-]+\.(jpg|png|webp)$/.test(name) && typeof data === 'string') fs.writeFileSync(path.join(dir, name), Buffer.from(data, 'base64'));
    r.settings = { ...defaultSettings(), ...(r.settings || {}) };
    r.goods = r.goods || {}; r.chat = r.chat || []; r.trades = r.trades || []; r.log = r.log || [];
    for (const st of Object.values(r.students)) { st.room = r.code; st.bag = st.bag || []; }
    db.rooms[r.code] = r; save();
    for (const c of [...rt(r.code).conns]) c.close();
    rt(r.code).online.clear();
    addLog(r, '💾 백업 파일로 공간을 되살렸어요.');
    return json(res, 200, { ok: true, code: r.code, token: r.teacherToken, title: r.title });
  }
  if (req.method !== 'POST') return json(res, 404, { ok: false });
  let body; try { body = await readJson(req); } catch (e) { return json(res, 400, { ok: false, msg: '잘못된 요청' }); }

  if (p === '/api/room') {
    const title = str(body.title, 30) || '우리 반 박물관 굿즈샵';
    const pin = str(body.pin, 8);
    if (!/^\d{4,8}$/.test(pin)) return json(res, 400, { ok: false, msg: '관리자 PIN은 숫자 4~8자리로 정해 주세요.' });
    const code = newCode(), salt = rid(12);
    db.rooms[code] = { code, title, salt, pinHash: hashPin(salt, pin), teacherToken: rid(24), open: true, createdAt: now(), settings: defaultSettings(), students: {}, goods: {}, chat: [], trades: [], log: [] };
    save();
    return json(res, 200, { ok: true, code, token: db.rooms[code].teacherToken });
  }
  if (p === '/api/teacher/login') {
    const code = str(body.code, 8).toUpperCase(), room = db.rooms[code];
    const ip = req.socket.remoteAddress + code;
    const tries = loginTries.get(ip) || { n: 0, t: now() };
    if (now() - tries.t > 10 * 60 * 1000) { tries.n = 0; tries.t = now(); }
    if (tries.n >= 10) return json(res, 429, { ok: false, msg: '시도가 너무 많아요. 10분 뒤에 다시 해 주세요.' });
    if (!room || hashPin(room.salt, str(body.pin, 8)) !== room.pinHash) { tries.n++; loginTries.set(ip, tries); return json(res, 403, { ok: false, msg: '입장 코드 또는 PIN이 맞지 않아요.' }); }
    return json(res, 200, { ok: true, code, token: room.teacherToken });
  }
  if (p === '/api/join') {
    const code = str(body.code, 8).toUpperCase(), room = db.rooms[code];
    if (!room) return json(res, 404, { ok: false, msg: '입장 코드를 다시 확인해 주세요.' });
    if (!room.open) return json(res, 403, { ok: false, msg: '아직 공간이 열리지 않았어요. 선생님을 기다려 주세요.' });
    const name = str(body.name, 10);
    if (!name) return json(res, 400, { ok: false, msg: '닉네임을 적어 주세요.' });
    if (cleanText(room, name).flagged) return json(res, 400, { ok: false, msg: '바르고 고운 닉네임으로 바꿔 주세요.' });
    const same = Object.values(room.students).find((x) => x.name.toLowerCase() === name.toLowerCase());
    if (same) {
      if (body.key && String(body.key) === same.key) {
        if (same.banned) return json(res, 403, { ok: false, msg: '선생님이 입장을 막았어요.' });
        same.token = rid(20); save();
        return json(res, 200, { ok: true, token: same.token, id: same.id, rejoined: true });
      }
      return json(res, 409, { ok: false, needKey: true, msg: '이미 있는 닉네임이에요. 내가 쓰던 닉네임이면 비밀번호 4자리를 적어 주세요. (선생님이 알려 주실 수 있어요)' });
    }
    if (Object.keys(room.students).length >= 60) return json(res, 403, { ok: false, msg: '입장 인원이 가득 찼어요.' });
    const id = rid(8);
    room.students[id] = {
      id, room: code, name, token: rid(20), key: String(crypto.randomInt(1000, 10000)), avatar: sanitizeAvatar(body.avatar || {}),
      x: 550 + crypto.randomInt(-40, 40), y: 785, d: 0,
      points: room.settings.startPoints, bag: [], muted: false, banned: false, joinedAt: now(), lastSeen: now()
    };
    save();
    addLog(room, `👋 ${name}이(가) 처음 입장했어요.`);
    return json(res, 200, { ok: true, token: room.students[id].token, id });
  }
  return json(res, 404, { ok: false });
}

function serveFile(res, file, cache) {
  fs.stat(file, (err, st) => {
    if (err || !st.isFile()) { res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }); res.end('찾을 수 없어요'); return; }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream', 'Content-Length': st.size, 'Cache-Control': cache, 'X-Content-Type-Options': 'nosniff' });
    fs.createReadStream(file).pipe(res);
  });
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  const p = decodeURIComponent(url.pathname);
  if (p.startsWith('/api/')) { api(req, res, url).catch((e) => { console.error(e); json(res, 500, { ok: false, msg: '서버 오류' }); }); return; }
  if (p.startsWith('/uploads/')) {
    const parts = p.split('/').filter(Boolean);
    if (parts.length !== 3 || !/^[A-Z0-9]{6}$/.test(parts[1]) || !/^[\w-]+\.(jpg|png|webp)$/.test(parts[2])) { res.writeHead(404); res.end(); return; }
    return serveFile(res, path.join(UP_DIR, parts[1], parts[2]), 'public, max-age=86400');
  }
  let f = p === '/' ? '/index.html' : p === '/teacher' ? '/teacher.html' : p;
  const full = path.normalize(path.join(PUBLIC_DIR, f));
  if (!full.startsWith(PUBLIC_DIR)) { res.writeHead(403); res.end(); return; }
  serveFile(res, full, 'no-cache');
});

server.on('upgrade', (req, socket) => {
  const key = req.headers['sec-websocket-key'];
  if (!req.url.startsWith('/ws') || !key) { socket.destroy(); return; }
  const accept = crypto.createHash('sha1').update(key + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64');
  socket.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ' + accept + '\r\n\r\n');
  socket.setNoDelay(true);
  allConns.add(new Conn(socket));
});

// 이전 데이터 보정
for (const room of Object.values(db.rooms)) {
  room.settings = { ...defaultSettings(), ...(room.settings || {}) };
  room.log = room.log || []; room.trades = room.trades || []; room.chat = room.chat || [];
  for (const s of Object.values(room.students)) { s.room = room.code; s.bag = s.bag || []; }
}

server.listen(PORT, () => console.log(`🏛️  박물관 굿즈샵 서버 실행 중: http://localhost:${PORT}`));
process.on('SIGTERM', () => { if (saveTimer) { clearTimeout(saveTimer); saveTimer = null; } try { fs.writeFileSync(DB_FILE, JSON.stringify(db)); } catch (e) {} process.exit(0); });
