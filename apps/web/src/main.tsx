import { QueryClientProvider } from "@tanstack/react-query";
import { DbProvider } from "@tanstack/react-db";
import { RouterProvider } from "@tanstack/react-router";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import { dbClient, queryClient, router } from "./router.tsx";
import { ThemeProvider } from "./theme/theme-provider.tsx";

const root = document.getElementById("root");
if (!root) {
  throw new Error("Missing #root element in index.html");
}

createRoot(root).render(
  <StrictMode>
    <ThemeProvider>
      <QueryClientProvider client={queryClient}>
        <DbProvider client={dbClient}>
          <RouterProvider router={router} />
        </DbProvider>
      </QueryClientProvider>
    </ThemeProvider>
  </StrictMode>,
);
