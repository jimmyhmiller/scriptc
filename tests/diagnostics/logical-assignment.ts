interface Box {
  value: number;
}

let box: Box = { value: 1 };
box ||= { value: 2 };
box &&= { value: 3 };
