"use client";

import { useState, useEffect, useCallback } from "react";
import { onAuthStateChanged, type User } from "firebase/auth";
import { auth, getAppCheckToken } from "@/lib/firebase-client";
import { checkBadges, calculateStreak, type ScanEntry, type StreakData } from "@/lib/badges";
import { useGameConfig } from "@/hooks/useGameConfig";
import { patientFetch } from "@/lib/patientFetch";

interface UserScanData {
  scans: ScanEntry[];
  badges: string[];
  streak: StreakData;
  xp: number;
  loading: boolean;
  /** The scans come from their account. Otherwise they are this phone's, and a missing time reads as now. */
  signedIn: boolean;
  displayName: string;
  scannedMarkerIds: string[];
  recordScan: (
    markerId: string,
    weather?: { temp?: number; code?: number; isRaining?: boolean },
    source?: string
  ) => Promise<string[]>;
}

export function useUserScans(): UserScanData {
  // Admin-tunable milestone thresholds — used for the locally-computed badges
  // of anonymous walkers (signed-in badges come from the server, which loads
  // the same config).
  const { milestoneThresholds, completionistDays } = useGameConfig();
  const badgeConfig = { milestoneThresholds, completionistDays };
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [scans, setScans] = useState<ScanEntry[]>([]);
  const [badges, setBadges] = useState<string[]>([]);
  const [streak, setStreak] = useState<StreakData>({ current: 0, best: 0, lastScanDate: null });
  const [xp, setXp] = useState(0);
  const [loading, setLoading] = useState(true);

  // Listen for auth state independently (no AuthProvider dependency)
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => {
      setUser(u);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  // Load scan data once auth state is known
  useEffect(() => {
    if (!authReady) return;
    if (user) {
      // Authenticated — load from server
      patientFetch("/api/user/scans", undefined, { now: true })
        .then((r) => r.json())
        .then((data) => {
          setScans(data.scans || []);
          setBadges(data.badges || []);
          setStreak(data.streak || { current: 0, best: 0, lastScanDate: null });
          setXp(data.xp || 0);
          setLoading(false);
        })
        .catch(() => setLoading(false));
    } else {
      // Not authenticated — fall back to localStorage
      const stored = localStorage.getItem("trailtap-scanned");
      const parsed: string[] = stored ? JSON.parse(stored) : [];
      const timestamps = JSON.parse(localStorage.getItem("trailtap-scan-times") || "{}");

      const localScans: ScanEntry[] = parsed.map((id) => ({
        markerId: id,
        timestamp: timestamps[id] || new Date().toISOString(),
      }));

      setScans(localScans);
      setBadges(checkBadges(localScans, undefined, badgeConfig));
      setStreak(calculateStreak(localScans));
      setLoading(false);
    }
  }, [user, authReady]);

  const scannedMarkerIds = scans.map((s) => s.markerId);

  const recordScan = useCallback(
    async (
      markerId: string,
      weather?: { temp?: number; code?: number; isRaining?: boolean },
      source: string = "direct"
    ): Promise<string[]> => {
      // Already scanned this marker
      if (scannedMarkerIds.includes(markerId)) return [];

      if (user) {
        // Authenticated — send to API with ID token
        const idToken = await auth.currentUser?.getIdToken();
        const appCheck = await getAppCheckToken();
        const headers: Record<string, string> = { "Content-Type": "application/json" };
        if (appCheck) headers["X-Firebase-AppCheck"] = appCheck;
        const res = await patientFetch("/api/scan", {
          method: "POST",
          headers,
          body: JSON.stringify({ markerId, source, weather, idToken }),
          keepalive: true,
        }, { now: true });
        const data = await res.json();
        const newBadges: string[] = data.newBadges || [];

        // Optimistically update local state
        const newScan: ScanEntry = { markerId, timestamp: new Date().toISOString(), weather };
        setScans((prev) => [...prev, newScan]);
        if (newBadges.length > 0) {
          setBadges((prev) => [...new Set([...prev, ...newBadges])]);
        }

        return newBadges;
      } else {
        // Not authenticated — localStorage + API for global count
        const stored = localStorage.getItem("trailtap-scanned");
        const parsed: string[] = stored ? JSON.parse(stored) : [];
        parsed.push(markerId);
        localStorage.setItem("trailtap-scanned", JSON.stringify(parsed));

        const timestamps = JSON.parse(localStorage.getItem("trailtap-scan-times") || "{}");
        timestamps[markerId] = new Date().toISOString();
        localStorage.setItem("trailtap-scan-times", JSON.stringify(timestamps));

        // Still record global count
        getAppCheckToken().then((appCheck) => {
          const headers: Record<string, string> = { "Content-Type": "application/json" };
          if (appCheck) headers["X-Firebase-AppCheck"] = appCheck;
          return patientFetch("/api/scan", {
            method: "POST",
            headers,
            body: JSON.stringify({ markerId, source }),
            keepalive: true,
          }, { now: true });
        });

        const newScan: ScanEntry = { markerId, timestamp: new Date().toISOString() };
        setScans((prev) => {
          const updated = [...prev, newScan];
          const computed = checkBadges(updated, undefined, badgeConfig);
          const prevBadges = checkBadges(prev, undefined, badgeConfig);
          const newlyEarned = computed.filter((b) => !prevBadges.includes(b));
          setBadges(computed);
          setStreak(calculateStreak(updated));
          return updated;
        });

        return [];
      }
    },
    [user, scannedMarkerIds]
  );

  return { scans, badges, streak, xp, loading, signedIn: !!user, displayName: user?.displayName ?? "", scannedMarkerIds, recordScan };
}
