import { useEffect, useState } from "react";
import { fetchHealth } from "./health/health.ts";

type Health =
  { state: "loading" } | { state: "ok" } | { state: "error"; message: string };

function describe(health: Health): string {
  switch (health.state) {
    case "loading":
      return "checking…";
    case "ok":
      return "ok";
    case "error":
      return `unreachable (${health.message})`;
  }
}

export function App() {
  const [health, setHealth] = useState<Health>({ state: "loading" });

  useEffect(() => {
    const controller = new AbortController();
    fetchHealth(controller.signal).then(
      () => {
        setHealth({ state: "ok" });
      },
      (error: unknown) => {
        if (controller.signal.aborted) return;
        setHealth({
          state: "error",
          message: error instanceof Error ? error.message : "unknown error",
        });
      },
    );
    return () => {
      controller.abort();
    };
  }, []);

  return (
    <main>
      <h1>core</h1>
      <p>API health: {describe(health)}</p>
    </main>
  );
}
