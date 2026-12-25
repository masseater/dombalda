import { Matrix4, Vector3 } from "three";
import type { Blueprint, Piece, V3 } from "#/forge/index.ts";

export interface Link {
  name: string;
  long: number;
  yaw: number;
  pitch: number;
  roll?: number;
}

interface Frame {
  name: string;
  long: number;
  way: Vector3;
  roof: Vector3;
}

const RIGHT = Math.PI / 180;

function framed({ yaw, pitch, roll = 0 }: Link): { way: Vector3; roof: Vector3 } {
  const [y, p] = [yaw * RIGHT, pitch * RIGHT];
  const way = new Vector3(Math.cos(p) * Math.cos(y), Math.sin(p), Math.cos(p) * Math.sin(y));
  const roof = new Vector3(-Math.sin(p) * Math.cos(y), Math.cos(p), -Math.sin(p) * Math.sin(y));
  return { way, roof: roof.applyAxisAngle(way, roll * RIGHT) };
}

export class Berth {
  readonly name: string;
  readonly long: number;
  readonly front: V3;
  readonly rear: V3;
  readonly middle: V3;
  readonly #way: Vector3;
  readonly #roof: Vector3;
  readonly #lay: Matrix4;

  constructor(front: V3, link: Link | Frame) {
    const { name, long } = link;
    const { way, roof } = "way" in link ? link : framed(link);
    const back = (far: number): V3 => [
      front[0] - way.x * far,
      front[1] - way.y * far,
      front[2] - way.z * far,
    ];
    this.name = name;
    this.long = long;
    this.front = front;
    this.rear = back(long);
    this.middle = back(long / 2);
    this.#way = way;
    this.#roof = roof;
    this.#lay = new Matrix4().makeBasis(way, roof, new Vector3().crossVectors(way, roof));
  }

  set(piece: Piece): Piece {
    return piece.copy().apply(this.#lay);
  }

  turned(at: V3): V3 {
    return new Vector3(...at).applyMatrix4(this.#lay).toArray();
  }

  point(at: V3): V3 {
    const [x, y, z] = this.turned(at);
    return [this.middle[0] + x, this.middle[1] + y, this.middle[2] + z];
  }

  halfway(next: Berth): Berth {
    const way = this.#way.clone().add(next.#way).normalize();
    const roof = this.#roof.clone().add(next.#roof);
    roof.addScaledVector(way, -roof.dot(way)).normalize();
    return new Berth(next.front, { name: next.name, long: 0, way, roof });
  }

  mark(b: Blueprint): void {
    b.spot(`${this.name}+`, this.name, this.turned([this.long / 2, 0, 0]));
    b.spot(`${this.name}-`, this.name, this.turned([-this.long / 2, 0, 0]));
    b.spot(`${this.name}^`, this.name, this.turned([0, 1, 0]));
  }
}

export function berths(from: V3, links: readonly Link[]): Berth[] {
  let at = from;
  return links.map((link) => {
    const berth = new Berth(at, link);
    at = berth.rear;
    return berth;
  });
}
