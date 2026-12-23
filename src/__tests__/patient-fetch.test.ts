import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { patientFetch } from "@/lib/patientFetch";

const answer = (status: number) => new Response("{}", { status });

describe("patientFetch", () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("asks again when the host refuses, with the same body", async () => {
    const fetch = vi.fn().mockResolvedValueOnce(answer(429)).mockResolvedValueOnce(answer(429)).mockResolvedValue(answer(201));
    vi.stubGlobal("fetch", fetch);
    const init = { method: "POST", body: '{"markerId":"a"}' };
    const res = patientFetch("/api/scan", init, { now: true });
    await vi.runAllTimersAsync();
    expect((await res).status).toBe(201);
    expect(fetch.mock.calls).toEqual(Array(3).fill(["/api/scan", init]));
  });

  it("gives up in the end, and never repeats any other answer", async () => {
    const refused = vi.fn(async () => answer(429));
    vi.stubGlobal("fetch", refused);
    const res = patientFetch("/a");
    await vi.runAllTimersAsync();
    expect((await res).status).toBe(429);
    expect(refused).toHaveBeenCalledTimes(4);

    const broken = vi.fn(async () => answer(500));
    vi.stubGlobal("fetch", broken);
    expect((await patientFetch("/b")).status).toBe(500);
    expect(broken).toHaveBeenCalledTimes(1);
  });

  it("runs three at a time, also after one has failed", async () => {
    let now = 0;
    let most = 0;
    vi.stubGlobal("fetch", async (url: string) => {
      most = Math.max(most, ++now);
      await new Promise((r) => setTimeout(r, 100));
      now--;
      if (url === "/0") throw new Error("no signal");
      return answer(200);
    });
    const all = Promise.allSettled(Array.from({ length: 10 }, (_, i) => patientFetch(`/${i}`)));
    await vi.runAllTimersAsync();
    expect((await all).filter((r) => r.status === "fulfilled")).toHaveLength(9);
    expect(most).toBe(3);
  });
});
