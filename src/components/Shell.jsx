import React, { useEffect, useState } from "react";
import { Link, NavLink, Navigate, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  LayoutDashboard,
  Wallet,
  Stethoscope,
  ReceiptText,
  UserRound,
  QrCode,
  ShieldCheck,
  Building2,
  Users,
  FileBarChart,
  Banknote,
  SlidersHorizontal,
  ScrollText,
  Store as StoreIcon,
  Bell,
  LogOut,
  Inbox,
  ListChecks,
  GraduationCap,
  HandCoins,
  UserPlus,
  Trash2,
  ShoppingBag,
  Pill,
  MoreHorizontal,
  TrendingUp,
} from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useSession, SESSION_KEY } from "@/hooks/useSession";
import { archiveNotification, fetchNotifications, markAllNotificationsRead } from "@/lib/notify";
import { LOGO_URL } from "@/lib/brand";
import LaunchSplash from "@/components/LaunchSplash";
import { cn } from "@/lib/utils";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";

const NAV = {
  member: [
    { to: "/app", label: "Home", icon: LayoutDashboard, end: true },
    { to: "/app/credits", label: "Health Credits", icon: Wallet },
    { to: "/app/healthcare", label: "Healthcare", icon: Stethoscope },
    { to: "/app/family", label: "Family", icon: Users },
    { to: "/app/care", label: "Care store", icon: ShoppingBag },
    { to: "/app/pharmacy", label: "Pharmacy", icon: Pill },
    { to: "/app/transactions", label: "Receipts", icon: ReceiptText },
    { to: "/app/profile", label: "Profile", icon: UserRound },
  ],
  provider: [
    { to: "/provider", label: "Dashboard", icon: LayoutDashboard, end: true },
    { to: "/provider/store", label: "My store", icon: StoreIcon },
    { to: "/provider/verify", label: "Verify member", icon: QrCode },
    { to: "/provider/requests", label: "Service requests", icon: ListChecks },
    { to: "/provider/pharmacy", label: "Pharmacy orders", icon: Pill },
    { to: "/provider/profile", label: "Facility", icon: Building2 },
  ],
  employer: [
    { to: "/employer", label: "Overview", icon: LayoutDashboard, end: true },
    { to: "/employer/members", label: "People", icon: Users },
    { to: "/employer/contributions", label: "Contributions", icon: Banknote },
    { to: "/employer/reports", label: "Reports", icon: FileBarChart },
  ],
  institution: [
    { to: "/institution", label: "Overview", icon: LayoutDashboard, end: true },
    { to: "/institution/students", label: "Students", icon: GraduationCap },
    { to: "/institution/contributions", label: "Fee funding", icon: Banknote },
    { to: "/institution/reports", label: "Reports", icon: FileBarChart },
  ],
  agent: [
    { to: "/agent", label: "Dashboard", icon: LayoutDashboard, end: true },
    { to: "/agent/register", label: "Register member", icon: UserPlus },
    { to: "/agent/pay", label: "Take payment", icon: HandCoins },
    { to: "/agent/transactions", label: "Payments", icon: ReceiptText },
  ],
  admin: [
    { to: "/admin", label: "Overview", icon: LayoutDashboard, end: true },
    { to: "/admin/plans", label: "Plans & pricing", icon: SlidersHorizontal },
    { to: "/admin/provider-plans", label: "Provider rates", icon: HandCoins },
    { to: "/admin/rate-benchmarks", label: "Rate benchmarks", icon: TrendingUp },
    { to: "/admin/care-products", label: "Care prices", icon: ShoppingBag },
    { to: "/admin/family", label: "Family cover", icon: Users },
    { to: "/admin/care-orders", label: "Care orders", icon: ShoppingBag },
    { to: "/admin/notifications", label: "Notifications", icon: Bell },
    { to: "/admin/providers", label: "Providers", icon: Stethoscope },
    { to: "/admin/members", label: "People", icon: Users },
    { to: "/admin/transactions", label: "Ledger", icon: ReceiptText },
    { to: "/admin/audit", label: "Audit", icon: ScrollText },
  ],
};

// Pages that get a direct tab on the phone bottom bar; everything else is in "More".
const MOBILE_PRIORITY = {
  member: ["/app", "/app/care", "/app/pharmacy"],
  provider: ["/provider", "/provider/store", "/provider/requests"],
  employer: ["/employer", "/employer/members", "/employer/contributions"],
  institution: ["/institution", "/institution/students", "/institution/contributions"],
  agent: ["/agent", "/agent/pay", "/agent/transactions"],
  admin: ["/admin", "/admin/care-products", "/admin/providers"],
};

