import React, { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Phone, MessageCircle, MapPin, Search, Users, ArrowRight } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { normalizePhone } from "@/lib/phone";
import Logo from "@/components/Logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const REGIONS = ["Western Area", "Northern Province", "Southern Province", "Eastern Province"];

const initials = (name = "") =>
  name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();

export default function AgentLocator() {
  const [term, setTerm] = useState("");
  const [region, setRegion] = useState("all");

  const { data: agents = [], isLoading } = useQuery({
    queryKey: ["wb-public-agents"],
    queryFn: async () => {
      const r = await base44.entities.CommunityAgent.filter(
        { status: "active" },
        { sort: "full_name", limit: 200 }
      );
      return Array.isArray(r) ? r : r?.items || [];
    },
  });

  const visible = useMemo(() => {
    const needle = term.trim().toLowerCase();
    return agents.filter((agent) => {
      const inRegion = region === "all" || agent.region === region;
      const matches =
        !needle ||
        [agent.full_name, agent.community, agent.city, agent.agent_code]
          .filter(Boolean)
          .some((value) => String(value).toLowerCase().includes(needle));
      return inRegion && matches;
    });
  }, [agents, term, region]);

  return (
    <div className="min-h-screen overflow-x-hidden bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex h-16 max-w-[1180px] items-center justify-between px-4 sm:h-20 sm:px-8">
          <Link to="/" aria-label="Wellbank home">
            <Logo size="md" />
          </Link>
          <div className="flex items-center gap-2 sm:gap-3">
            <Link
              to="/login"
              className="rounded-lg px-3 py-2.5 text-sm font-semibold text-secondary transition hover:bg-slate-100 sm:px-4"
            >
              Sign in
            </Link>
            <Link
              to="/register"
              className="rounded-lg bg-[#F337A8] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#d92a93]"
            >
              Create account
            </Link>
          </div>
        </div>
      </header>

      <section className="wb-navy px-5 py-12 sm:px-8 sm:py-16">
        <div className="mx-auto max-w-[1180px]">
          <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.06] px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#ffafd3]">
            <Users className="h-3 w-3" /> Community agents
          </span>
          <h1 className="mt-5 max-w-2xl font-heading text-3xl font-extrabold leading-[1.08] tracking-[-0.035em] text-white sm:text-[2.6rem]">
            No email? An agent can help you in person.
          </h1>
          <p className="mt-4 max-w-xl text-sm leading-relaxed text-white/60 sm:text-base">
            Community agents open accounts, collect payments and pay for care on your behalf. Find the one closest to
            you and give them a call.
          </p>
        </div>
      </section>

      <main className="mx-auto max-w-[1180px] px-4 py-8 sm:px-8 sm:py-10">
        <div className="wb-card flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:p-5">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input
              value={term}
              onChange={(e) => setTerm(e.target.value)}
              placeholder="Search by town, community or agent name"
              className="h-12 pl-9"
            />
          </div>
          <Select value={region} onValueChange={setRegion}>
            <SelectTrigger className="h-12 sm:w-[15rem]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All regions</SelectItem>
              {REGIONS.map((r) => (
                <SelectItem key={r} value={r}>
                  {r}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {isLoading ? (
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-44 animate-pulse rounded-2xl border border-slate-200 bg-white" />
            ))}
          </div>
        ) : visible.length === 0 ? (
          <div className="mt-6 rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
            <Users className="mx-auto h-7 w-7 text-slate-300" />
            <p className="mt-3 font-heading text-sm font-bold text-secondary">No agent listed here yet</p>
            <p className="mx-auto mt-1 max-w-sm text-sm text-slate-500">
              {agents.length === 0
                ? "Community agents are being onboarded. Call Wellbank and we will connect you with one."
                : "Try another town or region, or clear your search."}
            </p>
            <Link to="/register" className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-[#b10076]">
              Become a community agent <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        ) : (
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {visible.map((agent) => {
              const tel = `+${normalizePhone(agent.phone)}`;
              return (
                <div key={agent.id} className="wb-card flex flex-col p-5">
                  <div className="flex items-start gap-3">
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#FCE8F4] text-[13px] font-bold text-[#b10076]">
                      {initials(agent.full_name)}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate font-heading text-[15px] font-bold text-secondary">{agent.full_name}</p>
                      <p className="mt-0.5 flex items-center gap-1 text-[11.5px] text-slate-500">
                        <MapPin className="h-3 w-3 shrink-0" />
                        <span className="truncate">
                          {[agent.community, agent.city].filter(Boolean).join(" · ") || agent.region || "Sierra Leone"}
                        </span>
                      </p>
                      {agent.agent_code ? (
                        <p className="mt-1 font-mono text-[10.5px] uppercase tracking-[0.12em] text-slate-400">
                          {agent.agent_code}
                        </p>
                      ) : null}
                    </div>
                  </div>

                  <p className="mt-4 text-[12px] font-semibold text-secondary tnum">{agent.phone || "No number listed"}</p>

                  <div className="mt-3 grid grid-cols-2 gap-2">
                    <a
                      href={agent.phone ? `tel:${tel}` : undefined}
                      aria-disabled={!agent.phone}
                      className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg bg-[#F337A8] text-[12.5px] font-semibold text-white transition hover:bg-[#d92a93] aria-disabled:pointer-events-none aria-disabled:opacity-50"
                    >
                      <Phone className="h-3.5 w-3.5" /> Call
                    </a>
                    <a
                      href={agent.phone ? `https://wa.me/${normalizePhone(agent.phone)}` : undefined}
                      target="_blank"
                      rel="noreferrer"
                      aria-disabled={!agent.phone}
                      className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg border border-slate-300 text-[12.5px] font-semibold text-secondary transition hover:border-slate-400 aria-disabled:pointer-events-none aria-disabled:opacity-50"
                    >
                      <MessageCircle className="h-3.5 w-3.5" /> WhatsApp
                    </a>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <div className="mt-8 flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-[12px] leading-relaxed text-slate-500">
            An agent can open your account with their email — you keep signing in with your own phone number.
          </p>
          <Link to="/register">
            <Button variant="outline" className="h-10 w-full sm:w-auto">
              Become a community agent
            </Button>
          </Link>
        </div>
      </main>
    </div>
  );
}