export class Presses {
  readonly down = new Set<number>();

  read(): { pad: Gamepad; fresh: ReadonlySet<number> } | undefined {
    const pad = navigator.getGamepads().find((each) => each?.connected);
    if (!pad) return undefined;
    const fresh = new Set<number>();
    pad.buttons.forEach((button, at) => {
      if (button.pressed && !this.down.has(at)) fresh.add(at);
      if (button.pressed) this.down.add(at);
      else this.down.delete(at);
    });
    return { pad, fresh };
  }
}
