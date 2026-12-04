import { RefreshCw, Search, Trash2, Users } from "lucide-react";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { Input } from "../../components/ui/Input";
import type { ChatConversation, ChatInstanceOption } from "./types";
import { type ChatFilter, getContactDisplayName, getMessagePreview } from "./useConversations";
import { FilterDropdown } from "./FilterDropdown";

type ConversationListProps = {
  conversations: ChatConversation[];
  instances: ChatInstanceOption[];
  selectedConversationKey: string | null;
  selectedInstanceId: string;
  search: string;
  loading: boolean;
  error: string | null;
  activeFilter: ChatFilter;
  syncingGroups?: boolean;
  onSelect: (conversation: ChatConversation) => void;
  onInstanceChange: (value: string) => void;
  onSearchChange: (value: string) => void;
  onFilterChange: (value: ChatFilter) => void;
  onSyncGroups?: () => void;
  onClearConversation?: (conversation: ChatConversation) => void;
};

const FILTER_TABS: Array<{ value: ChatFilter; label: string }> = [
  { value: "all", label: "Todos" },
  { value: "unread", label: "Nao lidos" },
  { value: "groups", label: "Grupos" },
];

const CONVERSATION_TIME_FORMATTER = new Intl.DateTimeFormat("pt-BR", { hour: "2-digit", minute: "2-digit" });

function formatTime(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "--:--";
  return CONVERSATION_TIME_FORMATTER.format(date);
}

function Avatar({ conversation }: { conversation: ChatConversation }) {
  const name = getContactDisplayName(conversation);
  if (conversation.profilePicUrl) {
    return <img src={conversation.profilePicUrl} alt="" className="h-11 w-11 rounded-full object-cover ring-1 ring-slate-900/10 dark:ring-white/10" />;
  }
  if (conversation.isGroup) {
    return (
      <div className="flex h-11 w-11 items-center justify-center rounded-full bg-emerald-100 text-emerald-700 ring-1 ring-emerald-600/10 dark:bg-emerald-900/50 dark:text-emerald-300">
        <Users size={20} aria-hidden="true" />
      </div>
    );
  }
  return (
    <div className="flex h-11 w-11 items-center justify-center rounded-full bg-slate-200 text-sm font-bold text-slate-700 ring-1 ring-slate-900/5 dark:bg-slate-800 dark:text-slate-200">
      {name.slice(0, 1).toUpperCase()}
    </div>
  );
}

