// A distributed intersection where NO arm matches the filter: `Shape & {
// kind: "nope" }` is `({circle} & F) | ({square} & F)` with both parts
// intersected down to nothing. tsc keeps them as empty INTERSECTION parts
// (the Never flag is not set) and prints the whole thing as "never".
//
// Every part is uninhabited, so the union skips every part and has no arm
// left to build (see isUninhabitedUnionPart / tests/corpus/
// 2689-never-union-parts.ts, which covers the case where SOME arm
// survives). That has to come back as an ordinary component refusal —
// falling through to the multi-arm builder mints a one-armless union def
// and the IR validator turns a type the checker itself calls never into
// SC9001 "union u0: fewer than 2 arms".
type Shape = { kind: "circle"; r: number } | { kind: "square"; side: number };

type None = Shape & { kind: "nope" };

const empty: None[] = [];
console.log(empty);
