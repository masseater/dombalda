const MOST = 1 << 20;

export async function deflated(text: string): Promise<Uint8Array<ArrayBuffer>> {
  const pressed = new Blob([text]).stream().pipeThrough(new CompressionStream("deflate-raw"));
  return new Uint8Array(await new Response(pressed).arrayBuffer());
}

export async function inflated(pressed: Uint8Array<ArrayBuffer>): Promise<string> {
  const reader = new Blob([pressed])
    .stream()
    .pipeThrough(new DecompressionStream("deflate-raw"))
    .pipeThrough(new TextDecoderStream())
    .getReader();
  let text = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return text;
    text += value;
    if (text.length > MOST) throw new RangeError("大きすぎる");
  }
}
