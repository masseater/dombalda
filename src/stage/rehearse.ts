import { InstancedMesh } from "three/webgpu";
import type { DirectionalLight, Light, Mesh, Object3D, WebGPURenderer } from "three/webgpu";
import { drawAhead, finishDraws } from "#/render/index.ts";
import type { ViewPipeline } from "#/render/index.ts";

const GLIMPSE = 3;

const idle = (each: Object3D): each is InstancedMesh =>
  each instanceof InstancedMesh && each.count === 0;

function allShown(scene: Object3D, look: () => void): void {
  const undo: (() => void)[] = [];
  const open = (each: Object3D, under: boolean): void => {
    if ((each as Light).isLight) return;
    const { visible, frustumCulled } = each;
    undo.push(() => Object.assign(each, { visible, frustumCulled }));
    Object.assign(each, { visible: true, frustumCulled: false });
    const hidden = under || !visible || idle(each);
    if (idle(each)) {
      undo.push(() => (each.count = 0));
      each.count = 1;
    }
    const { geometry } = each as Partial<Mesh>;
    if (hidden && geometry) {
      const { start, count } = geometry.drawRange;
      undo.push(() => {
        geometry.setDrawRange(start, count);
      });
      geometry.setDrawRange(start, Math.min(GLIMPSE, count));
    }
    for (const child of each.children) open(child, hidden);
  };
  open(scene, false);
  look();
  for (const back of undo.toReversed()) back();
}

async function drained(renderer: WebGPURenderer): Promise<void> {
  const { device, gl } = renderer.backend as { device?: GPUDevice; gl?: WebGL2RenderingContext };
  gl?.finish();
  await device?.queue.onSubmittedWorkDone();
}

export async function rehearse(
  renderer: WebGPURenderer,
  scene: Object3D,
  view: ViewPipeline,
): Promise<void> {
  drawAhead(renderer, () => {
    for (const { shadow } of scene.children as DirectionalLight[])
      if (shadow) shadow.needsUpdate = true;
    allShown(scene, () => {
      view.warm();
    });
  });
  await finishDraws(renderer);
  await drained(renderer);
}
