"use client";

import { Capacitor } from "@capacitor/core";

const ENABLED_KEY = "biometric-enabled";

// True only when the native Face ID plugin is compiled into this build.
// Never call the plugin without it: its JS fallback calls itself forever and
// freezes the whole page. (Capacitor.isPluginAvailable() can't be used here —
// it reports true once the plugin's JS is loaded, even with no native code.)
export function hasNativeBiometrics(): boolean {
  const headers = (
    Capacitor as unknown as { PluginHeaders?: readonly { name: string }[] }
  ).PluginHeaders;
  return !!headers?.some((h) => h.name === "BiometricAuthNative");
}

export type BiometricSupport = {
  available: boolean;
  reason?: string;
};

export async function checkBiometricSupport(): Promise<BiometricSupport> {
  if (!Capacitor.isNativePlatform()) {
    return { available: false, reason: "Only on iOS/Android" };
  }
  if (!hasNativeBiometrics()) {
    return { available: false, reason: "Not included in this version of the app." };
  }
  try {
    const { BiometricAuth } = await import("@aparajita/capacitor-biometric-auth");
    const info = await BiometricAuth.checkBiometry();
    if (info.isAvailable) return { available: true };
    return { available: false, reason: info.reason || "Biometry not set up on this device" };
  } catch (e) {
    return { available: false, reason: e instanceof Error ? e.message : "Unknown error" };
  }
}

export async function authenticate(reason = "Unlock GIFT"): Promise<boolean> {
  if (!Capacitor.isNativePlatform()) return true;
  if (!hasNativeBiometrics()) return false;
  try {
    const { BiometricAuth } = await import("@aparajita/capacitor-biometric-auth");
    await BiometricAuth.authenticate({
      reason,
      cancelTitle: "Cancel",
      iosFallbackTitle: "Use Passcode",
      allowDeviceCredential: true,
    });
    return true;
  } catch {
    return false;
  }
}

export function isBiometricEnabled(): boolean {
  if (typeof window === "undefined") return false;
  return window.localStorage.getItem(ENABLED_KEY) === "true";
}

export function setBiometricEnabled(enabled: boolean) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(ENABLED_KEY, enabled ? "true" : "false");
}
