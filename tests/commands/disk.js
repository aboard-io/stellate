// FACES DISK 1 (docs/STELLATE88.md 43.32): eight pixel faces for WORDS beside TYPE CARTRIDGE 1's, drawn by the chip
// (the real one, its WebAssembly in node); the disk in or out of its drive on SETUP of both screens; out, its faces
// are SANS and the song says so, whatever the cartridge does.
'use strict';
const fs = require('fs'), path = require('path');
module.exports = (H, assert) => {
  const { M, V } = H, C = window.S88C;
  const T = {};
  const UI = path.join(__dirname, '..', '..', 'ui');
  T['disk: BLOCKS and PAINT\'s TEXT offer the faces that are in: the disk\'s eight while it is in the drive, whatever the cartridge does'] = async () => {
    const vid = V.vid, TX = window.S88App.paint.text, faces = () => C.describe('vid.boxFont', { n: 0 }).opts.map(o => typeof o === 'string' ? o : o.label);
    const d0 = vid.diskIn(), c0 = vid.cartIn(), disk = vid.FONTS.slice(vid.DISK.first), cart = vid.FONTS.slice(vid.CART.first, vid.DISK.first), rom = vid.FONTS.slice(0, vid.CART.first);
    try {
      vid.setDisk(true); vid.setCart(true);
      assert.deepStrictEqual(faces(), vid.FONTS, 'both in: all twenty'); assert.deepStrictEqual(TX.faces(), vid.FONTS);
      vid.setDisk(false); assert.deepStrictEqual(faces(), rom.concat(cart), 'the disk out: its eight gone'); assert.deepStrictEqual(TX.faces(), rom.concat(cart));
      vid.setCart(false); vid.setDisk(true); assert.deepStrictEqual(faces(), rom.concat(disk), 'the cartridge out, the disk in'); assert.deepStrictEqual(TX.faces(), rom.concat(disk));
      assert.strictEqual(TX.font(rom.length), vid.DISK.first, 'the disk\'s first face set in its own font of the chip');
    } finally { vid.setDisk(d0); vid.setCart(c0); }
  };
  return T;
};
