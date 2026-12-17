export const COMPENSATION = ["paid", "unpaid"] as const;
export const EXPERIENCE = ["student", "entry", "mid", "senior"] as const;

export function matchesOpportunityFilters(
  item: { location: string | null; compensation?: string | null; experience?: string | null },
  filters: { location?: string; compensation?: string; experience?: string },
) {
  const location = filters.location?.trim().toLowerCase();
  return (!location || !!item.location?.toLowerCase().includes(location))
    && (!filters.compensation || item.compensation === filters.compensation)
    && (!filters.experience || item.experience === filters.experience);
}
