import { make } from "#/paper/index.ts";
import { copier, vend } from "./sheet.ts";

export class Closed {
  readonly root = make("div", "room closed");

  constructor(text: string, press: { name: string; go: () => void } | undefined) {
    this.root.append(
      make(
        "section",
        "notice",
        make("p", "", text),
        make(
          "div",
          "rack foot",
          ...(press ? [vend("vend-go", press.name, press.go)] : []),
          copier("", location.href),
        ),
      ),
    );
  }
}
