"use client";

import { useState } from "react";

const TEXT = "There’s a hill on the Cotswold Way where people kick each other in the shins. The posts tell you why.";
const LINK = "https://trailtap.uk";

/** The phone's own share sheet, or a copied link where there isn't one. */
export default function TellFriend() {
  const [said, setSaid] = useState("");
  async function send() {
    try {
      if (navigator.share) return await navigator.share({ title: "TrailTap", text: TEXT, url: LINK });
      await navigator.clipboard.writeText(`${TEXT} ${LINK}`);
      setSaid("Copied. Paste it into a message.");
    } catch (e) {
      if ((e as Error).name !== "AbortError") setSaid("Send them trailtap.uk");
    }
  }
  return (
    <>
      <span role="status">{said}</span>
      <button type="button" className="po-btn" onClick={send}>
        Send it to a friend
      </button>
    </>
  );
}
