"use client";

import { useEffect, useState } from "react";
import { StickerArt } from "./ui";

const SESSION_KEY = "pudding-planner:opening-shown";

export function OpeningSplash() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    try {
      if (window.sessionStorage.getItem(SESSION_KEY)) return;
      window.sessionStorage.setItem(SESSION_KEY, "1");
    } catch {
      return;
    }
    setVisible(true);
    const timer = window.setTimeout(() => setVisible(false), 1900);
    const dismiss = () => setVisible(false);
    window.addEventListener("keydown", dismiss);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("keydown", dismiss);
    };
  }, []);

  if (!visible) return null;

  return (
    <div className="splash-screen" role="presentation" onClick={() => setVisible(false)}>
      <div className="splash-stage" aria-hidden>
        <div className="splash-page splash-page-right">
          <span />
          <span />
          <span />
        </div>
        <div className="splash-page splash-page-left">
          <span />
          <span />
          <span />
        </div>
        <div className="splash-cover">
          <div className="splash-label">
            <StickerArt kind="pudding" className="h-12 w-12" />
            <p>Pudding</p>
            <p>Planner</p>
          </div>
          <div className="splash-tape" />
        </div>
        <div className="splash-pop">
          <StickerArt kind="star" className="h-10 w-10" />
        </div>
        <div className="splash-pop splash-pop-green">
          <StickerArt kind="clover" className="h-9 w-9" />
        </div>
      </div>
      <p className="splash-caption">opening your little notebook…</p>
      <button type="button" className="splash-skip" onClick={() => setVisible(false)}>
        Skip
      </button>
    </div>
  );
}
