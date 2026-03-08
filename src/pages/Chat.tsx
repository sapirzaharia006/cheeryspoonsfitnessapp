import { useState, useEffect, useRef } from "react";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import BottomNav from "@/components/BottomNav";
import ReactMarkdown from "react-markdown";
import { Send, Loader2, Dumbbell } from "lucide-react";

interface ChatMsg {
  id?: string;
  role: "user" | "assistant";
  content: string;
}

const CHAT_URL = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/ai-coach`;

const Chat = () => {
  const { user } = useAuth();
  const [messages, setMessages] = useState<ChatMsg[]>([]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [loadingHistory, setLoadingHistory] = useState(true);
  const bottomRef = useRef<HTMLDivElement>(null);

  // Load chat history
  useEffect(() => {
    const loadHistory = async () => {
      if (!user) return;
      const { data } = await supabase
        .from("chat_message")
        .select("id, user_question, ai_response, created_at")
        .eq("user_id", user.id)
        .order("created_at", { ascending: true })
        .limit(50);

      if (data) {
        const msgs: ChatMsg[] = [];
        data.forEach((row: any) => {
          if (row.user_question) msgs.push({ id: row.id + "_u", role: "user", content: row.user_question });
          if (row.ai_response) msgs.push({ id: row.id + "_a", role: "assistant", content: row.ai_response });
        });
        setMessages(msgs);
      }
      setLoadingHistory(false);
    };
    loadHistory();
  }, [user]);

  // Auto-scroll
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const sendMessage = async () => {
    const text = input.trim();
    if (!text || !user || isLoading) return;

    setInput("");
    const userMsg: ChatMsg = { role: "user", content: text };
    setMessages((prev) => [...prev, userMsg]);
    setIsLoading(true);

    try {
      const { data: { session } } = await supabase.auth.getSession();
      const resp = await fetch(CHAT_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session?.access_token}`,
          apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
        },
        body: JSON.stringify({ message: text }),
      });

      if (resp.status === 429) {
        toast.error("יותר מדי בקשות, נסו שוב בעוד דקה");
        setIsLoading(false);
        return;
      }
      if (resp.status === 402) {
        toast.error("נדרש תשלום, אנא הוסיפו קרדיטים");
        setIsLoading(false);
        return;
      }

      if (!resp.ok) {
        const errData = await resp.json().catch(() => null);
        throw new Error(errData?.error || "שגיאה בשליחת ההודעה");
      }

      const data = await resp.json();
      const assistantContent = data.response;

      if (assistantContent) {
        setMessages((prev) => [...prev, { role: "assistant", content: assistantContent }]);

        // Save to chat_message table
        const { error: insertError } = await supabase.from("chat_message").insert({
          user_id: user.id,
          user_question: text,
          ai_response: assistantContent,
          created_at: new Date().toISOString(),
        });
        if (insertError) {
          console.error("Failed to save message:", insertError);
        }
      }

    } catch (err: any) {
      console.error("Chat error:", err);
      toast.error("שגיאה בצ׳אט", { description: err.message });
    } finally {
      setIsLoading(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  return (
    <div className="flex flex-col h-screen bg-background" dir="rtl">
      {/* Header */}
      <div className="border-b border-border/50 bg-card/50 backdrop-blur-sm p-4 flex-shrink-0">
        <div className="mx-auto max-w-lg flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/10">
            <Dumbbell className="h-5 w-5 text-primary" />
          </div>
          <div>
            <h1 className="text-lg font-bold font-rubik text-foreground">מאמן AI</h1>
            <p className="text-[11px] text-muted-foreground">מאמן כושר אישי מבוסס AI</p>
          </div>
        </div>
      </div>

      {/* Messages area */}
      <div className="flex-1 overflow-y-auto px-4 py-4 pb-36">
        <div className="mx-auto max-w-lg space-y-3">
          {loadingHistory ? (
            <div className="flex justify-center py-12">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : messages.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-center space-y-4">
              <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-primary/10">
                <Dumbbell className="h-8 w-8 text-primary" />
              </div>
              <h2 className="text-lg font-bold text-foreground">היי! 👋</h2>
              <p className="text-sm text-muted-foreground max-w-[280px]">
                אני המאמן האישי שלך. שאלו אותי כל שאלה על אימונים, תזונה, או כאבים — ואתן תשובה מותאמת אישית!
              </p>
              <div className="flex flex-wrap justify-center gap-2 pt-2">
                {["מה כדאי לאכול אחרי אימון?", "כואב לי הברך, מה לעשות?", "תן לי טיפ למוטיבציה"].map((q) => (
                  <button
                    key={q}
                    onClick={() => { setInput(q); }}
                    className="rounded-full bg-secondary px-3 py-1.5 text-xs text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((msg, i) => (
              <div
                key={i}
                className={`flex ${msg.role === "user" ? "justify-start" : "justify-end"}`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
                    msg.role === "user"
                      ? "bg-primary text-primary-foreground rounded-tr-sm"
                      : "bg-card border border-border/50 text-foreground rounded-tl-sm"
                  }`}
                >
                  {msg.role === "assistant" ? (
                    <div className="prose prose-sm prose-invert max-w-none [&>p]:m-0 [&>ul]:my-1 [&>ol]:my-1">
                      <ReactMarkdown>{msg.content}</ReactMarkdown>
                    </div>
                  ) : (
                    <p className="whitespace-pre-wrap">{msg.content}</p>
                  )}
                </div>
              </div>
            ))
          )}

          {isLoading && (
            <div className="flex justify-end">
              <div className="rounded-2xl rounded-tl-sm bg-card border border-border/50 px-4 py-3">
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
      </div>

      {/* Input bar */}
      <div className="fixed bottom-16 inset-x-0 border-t border-border/50 bg-card/95 backdrop-blur-sm p-3">
        <div className="mx-auto max-w-lg flex gap-2">
          <Input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="שאלו את המאמן..."
            className="flex-1 h-11 bg-secondary border-border text-foreground text-right text-sm"
            dir="rtl"
            maxLength={2000}
            disabled={isLoading}
          />
          <Button
            onClick={sendMessage}
            disabled={!input.trim() || isLoading}
            size="icon"
            className="h-11 w-11 flex-shrink-0 shadow-lg"
          >
            {isLoading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Send className="h-4 w-4 rotate-180" />
            )}
          </Button>
        </div>
      </div>

      <BottomNav />
    </div>
  );
};

export default Chat;
