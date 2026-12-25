import { Blueprint } from "#/forge/index.ts";
import type { Draft } from "#/forge/index.ts";
import { expressLead } from "./gear/railway/express.ts";

const draft: Draft = (k) => {
  const b = new Blueprint("kanjo-shot", k);
  b.wear = 0.18;
  return b.put("root", expressLead(k));
};

export default draft;
