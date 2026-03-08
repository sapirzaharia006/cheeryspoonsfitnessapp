import { SmilePlus, Check, CheckCheck, MoreHorizontal, Send } from "lucide-react";
import { cn } from "@/lib/utils";
import { useState, useRef, useEffect } from "react";

export interface Message {
  id: string;
  content: string;
  sender: {
    name: string;
    avatar?: string;
    isOnline?: boolean;
    isCurrentUser?: boolean;
  };
  timestamp: string;
  status?: "sent" | "delivered" | "read";
  reactions?: Array<{
    emoji: string;
    count: number;
    reacted: boolean;
  }>;
}

interface ChatCardProps {
  chatName?: string;
  subtitle?: string;
  messages?: Message[];
  currentUser?: { name: string; avatar?: string };
  onSendMessage?: (message: string) => void;
  onReaction?: (messageId: string, emoji: string) => void;
  onMoreClick?: () => void;
  onClose?: () => void;
  className?: string;
  isLoading?: boolean;
}

export function ChatCard({
  chatName = "מאמן AI",
  subtitle = "מאמן כושר אישי מבוסס AI",
  messages = [],
  currentUser = { name: "אני" },
  onSendMessage,
  onReaction,
  onMoreClick,
  onClose,
  className,
  isLoading = false,
}: ChatCardProps) {
  const [inputValue, setInputValue] = useState("");
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const handleSendMessage = () => {
    if (!inputValue.trim() || isLoading) return;
    onSendMessage?.(inputValue);
    setInputValue("");
  };

  const handleReaction = (messageId: string, emoji: string) => {
    onReaction?.(messageId, emoji);
  };

  return (
    <div className={cn("flex flex-col rounded-2xl border border-border bg-card shadow-2xl overflow-hidden", className)}>
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-border">
        <div className="flex items-center gap-3">
          <div className="relative">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/20 text-primary font-bold text-sm">
              AI
            </div>
            <div className="absolute -bottom-0.5 -left-0.5 h-3 w-3 rounded-full bg-neon-green border-2 border-card" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-foreground">{chatName}</h3>
            <p className="text-[11px] text-muted-foreground">{subtitle}</p>
          </div>
        </div>
        <div className="flex items-center gap-1">
          {onMoreClick && (
            <button onClick={onMoreClick} className="p-2 rounded-lg text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors">
              <MoreHorizontal className="h-4 w-4" />
            </button>
          )}
          {onClose && (
            <button onClick={onClose} className="p-2 rounded-lg text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors text-lg leading-none">
              ✕
            </button>
          )}
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3 min-h-0">
        {messages.length === 0 && (
          <div className="flex flex-col items-center justify-center py-8 text-center space-y-2">
            <p className="text-sm text-muted-foreground">שלחו הודעה למאמן AI 💪</p>
          </div>
        )}
        {messages.map((message) => (
          <div key={message.id} className={cn("flex gap-2", message.sender.isCurrentUser ? "flex-row-reverse" : "flex-row")}>
            {!message.sender.isCurrentUser && (
              <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary/20 text-primary text-[10px] font-bold mt-1">
                AI
              </div>
            )}
            <div className={cn("flex flex-col max-w-[80%]", message.sender.isCurrentUser ? "items-end" : "items-start")}>
              <div className="flex items-center gap-2 mb-0.5">
                <span className="text-[11px] font-medium text-muted-foreground">{message.sender.name}</span>
                <span className="text-[10px] text-muted-foreground/60">{message.timestamp}</span>
              </div>
              <div
                className={cn(
                  "rounded-2xl px-3.5 py-2 text-sm leading-relaxed",
                  message.sender.isCurrentUser
                    ? "bg-primary text-primary-foreground rounded-tl-sm"
                    : "bg-secondary text-foreground rounded-tr-sm"
                )}
              >
                {message.content}
              </div>
              {message.reactions && message.reactions.length > 0 && (
                <div className="flex gap-1 mt-1">
                  {message.reactions.map((reaction) => (
                    <button
                      key={reaction.emoji}
                      onClick={() => handleReaction(message.id, reaction.emoji)}
                      className={cn(
                        "px-2 py-0.5 rounded-lg text-xs flex items-center gap-1 transition-colors",
                        reaction.reacted
                          ? "bg-primary/20 text-primary"
                          : "bg-secondary text-muted-foreground hover:bg-muted"
                      )}
                    >
                      {reaction.emoji} {reaction.count}
                    </button>
                  ))}
                </div>
              )}
            </div>
            {message.sender.isCurrentUser && message.status && (
              <div className="flex items-end mb-1">
                {message.status === "read" ? (
                  <CheckCheck className="h-3.5 w-3.5 text-primary" />
                ) : message.status === "delivered" ? (
                  <CheckCheck className="h-3.5 w-3.5 text-muted-foreground" />
                ) : (
                  <Check className="h-3.5 w-3.5 text-muted-foreground" />
                )}
              </div>
            )}
          </div>
        ))}
        {isLoading && (
          <div className="flex gap-2">
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary/20 text-primary text-[10px] font-bold">AI</div>
            <div className="rounded-2xl rounded-tr-sm bg-secondary px-4 py-3">
              <div className="flex gap-1">
                <span className="h-2 w-2 rounded-full bg-muted-foreground animate-bounce" style={{ animationDelay: "0ms" }} />
                <span className="h-2 w-2 rounded-full bg-muted-foreground animate-bounce" style={{ animationDelay: "150ms" }} />
                <span className="h-2 w-2 rounded-full bg-muted-foreground animate-bounce" style={{ animationDelay: "300ms" }} />
              </div>
            </div>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {/* Input */}
      <div className="border-t border-border px-3 py-2.5">
        <div className="flex items-center gap-2">
          <input
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                handleSendMessage();
              }
            }}
            placeholder="שאלו את המאמן..."
            disabled={isLoading}
            dir="rtl"
            className="flex-1 px-3.5 py-2 rounded-lg border-none bg-secondary text-foreground text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-ring"
          />
          <button
            onClick={handleSendMessage}
            disabled={!inputValue.trim() || isLoading}
            className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-50 transition-colors"
          >
            <Send className="h-4 w-4 rotate-180" />
          </button>
        </div>
      </div>
    </div>
  );
}
