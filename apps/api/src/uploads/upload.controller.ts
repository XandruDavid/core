import {
  Controller,
  Param,
  PayloadTooLargeException,
  Put,
  Req,
  UnsupportedMediaTypeException,
} from "@nestjs/common";
import { AllowAnonymous } from "@thallesp/nestjs-better-auth";
import type { Request } from "express";
import { UploadService } from "./upload.service.ts";

const maxBytes = 5 * 1024 * 1024;

// Takes the file for an upload an MCP tool created. The url is the credential.
@AllowAnonymous()
@Controller("uploads")
export class UploadController {
  constructor(private readonly uploads: UploadService) {}

  @Put(":id")
  async receive(
    @Param("id") id: string,
    @Req() request: Request,
  ): Promise<{ uploadId: string; bytes: number }> {
    this.uploads.assertOpen(id);
    // A form or JSON body was already parsed, so the file as it was is gone.
    if (request.readableEnded) {
      throw new UnsupportedMediaTypeException(
        "Send the file itself as the body, as curl -T does",
      );
    }
    const chunks: Buffer[] = [];
    let bytes = 0;
    for await (const chunk of request) {
      const part = Buffer.from(chunk);
      bytes += part.length;
      if (bytes > maxBytes) {
        throw new PayloadTooLargeException("The file is larger than 5 MB");
      }
      chunks.push(part);
    }
    this.uploads.receive(id, new TextDecoder().decode(Buffer.concat(chunks)));
    return { uploadId: id, bytes };
  }
}
