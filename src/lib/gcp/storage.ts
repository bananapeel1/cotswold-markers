/**
 * Minimal stand-in for `firebase-admin/storage` (Google Cloud Storage JSON API),
 * covering bucket(name).file(path).save / makePublic / delete.
 */
import { getApp, googleFetch, GoogleApiError, type App } from "./app";

const API = "https://storage.googleapis.com/storage/v1";
const UPLOAD_API = "https://storage.googleapis.com/upload/storage/v1";

export interface SaveOptions {
  metadata?: { contentType?: string; cacheControl?: string };
}

export class File {
  constructor(readonly bucket: Bucket, readonly name: string) {}

  private get objectUrl(): string {
    return `${API}/b/${encodeURIComponent(this.bucket.name)}/o/${encodeURIComponent(this.name)}`;
  }

  async save(data: string | Uint8Array | ArrayBuffer, options: SaveOptions = {}): Promise<void> {
    const metadata = {
      name: this.name,
      ...(options.metadata?.contentType && { contentType: options.metadata.contentType }),
      ...(options.metadata?.cacheControl && { cacheControl: options.metadata.cacheControl }),
    };
    const bytes =
      typeof data === "string" ? new TextEncoder().encode(data) : data instanceof ArrayBuffer ? new Uint8Array(data) : data;

    // multipart/related: JSON metadata part, then the file bytes
    const boundary = `trailtap-${crypto.randomUUID()}`;
    const head = new TextEncoder().encode(
      `--${boundary}\r\ncontent-type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(metadata)}\r\n` +
        `--${boundary}\r\ncontent-type: ${options.metadata?.contentType ?? "application/octet-stream"}\r\n\r\n`
    );
    const tail = new TextEncoder().encode(`\r\n--${boundary}--`);
    const body = new Uint8Array(head.length + bytes.length + tail.length);
    body.set(head, 0);
    body.set(bytes, head.length);
    body.set(tail, head.length + bytes.length);

    await googleFetch(
      this.bucket.app,
      `${UPLOAD_API}/b/${encodeURIComponent(this.bucket.name)}/o?uploadType=multipart`,
      { method: "POST", headers: { "content-type": `multipart/related; boundary=${boundary}` }, body }
    );
  }

  /** Grants allUsers read access (same as firebase-admin's file.makePublic()). */
  async makePublic(): Promise<void> {
    await googleFetch(this.bucket.app, `${this.objectUrl}/acl`, {
      method: "POST",
      body: JSON.stringify({ entity: "allUsers", role: "READER" }),
    });
  }

  async delete(options: { ignoreNotFound?: boolean } = {}): Promise<void> {
    try {
      await googleFetch(this.bucket.app, this.objectUrl, { method: "DELETE" });
    } catch (e) {
      if (options.ignoreNotFound && e instanceof GoogleApiError && e.httpStatus === 404) return;
      throw e;
    }
  }
}

export class Bucket {
  constructor(readonly app: App, readonly name: string) {}
  file(path: string): File {
    return new File(this, path);
  }
}

export class Storage {
  constructor(readonly app: App) {}
  bucket(name: string): Bucket {
    return new Bucket(this.app, name);
  }
}

export function getStorage(app: App = getApp()): Storage {
  return new Storage(app);
}
