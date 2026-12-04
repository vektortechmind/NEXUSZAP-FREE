import { Link, useLocation } from "react-router-dom";
import { LogOut, X } from "lucide-react";
import { useEffect, useState } from "react";
import { useAuth } from "../contexts/AuthContext";
import { api } from "../lib/axios";
import { CHAT_UNREAD_TOTAL_EVENT, type ChatConversation, type ChatUnreadTotalEvent } from "../features/chat/types";
import { getUnreadTotal } from "../features/chat/useConversations";
import { APP_NAV_GROUPS } from "../features/navigation/appNavigation";
import { BrandLogo } from "./BrandLogo";

type SidebarProps = {
  mobileOpen: boolean;
  onCloseMobile: () => void;
};

export function Sidebar({ mobileOpen, onCloseMobile }: SidebarProps) {
  const { pathname } = useLocation();
  const { logout } = useAuth();
  const [chatUnreadTotal, setChatUnreadTotal] = useState(0);

  useEffect(() => {
    let active = true;
    async function loadUnreadTotal() {
      try {
        const res = await api.get<{ conversations: ChatConversation[] }>("/chat/conversations");
        if (active) setChatUnreadTotal(getUnreadTotal(res.data.conversations));
      } catch {
        if (active) setChatUnreadTotal(0);
      }
    }
    const handleUnreadTotal = (event: Event) => {
      setChatUnreadTotal((event as ChatUnreadTotalEvent).detail.total);
    };
    void loadUnreadTotal();
    const interval = window.setInterval(() => void loadUnreadTotal(), 30_000);
    window.addEventListener(CHAT_UNREAD_TOTAL_EVENT, handleUnreadTotal);
    return () => {
      active = false;
      window.clearInterval(interval);
      window.removeEventListener(CHAT_UNREAD_TOTAL_EVENT, handleUnreadTotal);
    };
  }, []);

  return (
    <>
      {mobileOpen && (
        <button
          type="button"
          className="fixed inset-0 z-30 cursor-pointer bg-slate-950/50 backdrop-blur-sm xl:hidden"
          onClick={onCloseMobile}
          aria-label="Fechar menu lateral"
        />
      )}
      <aside
        className={`group/sidebar fixed inset-y-0 left-0 z-40 flex flex-col border-r border-slate-200/80 bg-white/94 shadow-[0_18px_80px_rgba(15,23,42,0.12)] backdrop-blur-xl transition-[width,transform] duration-300 dark:border-slate-800/80 dark:bg-slate-950/94 dark:shadow-[0_18px_80px_rgba(2,6,23,0.5)] xl:translate-x-0 xl:w-24 xl:hover:w-72 ${mobileOpen ? "translate-x-0 w-72" : "-translate-x-full w-72"}`}
      >
        <div className="relative flex items-center justify-center px-4 py-5 xl:min-h-[104px] xl:px-3">
          <div className="relative flex min-h-16 w-full items-center justify-center overflow-hidden xl:min-h-20">
            <BrandLogo
              variant="compact"
              className="hidden h-14 w-14 object-contain transition-[opacity,transform] duration-300 xl:block xl:opacity-100 xl:group-hover/sidebar:scale-90 xl:group-hover/sidebar:opacity-0"
            />
            <BrandLogo className="mx-auto h-16 w-auto max-w-[240px] object-contain transition-[opacity,transform] duration-300 xl:absolute xl:h-16 xl:max-w-[250px] xl:scale-95 xl:opacity-0 xl:group-hover/sidebar:scale-100 xl:group-hover/sidebar:opacity-100" />
          </div>
          <button
            type="button"
            onClick={onCloseMobile}
            className="absolute right-5 inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border border-slate-300 text-slate-600 transition-colors hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 xl:hidden"
            aria-label="Fechar menu"
          >
            <X size={16} />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-5" aria-label="Navegação principal">
          {APP_NAV_GROUPS.map((group) => (
            <div key={group.label} className="space-y-1">
              <p className="truncate px-3 pb-1 pt-4 text-[11px] font-semibold uppercase tracking-wider text-slate-400 transition-[max-width,opacity] duration-200 first:pt-0 dark:text-slate-500 xl:max-w-0 xl:overflow-hidden xl:opacity-0 xl:group-hover/sidebar:max-w-[160px] xl:group-hover/sidebar:opacity-100">
                {group.label}
              </p>
              {group.items.map((nav) => {
                const Icon = nav.icon;
                const isActive = nav.path === "/" ? pathname === "/" : pathname.startsWith(nav.path);
                return (
                  <Link
                    key={nav.path}
                    to={nav.path}
                    onClick={onCloseMobile}
                    aria-current={isActive ? "page" : undefined}
                    title={nav.name}
                    className={`group relative flex min-h-12 items-center rounded-2xl py-3 text-sm font-medium transition-[background-color,color,padding] duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 xl:justify-center xl:px-0 xl:group-hover/sidebar:justify-start xl:group-hover/sidebar:px-4 ${
                      isActive
                        ? "bg-emerald-50 text-emerald-800 shadow-[inset_0_0_0_1px_rgba(52,211,153,0.45)] dark:bg-emerald-950/35 dark:text-emerald-300"
                        : "text-slate-600 hover:bg-slate-100 hover:text-slate-950 dark:text-slate-400 dark:hover:bg-slate-900 dark:hover:text-slate-50"
                    }`}
                  >
                    <span className={`absolute left-0 top-1/2 h-7 w-1 -translate-y-1/2 rounded-r-full ${isActive ? "bg-emerald-500" : "bg-transparent group-hover:bg-slate-300 dark:group-hover:bg-slate-700"}`} aria-hidden="true" />
                    <span className={`shrink-0 ${isActive ? "text-emerald-700 dark:text-emerald-400" : "text-slate-500 dark:text-slate-400"}`}>
                      <Icon size={20} strokeWidth={1.85} />
                    </span>
                    <span className="ml-3 truncate transition-[max-width,opacity] duration-200 xl:max-w-0 xl:overflow-hidden xl:opacity-0 xl:group-hover/sidebar:max-w-[160px] xl:group-hover/sidebar:opacity-100">{nav.name}</span>
                    {nav.path === "/chat" && chatUnreadTotal > 0 ? (
                      <span className="ml-auto inline-flex min-w-5 items-center justify-center rounded-full bg-emerald-600 px-1.5 py-0.5 text-[11px] font-bold text-white transition-opacity dark:bg-emerald-500 dark:text-emerald-950 xl:absolute xl:right-3 xl:opacity-0 xl:group-hover/sidebar:opacity-100">
                        {chatUnreadTotal > 99 ? "99+" : chatUnreadTotal}
                      </span>
                    ) : null}
                  </Link>
                );
              })}
            </div>
          ))}
        </nav>

        <div className="border-t border-slate-200/80 px-3 py-4 dark:border-slate-800/80">
          <button
            type="button"
            onClick={() => {
              onCloseMobile();
              logout();
            }}
            title="Sair"
            className="flex w-full cursor-pointer items-center rounded-2xl py-3 text-sm font-medium text-red-700 transition-colors hover:bg-red-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500 dark:text-red-400 dark:hover:bg-red-950/35 xl:justify-center xl:px-0 xl:group-hover/sidebar:justify-start xl:group-hover/sidebar:px-4"
          >
            <LogOut size={20} strokeWidth={1.85} className="shrink-0" />
            <span className="ml-3 truncate transition-[max-width,opacity] duration-200 xl:max-w-0 xl:overflow-hidden xl:opacity-0 xl:group-hover/sidebar:max-w-[120px] xl:group-hover/sidebar:opacity-100">Sair</span>
          </button>
        </div>
      </aside>
    </>
  );
}
