"use client";

import { useEffect, useRef } from "react";
import "@xterm/xterm/css/xterm.css";

interface TerminalViewProps {
  scenarioId: string;
}

export default function TerminalView({ scenarioId }: TerminalViewProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    let disposed = false;
    let cleanup: (() => void) | undefined;

    async function mountTerminal() {
      if (!containerRef.current) return;
      const [{ Terminal }, { FitAddon }] = await Promise.all([
        import("@xterm/xterm"),
        import("@xterm/addon-fit"),
      ]);
      if (disposed || !containerRef.current) return;

      const term = new Terminal({
        cursorBlink: true,
        fontSize: 14,
        theme: {
          background: "#080c18",
          foreground: "#e6edf7",
        },
      });
      const fitAddon = new FitAddon();
      term.loadAddon(fitAddon);
      term.open(containerRef.current);
      fitAddon.fit();

      term.writeln("g-lab terminal placeholder (xterm.js)");
      term.writeln(`Scenario: ${scenarioId}`);
      term.writeln("WebSocket gateway (/ws) is not wired yet. Type to echo locally.");
      term.write("\r\n$ ");

      const onData = term.onData((data) => {
        if (data === "\r") {
          term.write("\r\n$ ");
        } else if (data === "\u007f") {
          term.write("\b \b");
        } else {
          term.write(data);
        }
      });

      const handleResize = () => fitAddon.fit();
      window.addEventListener("resize", handleResize);

      cleanup = () => {
        window.removeEventListener("resize", handleResize);
        onData.dispose();
        term.dispose();
      };
    }

    void mountTerminal();

    return () => {
      disposed = true;
      cleanup?.();
    };
  }, [scenarioId]);

  return (
    <div
      ref={containerRef}
      style={{
        height: "440px",
        width: "100%",
        borderRadius: "8px",
        overflow: "hidden",
        border: "1px solid var(--border)",
        background: "#080c18",
        padding: "0.5rem",
      }}
    />
  );
}
