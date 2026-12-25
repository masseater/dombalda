import { make } from "#/paper/index.ts";
import type { Form } from "./form.ts";
import { first, sheet, twice, vend } from "./sheet.ts";

interface Clerk {
  resume: () => void;
  invite: (() => void) | undefined;
  leave: { warning: string; press: () => void } | undefined;
}

export class Rest {
  readonly root: HTMLElement;

  constructor(title: string, form: Form, clerk: Clerk, credits: readonly string[] = []) {
    const resume = vend("vend-go", clerk.leave ? "続ける" : "閉じる", clerk.resume, "back");
    const foot = make("div", "rack foot", first(resume));
    if (clerk.invite) foot.append(vend("", "友だちを呼ぶ", clerk.invite));
    if (clerk.leave) {
      const leave = vend("vend-leave", "店を出る", () => {}, "back");
      twice(leave, clerk.leave.warning, clerk.leave.press);
      foot.append(leave);
    }
    const thanks = credits.map((credit) => make("li", "", credit));
    this.root = sheet(
      "survey",
      make("h2", "", title),
      form.root,
      ...(thanks.length > 0 ? [make("ul", "survey-credits", ...thanks)] : []),
      foot,
    );
  }
}
