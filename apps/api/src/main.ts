import { NestFactory } from "@nestjs/core";
import { AppModule } from "./app.module.js";

const { PORT, WEB_ORIGIN } = process.env;
if (!PORT || !WEB_ORIGIN) {
  throw new Error("PORT and WEB_ORIGIN must be set (see .env.example)");
}

const app = await NestFactory.create(AppModule);
app.enableCors({ origin: WEB_ORIGIN });
await app.listen(PORT);
