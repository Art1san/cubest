// Simulated QiYi Bluetooth notifications for move and gyro integration tests.
module.exports = function installCube() {
  try { localStorage.setItem('cfop-mac-XMD-TornadoV4-i-1092', 'CC:A3:00:00:10:92'); } catch (e) {}
  let handler = null, ts = 1000; const hist = [];
  const fb = f => { const nib = [...f].map(c => 'LRDUFB'.indexOf(c)), o = []; for (let i = 0; i < 27; i++) o.push(nib[2 * i] | (nib[2 * i + 1] << 4)); return o; };
  const be = n => [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255];
  const code = m => { const ax = 'URFDLB'.indexOf(m[0]); const k = [4, 1, 3, 0, 2, 5].indexOf(ax); return k * 2 + 1 + (m.endsWith("'") ? 0 : 1); };
  const fire = c => { const enc = SmartCube._test.qyEncrypt(c); handler({ target: { value: new DataView(new Uint8Array(enc).buffer) } }); };
  window.__hello = () => fire([0x02, ...be(ts), ...fb('UUUUUUUUURRRRRRRRRFFFFFFFFFDDDDDDDDDLLLLLLLLLBBBBBBBBB'), 0, 100, ...Array(55).fill(0)]);
  window.__turn = m => { ts += 50; hist.unshift([code(m), ts]);
    const c = Array(89).fill(0); c[0] = 0x03; be(ts).forEach((x, i) => c[1 + i] = x); c[32] = hist[0][0]; c[33] = 100;
    for (let k = 1; k < 10 && k < hist.length; k++) { const off = 91 - 5 * k - 2; be(hist[k][1]).forEach((x, i) => c[off + i] = x); c[off + 4] = hist[k][0]; }
    fire(c); };
  window.__gyro = q => { const T = SmartCube._test, c = Array(14).fill(0); c[0] = 0xCC; c[1] = 0x10; const i16 = v => { v = Math.round(v * 1000) & 0xffff; return [v >> 8, v & 255]; };
    [q.x, q.y, q.z, q.w].forEach((v, k) => { const b = i16(v); c[6 + 2 * k] = b[0]; c[7 + 2 * k] = b[1]; });
    const crc = T.crc16modbus(c); c.push(crc & 0xff, crc >> 8);
    const enc = [...new aesjs.ModeOfOperation.ecb(Uint8Array.from(T.QY.KEY)).encrypt(Uint8Array.from(c))];
    handler({ target: { value: new DataView(new Uint8Array(enc).buffer) } }); };
  const chr = { addEventListener: (_, f) => { handler = f; }, startNotifications: async () => {}, writeValue: async () => {} };
  const dev = { name: 'XMD-TornadoV4-i-1092', addEventListener() {}, gatt: { connected: true, disconnect() {}, connect: async () => ({ getPrimaryService: async () => ({ getCharacteristic: async () => chr }) }) } };
  Object.defineProperty(navigator, 'bluetooth', { value: { requestDevice: async () => dev } });
};
