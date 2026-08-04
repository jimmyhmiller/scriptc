import { visit } from "./a.ts";

export const dispatch: Record<string, (value: string) => string> = {
  x: visit,
};
