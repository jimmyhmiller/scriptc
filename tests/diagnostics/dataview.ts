// @dynamic
// The DataView fences: `.buffer` escaping the one composed position that
// consumes it, the bigint getters outside Number(...), and a constructor
// over something that isn't a typed array's `.buffer`. (--dynamic so the
// ArrayBuffer island-INGRESS fence at the bottom is reachable; none of the
// rest reads the flag.)

const buf = new Uint8Array(8);
const view = new DataView(buf.buffer);

// '.buffer' only compiles inside new DataView(x.buffer, ...).
const escaped = buf.buffer;

// bigint values have no representation — only Number(view.getBigUint64(...)).
const big = view.getBigUint64(0);

// A plain ArrayBuffer VALUE and views over it DO compile (buffer and views
// share one u8 bytes representation, so aliasing falls out) — what stays
// fenced is the RESIZABLE buffer, which needs a buffer object distinct from
// its storage in order to grow...
const grow = new ArrayBuffer(8, { maxByteLength: 16 });

// ...and an element-REINTERPRETING view, which reads the same bytes as a
// wider element kind.
const wide = new Uint32Array(new ArrayBuffer(8) as ArrayBuffer);

// ...and the crossing into the checked-dynamic world, where the ONE runtime
// object a buffer and its views share stops being enough: a dyn value has
// no way to answer String(x) with "[object ArrayBuffer]" or `x instanceof
// Uint8Array` with false.
const dynamic: unknown = new ArrayBuffer(2);

// ...and an 'ArrayBuffer'-armed UNION source, where which arm arrived is not
// observable but decides between ALIASING the storage and copying it.
function ambiguousView(src: ArrayBuffer | Uint8Array): Uint8Array {
  return new Uint8Array(src);
}
console.log(ambiguousView(new Uint8Array(2)).length);

// ...and a transfer list that can carry a buffer: transferring DETACHES the
// source, which again needs a buffer object distinct from its storage.
const detached = structuredClone(new ArrayBuffer(8), { transfer: [new ArrayBuffer(8)] });

// ...and the INGRESS twin of the dyn crossing: a buffer marshaled INTO the
// island can only arrive as an engine Uint8Array, so `x instanceof
// ArrayBuffer` would answer false there and String(x) would print the bytes.
const sink: any = {};
sink.take(new ArrayBuffer(4));
