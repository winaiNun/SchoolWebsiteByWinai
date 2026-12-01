declare module "heic-decode" {
  type Decoded = { width: number; height: number; data: Uint8ClampedArray };
  const decode: ((opts: { buffer: Buffer | ArrayBuffer | Uint8Array }) => Promise<Decoded>) & {
    all: (opts: { buffer: Buffer | ArrayBuffer | Uint8Array }) => Promise<(Decoded & { decode(): Promise<Decoded> })[]>;
  };
  export default decode;
}
