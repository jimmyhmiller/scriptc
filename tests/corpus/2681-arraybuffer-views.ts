// A free-standing ArrayBuffer VALUE and the views over it. ArrayBuffer maps
// to the SAME u8 bytes value its views are, so a buffer and its DataView /
// Uint8Array views are one runtime object and aliasing falls out — which is
// exactly JS's semantics. What stays fenced: the resizable form (needs a
// buffer object distinct from its storage) and element-REINTERPRETING views
// (Uint32Array over a u8 buffer reads the same bytes as a wider element).

const HEX = "0123456789abcdef";
function hex(u: Uint8Array): string {
  let out = "";
  for (let i = 0; i < u.length; i++) {
    const b = u[i]!;
    out += HEX[b >> 4]! + HEX[b & 15]!;
  }
  return out;
}

// The f64-bit-pattern shape (the LLVM emitter's own f64Lit): a buffer, a
// DataView write, and a Uint8Array read of the SAME bytes.
function f64Bits(n: number): string {
  const buf = new ArrayBuffer(8);
  new DataView(buf).setFloat64(0, n);
  return hex(new Uint8Array(buf));
}
console.log(f64Bits(1.5), f64Bits(-0), f64Bits(0.1));
console.log(f64Bits(Infinity), f64Bits(-Infinity), f64Bits(5e-324));

// Aliasing is observable in BOTH directions through two views.
const b = new ArrayBuffer(4);
const u = new Uint8Array(b);
const dv = new DataView(b);
u[0] = 0xde;
u[1] = 0xad;
dv.setUint8(2, 0xbe);
dv.setUint8(3, 0xef);
console.log(hex(u), dv.getUint8(0), dv.getUint8(3), u.length, b.byteLength);

// Round-trips through the view surface.
const q = new ArrayBuffer(8);
const d = new DataView(q);
d.setFloat64(0, 0.1);
console.log("f64", d.getFloat64(0));
d.setInt32(0, -12345);
console.log("i32", d.getInt32(0));
d.setUint16(4, 65535);
console.log("u16", d.getUint16(4));

// Zero-length and byteOffset/byteLength forms.
const empty = new ArrayBuffer(0);
console.log("empty", empty.byteLength, new Uint8Array(empty).length);
const big = new ArrayBuffer(8);
new Uint8Array(big)[5] = 7;
console.log("offset", new DataView(big, 4).getUint8(1), new DataView(big, 4, 2).byteLength);

// A non-literal length (the buffer is a value, so the length need not fold).
const n = 3 + 1;
const sized = new ArrayBuffer(n);
console.log("sized", sized.byteLength, new Uint8Array(sized).length);

// Buffer.from(arrayBuffer) SHARES the buffer's memory — a write through
// one view is visible through the Buffer, and vice versa. (Contrast
// Buffer.from(uint8Array), which copies; both are bytes<u8> here, so the
// two spellings must not collapse onto one lowering.)
const shared = new ArrayBuffer(4);
const asBytes = new Uint8Array(shared);
const asBuffer = Buffer.from(shared);
asBytes[0] = 9;
asBuffer[1] = 8;
console.log("share", asBuffer[0], asBytes[1], asBuffer.length);

// The copying spelling stays a copy: writing through the source must NOT
// show up in the result.
const srcBytes = new Uint8Array([1, 2, 3]);
const copied = Buffer.from(srcBytes);
srcBytes[0] = 42;
console.log("copy", copied[0], srcBytes[0]);

// `.buffer` on a RECORD field is an ordinary ArrayBuffer value, not the
// view-peeling spelling — the name alone must not decide.
const holder: { buffer: ArrayBuffer } = { buffer: new ArrayBuffer(2) };
const fromField = new Uint8Array(holder.buffer);
fromField[0] = 5;
console.log("field", holder.buffer.byteLength, fromField[0], new Uint8Array(holder.buffer)[0]);

// The length gate is ToIndex, and the RangeError it raises is the
// ARRAYBUFFER one — "Invalid array buffer length", naming no value — where
// the typed-array spelling over the SAME storage names the length it was
// given. A program printing error.message reads both back byte for byte.
function abLen(n: number): string {
  try {
    return `ok ${new ArrayBuffer(n).byteLength}`;
  } catch (e) {
    return `${(e as Error).name}: ${(e as Error).message}`;
  }
}
function u8Len(n: number): string {
  try {
    return `ok ${new Uint8Array(n).length}`;
  } catch (e) {
    return `${(e as Error).name}: ${(e as Error).message}`;
  }
}
const lengths = [-1, -0.5, 3.5, NaN, 2 ** 53, 1e30];
for (const n of lengths) console.log("ab", n, abLen(n));
for (const n of lengths) console.log("u8", n, u8Len(n));
// A caught buffer-length RangeError is an ordinary catchable error object.
try {
  new ArrayBuffer(-2);
} catch (e) {
  console.log(e instanceof RangeError, String(e), (e as Error).message.length);
}
