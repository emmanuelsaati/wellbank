import { useQuery } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { first, ledgerSummary } from "@/lib/wb";

export const SESSION_KEY = ["wb-session"];

async function loadSession() {
  const user = await base44.auth.me();
  const email = user?.email;

  const member = first(await base44.entities.Member.filter({ user_email: email }, { limit: 1 }));
  const [hpa, provider, org, agent] = await Promise.all([
    first(await base44.entities.HealthPaymentAccount.filter({ member_email: email }, { limit: 1 })),
    first(await base44.entities.Provider.filter({ user_email: email }, { limit: 1 })),
    first(await base44.entities.Organization.filter({ contact_email: email }, { limit: 1 })),
    first(await base44.entities.CommunityAgent.filter({ user_email: email }, { limit: 1 })),
  ]);

  const summary = member ? await ledgerSummary(email).catch(() => null) : null;

  const appRole =
    (user?.role === "admin" ? "admin" : null) ||
    user?.app_role ||
    (agent
        ? "agent"
        : provider?.status
          ? "provider"
          : org
            ? "employer"
            : "member");

  return { user, member, hpa, provider, org, agent, summary, appRole };
}

export function useSession() {
  return useQuery({
    queryKey: SESSION_KEY,
    queryFn: loadSession,
    staleTime: 15000,
  });
}

export function homeForRole(role) {
  if (role === "admin") return "/admin";
  if (role === "provider") return "/provider";
  if (role === "employer") return "/employer";
  if (role === "institution") return "/institution";
  if (role === "agent") return "/agent";
  return "/app";
}