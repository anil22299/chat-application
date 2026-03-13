import { getGroupColor } from "@/constants/groups";
import { cn } from "@/lib/utils";

export function GroupPanel({ groupId, label, messages, memberCount, isActive, onClick }) {
  const c = getGroupColor(groupId);
  const lastMsg = messages[messages.length - 1];

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onClick}
      onKeyDown={(e) => e.key === "Enter" && onClick()}
      className={cn(
        "p-2.5 rounded-lg cursor-pointer transition-all mb-1.5 border",
        isActive ? `${c.bg} ${c.border}` : "bg-white/[0.03] border-white/[0.07]"
      )}
    >
      <div className="flex justify-between items-center">
        <span className={cn("text-[13px] font-bold uppercase tracking-wider font-sans", isActive ? c.accent : "text-slate-400")}>
          # {label || groupId}
        </span>
        <div className="flex gap-1.5 items-center">
          <span className="text-[10px] text-slate-500 font-mono">{memberCount} users</span>
          {messages.length > 0 && (
            <span className={cn("rounded-full px-1.5 py-0.5 text-[10px] font-bold font-mono text-black", c.badgeBg)}>
              {messages.length}
            </span>
          )}
        </div>
      </div>
      {lastMsg && (
        <div className="text-[11px] text-slate-500 mt-1 font-mono truncate">
          <span className={c.dot}>{lastMsg.senderName}: </span>
          {lastMsg.text}
        </div>
      )}
    </div>
  );
}
