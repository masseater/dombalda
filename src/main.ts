import "#/type/index.ts";
import "./main.css";
import { Station } from "#/station/index.ts";

Station.open(document.querySelector<HTMLElement>("#app")!);