export function ConversationList({
  conversations,
  instances,
  selectedConversationKey,
  selectedInstanceId,
  search,
  loading,
  error,
  activeFilter,
  syncingGroups,
  onSelect,
  onInstanceChange,
  onSearchChange,
  onFilterChange,
  onSyncGroups,
  onClearConversation,
}: ConversationListProps) {
  return (
    <aside className="flex h-full min-h-0 flex-col overflow-hidden border-r border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-950">
      <div className="shrink-0 space-y-2.5 border-b border-slate-200 p-3 dark:border-slate-800">
        <FilterDropdown instances={instances} value={selectedInstanceId} onChange={onInstanceChange} />
        <Input
          value={search}
          onChange={(event) => onSearchChange(event.target.value)}
          placeholder="Buscar nome ou mensagem"
          icon={<Search size={16} aria-hidden="true" />}
          aria-label="Buscar conversas"
        />
        <div className="flex items-center gap-2">
          <div className="flex min-w-0 flex-1 gap-1">
            {FILTER_TABS.map((tab) => (
              <button
                key={tab.value}
                type="button"
                onClick={() => onFilterChange(tab.value)}
                className={`rounded-full px-3 py-1 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 ${activeFilter === tab.value ? "bg-emerald-600 text-white dark:bg-emerald-500 dark:text-emerald-950" : "bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"}`}
              >
                {tab.label}
              </button>
            ))}
          </div>
          {onSyncGroups ? (
            <Button type="button" variant="secondary" size="sm" onClick={onSyncGroups} loading={syncingGroups} title="Sincronizar grupos" aria-label="Sincronizar grupos">
              <RefreshCw size={15} aria-hidden="true" />
            </Button>
          ) : null}
        </div>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        {loading ? (
          <div className="space-y-3 p-3">
            {Array.from({ length: 5 }).map((_, index) => (
              <div key={index} className="h-20 rounded-xl bg-slate-100 dark:bg-slate-900" />
            ))}
          </div>
        ) : error ? (
          <p className="p-4 text-sm text-red-600 dark:text-red-400">{error}</p>
        ) : conversations.length === 0 ? (
          <p className="p-4 text-sm text-slate-500 dark:text-slate-400">Nenhuma conversa encontrada.</p>
        ) : (
          conversations.map((conversation) => {
            const active = selectedConversationKey === `${conversation.instanceId}:${conversation.jid}`;
            const instanceName = instances.find((instance) => instance.id === conversation.instanceId)?.name ?? conversation.instanceId;
            return (
              <div
                key={`${conversation.instanceId}:${conversation.jid}`}
                className={`grid h-20 w-full grid-cols-[2.75rem_minmax(0,1fr)_auto] items-center gap-3 border-b border-slate-100 px-3 text-left transition hover:bg-slate-100/80 focus-within:ring-2 focus-within:ring-inset focus-within:ring-emerald-500 dark:border-slate-900 dark:hover:bg-slate-900/70 ${active ? "bg-emerald-50 shadow-[inset_3px_0_0_#059669] dark:bg-emerald-950/30" : ""}`}
              >
                <button type="button" onClick={() => onSelect(conversation)} className="contents text-left focus-visible:outline-none" aria-label={`Abrir conversa ${getContactDisplayName(conversation)}`}>
                  <Avatar conversation={conversation} />
                  <span className="min-w-0">
                    <span className="flex min-w-0 items-center gap-2">
                      <span className={`truncate text-sm ${conversation.unreadCount > 0 ? "font-bold" : "font-semibold"} text-slate-950 dark:text-slate-50`}>{getContactDisplayName(conversation)}</span>
                      {conversation.isGroup ? <Users size={14} className="shrink-0 text-emerald-600 dark:text-emerald-300" aria-label="Grupo" /> : null}
                      {selectedInstanceId === "all" ? <Badge variant="info" className="shrink-0">{instanceName}</Badge> : null}
                    </span>
                    <span className={`mt-1 block truncate text-xs ${conversation.unreadCount > 0 ? "font-medium text-slate-700 dark:text-slate-200" : "text-slate-500 dark:text-slate-400"}`}>{getMessagePreview(conversation.lastMessage)}</span>
                  </span>
                </button>
                <span className="flex h-14 flex-col items-end justify-between gap-1">
                  <span className={`text-[11px] font-medium ${conversation.unreadCount > 0 ? "font-semibold text-emerald-600 dark:text-emerald-400" : "text-slate-500 dark:text-slate-400"}`}>{formatTime(conversation.lastMessageAt)}</span>
                  <span className="flex items-center justify-end gap-1">
                    {conversation.unreadCount > 0 ? (
                      <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-emerald-600 px-1.5 text-[11px] font-bold leading-none text-white dark:bg-emerald-500 dark:text-emerald-950">
                        {conversation.unreadCount > 99 ? "99+" : conversation.unreadCount}
                      </span>
                    ) : null}
                    {onClearConversation ? (
                      <button
                        type="button"
                        onClick={() => onClearConversation(conversation)}
                        className="inline-flex h-7 w-7 items-center justify-center rounded-md text-red-600 transition hover:bg-red-50 hover:text-red-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500 dark:text-red-300 dark:hover:bg-red-950/30 dark:hover:text-red-200"
                        aria-label={`Apagar conversa ${getContactDisplayName(conversation)}`}
                        title="Apagar conversa do painel"
                      >
                        <Trash2 size={14} aria-hidden="true" />
                      </button>
                    ) : null}
                  </span>
                </span>
              </div>
            );
          })
        )}
      </div>
    </aside>
  );
}
