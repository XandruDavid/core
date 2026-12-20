import { defineRailway, github, project, service } from "railway/iac";

// Every push to main builds both services; they go live once GitHub Actions CI passes.
const repo = github("XandruDavid/core", { branch: "main", checkSuites: true });

export default defineRailway(() => {
  const api = service("api", {
    source: repo,
    build: "pnpm --filter api build",
    start: "pnpm --filter api start",
    healthcheck: "/health",
    env: {
      WEB_ORIGIN: "https://${{web.RAILWAY_PUBLIC_DOMAIN}}",
    },
  });

  // Served as a Railway Website (static, from the CDN). Website type, output directory
  // (apps/web/dist) and fallback file (index.html) are dashboard settings: the IaC SDK has none.
  const web = service("web", {
    source: repo,
    build: "pnpm --filter web build",
    env: {
      VITE_API_URL: "https://${{api.RAILWAY_PUBLIC_DOMAIN}}",
    },
  });

  return project("core", { resources: [api, web] });
});
