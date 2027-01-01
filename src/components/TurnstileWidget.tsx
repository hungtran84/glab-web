"use client";

import Script from "next/script";
import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from "react";

// Cloudflare Turnstile widget for the Start Lab flow.
// The token is single-use: call reset() after every create attempt.

export const TURNSTILE_ACTION = "start_lab";

type WidgetId = string;

interface TurnstileApi {
  render: (
    container: HTMLElement,
    options: {
      sitekey: string;
      action: string;
      theme?: "light" | "dark" | "auto";
      appearance?: "always" | "execute" | "interaction-only";
      callback: (token: string) => void;
      "expired-callback"?: () => void;
      "error-callback"?: () => void;
      "timeout-callback"?: () => void;
      "before-interactive-callback"?: () => void;
      "after-interactive-callback"?: () => void;
    },
  ) => WidgetId;
  reset: (widgetId?: WidgetId) => void;
  remove: (widgetId?: WidgetId) => void;
}

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

export interface TurnstileHandle {
  /** Current token, or "" when none is available yet. */
  getToken: () => string;
  /** Discard the used token and ask for a fresh one. */
  reset: () => void;
}

interface Props {
  siteKey: string;
  onTokenChange?: (token: string) => void;
}

const TurnstileWidget = forwardRef<TurnstileHandle, Props>(function TurnstileWidget({ siteKey, onTokenChange }, ref) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const widgetId = useRef<WidgetId | null>(null);
  const tokenRef = useRef("");
  const [failed, setFailed] = useState(false);
  // With appearance "interaction-only" the widget stays invisible unless
  // Cloudflare asks the visitor to interact; only then do we reserve space.
  const [interactive, setInteractive] = useState(false);

  const setToken = useCallback(
    (token: string) => {
      tokenRef.current = token;
      onTokenChange?.(token);
    },
    [onTokenChange],
  );

  const renderWidget = useCallback(() => {
    if (!containerRef.current || widgetId.current !== null || !window.turnstile) return;
    widgetId.current = window.turnstile.render(containerRef.current, {
      sitekey: siteKey,
      action: TURNSTILE_ACTION,
      theme: "dark",
      appearance: "interaction-only",
      "before-interactive-callback": () => setInteractive(true),
      "after-interactive-callback": () => setInteractive(false),
      callback: (token) => {
        setFailed(false);
        setToken(token);
      },
      "expired-callback": () => setToken(""),
      "timeout-callback": () => setToken(""),
      "error-callback": () => {
        setToken("");
        setFailed(true);
      },
    });
  }, [siteKey, setToken]);

  useEffect(() => {
    // The script may already be loaded when navigating client-side.
    renderWidget();
    return () => {
      if (widgetId.current !== null && window.turnstile) {
        window.turnstile.remove(widgetId.current);
        widgetId.current = null;
      }
    };
  }, [renderWidget]);

  useImperativeHandle(
    ref,
    () => ({
      getToken: () => tokenRef.current,
      reset: () => {
        setToken("");
        if (widgetId.current !== null && window.turnstile) {
          window.turnstile.reset(widgetId.current);
        }
      },
    }),
    [setToken],
  );

  return (
    <>
      <Script
        src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"
        strategy="afterInteractive"
        onReady={renderWidget}
        onError={() => setFailed(true)}
      />
      <div
        ref={containerRef}
        data-testid="turnstile-widget"
        data-interactive={interactive ? "true" : "false"}
        style={
          interactive
            ? { marginTop: "0.65rem" }
            : { height: 0, overflow: "hidden", margin: 0, padding: 0 }
        }
      />
      {failed && (
        <div style={{ marginTop: "0.35rem", color: "var(--muted)", fontSize: "0.82rem" }}>
          Verification could not load. Please reload the page.
        </div>
      )}
    </>
  );
});

export default TurnstileWidget;
