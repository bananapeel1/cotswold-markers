"use client";

import { getConditionLabel } from "@/data/types";
import { useTrailConditions } from "@/hooks/useTrailConditions";

/** What walkers have reported on the path here. Nothing at all when nobody has. */
export default function ConditionsAlert({ markerId }: { markerId: string }) {
  const { conditions } = useTrailConditions(markerId);
  if (conditions.length === 0) return null;
  return (
    <p className="mx-4 flex items-start gap-2 rounded-md bg-surface-container-lowest p-4 text-sm font-bold leading-snug shadow-ambient">
      <span aria-hidden="true" className="material-symbols-outlined text-error">warning</span>
      Walkers report: {[...new Set(conditions.map((c) => getConditionLabel(c.conditionType)))].join(", ").toLowerCase()}
    </p>
  );
}
