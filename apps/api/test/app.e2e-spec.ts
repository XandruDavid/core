import type { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import request from "supertest";
import type { App } from "supertest/types";
import { eq } from "drizzle-orm";
import { AppModule } from "../src/app.module.ts";
import { user } from "../src/auth/auth.schema.ts";
import { db } from "../src/database/database.ts";
import { UploadService } from "../src/uploads/upload.service.ts";

describe("AppModule (e2e)", () => {
  let app: INestApplication<App>;

  beforeEach(async () => {
    const module = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = module.createNestApplication();
    await app.init();
  });

  afterEach(async () => {
    await app.close();
  });

  it("GET /health", async () => {
    await request(app.getHttpServer())
      .get("/health")
      .expect(200)
      .expect({ status: "ok" });
  });
});

describe("Finance accounts (e2e)", () => {
  let app: INestApplication<App>;
  const email = `test-${crypto.randomUUID()}@example.com`;

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = module.createNestApplication();
    await app.init();
  });

  afterAll(async () => {
    await db.delete(user).where(eq(user.email, email));
    await app.close();
  });

  it("needs a session, validates input and returns the user's accounts", async () => {
    const agent = request.agent(app.getHttpServer());

    await agent.get("/finance/accounts").expect(401);

    await agent
      .post("/api/auth/sign-up/email")
      .send({ email, password: "correct-horse-battery", name: "Test" })
      .expect(200);

    await agent
      .post("/finance/accounts")
      .send({ name: "", type: "piggy_bank" })
      .expect(400);
    await agent.get("/finance/accounts/not-a-uuid").expect(400);

    const { body: created } = await agent
      .post("/finance/accounts")
      .send({ name: "  N26 ", type: "checking" })
      .expect(201);
    expect(created).toMatchObject({ name: "N26", onBudget: true });

    await agent.get("/finance/accounts").expect(200, [created]);
  });
});

describe("Uploads (e2e)", () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    // As in main.ts: the auth module's parsers are the only ones.
    app = module.createNestApplication({ bodyParser: false });
    await app.init();
  });

  afterAll(() => app.close());

  it("takes one file per link, for the user who asked for it", async () => {
    const uploads = app.get(UploadService, { strict: false });
    const { uploadId, url } = uploads.create("alice");
    const path = new URL(url).pathname;
    // Bigger than one chunk, with characters of several bytes that chunks can cut through.
    const file = "Café Größe €\n".repeat(20_000);
    const server = app.getHttpServer();

    expect(() => uploads.read("alice", uploadId)).toThrow("hasn't been sent");
    await request(server)
      .put(path)
      .set("Content-Type", "application/x-www-form-urlencoded")
      .send("a=b")
      .expect(415);
    await request(server)
      .put(path)
      .set("Content-Type", "text/csv")
      .send(file)
      .expect(200);
    expect(uploads.read("alice", uploadId)).toBe(file);
    expect(() => uploads.read("bob", uploadId)).toThrow("not found");

    await request(server).put(path).send("again").expect(409);
    await request(server).put("/uploads/unknown").send("x").expect(404);

    const big = new URL(uploads.create("alice").url).pathname;
    await request(server)
      .put(big)
      .set("Content-Type", "text/csv")
      .send("x".repeat(5 * 1024 * 1024 + 1))
      .expect(413);
  });
});
