import { Blueprint } from "#/forge/index.ts";
import type { Draft } from "#/forge/index.ts";
import { expressCoach } from "./gear/railway/express.ts";

const draft: Draft = (k) => {
  const b = new Blueprint("kanjo-coach", k);
  b.wear = 0.18;
  return b.put("root", expressCoach(k));
};

export default draft;
