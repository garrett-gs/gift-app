"use client";

import { useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { appReturn } from "@/lib/app-return";

// The last link that made it to the Add Item screen
const HANDLED_KEY = "handledDeepLink";

// The share sheet numbers each share, so the same page can be shared twice
function linkId(params: URLSearchParams) {
  return params.get("shared") ?? params.get("url");
}

// Receives URLs targeting the gift app (gift:// custom scheme OR
// https://<our-domain>/add-item Universal Links) and routes the webview
// to /add-item. Sources include the iOS Share Extension's App Group
// hand-off (replayed by AppDelegate on launch) and live Universal Link
// taps.
export function DeepLinkHandler() {
  const router = useRouter();
  const arrived = linkId(useSearchParams());

  useEffect(() => {
    if (arrived) sessionStorage.setItem(HANDLED_KEY, arrived);
  }, [arrived]);

  useEffect(() => {
    let detach: (() => void) | undefined;

    (async () => {
      const { Capacitor } = await import("@capacitor/core");
      if (!Capacitor.isNativePlatform()) return;

      const { App } = await import("@capacitor/app");

      const handleUrl = (urlStr: string, isRepeat = false) => {
        try {
          const incoming = new URL(urlStr);
          if (isRepeat && linkId(incoming.searchParams) === sessionStorage.getItem(HANDLED_KEY)) {
            return;
          }
          let path = "";
          if (incoming.protocol === "gift:" && incoming.host === "add-item") {
            path = "/add-item";
          } else if (incoming.pathname.startsWith("/add-item")) {
            path = incoming.pathname;
          } else {
            return;
          }
          const target = new URL(path, window.location.origin);
          incoming.searchParams.forEach((value, key) => {
            target.searchParams.set(key, value);
          });
          appReturn.linkOpenedAt = Date.now();
          router.push(target.pathname + target.search);
        } catch {
          // Malformed deep link — ignore
        }
      };

      // Backstop the JS-subscribed-too-late race. If AppDelegate fired the URL
      // through Capacitor before this effect ran, the appUrlOpen event was
      // broadcast to nobody — but Capacitor still parks the URL in lastUrl,
      // which getLaunchUrl() returns. Same code path handles cold-launch
      // Universal Links. It keeps returning the same link until the app is
      // closed, so skip one that was already dealt with.
      try {
        const launch = await App.getLaunchUrl();
        if (launch?.url) handleUrl(launch.url, true);
      } catch {
        // App plugin not registered or platform doesn't support — ignore
      }

      const handle = await App.addListener("appUrlOpen", (event) => {
        // Once the page has reloaded, getLaunchUrl() has the link
        if (!appReturn.reloading) handleUrl(event.url);
      });

      detach = () => {
        handle.remove();
      };
    })();

    return () => {
      detach?.();
    };
  }, [router]);

  return null;
}
