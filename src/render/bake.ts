import {
  NoBlending,
  NodeMaterial,
  QuadMesh,
  type Node,
  type RenderTarget,
  type WebGPURenderer,
} from "three/webgpu";
import { drawAhead } from "./ahead.ts";

export function bake(
  renderer: WebGPURenderer,
  target: RenderTarget,
  picture: Node<"vec4">,
  sweep = (): void => {},
): void {
  const m = new NodeMaterial();
  m.fragmentNode = picture;
  m.blending = NoBlending;
  m.depthTest = m.depthWrite = false;
  const quad = new QuadMesh(m);
  drawAhead(
    renderer,
    () => {
      const was = renderer.getRenderTarget();
      renderer.setRenderTarget(target);
      quad.render(renderer);
      renderer.setRenderTarget(was);
    },
    () => {
      m.dispose();
      sweep();
    },
  );
}
