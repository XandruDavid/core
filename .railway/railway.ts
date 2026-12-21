import { defineRailway, github, postgres, project, service } from "railway/iac";

// Every push to main builds both services; they go live once GitHub Actions CI passes.
const repo = github("XandruDavid/core", { branch: "main", checkSuites: true });

export default defineRailway(() => {
  const db = postgres("postgres");

  const api = service("api", {
    source: repo,
    // Bun runs the TypeScript source directly, so there is nothing to compile: the build step only
    // typechecks, so a type error still stops the deploy.
    build: "bun --cwd apps/api run typecheck",
    start: "bun --cwd apps/api run start",
    // Runs pending migrations before the new version goes live; a failure stops the deploy.
    preDeploy: "bun --cwd apps/api run db:migrate",
    healthcheck: "/health",
    domains: ["core-api.xandrudavid.com"],
    env: {
      WEB_ORIGIN: "https://core-app.xandrudavid.com",
      // Postgres's private-network URL, reachable only from services in this project.
      DATABASE_URL: db.env.DATABASE_URL,
      BETTER_AUTH_URL: "https://core-api.xandrudavid.com",
      // Generated once by Railway and sealed: never shown in the dashboard, plans or the repo.
      BETTER_AUTH_SECRET: { generator: "${{secret(64)}}", isSealed: true },
    },
  });

  // A Railway Website: its static build is served from the CDN, with no container. The SDK
  // can't create a Website, so this service was created with `railway up --website`.
  const web = service("web", {
    source: repo,
    build: "bun --cwd apps/web run build",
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
