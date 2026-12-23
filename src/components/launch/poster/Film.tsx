"use client";

import { useEffect, useRef, useState } from "react";

const SRC = "/launch/painted/first-day.mp4";

/**
 * The launch film behind one big play button. The host can't send part of a file,
 * which Safari insists on for video, so the whole film (about 10 MB) is fetched
 * when it is asked for, and played from memory.
 */
export default function Film() {
  const [state, setState] = useState<"still" | "coming" | "ready" | "playing" | "failed">("still");
  const [done, setDone] = useState(0);
  const video = useRef<HTMLVideoElement>(null);
  const made = useRef("");
  useEffect(() => () => URL.revokeObjectURL(made.current), []);

  async function play() {
    const el = video.current;
    if (!el || state === "coming") return;
    try {
      if (!made.current) {
        setState("coming");
        const res = await fetch(SRC);
        if (!res.ok || !res.body) throw new Error(String(res.status));
        const size = Number(res.headers.get("content-length")) || 9824418;
        const reader = res.body.getReader();
        const parts: BlobPart[] = [];
        for (let got = 0; ; ) {
          const { done: end, value } = await reader.read();
          if (end) break;
          parts.push(value);
          got += value.length;
          setDone(Math.min(99, Math.round((got / size) * 100)));
        }
        made.current = URL.createObjectURL(new Blob(parts, { type: "video/mp4" }));
        el.src = made.current;
      }
    } catch {
      return setState("failed");
    }
    // After a slow download a phone may want a second press before it plays sound
    el.play().then(
      () => setState("playing"),
      () => setState("ready"),
    );
  }

  const word = { still: "Play the film", coming: `Getting the film: ${done}%`, ready: "Ready. Press to play", failed: "That didn\u2019t work. Try again", playing: "" }[state];
  return (
    <div className="po-film">
      <video
        ref={video}
        controls={state === "playing"}
        playsInline
        preload="none"
        poster="/launch/painted/kick-colour.webp"
        width={1280}
        height={720}
        aria-label="A walker's first day on the Cotswold Way, an animated film of 90 seconds with captions"
      />
      {state !== "playing" && (
        <button type="button" onClick={play}>
          <span className="po-btn po-main">
            <i aria-hidden="true" />
            {word}
          </span>
        </button>
      )}
    </div>
  );
}
