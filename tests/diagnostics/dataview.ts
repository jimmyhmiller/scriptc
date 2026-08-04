// The DataView fences: `.buffer` escaping the one composed position that
// consumes it, the bigint getters outside Number(...), and a constructor
// over something that isn't a typed array's `.buffer`.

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