function useIsMobile() {
  const [mobile, setMobile] = useState(
    typeof window !== "undefined" ? window.matchMedia("(max-width: 1023px)").matches : false
  );
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 1023px)");
    const onChange = (e) => setMobile(e.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);
  return mobile;
}

function OpeningSplash() {
  const [show, setShow] = useState(() => {
    try {
      return sessionStorage.getItem("wb-opened") !== "1";
    } catch {
      return true;
    }
  });
  useEffect(() => {
    if (!show) return;
    try {
      sessionStorage.setItem("wb-opened", "1");
    } catch {
      /* ignore */
    }
  }, [show]);

  if (!show) return null;
  return <LaunchSplash onDone={() => setShow(false)} />;
}

function NotificationsMenu({ email }) {
  const [open, setOpen] = useState(false);
  const qc = useQueryClient();
  const { data = [] } = useQuery({
    queryKey: ["wb-notifications", email],
    queryFn: () => fetchNotifications(email),
    enabled: !!email,
    refetchInterval: 60000,
  });
  const unread = data.filter((n) => !n.read).length;

  const openMenu = async () => {
    setOpen((v) => !v);
    if (!open && unread) {
      await markAllNotificationsRead(data.filter((n) => !n.read));
      qc.invalidateQueries({ queryKey: ["wb-notifications", email] });
    }
  };

  const removeOne = async (id) => {
    await archiveNotification(id);
    qc.invalidateQueries({ queryKey: ["wb-notifications", email] });
  };

  return (
    <div className="relative">
      <button
        type="button"
        onClick={openMenu}
        aria-label="Notifications"
        className="relative flex h-11 w-11 items-center justify-center rounded-full text-slate-500 transition hover:bg-slate-100 hover:text-secondary"
      >
        <Bell className="h-[18px] w-[18px]" />
        {unread > 0 && (
          <span className="absolute right-2.5 top-2.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#F337A8] px-1 text-[9px] font-bold text-white">
            {unread}
          </span>
        )}
      </button>
      {open && (
        <>
          <button
            type="button"
            aria-label="Close notifications"
            className="fixed inset-0 z-10 cursor-default"
            onClick={() => setOpen(false)}
          />
          <div className="absolute right-0 z-20 mt-2 w-[min(20rem,calc(100vw-2rem))] overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl">
            <div className="border-b border-slate-100 px-4 py-3">
              <p className="text-xs font-semibold uppercase tracking-[0.12em] text-slate-400">
                Notifications
              </p>
            </div>
            <div className="max-h-80 overflow-y-auto">
              {data.length === 0 ? (
                <div className="px-4 py-8 text-center">
                  <Inbox className="mx-auto h-6 w-6 text-slate-300" />
                  <p className="mt-2 text-xs text-slate-500">Nothing yet.</p>
                </div>
              ) : (
                data.map((n) => (
                  <div key={n.id} className="flex items-start gap-2 border-b border-slate-50 px-4 py-3 last:border-0">
                    <div className="min-w-0 flex-1">
                      <p className="text-[13px] font-semibold text-secondary">{n.title}</p>
                      <p className="mt-0.5 text-[11px] leading-relaxed text-slate-500">{n.body}</p>
                    </div>
                    <button
                      type="button"
                      aria-label={`Delete ${n.title}`}
                      onClick={() => removeOne(n.id)}
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-slate-400 transition hover:bg-red-50 hover:text-red-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}

function NavTab({ item }) {
  return (
    <NavLink
      to={item.to}
      end={item.end}
      className={({ isActive }) =>
        cn(
          "flex min-h-[48px] flex-1 flex-col items-center justify-center gap-1 rounded-lg px-1 py-1 text-[9.5px] font-semibold transition",
          isActive ? "text-[#E8267F]" : "text-slate-400"
        )
      }
    >
      {({ isActive }) => (
        <>
          <item.icon className={cn("h-[19px] w-[19px]", isActive && "text-[#E8267F]")} />
          <span className="truncate">{item.label}</span>
        </>
      )}
    </NavLink>
  );
}

export default function Shell() {
  const isMobile = useIsMobile();
  const navigate = useNavigate();
  const location = useLocation();
  const { data: session, isLoading } = useSession();
  const [moreOpen, setMoreOpen] = useState(false);

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-slate-200 border-t-[#F337A8]" />
      </div>
    );
  }

  const role = session?.appRole || "member";
  const isPlatformAdmin = session?.user?.role === "admin";
  if (role === "member" && !session?.member && !isPlatformAdmin) return <Navigate to="/onboarding" replace />;

  const roleHome =
    role === "admin"
      ? "/admin"
      : role === "provider"
        ? "/provider"
        : role === "employer"
          ? "/employer"
          : role === "institution"
            ? "/institution"
            : role === "agent"
              ? "/agent"
              : "/app";
  if (role !== "member" && location.pathname.startsWith("/app")) {
    return <Navigate to={roleHome} replace />;
  }
  if (role === "member" && /^\/(admin|employer|provider|institution|agent)/.test(location.pathname) && !isPlatformAdmin) {
    return <Navigate to="/app" replace />;
  }
  if (role === "provider" && !session?.provider) return <Navigate to="/onboarding" replace />;
  if (role === "employer" && !session?.org) return <Navigate to="/onboarding" replace />;
  if (role === "institution" && !session?.org) return <Navigate to="/onboarding" replace />;
  if (role === "agent" && !session?.agent) return <Navigate to="/onboarding" replace />;

  // No cover until the first plan payment clears: send them to pay for a plan.
  const needsPlan =
    role === "member" &&
    !!session?.member &&
    !session.member.plan_id &&
    !session.member.org_id;
  if (needsPlan && !["/app/plans", "/app/profile"].includes(location.pathname)) {
    return <Navigate to="/app/plans" replace />;
  }

  const baseNav = NAV[role] || NAV.member;
  const nav =
    isPlatformAdmin && role !== "admin"
      ? [...baseNav, { to: "/admin", label: "Admin console", icon: ShieldCheck, end: true }]
      : baseNav;

  const fab =
    role === "member"
      ? { to: "/app/id", label: "Wellbank ID", icon: QrCode }
      : role === "provider"
        ? { to: "/provider/verify", label: "Verify member", icon: QrCode }
        : role === "agent"
          ? { to: "/agent/pay", label: "Take payment", icon: HandCoins }
          : role === "admin"
            ? { to: "/admin/members", label: "People", icon: Users }
            : { to: (nav[1] || nav[0]).to, label: (nav[1] || nav[0]).label, icon: (nav[1] || nav[0]).icon };
  const preferredTabs = (MOBILE_PRIORITY[role] || [])
    .map((to) => nav.find((item) => item.to === to))
    .filter(Boolean);
  const mobileTabs = (preferredTabs.length ? preferredTabs : nav).slice(0, 3);
  const leftTabs = mobileTabs.slice(0, 2);
  const rightTabs = mobileTabs.slice(2);
  const user = session?.user;
  const initials = (user?.full_name || user?.email || "W").slice(0, 1).toUpperCase();

  const signOut = async () => {
    await base44.auth.logout();
    navigate("/login");
  };

  if (session?.user?.disabled) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 px-6">
        <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-6 text-center">
          <p className="font-heading text-lg font-extrabold text-secondary">This account has been closed</p>
          <p className="mt-2 text-[12px] leading-relaxed text-slate-500">
            The account was deleted. If this was a mistake, contact Wellbank support.
          </p>
          <button
            type="button"
            onClick={signOut}
            className="mt-4 h-10 w-full rounded-lg bg-[#E8267F] text-[12px] font-semibold text-white"
          >
            Sign out
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <OpeningSplash />

      {/* Desktop sidebar */}
      {!isMobile && (
        <aside className="fixed inset-y-0 left-0 z-30 hidden w-[248px] flex-col border-r border-slate-200 bg-white lg:flex">
          <div className="flex h-20 items-center px-6">
            <Link to={nav[0].to} aria-label="Wellbank home" className="block">
              <img src={LOGO_URL} alt="Wellbank" className="h-9 w-auto" draggable={false} />
            </Link>
          </div>
          <nav className="flex-1 space-y-1 px-3">
            {nav.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  cn(
                    "flex items-center gap-3 rounded-lg px-3 py-2.5 text-[13px] font-medium transition",
                    isActive
                      ? "bg-[#FCE8F4] text-[#b10076]"
                      : "text-slate-600 hover:bg-slate-50 hover:text-secondary"
                  )
                }
              >
                <item.icon className="h-[18px] w-[18px]" />
                {item.label}
              </NavLink>
            ))}
          </nav>
          <div className="border-t border-slate-100 p-3">
            <div className="flex items-center gap-2.5 rounded-lg px-2 py-2">
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-secondary text-xs font-bold text-white">
                {initials}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[13px] font-semibold text-secondary">
                  {user?.full_name || user?.email}
                </p>
                <p className="truncate text-[11px] capitalize text-slate-400">{role} account</p>
              </div>
            </div>
            <button
              type="button"
              onClick={signOut}
              className="mt-1 flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-[13px] font-medium text-slate-500 transition hover:bg-slate-50 hover:text-secondary"
            >
              <LogOut className="h-4 w-4" /> Sign out
            </button>
          </div>
        </aside>
      )}

      {/* Mobile header */}
      {isMobile && (
        <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 pt-safe backdrop-blur-xl">
          <div className="flex h-14 items-center justify-between px-4">
            <Link to={nav[0].to} aria-label="Wellbank home" className="flex items-center">
              <img src={LOGO_URL} alt="Wellbank" className="h-7 w-auto" draggable={false} />
            </Link>
            <div className="flex items-center gap-1">
              <NotificationsMenu email={user?.email} />
              <Link
                to={role === "member" ? "/app/profile" : role === "provider" ? "/provider/profile" : nav[0].to}
                className="flex h-9 w-9 items-center justify-center rounded-full bg-secondary text-[11px] font-bold text-white"
                aria-label="Account"
              >
                {initials}
              </Link>
            </div>
          </div>
        </header>
      )}

      <div className={cn(isMobile ? "" : "lg:pl-[248px]")}>
        {!isMobile && (
          <div className="sticky top-0 z-20 flex h-20 items-center justify-end gap-2 border-b border-slate-200/70 bg-white/70 px-8 backdrop-blur-xl">
            <NotificationsMenu email={user?.email} />
          </div>
        )}
        <main className={cn("mx-auto w-full max-w-[1180px] px-4 py-6 sm:px-6 sm:py-8", isMobile && "pb-28")}>
          <Outlet />
        </main>
      </div>

      {/* Mobile bottom nav */}
      {isMobile && (
        <nav className="pb-safe fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white/95 pt-2 backdrop-blur-xl">
          <div className="flex items-stretch justify-around">
            {leftTabs.map((item) => (
              <NavTab key={item.to} item={item} />
            ))}
            <Link
              to={fab.to}
              aria-label={fab.label}
              className="-mt-7 flex flex-1 flex-col items-center justify-center"
            >
              <span className="flex h-[54px] w-[54px] items-center justify-center rounded-full bg-[#E8267F] text-white shadow-[0_8px_20px_rgba(232,38,127,0.35)]">
                <fab.icon className="h-6 w-6" />
              </span>
            </Link>
            {rightTabs.map((item) => (
              <NavTab key={item.to} item={item} />
            ))}
            <button
              type="button"
              onClick={() => setMoreOpen(true)}
              className="flex min-h-[48px] flex-1 flex-col items-center justify-center gap-1 rounded-lg px-1 py-1 text-[9.5px] font-semibold text-slate-400 transition"
            >
              <MoreHorizontal className="h-[19px] w-[19px]" />
              <span>More</span>
            </button>
          </div>
        </nav>
      )}

      {isMobile && (
        <Sheet open={moreOpen} onOpenChange={setMoreOpen}>
          <SheetContent side="bottom" className="max-h-[80vh] overflow-y-auto rounded-t-3xl">
            <SheetHeader>
              <SheetTitle className="text-left text-[15px] font-extrabold text-secondary">
                All pages
              </SheetTitle>
            </SheetHeader>
            <div className="mt-3 grid gap-1 pb-6">
              {nav.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  onClick={() => setMoreOpen(false)}
                  className={({ isActive }) =>
                    cn(
                      "flex items-center gap-3 rounded-xl px-3 py-3 text-[13px] font-semibold transition",
                      isActive ? "bg-[#FCE8F4] text-[#b10076]" : "text-slate-600"
                    )
                  }
                >
                  <item.icon className="h-[18px] w-[18px]" />
                  {item.label}
                </NavLink>
              ))}
              <button
                type="button"
                onClick={signOut}
                className="mt-1 flex items-center gap-3 rounded-xl px-3 py-3 text-[13px] font-semibold text-slate-500"
              >
                <LogOut className="h-[18px] w-[18px]" /> Sign out
              </button>
            </div>
          </SheetContent>
        </Sheet>
      )}
    </div>
  );
}

export { SESSION_KEY };