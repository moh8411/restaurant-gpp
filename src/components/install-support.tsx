"use client";
import { useEffect } from "react";

export function InstallSupport() {
  useEffect(() => {
    if ("serviceWorker" in navigator && window.isSecureContext)
      navigator.serviceWorker.register("/sw.js", { updateViaCache: "none" }).catch(() => {
        /* Optional install support */
      });
  }, []);
  return null;
}
