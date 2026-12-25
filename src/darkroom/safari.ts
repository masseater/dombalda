import { execFile, spawn } from "node:child_process";
import { setTimeout as rest } from "node:timers/promises";
import { promisify } from "node:util";
import type { Look, Visitor } from "./visitor.ts";

const call = promisify(execFile);
const DRIVER = "http://127.0.0.1:4723/";
const HANDLE = "element-6066-11e4-a52e-4f735466cecf";
const TOOLBAR = 90;
const WARM_UP = 45_000;
const BREATH = 20_000;
const PATIENCE = 8;
const KEYS: Record<string, string> = {
  Enter: "\uE007",
  Escape: "\uE00C",
  Space: " ",
  Tab: "\uE004",
};

interface Phone {
  udid: string;
  name: string;
}

async function send<T>(method: "GET" | "POST" | "DELETE", path: string, body?: object): Promise<T> {
  const answer = await fetch(DRIVER + path, {
    method,
    ...(body && { body: JSON.stringify(body) }),
  });
  const { value } = (await answer.json()) as { value: T };
  if (!answer.ok) throw new Error(JSON.stringify(value));
  return value;
}

async function answered(): Promise<void> {
  for (let tries = 0; tries < 60; tries++) {
    const status = await fetch(DRIVER + "status").catch(() => undefined);
    if (status?.ok) return;
    await rest(500);
  }
  throw new Error("safaridriver が答えない");
}

async function wake(): Promise<Phone> {
  const { stdout } = await call("xcrun", ["simctl", "list", "devices", "available", "--json"]);
  const { devices } = JSON.parse(stdout) as { devices: Record<string, Phone[]> };
  const phone = Object.values(devices)
    .flat()
    .findLast(({ name }) => /^iPhone \d+$/.test(name));
  if (!phone) throw new Error("使える iPhone のシミュレーターがない");
  await call("xcrun", ["simctl", "bootstatus", phone.udid, "-b"]);
  for (const key of ["RemoteAutomationEnabled", "RemoteInspectorEnabled"])
    await call("xcrun", [
      "simctl",
      "spawn",
      phone.udid,
      "defaults",
      "write",
      "com.apple.webinspectord",
      key,
      "-bool",
      "true",
    ]);
  await call("xcrun", ["simctl", "launch", phone.udid, "com.apple.mobilesafari"]);
  await rest(WARM_UP);
  return phone;
}

async function admitted(phone: Phone | undefined): Promise<string> {
  for (let tries = 1; ; tries++) {
    const opened = send<{ sessionId: string }>("POST", "session", wanted(phone));
    const session = await opened.catch((cause: unknown) => {
      if (tries === PATIENCE) throw cause;
      console.log("Safari につなぎ直す", tries);
    });
    if (session) return session.sessionId;
    await rest(BREATH);
  }
}

function wanted(phone: Phone | undefined): object {
  const only = phone && {
    platformName: "iOS",
    "safari:useSimulator": true,
    "safari:deviceUDID": phone.udid,
  };
  return { capabilities: { alwaysMatch: { browserName: "Safari", ...only } } };
}

export async function safariVisitor(look: Look, onPhone: boolean): Promise<Visitor> {
  const phone = onPhone ? await wake() : undefined;
  const driver = spawn("safaridriver", ["-p", new URL(DRIVER).port], { stdio: "ignore" });
  process.once("exit", () => driver.kill());
  await answered();
  const sessionId = await admitted(phone);
  const at = `session/${sessionId}/`;
  console.log(phone?.name ?? "Safari");
  if (!phone)
    await send("POST", at + "window/rect", { width: look.width, height: look.height + TOOLBAR });

  const point = async (...actions: object[]) => {
    const parameters = { pointerType: phone ? "touch" : "mouse" };
    await send("POST", at + "actions", {
      actions: [{ type: "pointer", id: "finger", parameters, actions }],
    });
  };
  const strike = async (name: string, ...types: ("keyDown" | "keyUp")[]) => {
    const actions = types.map((type) => ({ type, value: KEYS[name] ?? name }));
    await send("POST", at + "actions", { actions: [{ type: "key", id: "keys", actions }] });
  };
  const hit = async (using: "css selector" | "xpath", value: string) => {
    const found = await send<Record<string, string>>("POST", at + "element", { using, value });
    await send("POST", `${at}element/${found[HANDLE] ?? ""}/click`, {});
  };
  const slide = (x: number, y: number) => ({ type: "pointerMove", duration: 30, x, y });
  const press = { type: "pointerDown", button: 0 };
  const release = { type: "pointerUp", button: 0 };

  return {
    wait: async (span) => {
      await rest(span);
    },
    open: async (url) => {
      await send("POST", at + "url", { url });
    },
    shot: async (path) => {
      if (phone) await call("xcrun", ["simctl", "io", phone.udid, "screenshot", path]);
      else await call("screencapture", ["-x", path]);
    },
    text: async (words) => {
      await hit("xpath", `//*[normalize-space(text())=${JSON.stringify(words)}]`);
    },
    click: async (selector) => {
      await hit("css selector", selector);
    },
    tap: async (x, y) => {
      await point(slide(x, y), press, { type: "pause", duration: 40 }, release);
    },
    move: async (x, y) => {
      await point(slide(x, y));
    },
    press: async () => {
      await point(press);
    },
    release: async () => {
      await point(release);
    },
    finger: async (_id, spot) => {
      await (spot ? point(slide(...spot), press) : point(release));
    },
    key: async (name) => {
      await strike(name, "keyDown", "keyUp");
    },
    down: async (name) => {
      await strike(name, "keyDown");
    },
    up: async (name) => {
      await strike(name, "keyUp");
    },
    read: async (code) =>
      await send("POST", at + "execute/sync", { script: `return (${code})`, args: [] }),
    close: async () => {
      await send("DELETE", at.slice(0, -1));
      driver.kill();
    },
  };
}
