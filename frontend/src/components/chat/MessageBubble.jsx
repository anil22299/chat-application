import { getGroupColor } from "@/constants/groups";
import { cn } from "@/lib/utils";

export function MessageBubble({ msg, isLast }) {
  const c = getGroupColor(msg.groupId);
  const isMe = msg.isSelf;

  return (
    <div
      className={cn(
        "flex items-end gap-2 animate-in fade-in slide-in-from-bottom-2 duration-200",
        isMe ? "flex-row-reverse" : "flex-row",
        !isLast && "mb-1.5"
      )}
    >
      {!isMe && (
        <div
          className={cn(
            "h-7 w-7 shrink-0 rounded-full border flex items-center justify-center text-xs font-bold font-mono",
            c.pill,
            "border",
            c.accent
          )}
        >
          {msg.senderName?.[0]?.toUpperCase() ?? "?"}
        </div>
      )}
      <div className={cn("max-w-[72%] flex flex-col", isMe ? "items-end" : "items-start")}>
        {!isMe && (
          <span className={cn("text-[10px] mb-0.5 font-mono tracking-wide", c.accent)}>
            {msg.senderName}
          </span>
        )}
        <div
          className={cn(
            "px-3 py-1.5 text-[13px] leading-snug font-mono backdrop-blur-sm",
            isMe
              ? `rounded-[14px_14px_4px_14px text-black ${c.bubbleMe}`
              : "rounded-[14px_14px_14px_4px bg-white/5 text-slate-200 border border-white/10"
          )}
        >
          {msg.text}
          {Array.isArray(msg.assets) &&
            msg.assets
              .filter((a) => a.type !== "text")
              .map((a, i) => (
                <span key={i} className="block mt-1">
                  {a.type === "image" && a.storage_url ? (
                    <img
                      src={a.storage_url}
                      alt=""
                      className="max-w-full max-h-40 rounded object-cover"
                    />
                  ) : a.storage_url ? (
                    <a
                      href={a.storage_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="underline break-all"
                    >
                      [{a.type || "file"}]
                    </a>
                  ) : null}
                </span>
              ))}
        </div>
        <span className="text-[9px] text-white/30 mt-0.5 font-mono">
          {new Date(msg.timestamp).toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit",
            second: "2-digit",
          })}
        </span>
      </div>
    </div>
  );
}
