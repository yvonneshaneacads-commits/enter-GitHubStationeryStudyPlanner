"use client";

/**
 * Public Google OAuth web client configured in Enter Cloud.
 *
 * It is not a secret (it is the same id Google receives on every authorization
 * request), but it must stay identical to the client connected to the backend,
 * otherwise the backend rejects the returned ID token.
 */
export const GOOGLE_CLIENT_ID =
  "562792212413-175v5gq8dnts1rpkj9nbgnch6g9tdei0.apps.googleusercontent.com";

type GoogleCredentialResponse = {
  credential?: string;
  select_by?: string;
};

type GoogleErrorResponse = {
  type?: string;
  message?: string;
};

interface GoogleAccountsId {
  initialize(options: {
    client_id: string;
    callback: (response: GoogleCredentialResponse) => void;
    auto_select?: boolean;
    cancel_on_tap_outside?: boolean;
    ux_mode?: "popup" | "redirect";
    use_fedcm_for_prompt?: boolean;
    error_callback?: (error: GoogleErrorResponse) => void;
  }): void;
  renderButton(
    parent: HTMLElement,
    options: {
      type?: "standard" | "icon";
      theme?: "outline" | "filled_blue" | "filled_black";
      size?: "large" | "medium" | "small";
      text?: "signin_with" | "signup_with" | "continue_with" | "signin";
      shape?: "rectangular" | "pill" | "circle" | "square";
      logo_alignment?: "left" | "center";
      width?: number;
    },
  ): void;
  cancel(): void;
}

declare global {
  interface Window {
    google?: { accounts: { id: GoogleAccountsId } };
  }
}

let scriptPromise: Promise<void> | null = null;

/** Loads Google Identity Services once and resolves when it is ready to use. */
export function loadGoogleIdentity(): Promise<void> {
  if (typeof window === "undefined") {
    return Promise.reject(new Error("Google sign-in needs a browser."));
  }
  if (window.google?.accounts?.id) return Promise.resolve();
  if (scriptPromise) return scriptPromise;

  scriptPromise = new Promise<void>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(
      'script[src="https://accounts.google.com/gsi/client"]',
    );

    const succeed = () => {
      if (window.google?.accounts?.id) resolve();
      else reject(new Error("Google sign-in could not start."));
    };
    const fail = () => {
      scriptPromise = null;
      reject(new Error("Google sign-in could not load."));
    };

    if (existing) {
      existing.addEventListener("load", succeed, { once: true });
      existing.addEventListener("error", fail, { once: true });
      return;
    }

    const script = document.createElement("script");
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    script.defer = true;
    script.addEventListener("load", succeed, { once: true });
    script.addEventListener("error", fail, { once: true });
    document.head.appendChild(script);
  });

  return scriptPromise;
}
