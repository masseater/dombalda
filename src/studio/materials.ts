import { JARS } from "./shelf.ts";

interface Material {
  title: string;
  by: string;
  terms: string;
  page: string;
}

export const MATERIALS: Readonly<Record<string, readonly Material[]>> = {
  街の音: Object.values(JARS),
};
