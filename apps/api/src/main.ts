import { NestFactory } from "@nestjs/core";
import { AppModule } from "./app.module.js";
import { env } from "./env.js";

// Better Auth parses its own request bodies; the auth module re-adds parsers for other routes.
const app = await NestFactory.create(AppModule, { bodyParser: false });
// credentials: the web app sends the session cookie cross-origin.
app.enableCors({ origin: env.WEB_ORIGIN, credentials: true });
await app.listen(env.PORT);
