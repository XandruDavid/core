import type { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import request from "supertest";
import type { App } from "supertest/types";
import { eq } from "drizzle-orm";
import { AppModule } from "../src/app.module.ts";
import { user } from "../src/auth/auth.schema.ts";
import { db } from "../src/database/database.ts";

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
