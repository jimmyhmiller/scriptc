// Forcing lib.esnext.disposable makes these names RESOLVE, so each one has
// to meet a real scriptc fence rather than a raw "cannot find name" type
// error — and `using` declarations reach their own SC1090 instead of
// failing on a missing Symbol.dispose. Pinning that here is what keeps the
// added lib from quietly widening the accepted surface.

const stack = new DisposableStack();
const asyncStack = new AsyncDisposableStack();
const suppressed = new SuppressedError(new Error("a"), new Error("b"));
const disposeKey = Symbol.dispose;
const asyncDisposeKey = Symbol.asyncDispose;

const resource: Disposable = {
  [Symbol.dispose]() {
    console.log("disposed");
  },
};

using held = resource;

function inBody(): void {
  using inner = resource;
  console.log(inner);
}
