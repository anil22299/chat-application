import { useRef, useEffect } from "react";
import { cn } from "@/lib/utils";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { ConnectionPulse } from "@/components/chat/ConnectionPulse";
import { MessageBubble } from "@/components/chat/MessageBubble";
import { GroupPanel } from "@/components/chat/GroupPanel";
import { getGroupColor, MAX_MESSAGES_PER_GROUP } from "@/constants/groups";

export function ChatLayout({
  username,
  wsReady,
  error,
  activeGroup,
  setActiveGroup,
  groupMessages,
  groupMembers,
  totalOnline,
  msgPerSec,
  sendMessage,
  messagesLoading = false,
  lastReadMessageId = null,
  inputText,
  setInputText,
  onKeyDown,
  onSignOut,
  conversations = [],
  onCreateConversation,
}) {
  const messagesEndRef = useRef(null);
  const lastReadMessageRef = useRef(null);
  const initialScrollDoneRef = useRef(false);
  const c = activeGroup ? getGroupColor(activeGroup) : getGroupColor("default");
  const activeMessages = activeGroup ? groupMessages[activeGroup] || [] : [];

  useEffect(() => {
    if (activeGroup) initialScrollDoneRef.current = false;
  }, [activeGroup]);

  useEffect(() => {
    if (!activeGroup || messagesLoading || activeMessages.length === 0) return;
    if (!initialScrollDoneRef.current) {
      if (lastReadMessageId && lastReadMessageRef.current) {
        lastReadMessageRef.current.scrollIntoView({ behavior: "smooth", block: "center" });
      } else {
        messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
      }
      initialScrollDoneRef.current = true;
    } else {
      messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [activeGroup, messagesLoading, lastReadMessageId, activeMessages.length]);

  return (
    <div className="flex h-screen bg-[#080c14] font-sans text-slate-100 overflow-hidden">
      {/* Sidebar */}
      <aside className="w-[250px] shrink-0 flex flex-col border-r border-white/10 bg-white/[0.02] pb-3">
        <div className="p-4 pb-3 border-b border-white/10">
          <div className="flex justify-between items-center">
            <span className="font-bold text-sm tracking-tight">⚡ SocketMesh</span>
            <ConnectionPulse active={wsReady} />
          </div>
          {error && <p className="mt-2 text-[11px] text-red-400">{error}</p>}
          <div className="mt-2.5 flex gap-2.5">
            <Card className="flex-1 rounded-lg border-white/10 bg-white/5 p-2">
              <div className="text-[9px] font-mono tracking-wider text-slate-500 uppercase">ONLINE</div>
              <div className="text-lg font-bold font-mono text-emerald-400">{totalOnline}</div>
            </Card>
            <Card className="flex-1 rounded-lg border-white/10 bg-white/5 p-2">
              <div className="text-[9px] font-mono tracking-wider text-slate-500 uppercase">MSG/s</div>
              <div className="text-lg font-bold font-mono text-blue-400">{msgPerSec}</div>
            </Card>
          </div>
        </div>

        <ScrollArea className="flex-1 px-3 pt-3">
          <div className="flex items-center justify-between mb-2">
            <div className="text-[10px] font-mono uppercase tracking-wider text-slate-500 pl-0.5">
              Conversations
            </div>
            {onCreateConversation && (
              <Button
                type="button"
                size="xs"
                className="text-[10px] font-mono px-2 py-1 h-6"
                onClick={onCreateConversation}
              >
                New
              </Button>
            )}
          </div>
          {conversations.length === 0 && (
            <div className="text-[11px] text-slate-600 font-mono px-1.5 py-1.5">
              No conversations yet.
            </div>
          )}
          {conversations.map((conv) => {
            const id = conv.conversation_id;
            const label = conv.group_name || id;
            return (
              <GroupPanel
                key={id}
                groupId={id}
                label={label}
                messages={groupMessages[id] || []}
                memberCount={groupMembers[id] ?? 0}
                isActive={id === activeGroup}
                onClick={() => setActiveGroup(id)}
              />
            );
          })}
        </ScrollArea>

        <div className="mx-3 mt-auto pt-2 flex items-center gap-2.5 p-2.5 rounded-lg bg-white/[0.04] border border-white/10">
          <div className="h-8 w-8 rounded-full bg-gradient-to-br from-emerald-500 to-emerald-600 flex items-center justify-center font-bold text-black text-sm">
            {username[0]?.toUpperCase()}
          </div>
          <div>
            <div className="text-sm font-semibold">{username}</div>
            {activeGroup && (
              <div className="text-[10px] font-mono text-slate-500 break-all">
                {conversations.find((c) => c.conversation_id === activeGroup)?.group_name ||
                  activeGroup}
              </div>
            )}
          </div>
        </div>
      </aside>

      {/* Main */}
      <main className="flex-1 flex flex-col overflow-hidden">
        <header className="shrink-0 px-5 py-3.5 border-b border-white/10 bg-white/[0.02] flex items-center justify-between">
          <div>
            <span className={cn("font-bold text-base tracking-tight", c.accent)}>
              #
              {conversations.find((c) => c.conversation_id === activeGroup)?.group_name ||
                activeGroup}
            </span>
            <span className="ml-3 text-xs font-mono text-slate-500">
              {groupMembers[activeGroup] ?? 0} members · {activeMessages.length} messages
            </span>
          </div>
          <div className="flex items-center gap-3">
            {onSignOut && (
              <Button
                type="button"
                size="sm"
                variant="destructive"
                onClick={onSignOut}
                className="ml-1 px-3 py-1 text-[11px] font-mono"
              >
                Sign out
              </Button>
            )}
          </div>
        </header>

        <ScrollArea className="flex-1">
          <div className="p-5 flex flex-col gap-0.5">
            {!activeGroup && (
              <div className="flex-1 flex flex-col items-center justify-center text-slate-500 text-sm font-mono py-12 gap-2">
                <span className="text-3xl">💬</span>
                <span>Select a conversation to start chatting.</span>
              </div>
            )}
            {activeGroup && messagesLoading && (
              <div className="flex-1 flex flex-col items-center justify-center text-slate-500 text-sm font-mono py-12 gap-2">
                <span className="text-2xl animate-pulse">⏳</span>
                <span>Loading messages…</span>
              </div>
            )}
            {activeGroup && !messagesLoading && activeMessages.length === 0 && (
              <div className="flex-1 flex flex-col items-center justify-center text-slate-500 text-sm font-mono py-12 gap-2">
                <span className="text-3xl">📡</span>
                <span>No messages in this conversation yet. Say hi!</span>
              </div>
            )}
            {activeGroup &&
              !messagesLoading &&
              activeMessages.map((msg, i) => (
                <div
                  key={msg.messageId}
                  ref={msg.messageId === lastReadMessageId ? lastReadMessageRef : undefined}
                  data-message-id={msg.messageId}
                >
                  <MessageBubble
                    msg={msg}
                    isLast={i === activeMessages.length - 1}
                  />
                </div>
              ))}
            <div ref={messagesEndRef} />
          </div>
        </ScrollArea>

        <div className="shrink-0 px-5 py-3 border-t border-white/10 bg-white/[0.02]">
          <div
            className={cn(
              "flex gap-2.5 items-center rounded-xl border bg-white/5 px-4 py-1",
              c.border,
              "border"
            )}
          >
            <Input
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              onKeyDown={onKeyDown}
              placeholder={activeGroup ? `Message…` : "Select a conversation first"}
              disabled={!activeGroup}
              className="border-0 bg-transparent focus-visible:ring-0 focus-visible:ring-offset-0 py-2 px-0 flex-1 font-mono"
            />
            <Button
              type="button"
              size="sm"
              disabled={!activeGroup || !inputText.trim()}
              onClick={() => {
                sendMessage(inputText);
                setInputText("");
              }}
              className={cn(c.bubbleMe, "text-black hover:opacity-90")}
            >
              Send
            </Button>
          </div>
          {activeGroup && (
            <p className="mt-2 text-[10px] text-slate-600 font-mono text-center">
              Press Enter to send · Messages stay within this conversation
            </p>
          )}
        </div>
      </main>

      {/* Right panel - Architecture */}
      <aside className="w-[220px] shrink-0 border-l border-white/10 bg-white/[0.015] p-3.5 overflow-y-auto">
        <div className="text-[10px] font-mono uppercase tracking-wider text-slate-500 mb-3">
          Architecture
        </div>
        {[
          { icon: "🌐", label: "Browser" },
          { icon: "→", label: "WebSocket", small: true },
          { icon: "⚡", label: "WS Server", highlight: true },
          { icon: "→", label: "Group Route", small: true },
          { icon: "👥", label: `#${activeGroup}`, highlight: true, color: c.accent },
          { icon: "→", label: "Broadcast", small: true },
          { icon: "📱", label: `${groupMembers[activeGroup] ?? 0} clients` },
        ].map((item, i) => (
          <div
            key={i}
            className={cn(
              "flex items-center gap-2",
              item.small ? "mb-0.5 opacity-50" : "mb-1.5"
            )}
          >
            {!item.small && (
              <div
                className={cn(
                  "h-7 w-7 rounded-lg shrink-0 flex items-center justify-center text-[13px] border",
                  item.highlight ? (item.color ? "bg-white/10 border-white/20" : "bg-white/10 border-white/20") : "bg-white/5 border-white/10"
                )}
              >
                {item.icon}
              </div>
            )}
            {item.small && (
              <div className="w-7 text-center text-slate-600 text-sm">{item.icon}</div>
            )}
            <span className={cn("text-[11px] font-mono", item.highlight ? (item.color || "text-slate-200") : "text-slate-500")}>
              {item.label}
            </span>
          </div>
        ))}
        <div className="my-4 h-px bg-white/10" />
        <div className="text-[10px] font-mono uppercase tracking-wider text-slate-500 mb-2">
          Conversation Activity
        </div>
        {conversations.length === 0 && (
          <div className="text-[11px] text-slate-600 font-mono mb-2">
            No conversations to show.
          </div>
        )}
        {conversations.map((conv) => {
          const id = conv.conversation_id;
          const label = conv.group_name || id;
          const col = getGroupColor(id);
          const count = groupMessages[id]?.length || 0;
          const pct = Math.min((count / MAX_MESSAGES_PER_GROUP) * 100, 100);
          return (
            <div key={id} className="mb-2">
              <div className="flex justify-between mb-1">
                <span className={cn("text-[10px] font-mono", col.accent)}>{label}</span>
                <span className="text-[10px] font-mono text-slate-500">{count}</span>
              </div>
              <div className="h-1 bg-white/10 rounded-sm overflow-hidden">
                <div
                  className={cn("h-full rounded-sm transition-[width] duration-300", col.progress)}
                  style={{ width: `${pct}%` }}
                />
              </div>
            </div>
          );
        })}
      </aside>
    </div>
  );
}
