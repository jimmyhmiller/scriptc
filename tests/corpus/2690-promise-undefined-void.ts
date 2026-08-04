// `Promise<void | undefined>` is `Promise<void>`. tsc produces that exact
// spelling from a rejection swallow — `p.catch(() => undefined)` over a
// Promise<void> — so this is the idiom the collapse unblocks, not a
// hypothetical one.

async function boom(): Promise<void> {
  throw new Error("nope");
}

async function fine(): Promise<void> {
  console.log("ran");
}

async function main(): Promise<void> {
  // The swallow: rejection is absorbed and execution continues.
  await boom().catch(() => undefined);
  console.log("after swallow");

  // The hint's spelling — an explicitly `undefined`-returning handler.
  await boom().catch((): undefined => undefined);
  console.log("after typed swallow");

  // A resolving promise takes the same path and skips the handler.
  await fine().catch(() => undefined);

  // The declared union spelling, written out.
  const declared: Promise<void | undefined> = fine();
  await declared;
  console.log("after declared");

  // NOTE the boundary: this collapse is about the PROMISE type, so the
  // awaited call compiles in statement position as above. BINDING the
  // result (`const v = await boom().catch(() => undefined)`) is a
  // different mapping — the value's own `void | undefined` type — and
  // still fences with SC2001. Widening that is not this change.
}

void main();

// The BLOCK-bodied spellings take a different lowering path than the bare
// expression above: an explicit `return undefined`, a bare `return`, and
// falling off the end must all behave the same.
async function blockForms(): Promise<void> {
  await boom().catch(() => {
    return undefined;
  });
  console.log("block return undefined");

  await boom().catch(() => {
    return;
  });
  console.log("block bare return");

  await boom().catch(() => {
    console.log("handled");
  });
  console.log("block fallthrough");
}

void blockForms();

// A CONCISE body that only ENDS in undefined still runs for its effects.
// These are the shapes a bare `kind === "unitLit"` test misses: the value
// discarded is the same, but dropping the whole expression would lose the
// work. The handler body lowers in statement position, so each effect
// lands and the undefined result goes nowhere.
let swallowed = 0;

async function effectfulSwallows(): Promise<void> {
  // The comma expression: `console.log` runs, `undefined` is discarded.
  await boom().catch(() => (console.log("comma handled"), undefined));
  console.log("after comma");

  // A mutation in the same shape — the write is observable afterwards.
  await boom().catch(() => (swallowed = swallowed + 1, undefined));
  await boom().catch(() => (swallowed = swallowed + 1, undefined));
  console.log("swallowed", swallowed);

  // Nested/associated commas flatten left, so every effect runs in order.
  await boom().catch(() => (console.log("one"), console.log("two"), undefined));
  console.log("after chain");

  // `void e` over an effectful operand: the operand runs, the undefined
  // it produces is discarded — the same discard, spelled differently.
  await boom().catch(() => void console.log("void operand"));
  console.log("after void operand");

  // A parenthesized bare undefined is still the pure swallow: no effect.
  await boom().catch(() => (undefined));
  console.log("after parenthesized");

  // A void-returning CALL was already fine (its value is a real void
  // expression, not a unit literal) and must stay so.
  await boom().catch(() => console.log("call handled"));
  console.log("after call");

  // BOUNDARY: a conditional yielding undefined on both arms is NOT a
  // statement shape — it stays a value the lowering has no home for, and
  // fences (SC1090) rather than compiling. Left as a comment on purpose:
  //   await boom().catch(() => (swallowed > 0 ? undefined : undefined));
}

void effectfulSwallows();
