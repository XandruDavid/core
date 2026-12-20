import { defineRailway, github, postgres, project, service } from "railway/iac";

// Every push to main builds both services; they go live once GitHub Actions CI passes.
const repo = github("XandruDavid/core", { branch: "main", checkSuites: true });

export default defineRailway(() => {
  const db = postgres("postgres");

  const api = service("api", {
    source: repo,
    build: "pnpm --filter api build",
    start: "pnpm --filter api start",
    healthcheck: "/health",
    domains: ["core-api.xandrudavid.com"],
    env: {
      WEB_ORIGIN: "https://core-app.xandrudavid.com",
      // Postgres's private-network URL, reachable only from services in this project.
      DATABASE_URL: db.env.DATABASE_URL,
    },
  });

  // A Railway Website: its static build is served from the CDN, with no container. The SDK
  // can't create a Website, so this service was created with `railway up --website`.
  const web = service("web", {
    source: repo,
    build: "pnpm --filter web build",
    domains: ["core-app.xandrudavid.com"],
    // Websites are served by Railway's CDN; without this, apply would turn it off.
    cdn: { enabled: true },
    env: {
      // Tells Railpack where the SPA build lands, since we build from the repo root.
      RAILPACK_SPA_OUTPUT_DIR: "apps/web/dist",
      VITE_API_URL: "https://core-api.xandrudavid.com",
    },
  });

  return project("core", { resources: [db, api, web] });
});
