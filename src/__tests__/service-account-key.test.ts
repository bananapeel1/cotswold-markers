import { describe, it, expect } from "vitest";
import { parseServiceAccountKey } from "@/lib/firebase";

describe("parseServiceAccountKey", () => {
  const key = "-----BEGIN PRIVATE KEY-----\nABC\n-----END PRIVATE KEY-----\n";

  it("parses normal JSON with escaped newlines", () => {
    const raw = JSON.stringify({ project_id: "p", private_key: key }, null, 2);
    expect(parseServiceAccountKey(raw)).toEqual({ project_id: "p", private_key: key });
  });

  it("repairs a key whose \\n escapes were expanded into real line breaks (dotenv / vercel env pull)", () => {
    const raw = JSON.stringify({ project_id: "p", private_key: key }, null, 2).replace(/\\n/g, "\n");
    expect(() => JSON.parse(raw)).toThrow();
    expect(parseServiceAccountKey(raw)).toEqual({ project_id: "p", private_key: key });
  });

  it("keeps escaped quotes and backslashes intact", () => {
    const raw = '{\n  "a": "x\\"y\\\\z\nw"\n}';
    expect(parseServiceAccountKey(raw)).toEqual({ a: 'x"y\\z\nw' });
  });
});
