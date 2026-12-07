"use client";

import { useEffect } from "react";
import { appDevice, isStandalone } from "@/lib/pwa";

/* sessionStorage, so it is once per launch: an installed app gets a fresh
   session each time it is opened from the home screen. */
const REPORTED_KEY = "bol_app_launch_reported";

/* Long enough for Analytics to have set the visitor cookie on a first launch,
   so the install arrives already linked to its visitor. */
const DELAY_MS = 2500;

/**
 * Tells the server the store is running as the installed app, once per
 * launch, for the admin's App installs list. A browser tab reports nothing.
 */
export default function AppInstallReporter() {
  useEffect(() => {
    if (!isStandalone() || navigator.webdriver) return;
    try {
      if (window.sessionStorage.getItem(REPORTED_KEY)) return;
    } catch {
      /* storage blocked: report anyway, the server tolerates repeats */
    }

    const timer = window.setTimeout(() => {
      fetch("/api/app-install", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ platform: appDevice() }),
        keepalive: true,
      })
        .then((res) => {
          if (!res.ok) return;
          try {
            window.sessionStorage.setItem(REPORTED_KEY, "1");
          } catch {
            /* ignore */
          }
        })
        .catch(() => {
          /* offline: the next launch reports instead */
        });
    }, DELAY_MS);
    return () => window.clearTimeout(timer);
  }, []);

  return null;
}
