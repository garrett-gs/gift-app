import type { ReaderOptions } from "zxing-wasm/reader";

const OPTIONS: ReaderOptions = {
  formats: ["EAN13", "EAN8", "UPCA", "UPCE", "Code128"],
  tryHarder: true,
  maxNumberOfSymbols: 1,
};

let loading: Promise<typeof import("zxing-wasm/reader")> | null = null;

// Loads the reader (about 1 MB) once. Served from our own site, not a CDN.
export function loadBarcodeReader() {
  loading ??= import("zxing-wasm/reader")
    .then(async (zxing) => {
      const wasmUrl = new URL("zxing-wasm/reader/zxing_reader.wasm", import.meta.url).href;
      await zxing.prepareZXingModule({
        overrides: {
          locateFile: (path: string, prefix: string) =>
            path.endsWith(".wasm") ? wasmUrl : prefix + path,
        },
        fireImmediately: true,
      });
      return zxing;
    })
    .catch((e) => {
      loading = null; // Let the next try download it again
      throw e;
    });
  return loading;
}

export async function readBarcode(image: ImageData | Blob): Promise<string | null> {
  const { readBarcodes } = await loadBarcodeReader();
  const [result] = await readBarcodes(image, OPTIONS);
  if (!result?.isValid || !result.text) return null;
  // A 12-digit UPC can come back as 13 digits with a leading zero
  return /^0\d{12}$/.test(result.text) ? result.text.slice(1) : result.text;
}
