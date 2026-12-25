import "@fontsource/dela-gothic-one/400.css";
import "@fontsource/yusei-magic/400.css";
import "./main.css";
import { Shop } from "#/shop/index.ts";

await new Shop(document.querySelector<HTMLElement>("#app")!).open();
