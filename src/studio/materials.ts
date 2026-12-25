import { CLERK } from "./lines.ts";
import { CASES, JARS } from "./shelf.ts";

interface Material {
  title: string;
  by: string;
  terms: string;
  page: string;
}

export const MATERIALS: Readonly<Record<string, readonly Material[]>> = {
  楽器: Object.values(CASES),
  物音: Object.values(JARS),
  店員の声: [CLERK],
};
export const OWED: readonly string[] = [CLERK.title];
