interface Box {
  value: number;
}

let box: Box = { value: 1 };
box ||= { value: 2 };
box &&= { value: 3 };

// A NON-variable target keeps its own fence: an accessor would make the
// always-write observable, so the property forms stay out.
const holder: { slot: string } = { slot: "a" };
holder.slot ||= "b";
holder.slot &&= "c";

const arr: string[] = ["a"];
arr[0] ||= "b";
