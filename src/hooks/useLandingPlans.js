import { useQuery } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";

export default function useLandingPlans() {
  return useQuery({
    queryKey: ["wb-landing-plans"],
    queryFn: async () => {
      const r = await base44.entities.Plan.filter({ status: "active" }, { sort: "monthly_price", limit: 12 });
      return Array.isArray(r) ? r : r?.items || [];
    },
  });
}