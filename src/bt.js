// Smart cube drivers. Protocol details follow csTimer (github.com/cs0x7f/cstimer, GPL-3.0).
// Supports MoYu WeiLong AI ("WCU_MY32_xxxx"), QiYi / XMD Tornado V4 AI ("QY-QYSC-…", "XMD-TornadoV4-i-…") and GAN cubes ("GAN…", Gen2/3/4 protocols).
const SmartCube = (() => {
  const aesBlock = key => new aesjs.AES(key);
  function crc16modbus(data) {
    let crc = 0xffff;
    for (const b of data) { crc ^= b; for (let j = 0; j < 8; j++) crc = crc & 1 ? (crc >> 1) ^ 0xa001 : crc >> 1; }
    return crc & 0xffff;
  }
  const bytes = dv => { const r = []; for (let i = 0; i < dv.byteLength; i++) r.push(dv.getUint8(i)); return r; };
  const macBytes = mac => mac.split(':').map(h => parseInt(h, 16));
  const MAC_RE = /^([0-9A-F]{2}:){5}[0-9A-F]{2}$/i;
  // ---- Bluetooth log, to diagnose problems on devices we can't test on
  const LOG = []; let logT0 = performance.now();
  const hex = a => Array.from(a, x => x.toString(16).padStart(2, '0')).join('');
  function log(msg) { LOG.push(((performance.now() - logT0) / 1000).toFixed(2).padStart(7) + 's  ' + msg); if (LOG.length > 300) LOG.splice(0, LOG.length - 300); }
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const props = c => { try { const p = c.properties; return ['read', 'write', 'writeWithoutResponse', 'notify', 'indicate'].filter(k => p && p[k]).join(',') || '?'; } catch (e) { return '?'; } };
  // write the way the characteristic says it wants; retry once (phones often refuse a write while busy)
  let preferResponse = false;   // switched on if the cube ignores writes without response
  async function gattWrite(chr, data, label) {
    let mode = 'writeValue';
    try { const p = chr.properties; if (p && p.write && chr.writeValueWithResponse && (preferResponse || !p.writeWithoutResponse)) mode = 'writeValueWithResponse'; else if (p && p.writeWithoutResponse && chr.writeValueWithoutResponse) mode = 'writeValueWithoutResponse'; } catch (e) {}
    for (let k = 0; k < 2; k++) {
      try { await chr[mode](data); log(`write ${label} ok (${mode})`); return true; }
      catch (e) { log(`write ${label} failed (${mode}): ${e && e.message}`); await sleep(150); }
    }
    return false;
  }

  // ---------- MoYu WeiLong AI (MY32) ----------
  const MY = {
    SERVICE: '0783b03e-7735-b5a0-1760-a305d2795cb0',
    READ: '0783b03e-7735-b5a0-1760-a305d2795cb1',
    WRITE: '0783b03e-7735-b5a0-1760-a305d2795cb2',
    KEY: [21, 119, 58, 92, 103, 14, 45, 31, 23, 103, 42, 19, 155, 103, 82, 87],
    IV: [17, 35, 38, 37, 134, 42, 44, 59, 85, 6, 127, 49, 126, 103, 33, 87],
    CICS: [0x0000, ...Array.from({ length: 255 }, (_, i) => (i + 1) << 8)],
    defaultMac: name => /^WCU_MY32_[0-9A-F]{4}$/.test(name) ? 'CF:30:16:00:' + name.slice(9, 11) + ':' + name.slice(11, 13) : null,
    // the name only gives the last two bytes; the 4th byte varies between batches (00 and 02 seen), so try a few
    guesses: name => /^WCU_MY32_[0-9A-F]{4}$/.test(name) ? ['00', '02', '01', '03'].map(b => `CF:30:16:${b}:${name.slice(9, 11)}:${name.slice(11, 13)}`) : [],
    macFromAdv: dv => { const m = []; for (let i = 0; i < 6; i++) m.push(dv.getUint8(dv.byteLength - i - 1).toString(16).padStart(2, '0')); return m.join(':'); },
  };
  function myCodec(mac, K = MY.KEY, IV = MY.IV) {
    const v = macBytes(mac), key = K.slice(), iv = IV.slice();
    for (let i = 0; i < 6; i++) { key[i] = (key[i] + v[5 - i]) % 255; iv[i] = (iv[i] + v[5 - i]) % 255; }
    const aes = aesBlock(key);
    return {
      decode(arr) {
        const r = arr.slice();
        if (r.length > 16) {
          const off = r.length - 16, blk = aes.decrypt(r.slice(off));
          for (let i = 0; i < 16; i++) r[off + i] = blk[i] ^ iv[i];
        }
        const first = aes.decrypt(r.slice(0, 16));
        for (let i = 0; i < 16; i++) r[i] = first[i] ^ iv[i];
        return r;
      },
      encode(arr) {
        const r = arr.slice();
        for (let i = 0; i < 16; i++) r[i] ^= iv[i];
        const first = aes.encrypt(r.slice(0, 16));
        for (let i = 0; i < 16; i++) r[i] = first[i];
        if (r.length > 16) {
          const off = r.length - 16, blk = r.slice(off);
          for (let i = 0; i < 16; i++) blk[i] ^= iv[i];
          const e = aes.encrypt(blk);
          for (let i = 0; i < 16; i++) r[off + i] = e[i];
        }
        return r;
      },
    };
  }
  const normQ = q => { const l = Math.hypot(q.w, q.x, q.y, q.z) || 1; return { w: q.w / l, x: q.x / l, y: q.y / l, z: q.z / l }; };
  const bits = arr => arr.map(b => (b + 256).toString(2).slice(1)).join('');
  function myParseFacelet(fb) {
    const out = [], faces = [2, 5, 0, 3, 4, 1];
    for (const f of faces) {
      const face = fb.slice(f * 24, f * 24 + 24);
      for (let j = 0; j < 8; j++) {
        out.push('FBUDLR'.charAt(parseInt(face.slice(j * 3, j * 3 + 3), 2)));
        if (j === 3) out.push('FBUDLR'.charAt(f));
      }
    }
    return out.join('');
  }
  // returns {type, ...}
  function myParse(dec, ctx) {
    const v = bits(dec), t = parseInt(v.slice(0, 8), 2);
    if (t === 161) return { type: 'info' };
    if (t === 163) return { type: 'facelets', facelets: myParseFacelet(v.slice(8, 152)), moveCnt: parseInt(v.slice(152, 160), 2) };
    if (t === 164) return { type: 'battery', level: parseInt(v.slice(8, 16), 2) };
    if (t === 165) {
      const moveCnt = parseInt(v.slice(88, 96), 2), moves = [];
      for (let i = 0; i < 5; i++) {
        const m = parseInt(v.slice(96 + i * 5, 101 + i * 5), 2);
        moves.push(m >= 12 ? null : 'FBUDLR'.charAt(m >> 1) + (m & 1 ? "'" : ''));
      }
      return { type: 'moves', moveCnt, moves }; // moves[0] is newest
    }
    if (t === 171) {
      const dv = new DataView(Uint8Array.from(dec).buffer), k = 1073741824;
      return { type: 'gyro', q: normQ({ w: dv.getInt32(1, true) / k, x: dv.getInt32(5, true) / k, y: dv.getInt32(9, true) / k, z: dv.getInt32(13, true) / k }) };
    }
    return { type: 'unknown', code: t };
  }

  // ---------- GAN (Gen2 / Gen3 / Gen4 protocols; same encryption scheme as the WeiLong, GAN's own key) ----------
  // Service IDs and key as published in gan-web-bluetooth and csTimer.
  const GAN = {
    KEY: [1, 2, 66, 40, 49, 145, 22, 7, 32, 5, 24, 84, 66, 17, 18, 83],
    IV: [17, 3, 50, 40, 33, 1, 118, 39, 32, 149, 120, 20, 50, 18, 2, 67],
    GEN: {
      gen4: { SERVICE: '00000010-0000-fff7-fff6-fff5fff4fff0', CMD: '0000fff5-0000-1000-8000-00805f9b34fb', STATE: '0000fff6-0000-1000-8000-00805f9b34fb' },
      gen3: { SERVICE: '8653000a-43e6-47b7-9cb0-5fc21d4ae340', CMD: '8653000c-43e6-47b7-9cb0-5fc21d4ae340', STATE: '8653000b-43e6-47b7-9cb0-5fc21d4ae340' },
      gen2: { SERVICE: '6e400001-b5a3-f393-e0a9-e50e24dc4179', CMD: '28be4a4a-cd67-11e9-a32f-2a2ae2dbcce4', STATE: '28be4cb6-cd67-11e9-a32f-2a2ae2dbcce4' },
    },
    CICS: Array.from({ length: 256 }, (_, i) => (i << 8) | 0x01),
    defaultMac: () => null,
    guesses: () => [],
    macFromAdv: dv => { const m = []; for (let i = 1; i <= 6; i++) m.push(dv.getUint8(dv.byteLength - i).toString(16).padStart(2, '0')); return m.join(':'); },
  };
  // bit reader: n bits from bit position `at`; 16 and 32-bit words can be little-endian
  function ganWord(v, at, n, le) {
    if (n <= 8) return parseInt(v.slice(at, at + n), 2);
    const by = []; for (let i = 0; i < n / 8; i++) by.push(parseInt(v.slice(at + i * 8, at + i * 8 + 8), 2));
    if (le) by.reverse();
    return by.reduce((a, b) => a * 256 + b, 0);
  }
  const ganQ = x => (1 - (x >> 15) * 2) * (x & 0x7fff) / 0x7fff;
  const CFM = [[8, 9, 20], [6, 18, 38], [0, 36, 47], [2, 45, 11], [29, 26, 15], [27, 44, 24], [33, 53, 42], [35, 17, 51]];
  const EFM = [[5, 10], [7, 19], [3, 37], [1, 46], [32, 16], [28, 25], [30, 43], [34, 52], [23, 12], [21, 41], [50, 39], [48, 14]];
  // cube state from piece permutation/orientation (7 corners and 11 edges are sent; the last ones follow)
  function ganFacelets(v, cpAt, coAt, epAt, eoAt) {
    const cp = [], co = [], ep = [], eo = [];
    for (let i = 0; i < 7; i++) { cp.push(ganWord(v, cpAt + i * 3, 3)); co.push(ganWord(v, coAt + i * 2, 2)); }
    for (let i = 0; i < 11; i++) { ep.push(ganWord(v, epAt + i * 4, 4)); eo.push(ganWord(v, eoAt + i, 1)); }
    cp.push(28 - cp.reduce((a, b) => a + b, 0)); co.push((3 - co.reduce((a, b) => a + b, 0) % 3) % 3);
    ep.push(66 - ep.reduce((a, b) => a + b, 0)); eo.push((2 - eo.reduce((a, b) => a + b, 0) % 2) % 2);
    if (cp.some(x => x < 0 || x > 7) || ep.some(x => x < 0 || x > 11)) return null;
    const F = 'URFDLB', f = Array.from({ length: 54 }, (_, i) => F[Math.floor(i / 9)]);
    for (let i = 0; i < 8; i++) for (let p = 0; p < 3; p++) f[CFM[i][(p + co[i]) % 3]] = F[Math.floor(CFM[cp[i]][p] / 9)];
    for (let i = 0; i < 12; i++) for (let p = 0; p < 2; p++) f[EFM[i][(p + eo[i]) % 2]] = F[Math.floor(EFM[ep[i]][p] / 9)];
    return f.join('');
  }
  const GAN_FACE = [2, 32, 8, 1, 16, 4];   // gen3/gen4 face bit -> URFDLB index
  // returns {type, ...}; `serial` lets us notice missed turns
  function ganParse(gen, dec) {
    const v = bits(Array.from(dec));
    if (gen === 'gen4') {
      const t = ganWord(v, 0, 8), len = ganWord(v, 8, 8);
      if (t === 0x01) { const f = GAN_FACE.indexOf(ganWord(v, 66, 6)); return f < 0 ? { type: 'unknown', code: t } : { type: 'move', serial: ganWord(v, 48, 16, true), move: 'URFDLB'[f] + (ganWord(v, 64, 2) ? "'" : '') }; }
      if (t === 0xed) return { type: 'facelets', serial: ganWord(v, 16, 16, true), facelets: ganFacelets(v, 32, 53, 69, 113) };
      if (t === 0xec) return { type: 'gyro', q: normQ({ w: ganQ(ganWord(v, 16, 16)), x: ganQ(ganWord(v, 32, 16)), y: ganQ(ganWord(v, 48, 16)), z: ganQ(ganWord(v, 64, 16)) }) };
      if (t === 0xef) return { type: 'battery', level: ganWord(v, 8 + len * 8, 8) };
      if ([0xd1, 0xf5, 0xf6, 0xfa, 0xfc, 0xfd, 0xfe, 0xff, 0xea].includes(t)) return { type: 'other', code: t };
      return { type: 'unknown', code: t };
    }
    if (gen === 'gen3') {
      if (ganWord(v, 0, 8) !== 0x55) return { type: 'unknown', code: ganWord(v, 0, 8) };
      const t = ganWord(v, 8, 8);
      if (t === 0x01) { const f = GAN_FACE.indexOf(ganWord(v, 74, 6)); return f < 0 ? { type: 'unknown', code: t } : { type: 'move', serial: ganWord(v, 56, 16, true), move: 'URFDLB'[f] + (ganWord(v, 72, 2) ? "'" : '') }; }
      if (t === 0x02) return { type: 'facelets', serial: ganWord(v, 24, 16, true), facelets: ganFacelets(v, 40, 61, 77, 121) };
      if (t === 0x10) return { type: 'battery', level: ganWord(v, 24, 8) };
      return { type: 'other', code: t };
    }
    // gen2
    const t = ganWord(v, 0, 4);
    if (t === 0x01) return { type: 'gyro', q: normQ({ w: ganQ(ganWord(v, 4, 16)), x: ganQ(ganWord(v, 20, 16)), y: ganQ(ganWord(v, 36, 16)), z: ganQ(ganWord(v, 52, 16)) }) };
    if (t === 0x02) { const moves = []; for (let i = 0; i < 7; i++) { const f = ganWord(v, 12 + 5 * i, 4); moves.push(f < 6 ? 'URFDLB'[f] + (ganWord(v, 16 + 5 * i, 1) ? "'" : '') : null); } return { type: 'moves2', serial: ganWord(v, 4, 8), moves }; }
    if (t === 0x04) return { type: 'facelets', serial: ganWord(v, 4, 8), facelets: ganFacelets(v, 12, 33, 47, 91) };
    if (t === 0x09) return { type: 'battery', level: ganWord(v, 8, 8) };
    if ([0x05, 0x0d].includes(t)) return { type: 'other', code: t };
    return { type: 'unknown', code: t };
  }
  const ganCmd = (gen, what) => {
    if (gen === 'gen4') { const r = new Array(20).fill(0); if (what === 'facelets') r.splice(0, 4, 0xdd, 0x04, 0x00, 0xed); else if (what === 'battery') r.splice(0, 4, 0xdd, 0x04, 0x00, 0xef); else r.splice(0, 2, 0xdf, 0x03); return r; }
    if (gen === 'gen3') { const r = new Array(16).fill(0); r[0] = 0x68; r[1] = what === 'facelets' ? 0x01 : what === 'battery' ? 0x07 : 0x04; return r; }
    const r = new Array(20).fill(0); r[0] = what === 'facelets' ? 4 : what === 'battery' ? 9 : 5; return r;
  };

  // ---------- QiYi / XMD Tornado V4 AI ----------
  const QY = {
    SERVICE: '0000fff0-0000-1000-8000-00805f9b34fb',
    CHR: '0000fff6-0000-1000-8000-00805f9b34fb',
    KEY: [87, 177, 249, 171, 205, 90, 232, 167, 156, 185, 140, 231, 87, 140, 81, 8],
    CICS: [0x0504],
    defaultMac: name => /^(QY-QYSC|XMD-TornadoV4-i)-.-[0-9A-F]{4}$/.test(name) ? 'CC:A3:00:00:' + name.slice(-4, -2) + ':' + name.slice(-2) : null,
    macFromAdv: dv => { const m = []; for (let i = 5; i >= 0; i--) m.push(dv.getUint8(i).toString(16).padStart(2, '0')); return m.join(':'); },
  };
  const qyAes = () => aesBlock(QY.KEY);
  function qyEncrypt(content) {
    const msg = [0xfe, 4 + content.length, ...content];
    const crc = crc16modbus(msg); msg.push(crc & 0xff, crc >> 8);
    while (msg.length % 16) msg.push(0);
    const aes = qyAes(), out = [];
    for (let i = 0; i < msg.length; i += 16) out.push(...aes.encrypt(msg.slice(i, i + 16)));
    return out;
  }
  function qyDecrypt(enc) {
    const aes = qyAes(), out = [];
    for (let i = 0; i + 16 <= enc.length; i += 16) out.push(...aes.decrypt(enc.slice(i, i + 16)));
    const msg = out.slice(0, out[1]);
    if (msg.length < 3 || crc16modbus(msg) !== 0) return null;
    return msg;
  }
  function qyParseFacelet(fm) {
    let r = '';
    for (let i = 0; i < 54; i++) r += 'LRDUFB'.charAt((fm[i >> 1] >> (i % 2 << 2)) & 0xf);
    return r;
  }
  function qyParse(msg) {
    if (!msg || msg[0] !== 0xfe) return { type: 'unknown' };
    const op = msg[2];
    if (op === 2 || op === 3) return { type: 'facelets', facelets: qyParseFacelet(msg.slice(7, 34)), battery: msg[35], ack: msg.slice(2, 7), hello: op === 2 };
    return { type: 'other', op };
  }
  function qyHello(mac) {
    const c = [0x00, 0x6b, 0x01, 0x00, 0x00, 0x22, 0x06, 0x00, 0x02, 0x08, 0x00];
    const m = macBytes(mac); for (let i = 5; i >= 0; i--) c.push(m[i]);
    return c;
  }

  // ---------- connection ----------
  let device = null, chrRead = null, chrWrite = null, kind = null, codec = null, prevCnt = -1, handlers = {}, mySend = null, myTimer = 0, myLastMove = 0, myLastAsk = 0;
  const emit = (ev, d) => handlers[ev] && handlers[ev](d);
  const supported = () => typeof navigator !== 'undefined' && !!navigator.bluetooth;
  const macKey = n => 'cfop-mac-' + n;
  const loadMac = n => { try { return localStorage.getItem(macKey(n)); } catch (e) { return null; } };
  const saveMac = (n, m) => { try { localStorage.setItem(macKey(n), m); } catch (e) {} };

  function advMac(dev, model) {
    if (!dev.watchAdvertisements) return Promise.resolve(null);
    return new Promise(resolve => {
      const ac = new AbortController();
      const done = v => { dev.removeEventListener('advertisementreceived', on); try { ac.abort(); } catch (e) {} resolve(v); };
      const on = ev => {
        const md = ev.manufacturerData; if (!md || !md.size) return;
        for (const id of model.CICS) if (md.has(id)) { const dv = md.get(id); if (dv.byteLength >= 6) return done(model.macFromAdv(dv)); }
      };
      dev.addEventListener('advertisementreceived', on);
      dev.watchAdvertisements({ signal: ac.signal }).catch(() => done(null));
      setTimeout(() => done(null), 6000);
    });
  }

  async function connect(macOverride) {
    if (!supported()) throw new Error('no-bluetooth');
    device = await navigator.bluetooth.requestDevice({
      filters: [{ namePrefix: 'WCU_MY3' }, { namePrefix: 'QY-QYSC' }, { namePrefix: 'XMD-TornadoV4-i' }, { namePrefix: 'GAN' }, { namePrefix: 'MG' }, { namePrefix: 'AiCube' }],
      optionalServices: [MY.SERVICE, QY.SERVICE, GAN.GEN.gen4.SERVICE, GAN.GEN.gen3.SERVICE, GAN.GEN.gen2.SERVICE],
      optionalManufacturerData: [...new Set([...MY.CICS, ...QY.CICS, ...GAN.CICS])],
    });
    const name = (device.name || '').trim();
    LOG.length = 0; logT0 = performance.now(); log(`picked ${name} · ${navigator.userAgent}`); try { const v = document.querySelector('.appver'); if (v) log(v.textContent); } catch (e) {}
    kind = name.startsWith('WCU_MY3') ? 'moyu' : /^(GAN|MG|AiCube)/.test(name) ? 'gan' : 'qiyi';
    const model = kind === 'moyu' ? MY : kind === 'gan' ? GAN : QY;
    emit('status', { state: 'connecting', name });
    let mac = macOverride || loadMac(name), macSrc = macOverride ? 'typed' : mac ? 'saved' : '';
    if (!mac) { mac = await advMac(device, model); if (mac) macSrc = 'advertisement'; }
    if (!mac) { mac = model.defaultMac(name); if (mac) macSrc = 'guessed from name'; }
    log(`address ${mac || 'none'} (${macSrc || 'unknown'})`);
    if (!mac || !MAC_RE.test(mac)) { emit('needMac', { name }); throw new Error('need-mac'); }
    device.addEventListener('gattserverdisconnected', () => { log('disconnected'); if (reconnecting) return; emit('status', { state: 'disconnected', name }); });
    const gatt = await device.gatt.connect(); log('gatt connected');
    if (kind === 'gan') {
      let gen = null, svc = null;
      for (const g of ['gen4', 'gen3', 'gen2']) { try { svc = await gatt.getPrimaryService(GAN.GEN[g].SERVICE); gen = g; break; } catch (e) {} }
      if (!gen) { log('no known GAN service found'); try { const all = await gatt.getPrimaryServices(); log('services: ' + all.map(x => x.uuid).join(', ')); } catch (e) { log('listing services: ' + (e && e.message)); } throw new Error('GAN cube protocol not recognised'); }
      log(`GAN protocol ${gen}`); ganGen = gen;
      chrRead = await svc.getCharacteristic(GAN.GEN[gen].STATE); chrWrite = await svc.getCharacteristic(GAN.GEN[gen].CMD);
      log(`read chr [${props(chrRead)}] · write chr [${props(chrWrite)}]`);
      const K = name.startsWith('AiCube') ? [5, 18, 2, 69, 2, 1, 41, 86, 18, 120, 18, 118, 129, 1, 8, 3] : GAN.KEY, IV = name.startsWith('AiCube') ? [1, 68, 40, 6, 134, 33, 34, 40, 81, 5, 8, 49, 130, 2, 33, 6] : GAN.IV;
      codec = myCodec(mac, K, IV); myMac = mac; ganSerial = -1; ganInit = false; myNotes = 0; myTypes = {}; myGot = false; badCount = 0; ganName = name;
      chrRead.addEventListener('characteristicvaluechanged', ev => onGan(bytes(ev.target.value), name, myMac));
      startWatchdog();
      await chrRead.startNotifications(); log('notifications on');
      await sleep(300);
      const send = async r => { if (!(await gattWrite(chrWrite, new Uint8Array(codec.encode(r)), `${r[0].toString(16)}/${(r[1] || 0).toString(16)}`))) throw new Error('write failed'); };
      mySend = send;
      await send(ganCmd(gen, 'facelets')).catch(() => {}); await sleep(80);
      await send(ganCmd(gen, 'battery')).catch(() => {}); await sleep(80);
      await send(ganCmd(gen, 'hardware')).catch(() => {});
      const devR = device;
      setTimeout(async () => { if (device === devR && device.gatt.connected && !myGot) { log('no answer yet, asking again'); await send(ganCmd(gen, 'facelets')).catch(() => {}); } }, 1200);
      setTimeout(() => { if (device === devR && device.gatt.connected && !myGot) { log(`silent: ${myNotes} notifications, none decoded`); emit('badMac', { name, mac, silent: true }); } }, 3500);
      clearInterval(myTimer);
      myTimer = setInterval(() => { const now = performance.now(); if (!device || !device.gatt.connected) return clearInterval(myTimer); if (now - myLastMove > 700 && now - myLastAsk > 2500) myAsk(); }, 500);
      setTimeout(() => { if (device === devR && device.gatt.connected) send(ganCmd(gen, 'battery')).catch(() => {}); }, 60000);
    } else if (kind === 'moyu') {
      const svc = await gatt.getPrimaryService(MY.SERVICE); log('service found');
      chrRead = await svc.getCharacteristic(MY.READ);
      chrWrite = await svc.getCharacteristic(MY.WRITE);
      log(`read chr [${props(chrRead)}] · write chr [${props(chrWrite)}]`);
      const cands = macSrc === 'guessed from name' ? MY.guesses(name) : [mac];
      myMac = cands[0]; codec = myCodec(myMac); prevCnt = -1; myNotes = 0; myTypes = {}; myGot = false; badCount = 0;
      chrRead.addEventListener('characteristicvaluechanged', ev => onMoyu(bytes(ev.target.value), name, myMac));
      await chrRead.startNotifications(); log('notifications on');
      await sleep(300);   // phones need a moment after enabling notifications before the cube hears requests
      const send = async r => { if (!(await gattWrite(chrWrite, new Uint8Array(codec.encode(r)), 'op ' + r[0]))) throw new Error('write failed'); };
      const hello = async () => { for (const op of [161, 163, 164]) { const r = new Array(20).fill(0); r[0] = op; await send(r).catch(() => {}); await sleep(60); } const g = new Array(20).fill(0); g[0] = 172; g[2] = 1; await send(g).catch(() => {}); };
      await hello();
      // No answer: the cube can't read requests made with the wrong address, so try the other likely addresses,
      // then as a last resort switch write mode and re-enable notifications.
      const devR = device;
      (async () => {
        for (let i = 1; i <= cands.length; i++) {
          await sleep(1000);
          if (device !== devR || !device.gatt.connected || myGot) return;
          if (i < cands.length) { myMac = cands[i]; codec = myCodec(myMac); log(`no answer: trying address ${myMac}`); await hello(); continue; }
          preferResponse = !preferResponse; log('no answer yet: re-enabling notifications, switching write mode, asking again');
          try { await chrRead.stopNotifications(); } catch (e) { log('stopNotifications: ' + (e && e.message)); }
          try { await chrRead.startNotifications(); log('notifications on again'); } catch (e) { log('startNotifications: ' + (e && e.message)); }
          await sleep(200); await hello();
        }
      })();
      // ask for the cube's own state now and then while it's still, so lost Bluetooth messages get corrected
      mySend = send; clearInterval(myTimer);
      myTimer = setInterval(() => { const now = performance.now(); if (!device || !device.gatt.connected) return clearInterval(myTimer); if (now - myLastMove > 700 && now - myLastAsk > 2500) myAsk(); }, 500);
      // The cube only answers requests encrypted with its own address. Silence after connecting means the
      // address is wrong (phones can't read it, so we may have guessed it from the name).
      const dev0 = device;
      setTimeout(() => { if (device === dev0 && device.gatt.connected && !myGot) { log(`silent: ${myNotes} notifications, none decoded`); emit('badMac', { name, mac: myMac, silent: true }); } }, 1000 * cands.length + 3000);
    } else {
      const svc = await gatt.getPrimaryService(QY.SERVICE);
      chrRead = chrWrite = await svc.getCharacteristic(QY.CHR);
      log(`chr [${props(chrRead)}]`);
      chrRead.addEventListener('characteristicvaluechanged', ev => onQiyi(bytes(ev.target.value), name, mac));
      await chrRead.startNotifications(); log('notifications on');
      await chrWrite.writeValue(new Uint8Array(qyEncrypt(qyHello(mac)))); log('hello sent');
    }
    emit('status', { state: 'connected', name, mac, kind });
    return { name, mac, kind };
  }
  let badCount = 0, myGot = false, myNotes = 0, myTypes = {}, myMac = '';
  function myAsk() { if (!mySend || !device || !device.gatt.connected) return; myLastAsk = performance.now(); if (kind === 'gan') { mySend(ganCmd(ganGen, 'facelets')).catch(() => {}); return; } const r = new Array(20).fill(0); r[0] = 163; mySend(r).catch(() => {}); }
  let ganGen = null, ganSerial = -1, ganInit = false, ganName = '', ganResync = false;
  // ---- stall watchdog: the i4 streams gyro ~10 times a second, so silence means its messages stopped
  let lastNote = 0, recentNotes = 0, stall = 0, reconnecting = false, wdTimer = 0, beatT = 0;
  function startWatchdog() {
    clearInterval(wdTimer); lastNote = performance.now(); stall = 0; beatT = performance.now(); recentNotes = 0;
    wdTimer = setInterval(async () => {
      if (!device || kind !== 'gan') return clearInterval(wdTimer);
      const now = performance.now();
      if (now - beatT > 15000) { log(`last 15s: ${recentNotes} messages`); recentNotes = 0; beatT = now; }
      if (reconnecting || !device.gatt.connected || (myTypes.gyro || 0) < 20) return;
      const gap = now - lastNote;
      if (gap < 1500) { stall = 0; return; }
      if (gap > 3000 && stall === 0) {
        stall = 1; log(`no messages for ${(gap / 1000).toFixed(1)}s: re-enabling notifications`);
        try { await chrRead.stopNotifications(); } catch (e) {}
        try { await chrRead.startNotifications(); } catch (e) { log('startNotifications: ' + (e && e.message)); }
        ganResync = true; myAsk();
      } else if (gap > 6000 && stall === 1) { stall = 2; ganReconnect(); }
      else if (gap > 20000 && stall === 2) { stall = 3; log('cube still silent after reconnecting'); emit('stalled'); }
    }, 1000);
  }
  async function ganReconnect() {
    reconnecting = true; log('still silent: reconnecting');
    try {
      try { device.gatt.disconnect(); } catch (e) {}
      await sleep(400);
      const gatt = await device.gatt.connect();
      const svc = await gatt.getPrimaryService(GAN.GEN[ganGen].SERVICE);
      chrRead = await svc.getCharacteristic(GAN.GEN[ganGen].STATE); chrWrite = await svc.getCharacteristic(GAN.GEN[ganGen].CMD);
      chrRead.addEventListener('characteristicvaluechanged', ev => onGan(bytes(ev.target.value), ganName, myMac));
      await chrRead.startNotifications(); await sleep(250);
      ganResync = true; reconnecting = false; lastNote = performance.now(); log('reconnected');
      myAsk(); setTimeout(myAsk, 600);
    } catch (e) {
      reconnecting = false; log('reconnect failed: ' + (e && e.message));
      if (!device.gatt.connected) emit('status', { state: 'disconnected', name: ganName });
    }
  }
  function onGan(raw, name, mac) {
    lastNote = performance.now(); recentNotes++;
    const dec = codec.decode(raw), ev = ganParse(ganGen, dec);
    myNotes++; myTypes[ev.type] = (myTypes[ev.type] || 0) + 1;
    if (myNotes <= 8 || (ev.type === 'unknown' && myTypes.unknown <= 6) || (ev.type === 'other' && myTypes.other <= 4)) log(`notify #${myNotes} len ${raw.length} → ${ev.type}${ev.code != null ? ' 0x' + ev.code.toString(16) : ''}${ev.move ? ' ' + ev.move : ''}${ev.serial != null ? ' #' + ev.serial : ''} (decoded ${hex(dec).slice(0, 24)})`);
    if (myNotes === 60 || myNotes % 500 === 0) log('notify counts ' + JSON.stringify(myTypes));
    if (ev.type === 'unknown') { if (!myGot && ++badCount >= 4) emit('badMac', { name, mac }); return; }
    if (ev.type === 'other') return;
    if (ev.type === 'facelets' && !ev.facelets) { log('facelets packet did not decode to a valid cube'); if (!myGot && ++badCount >= 4) emit('badMac', { name, mac }); return; }
    if (!myGot) { log(`first answer (${ev.type}) with address ${mac}`); emit('mac', mac); }
    badCount = 0; myGot = true; saveMac(name, mac);
    if (ev.type === 'battery') { if (ev.level >= 0 && ev.level <= 100) emit('battery', ev.level); return; }
    if (ev.type === 'gyro') { emit('gyro', ev.q); return; }
    if (ev.type === 'facelets') {
      if (!ganInit) { ganInit = true; ganSerial = ev.serial; emit('facelets', ev.facelets); }
      else if (ganResync) { ganResync = false; log(`back in sync after a gap (turn #${ev.serial})`); ganSerial = ev.serial; emit('report', ev.facelets); }
      else if (ev.serial === ganSerial) emit('report', ev.facelets);
      return;
    }
    const mask = ganGen === 'gen2' ? 0xff : 0xffff;
    if (ev.type === 'move') {
      myLastMove = performance.now();
      if (!ganInit) return;
      const diff = ganSerial < 0 ? 1 : (ev.serial - ganSerial) & mask;
      if (diff === 0) return;
      ganSerial = ev.serial; emit('moves', [ev.move]);
      if (diff > 1) { emit('lost', diff - 1); setTimeout(myAsk, 300); }
      return;
    }
    if (ev.type === 'moves2') {
      myLastMove = performance.now();
      if (!ganInit) return;
      const diff = (ev.serial - ganSerial) & mask; if (diff === 0) return;
      const ms = ev.moves.slice(0, Math.min(diff, 7)).reverse().filter(Boolean);
      ganSerial = ev.serial; if (ms.length) emit('moves', ms);
      if (diff > 7) { emit('lost', diff - 7); setTimeout(myAsk, 300); }
    }
  }
  function onMoyu(raw, name, mac) {
    const dec = codec.decode(raw), ev = myParse(dec);
    myNotes++; myTypes[ev.type] = (myTypes[ev.type] || 0) + 1;
    if (myNotes <= 6 || (ev.type === 'unknown' && myTypes.unknown <= 5)) log(`notify #${myNotes} len ${raw.length} raw ${hex(raw).slice(0, 40)} → ${ev.type} (decoded ${hex(dec).slice(0, 12)})`);
    if (myNotes === 50 || myNotes % 500 === 0) log('notify counts ' + JSON.stringify(myTypes));
    if (ev.type === 'unknown') { if (++badCount >= 3) emit('badMac', { name, mac }); return; }
    if (!myGot) { log(`first answer (${ev.type}) with address ${mac}, writes ${preferResponse ? 'with' : 'without'} response`); emit('mac', mac); }
    badCount = 0; myGot = true; saveMac(name, mac);
    if (ev.type === 'facelets') { if (prevCnt === -1) { prevCnt = ev.moveCnt; emit('facelets', ev.facelets); } else if (ev.moveCnt === prevCnt) emit('report', ev.facelets); }
    else if (ev.type === 'battery') emit('battery', ev.level);
    else if (ev.type === 'gyro') emit('gyro', ev.q);
    else if (ev.type === 'moves') {
      if (prevCnt === -1 || ev.moveCnt === prevCnt) return;
      const diff = (ev.moveCnt - prevCnt) & 0xff; prevCnt = ev.moveCnt; myLastMove = performance.now();
      // the packet only remembers the last 5 turns: if more were missed, use what we have and ask the cube for its state
      const ms = ev.moves.slice(0, Math.min(diff, 5)).reverse().filter(m => m != null);
      if (ms.length) emit('moves', ms);
      if (diff > 5 || ms.length < Math.min(diff, 5)) { emit('lost', diff); setTimeout(myAsk, 300); }
    }
  }
  let qyLastTs = -1;
  const be32 = (m, o) => ((m[o] << 24) | (m[o + 1] << 16) | (m[o + 2] << 8) | m[o + 3]) >>> 0;
  const qyMove = v => { const ax = [4, 1, 3, 0, 2, 5][(v - 1) >> 1]; return ax == null ? null : 'URFDLB'.charAt(ax) + (v & 1 ? "'" : ''); };
  function onQiyi(raw, name, mac) {
    const msg = qyDecrypt(raw);
    if (!msg) return;
    saveMac(name, mac);
    if (msg[0] === 0xcc && msg[1] === 0x10) {
      const dv = new DataView(Uint8Array.from(msg).buffer);
      const ax = dv.getInt16(6, false) / 1000, ay = dv.getInt16(8, false) / 1000, az = dv.getInt16(10, false) / 1000, aw = dv.getInt16(12, false) / 1000;
      emit('gyro', normQ({ x: ax, y: -az, z: ay, w: aw }));
      return;
    }
    if (msg[0] !== 0xfe) return;
    const op = msg[2];
    if (op !== 2 && op !== 3) return;
    chrWrite.writeValue(new Uint8Array(qyEncrypt(msg.slice(2, 7)))).catch(() => {});
    if (msg[35] != null) emit('battery', msg[35]);
    const ts = be32(msg, 3);
    if (op === 2) { qyLastTs = ts; emit('facelets', qyParseFacelet(msg.slice(7, 34))); return; }
    // newest move at byte 34, earlier ones in a history list (to recover any we missed)
    const todo = [[msg[34], ts]];
    while (todo.length < 10 && qyLastTs >= 0) {
      const off = 91 - 5 * todo.length; if (off + 4 >= msg.length) break;
      const hts = be32(msg, off); if (hts <= qyLastTs) break;
      todo.push([msg[off + 4], hts]);
    }
    qyLastTs = ts;
    const moves = todo.reverse().map(([v]) => qyMove(v)).filter(Boolean);
    if (moves.length) emit('moves', moves);
    emit('report', qyParseFacelet(msg.slice(7, 34))); // the cube's own state after these turns
  }
  async function disconnect() { clearInterval(myTimer); clearInterval(wdTimer); reconnecting = false; mySend = null; try { device && device.gatt.connected && device.gatt.disconnect(); } catch (e) {} device = null; }
  const on = (ev, fn) => { handlers[ev] = fn; };
  const forgetMac = n => { try { localStorage.removeItem(macKey(n)); } catch (e) {} };

  return { connect, disconnect, on, supported, forgetMac, MAC_RE, log, getLog: () => LOG.slice(),
    _test: { ganParse, ganCmd, ganFacelets, ganWord, GAN, myCodec, myParse, myParseFacelet, qyEncrypt, qyDecrypt, qyParse, qyParseFacelet, crc16modbus, MY, QY } };
})();
if (typeof module !== 'undefined') module.exports = SmartCube;
