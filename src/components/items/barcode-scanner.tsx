"use client";

import { useState, useRef, useCallback, useEffect } from "react";
import { Camera, Keyboard, Loader2, ScanBarcode, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { resizeImage } from "@/lib/resize-image";

interface BarcodeScannerProps {
  onProductFound: (product: {
    name: string;
    description?: string;
    price?: number;
    imageUrl?: string;
    url?: string;
  }) => void;
}

// No picture after this long means the camera is stuck
const CAMERA_TIMEOUT_MS = 8000;

async function createReader() {
  const [{ BrowserMultiFormatReader }, { BarcodeFormat, DecodeHintType }] =
    await Promise.all([import("@zxing/browser"), import("@zxing/library")]);
  return new BrowserMultiFormatReader(
    new Map<number, unknown>([
      [
        DecodeHintType.POSSIBLE_FORMATS,
        [
          BarcodeFormat.UPC_A,
          BarcodeFormat.UPC_E,
          BarcodeFormat.EAN_13,
          BarcodeFormat.EAN_8,
          BarcodeFormat.CODE_128,
        ],
      ],
      [DecodeHintType.TRY_HARDER, true],
    ])
  );
}

async function openCamera(): Promise<MediaStream> {
  try {
    return await navigator.mediaDevices.getUserMedia({
      video: {
        facingMode: { ideal: "environment" },
        width: { ideal: 1280 },
        height: { ideal: 720 },
      },
    });
  } catch (e) {
    // Blocked won't change by asking differently; anything else might
    if (e instanceof Error && e.name === "NotAllowedError") throw e;
    return await navigator.mediaDevices.getUserMedia({ video: true });
  }
}

const stopStream = (stream: MediaStream | null) =>
  stream?.getTracks().forEach((track) => track.stop());

function reportCameraIssue(name: string) {
  fetch("/api/client-issue", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ kind: "camera", name }),
    keepalive: true,
  }).catch(() => {});
}

