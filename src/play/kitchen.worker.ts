import { Kitchen } from "./kitchen.ts";
import type { Order } from "./kitchen.ts";

const BEAT = 8;

const kitchen = new Kitchen(
  (dish) => {
    postMessage(dish);
  },
  () => performance.now(),
);
const heardAll = new MessageChannel();
let waiting = false;

heardAll.port1.addEventListener("message", () => {
  waiting = false;
  kitchen.beat();
});
heardAll.port1.start();

addEventListener("message", ({ data }: MessageEvent<Order>) => {
  kitchen.take(data);
  if (waiting) return;
  waiting = true;
  heardAll.port2.postMessage(0);
});

setInterval(() => {
  kitchen.beat();
}, BEAT);
