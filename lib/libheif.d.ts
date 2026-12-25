declare module "libheif-js/libheif-wasm/libheif-bundle.mjs" {
  type Pixels = { width: number; height: number; data: Uint8ClampedArray<ArrayBuffer> };
  interface Frame {
    is_primary(): boolean;
    get_width(): number;
    get_height(): number;
    display(pixels: Pixels, done: (result: Pixels | null) => void): void;
    free(): void;
  }
  export default function init(): Promise<{
    HeifDecoder: new () => { decoder: number; decode(bytes: Uint8Array): Frame[] };
    heif_context_free(context: number): void;
  }>;
}
