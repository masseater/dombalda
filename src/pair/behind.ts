import { spawn } from "node:child_process";
import { existsSync, mkdtempSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { inflated } from "#/wire/index.ts";
import { codeOf } from "#/friends/index.ts";
import { late } from "./late.ts";
import { relay } from "./relay.ts";
import { record } from "./wiring.ts";
import { serve } from "#/darkroom/index.ts";

export async function behind(LONG: number): Promise<void> {
  const require = createRequire(import.meta.url);
  const { wsServer } = require("playwright-core/lib/utilsBundle");
  const MAC = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
  const mac = existsSync(MAC);
  const APP = mac ? MAC : "/opt/pw-browsers/chromium";
  const EXTRA = mac
    ? []
    : [
        "--headless=new",
        "--no-sandbox",
        "--use-webgpu-adapter=swiftshader",
        "--use-angle=swiftshader",
        "--enable-features=Vulkan",
        "--use-vulkan=swiftshader",
        "--disable-vulkan-surface",
      ];

  const server = new wsServer({ port: 0, host: "127.0.0.1" });
  await new Promise((r) => server.on("listening", r));
  const connect = relay();
  server.on("connection", (ws: any) =>
    connect({
      send: (t: string) => ws.send(t),
      onMessage: (f: any) => ws.on("message", (d: any) => f(d.toString())),
      onClose: (f: any) => ws.on("close", f),
    } as any),
  );
  process.env["VITE_RELAYS"] = "ws://127.0.0.1:" + server.address().port;
  const { url } = await serve();

  async function browser(x: number) {
    const dir = mkdtempSync(join(tmpdir(), "behind-"));
    const child = spawn(
      APP,
      [
        ...EXTRA,
        "--remote-debugging-port=0",
        "--user-data-dir=" + dir,
        "--no-first-run",
        "--no-default-browser-check",
        "--window-size=640,480",
        `--window-position=${x},40`,
        "--enable-unsafe-webgpu",
        "--ignore-gpu-blocklist",
        "--disable-features=WebRtcHideLocalIpsWithMdns",
        "about:blank",
      ],
      { stdio: ["ignore", "ignore", "pipe"] },
    );
    const ws: string = await new Promise((resolve) => {
      let t = "";
      child.stderr.on("data", (d) => {
        t += d;
        const m = /ws:\/\/\S+/.exec(t);
        if (m) resolve(m[0]);
      });
    });
    const socket = new WebSocket(ws);
    await new Promise((r) => socket.addEventListener("open", r));
    let id = 0;
    const waits = new Map<number, (v: any) => void>();
    socket.addEventListener("message", ({ data }) => {
      const m = JSON.parse(data as string);
      if (m.id) waits.get(m.id)?.(m.result ?? m.error);
    });
    const send = (method: string, params = {}, sessionId?: string) =>
      new Promise<any>((r) => {
        id++;
        waits.set(id, r);
        socket.send(JSON.stringify({ id, method, params, sessionId }));
      });
    return { send, kill: () => child.kill() };
  }

  const rest = (ms: number) => new Promise((r) => setTimeout(r, ms));
  const t0 = Date.now();
  const log = (...w: any[]) => console.log(((Date.now() - t0) / 1000).toFixed(1), ...w);

  type Chrome = Awaited<ReturnType<typeof browser>>;

  async function tab({ send }: Chrome, hash: string, kept?: string) {
    const { targetId } = await send("Target.createTarget", { url: "about:blank" });
    const { sessionId } = await send("Target.attachToTarget", { targetId, flatten: true });
    await send("Page.enable", {}, sessionId);
    const plant = (source: string) =>
      send("Page.addScriptToEvaluateOnNewDocument", { source }, sessionId);
    await plant("(" + record.toString() + ")()");
    await plant(
      'if (location.host) { localStorage.setItem("dombalda.taste", \'{"grade":"light"}\');' +
        (kept
          ? 'if (!sessionStorage.getItem("dombalda.token")) { sessionStorage.setItem("dombalda.token", "host"); sessionStorage.setItem("dombalda.kept", ' +
            JSON.stringify(kept) +
            "); }"
          : "") +
        "}",
    );
    await plant(
      'window.beats = []; let shown = 0; const draw = () => { shown++; requestAnimationFrame(draw); }; requestAnimationFrame(draw); setInterval(() => beats.push([performance.now(), shown]), 100); window.seenHidden = []; document.addEventListener("visibilitychange", () => seenHidden.push([performance.now(), document.visibilityState]));',
    );
    await send("Page.navigate", { url: url + hash }, sessionId);
    const ask = async (expression: string) =>
      (
        await send(
          "Runtime.evaluate",
          { expression, awaitPromise: true, returnByValue: true },
          sessionId,
        )
      ).result?.value;
    const until = async (expression: string, secs: number) => {
      const end = Date.now() + secs * 1000;
      while (Date.now() < end) {
        if (await ask(expression)) return;
        await rest(100);
      }
      throw new Error("待ちきれない " + expression);
    };
    const tick = async () => {
      const text = await ask('sessionStorage.getItem("dombalda.kept")');
      if (!text) return { tick: 0, host: -1, linked: "" };
      const opened = await inflated(
        Uint8Array.from(Buffer.from(JSON.parse(text).save as string, "base64")),
      );
      const { host, chairs, world } = JSON.parse(opened);
      return {
        tick: world?.tick ?? 0,
        host,
        linked: chairs
          .filter(({ card }: any) => card.human && card.linked)
          .map(({ card }: any) => card.id)
          .join(),
      };
    };
    const shot = async (path: string) => {
      const { data } = await send("Page.captureScreenshot", {}, sessionId);
      if (data) writeFileSync(path, Buffer.from(data, "base64"));
    };
    return { ask, until, tick, shot, front: () => send("Target.activateTarget", { targetId }) };
  }

  type Tab = Awaited<ReturnType<typeof tab>>;

  const gaps = (list: number[]) => {
    const g = list
      .slice(1)
      .map((v, i) => v - list[i]!)
      .sort((a, b) => a - b);
    return `中央 ${g[g.length >> 1]?.toFixed(0)} 99% ${g[Math.floor(g.length * 0.99)]?.toFixed(0)} 最大 ${g.at(-1)?.toFixed(0)} 個数 ${g.length}`;
  };

  async function cover({ send }: Chrome) {
    const { targetId } = await send("Target.createTarget", { url: "about:blank" });
    await send("Target.activateTarget", { targetId });
    await rest(1500);
  }

  async function sample(what: string, secs: number, host: Tab, friend: Tab) {
    const [a, b] = [await friend.ask("performance.now()"), await host.ask("performance.now()")];
    const from = await host.tick();
    const began = Date.now();
    await rest(secs * 1000);
    const to = await host.tick();
    const passed = (Date.now() - began) / 1000;
    log(
      what,
      "主",
      await host.ask("document.visibilityState"),
      "友だち",
      await friend.ask("document.visibilityState"),
      "試合の進み毎秒",
      ((to.tick - from.tick) / passed).toFixed(1),
      "主の席",
      to.host,
      "つながる席",
      to.linked,
    );
    log("  友だちに届く間隔", gaps(await friend.ask(`wiring.arrivals.filter((at) => at > ${a})`)));
    log("  主に届く間隔", gaps(await host.ask(`wiring.arrivals.filter((at) => at > ${b})`)));
    for (const [name, each, since] of [
      ["主", host, b],
      ["友だち", friend, a],
    ] as const) {
      const beats = (await each.ask(`beats.filter(([at]) => at > ${since})`)) as [number, number][];
      const drawn = beats.length > 1 ? beats.at(-1)![1] - beats[0]![1] : 0;
      log(`  ${name}の画面の糸の拍`, gaps(beats.map(([at]) => at)), "描いた枚数", drawn);
    }
  }

  const [near, far] = [await browser(0), await browser(700)];
  try {
    const solo = await tab(near, "");
    await solo.until(
      `!![...document.querySelectorAll("button b, button")].find((each) => each.textContent.trim() === "なべ合戦")`,
      60,
    );
    const press = (tabbed: Tab, words: string) =>
      tabbed.ask(
        `[...document.querySelectorAll("button b, button")].find((each) => each.textContent.trim() === "${words}").click()`,
      );
    await press(solo, "なべ合戦");
    await solo.until('!!document.querySelector(".gather")', 20);
    await press(solo, "この具で行く");
    await solo.until('!!document.querySelector(".match")', 30);
    await rest(6000);
    const running = await solo.tick();
    await cover(near);
    await rest(3000);
    const [one, state] = [await solo.tick(), await solo.ask("document.visibilityState")];
    await rest(5000);
    const two = await solo.tick();
    await solo.front();
    await rest(1000);
    log(
      "1人の試合：表",
      running.tick,
      state,
      one.tick,
      "5秒後",
      two.tick,
      "戻ったら「ひと休み」",
      await solo.ask('!!document.querySelector(".survey")'),
    );

    const code = codeOf();
    const host = await tab(near, "", await late(code, "host", LONG > 0 ? 580 : 300));
    await host.until('!!document.querySelector(".match")', 60);
    await host.front();
    log("主が試合に戻った");
    const friend = await tab(far, "#" + code);
    await friend.until('!!document.querySelector(".match")', 60);
    log("友だちが入った");
    await rest(8000);
    await sample("両方とも表", 15, host, friend);
    await cover(near);
    await sample("主が裏", 25, host, friend);
    if (LONG > 0) {
      await rest(LONG * 1000);
      await sample(`主が裏のまま${LONG}秒あと`, 25, host, friend);
    }
    const t = await host.ask("performance.now()");
    await host.front();
    await host.until("document.visibilityState === 'visible'", 5);
    await rest(1500);
    log(
      "主が表へ戻る。描いた枚数 1.5秒で",
      await host.ask(
        `(() => { const all = beats.filter(([at]) => at > ${t}); return all.at(-1)[1] - all[0][1]; })()`,
      ),
    );
    await cover(far);
    await sample("友だちが裏", 20, host, friend);
    await friend.front();
    await rest(1500);
    await sample("また両方とも表", 6, host, friend);
    log("つなぎ直しの表示", await friend.ask('document.querySelector(".lost") !== null'));
    await host.shot("out/behind-host.png");
    await friend.shot("out/behind-friend.png");
  } catch (error) {
    log(error);
    process.exitCode = 1;
  }
  near.kill();
  far.kill();
  process.exit();
}
