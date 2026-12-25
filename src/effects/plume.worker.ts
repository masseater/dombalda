import { unroll } from "./unroll.ts";

self.onmessage = ({ data }: MessageEvent<Blob[]>) => {
  unroll(data)
    .then((sent) => {
      self.postMessage(sent, { transfer: sent.flat().map((level) => level.buffer) });
    })
    .catch(reportError);
};
