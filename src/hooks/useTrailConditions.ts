"use client";

import { useState, useEffect, useCallback } from "react";
import type { TrailConditionReport, TrailConditionType } from "@/data/types";
import { auth } from "@/lib/firebase-client";
import { patientFetch } from "@/lib/patientFetch";

// Two places on a page can show these: one request serves both
const asking = new Map<string, Promise<TrailConditionReport[]>>();
function askOnce(markerId: string) {
  let answer = asking.get(markerId);
  if (!answer) {
    answer = patientFetch(`/api/trail-conditions?markerId=${markerId}`)
      .then((r) => r.json())
      .then((data) => data.conditions || [])
      .finally(() => asking.delete(markerId));
    asking.set(markerId, answer);
  }
  return answer;
}

export function useTrailConditions(markerId: string) {
  const [conditions, setConditions] = useState<TrailConditionReport[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    askOnce(markerId)
      .then(setConditions)
      .catch(() => setConditions([]))
      .finally(() => setLoading(false));
  }, [markerId]);

  const submitCondition = useCallback(
    async (conditionType: TrailConditionType, note?: string, photoUrl?: string, photoStoragePath?: string) => {
      const user = auth.currentUser;
      if (!user) throw new Error("Not authenticated");

      const idToken = await user.getIdToken();
      const res = await fetch("/api/trail-conditions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ markerId, conditionType, note, idToken, photoUrl, photoStoragePath }),
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Failed to submit");
      }

      const data = await res.json();
      // Optimistic update
      setConditions((prev) => [data.condition, ...prev]);
      return data.condition;
    },
    [markerId]
  );

  return { conditions, loading, submitCondition };
}
