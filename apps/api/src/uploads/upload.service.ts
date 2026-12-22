import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { env } from "../env.ts";

const lifetime = 60 * 60 * 1000;

interface Upload {
  userId: string;
  expiresAt: number;
  // Missing until the file arrives.
  content?: string;
}

// Lets an agent hand over a file without writing it out as a tool argument: a tool gives it a link,
// it sends the file there, and passes the upload's id to the tool that needs the file. Files are
// kept in memory for an hour at most, so a restart drops them.
@Injectable()
export class UploadService {
  private readonly uploads = new Map<string, Upload>();

  // The url takes one file. Its id can't be guessed, so whoever has it needs no other credentials.
  create(userId: string): { uploadId: string; url: string } {
    for (const [id, { expiresAt }] of this.uploads) {
      if (expiresAt <= Date.now()) this.uploads.delete(id);
    }
    const uploadId = Buffer.from(
      crypto.getRandomValues(new Uint8Array(32)),
    ).toString("base64url");
    this.uploads.set(uploadId, { userId, expiresAt: Date.now() + lifetime });
    return { uploadId, url: `${env.BETTER_AUTH_URL}/uploads/${uploadId}` };
  }

  // Checks that an upload still waits for its file.
  assertOpen(uploadId: string): Upload {
    const upload = this.find(uploadId);
    if (upload.content !== undefined) {
      throw new ConflictException("This upload already has its file");
    }
    return upload;
  }

  receive(uploadId: string, content: string): void {
    if (!content) throw new BadRequestException("The file is empty");
    this.assertOpen(uploadId).content = content;
  }

  // The user's uploaded file, as text.
  read(userId: string, uploadId: string): string {
    const upload = this.find(uploadId);
    if (upload.userId !== userId) throw missing();
    if (upload.content === undefined) {
      throw new BadRequestException("The file hasn't been sent to its url yet");
    }
    return upload.content;
  }

  private find(uploadId: string): Upload {
    const upload = this.uploads.get(uploadId);
    if (!upload || upload.expiresAt <= Date.now()) throw missing();
    return upload;
  }
}

const missing = () =>
  new NotFoundException("Upload not found or expired; create a new one");
