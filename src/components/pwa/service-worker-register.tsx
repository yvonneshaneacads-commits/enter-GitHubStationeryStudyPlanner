"use client";

import { useEffect } from "react";

/**
 * Registers the offline app shell only in production. Dev HMR chunks are
 * deliberately never served through the service worker.
 */
export function ServiceWorkerRegister() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production") return;
    if (!("serviceWorker" in navigator)) return;

    const register = () => {
      const base = document.baseURI.endsWith("/") ? document.baseURI : `${document.baseURI}/`;
      const swUrl = new URL("sw.js", base);
      const scope = new URL("./", base).pathname;
      void navigator.serviceWorker.register(swUrl.pathname, { scope }).catch(() => {
        // Installability is a progressive enhancement; the planner still runs.
      });
    };

    if (document.readyState === "complete") {
      register();
      return;
    }
    window.addEventListener("load", register, { once: true });
    return () => window.removeEventListener("load", register);
  }, []);

  return null;
}
