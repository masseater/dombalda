import { unroll, type Rolled } from "./unroll.ts";

self.onmessage = ({ data }: MessageEvent<Rolled>) => {
  unroll(data)
    .then((sent) => {
      self.postMessage(sent, { transfer: sent.flat().map((level) => level.buffer) });
    })
    .catch(reportError);
};
