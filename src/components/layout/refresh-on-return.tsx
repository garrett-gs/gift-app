"use client";

import { useEffect } from "react";
import { appReturn } from "@/lib/app-return";

const MIN_AWAY_MS = 30_000;
// Long enough for a link that opened the app to show up
const LINK_WAIT_MS = 500;

// A reload would lose anything typed, so skip it while a form or dialog is up
function isEditing() {
  return !!document.querySelector(
    "form, textarea, select, input:not([type=hidden]), [role=dialog]"
  );
}

// The iOS app keeps showing the old page when it's reopened from the
// background. Reload on return to get fresh data and any new version.
// (router.refresh() fetches the data but doesn't update the homepage.)
export function RefreshOnReturn() {
  useEffect(() => {
    let hiddenAt = 0;

    function onVisibilityChange() {
      if (document.visibilityState === "hidden") {
        hiddenAt = Date.now();
        return;
      }
      const away = hiddenAt ? Date.now() - hiddenAt : 0;
      hiddenAt = 0;
      if (away < MIN_AWAY_MS) return;
      setTimeout(() => {
        // Offline: keep the page that's already there
        const openingLink = Date.now() - appReturn.linkOpenedAt < 5_000;
        if (openingLink || document.hidden || !navigator.onLine || isEditing()) return;
        appReturn.reloading = true;
        window.location.reload();
      }, LINK_WAIT_MS);
    }

    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => document.removeEventListener("visibilitychange", onVisibilityChange);
  }, []);

  return null;
}
