import { NestFactory } from "@nestjs/core";
import { AppModule } from "./app.module.js";

const { PORT, WEB_ORIGIN } = process.env;
if (!PORT || !WEB_ORIGIN) {
  throw new Error("PORT and WEB_ORIGIN must be set (see .env.example)");
}

// Better Auth parses its own request bodies; the auth module re-adds parsers for other routes.
const app = await NestFactory.create(AppModule, { bodyParser: false });
// credentials: the web app sends the session cookie cross-origin.
app.enableCors({ origin: WEB_ORIGIN, credentials: true });
await app.listen(PORT);
