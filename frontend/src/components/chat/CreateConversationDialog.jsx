import { useState } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { cn } from "@/lib/utils";

/**
 * Lightweight overlay dialog for creating new conversations.
 *
 * Props:
 * - open: boolean
 * - onClose: () => void
 * - onCreateDirect: ({ displayName, countryCode, phoneNumber }) => Promise<void>
 * - onCreateGroup: ({ name, description, participantIds }) => Promise<void>
 * - contacts: array of { contact_id, contact_user_id, nickname }
 */
export function CreateConversationDialog({
  open,
  onClose,
  onCreateDirect,
  onCreateGroup,
  contacts = [],
}) {
  const [mode, setMode] = useState("direct"); // "direct" | "group"
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  // Direct (single contact)
  const [directName, setDirectName] = useState("");
  const [directCountryCode, setDirectCountryCode] = useState("+91");
  const [directPhone, setDirectPhone] = useState("");

  // Group
  const [groupName, setGroupName] = useState("");
  const [groupDescription, setGroupDescription] = useState("");
  const [selectedIds, setSelectedIds] = useState(() => new Set());

  if (!open) return null;

  function resetAndClose() {
    if (submitting) return;
    setError("");
    setDirectName("");
    setDirectCountryCode("+91");
    setDirectPhone("");
    setGroupName("");
    setGroupDescription("");
    setSelectedIds(new Set());
    setMode("direct");
    onClose?.();
  }

  function toggleSelected(id) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  async function handleSubmit() {
    try {
      setSubmitting(true);
      setError("");

      if (mode === "direct") {
        const name = directName.trim();
        const cc = directCountryCode.trim();
        const phone = directPhone.trim();
        if (!name || !cc || !phone) {
          setError("Enter name, country code and mobile number.");
          return;
        }
        await onCreateDirect?.({
          displayName: name,
          countryCode: cc,
          phoneNumber: phone,
        });
      } else {
        const ids = [...selectedIds];
        if (ids.length === 0) {
          setError("Select at least one contact for the group.");
          return;
        }
        await onCreateGroup?.({
          name: groupName.trim() || undefined,
          description: groupDescription.trim() || undefined,
          participantIds: ids,
        });
      }

      resetAndClose();
    } catch (err) {
      setError(err.message || "Failed to create conversation.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/60 backdrop-blur-sm">
      <Card className="w-[420px] max-w-[95vw] border-white/15 bg-[#020617]/95">
        <div className="border-b border-white/10 px-4 py-3 flex items-center justify-between">
          <div className="flex gap-1.5 text-[11px] font-mono uppercase tracking-wider text-slate-400">
            <button
              type="button"
              className={cn(
                "px-2 py-1 rounded-md",
                mode === "direct" ? "bg-emerald-500/15 text-emerald-300" : "hover:bg-white/5"
              )}
              onClick={() => {
                setMode("direct");
                setError("");
              }}
            >
              Direct
            </button>
            <button
              type="button"
              className={cn(
                "px-2 py-1 rounded-md",
                mode === "group" ? "bg-blue-500/15 text-blue-300" : "hover:bg-white/5"
              )}
              onClick={() => {
                setMode("group");
                setError("");
              }}
            >
              Group
            </button>
          </div>
          <button
            type="button"
            onClick={resetAndClose}
            className="text-xs text-slate-500 hover:text-slate-300"
          >
            ✕
          </button>
        </div>

        <div className="px-4 py-3 space-y-3">
          {error && (
            <div className="rounded-md bg-red-500/10 border border-red-500/40 px-3 py-2 text-[11px] text-red-200 font-mono">
              {error}
            </div>
          )}

          {mode === "direct" && (
            <div className="space-y-3">
              <div className="space-y-1.5">
                <div className="text-[11px] font-mono text-slate-400 uppercase tracking-wide">
                  Contact name
                </div>
                <Input
                  value={directName}
                  onChange={(e) => setDirectName(e.target.value)}
                  placeholder="e.g. Ravi"
                  className="font-mono text-xs"
                />
              </div>
              <div className="grid grid-cols-[80px_1fr] gap-2">
                <div className="space-y-1.5">
                  <div className="text-[11px] font-mono text-slate-400 uppercase tracking-wide">
                    Country
                  </div>
                  <Input
                    value={directCountryCode}
                    onChange={(e) => setDirectCountryCode(e.target.value)}
                    placeholder="+91"
                    className="font-mono text-xs"
                  />
                </div>
                <div className="space-y-1.5">
                  <div className="text-[11px] font-mono text-slate-400 uppercase tracking-wide">
                    Mobile number
                  </div>
                  <Input
                    value={directPhone}
                    onChange={(e) => setDirectPhone(e.target.value)}
                    placeholder="81234 56789"
                    className="font-mono text-xs"
                  />
                </div>
              </div>
            </div>
          )}

          {mode === "group" && (
            <div className="space-y-3">
              <div className="space-y-1.5">
                <div className="text-[11px] font-mono text-slate-400 uppercase tracking-wide">
                  Group name
                </div>
                <Input
                  value={groupName}
                  onChange={(e) => setGroupName(e.target.value)}
                  placeholder="e.g. Family, Project Alpha"
                  className="font-mono text-xs"
                />
              </div>
              <div className="space-y-1.5">
                <div className="text-[11px] font-mono text-slate-400 uppercase tracking-wide">
                  Description (optional)
                </div>
                <textarea
                  value={groupDescription}
                  onChange={(e) => setGroupDescription(e.target.value)}
                  rows={2}
                  className="w-full rounded-md border border-white/10 bg-white/5 px-3 py-1.5 text-[12px] text-slate-100 font-mono resize-none focus:outline-none focus:ring-2 focus:ring-blue-500/50"
                  placeholder="Short description for this group"
                />
              </div>
              <div className="space-y-1.5">
                <div className="text-[11px] font-mono text-slate-400 uppercase tracking-wide">
                  Add contacts
                </div>
                <ScrollArea className="h-[150px] rounded-md border border-white/10 bg-black/20">
                  <div className="p-2 space-y-1">
                    {contacts.length === 0 && (
                      <div className="text-[11px] text-slate-500 font-mono px-1 py-2">
                        No contacts yet. Create a direct chat with "Add to contacts" first.
                      </div>
                    )}
                    {contacts.map((c) => {
                      const id = c.contact_user_id;
                      const label = c.nickname || id;
                      const checked = selectedIds.has(id);
                      return (
                        <button
                          key={c.contact_id}
                          type="button"
                          onClick={() => toggleSelected(id)}
                          className={cn(
                            "w-full flex items-center justify-between rounded-md px-2 py-1.5 text-[11px] font-mono",
                            checked ? "bg-blue-500/20 text-blue-100" : "hover:bg-white/5 text-slate-200"
                          )}
                        >
                          <span className="truncate">{label}</span>
                          <span
                            className={cn(
                              "ml-2 h-3.5 w-3.5 rounded-[4px] border flex items-center justify-center text-[9px]",
                              checked ? "border-blue-400 bg-blue-500/40" : "border-slate-500"
                            )}
                          >
                            {checked ? "✓" : ""}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </ScrollArea>
              </div>
            </div>
          )}
        </div>

        <div className="border-t border-white/10 px-4 py-3 flex justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={resetAndClose}
            disabled={submitting}
            className="text-[11px] font-mono border-white/30"
          >
            Cancel
          </Button>
          <Button
            type="button"
            onClick={handleSubmit}
            disabled={submitting}
            className="text-[11px] font-mono"
          >
            {submitting ? "Creating…" : "Create"}
          </Button>
        </div>
      </Card>
    </div>
  );
}