export function BarcodeScanner({ onProductFound }: BarcodeScannerProps) {
  const [scanning, setScanning] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [blocked, setBlocked] = useState<"app" | "browser" | null>(null);
  const [typing, setTyping] = useState(false);
  const [typedCode, setTypedCode] = useState("");
  const videoRef = useRef<HTMLVideoElement>(null);
  const photoInputRef = useRef<HTMLInputElement>(null);
  const stopRef = useRef<(() => void) | null>(null);

  const stopScanning = useCallback(() => {
    stopRef.current?.();
    stopRef.current = null;
    setScanning(false);
  }, []);

  useEffect(() => {
    // iOS cuts the camera off in the background and leaves a frozen picture
    const onHide = () => {
      if (document.visibilityState === "hidden") stopScanning();
    };
    document.addEventListener("visibilitychange", onHide);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      stopRef.current?.();
    };
  }, [stopScanning]);

  async function lookupBarcode(barcode: string) {
    setBusy(`Looking up barcode ${barcode}...`);
    setError(null);
    try {
      const res = await fetch("/api/barcode-lookup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ barcode }),
      });
      const data = res.ok ? await res.json() : null;
      if (data?.found) {
        setTyping(false);
        setTypedCode("");
        onProductFound({
          name: data.name,
          description: data.description || undefined,
          price: data.price || undefined,
          imageUrl: data.imageUrl || undefined,
          url: data.url || undefined,
        });
      } else {
        setError(
          `The barcode scanned (${barcode}), but that product isn't in the database. Fill in the name and snap a photo!`
        );
      }
    } catch {
      setError("Lookup failed. Check your signal, or fill in the details yourself.");
    } finally {
      setBusy(null);
    }
  }

  async function startScanning() {
    stopRef.current?.();
    setError(null);
    setBlocked(null);
    setTyping(false);
    setScanning(true);

    let stream: MediaStream | null = null;
    let controls: { stop: () => void } | null = null;
    let stopped = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const stop = () => {
      stopped = true;
      clearTimeout(timer);
      controls?.stop();
      stopStream(stream);
    };
    stopRef.current = stop;

    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        throw new DOMException("No camera support", "NotSupportedError");
      }
      const [openedStream, reader] = await Promise.all([
        openCamera().then((s) => {
          stream = s;
          // Closed while the permission question was showing
          if (stopped) stopStream(s);
          return s;
        }),
        createReader(),
      ]);
      const video = videoRef.current;
      if (stopped || !video) return stopStream(openedStream);

      timer = setTimeout(() => {
        if (stopped || video.videoWidth > 0) return;
        stopScanning();
        reportCameraIssue("NoPicture");
        setError("The camera didn't start. Try again, or use one of the options below.");
      }, CAMERA_TIMEOUT_MS);

      controls = await reader.decodeFromStream(openedStream, video, (result) => {
        // Errors fire continuously until a barcode is found
        if (!result || stopped) return;
        stopScanning();
        lookupBarcode(result.getText());
      });
      if (stopped) controls.stop();
    } catch (e) {
      const wasStopped = stopped;
      stop();
      if (wasStopped) return;
      setScanning(false);
      const name = e instanceof Error ? e.name : "Unknown";
      reportCameraIssue(name);
      if (name === "NotAllowedError") {
        const { Capacitor } = await import("@capacitor/core");
        setBlocked(Capacitor.isNativePlatform() ? "app" : "browser");
      } else if (name === "NotReadableError") {
        setError("Another app is using the camera. Close it and try again.");
      } else {
        setError("The camera didn't start. Try again, or use one of the options below.");
      }
    }
  }

  async function handlePhoto(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setError(null);
    setBlocked(null);
    setBusy("Reading the barcode...");
    let code: string | null = null;
    try {
      const url = URL.createObjectURL(await resizeImage(file));
      try {
        code = (await (await createReader()).decodeFromImageUrl(url)).getText();
      } finally {
        URL.revokeObjectURL(url);
      }
    } catch {
      // No readable barcode in the photo
    }
    if (code) return lookupBarcode(code);
    setBusy(null);
    setError("Couldn't read a barcode in that photo. Get closer, or type the number under the bars.");
  }

  function submitTyped() {
    const digits = typedCode.replace(/\D/g, "");
    if (digits.length < 8 || digits.length > 14) {
      setError("Barcode numbers are 8 to 14 digits. Include the small ones at each end.");
      return;
    }
    lookupBarcode(digits);
  }

  if (busy) {
    return (
      <div className="flex items-center gap-2 rounded-lg border border-dashed p-4">
        <Loader2 className="h-4 w-4 animate-spin" />
        <span className="text-sm text-muted-foreground">{busy}</span>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {scanning ? (
        <div className="relative overflow-hidden rounded-lg border bg-black">
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            className="h-56 w-full object-cover"
          />
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <div className="h-20 w-52 rounded border-2 border-white/80 shadow-lg" />
          </div>
          <button
            type="button"
            aria-label="Close camera"
            className="absolute right-2 top-2 z-10 flex h-10 w-10 items-center justify-center rounded-full bg-black/60 text-white"
            onClick={stopScanning}
          >
            <X className="h-5 w-5" />
          </button>
          <p className="bg-black/60 py-1.5 text-center text-xs font-medium text-white">
            Hold the barcode about 6 inches away
          </p>
        </div>
      ) : (
        <Button
          type="button"
          variant="outline"
          className="h-11 w-full gap-2"
          onClick={startScanning}
        >
          <ScanBarcode className="h-4 w-4" />
          Scan Barcode
        </Button>
      )}

      {blocked && (
        <div role="alert" className="space-y-2 rounded-lg border border-destructive/40 p-3 text-sm">
          <p className="font-medium">The camera is turned off for GIFT.</p>
          {blocked === "app" ? (
            <>
              <p className="text-muted-foreground">
                In your iPhone&apos;s Settings, find GIFT under Apps, turn on Camera, then come
                back here.
              </p>
              <a
                href="app-settings:"
                className="inline-flex h-10 items-center rounded-lg bg-primary px-4 font-medium text-primary-foreground"
              >
                Open Settings
              </a>
            </>
          ) : (
            <p className="text-muted-foreground">
              Allow the camera for this website in your browser&apos;s settings, then reload the
              page.
            </p>
          )}
        </div>
      )}

      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}

      {typing && (
        <div className="flex gap-2">
          <Input
            autoFocus
            inputMode="numeric"
            aria-label="Barcode number"
            placeholder="Number under the bars"
            value={typedCode}
            onChange={(e) => setTypedCode(e.target.value)}
            onKeyDown={(e) => {
              // Don't submit the item form this sits inside
              if (e.key === "Enter") {
                e.preventDefault();
                submitTyped();
              }
            }}
            autoComplete="off"
          />
          <Button type="button" onClick={submitTyped}>
            Look up
          </Button>
        </div>
      )}

      <div className="flex justify-center gap-4 text-xs text-muted-foreground">
        <button
          type="button"
          className="flex items-center gap-1 py-2 hover:text-foreground"
          onClick={() => {
            stopScanning();
            photoInputRef.current?.click();
          }}
        >
          <Camera className="h-3.5 w-3.5" />
          Use a photo of the barcode
        </button>
        <button
          type="button"
          className="flex items-center gap-1 py-2 hover:text-foreground"
          onClick={() => {
            stopScanning();
            setTyping(true);
          }}
        >
          <Keyboard className="h-3.5 w-3.5" />
          Type the number
        </button>
      </div>
      <input
        ref={photoInputRef}
        type="file"
        accept="image/*"
        aria-label="Photo of the barcode"
        className="hidden"
        onChange={handlePhoto}
      />
    </div>
  );
}
