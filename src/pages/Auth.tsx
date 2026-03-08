import { useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { toast } from "sonner";
import { Dumbbell } from "lucide-react";

const Auth = () => {
  const [isLogin, setIsLogin] = useState(true);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const { signIn, signUp } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);

    if (isLogin) {
      const { error } = await signIn(email, password);
      if (error) {
        toast.error("שגיאה בהתחברות", { description: error.message });
      } else {
        toast.success("!התחברת בהצלחה");
      }
    } else {
      if (!fullName.trim()) {
        toast.error("אנא הזן שם מלא");
        setIsLoading(false);
        return;
      }
      const { error } = await signUp(email, password, fullName, phone || undefined);
      if (error) {
        toast.error("שגיאה בהרשמה", { description: error.message });
      } else {
        toast.success("!נרשמת בהצלחה");
        // Fire Make.com webhook on signup (fire-and-forget)
        try {
          await fetch("https://hook.eu1.make.com/5ooio3ajmkfy5srgqv2funvtirxv6f7h", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              full_name: fullName,
              email,
              phone: phone || null,
              event: "signup",
              app_link: window.location.origin + "/dashboard",
            }),
          });
        } catch (webhookErr) {
          console.error("Make.com webhook error (signup):", webhookErr);
        }
      }
    }
    setIsLoading(false);
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-4">
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -top-40 -left-40 h-80 w-80 rounded-full bg-primary/5 blur-3xl" />
        <div className="absolute -bottom-40 -right-40 h-80 w-80 rounded-full bg-primary/5 blur-3xl" />
      </div>

      <Card className="relative z-10 w-full max-w-md border-border/50 bg-card/80 backdrop-blur-xl">
        <CardHeader className="text-center space-y-4 pb-2">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-primary/10 animate-neon-pulse">
            <Dumbbell className="h-8 w-8 text-primary" />
          </div>
          <CardTitle className="text-3xl font-bold font-rubik text-foreground">
            סטודיו איתי
          </CardTitle>
          <p className="text-muted-foreground text-sm">
            {isLogin ? "שמחים לראות אותך! בואו נמשיך להתאמן 💪" : "הצטרפו למשפחה שלנו והתחילו את המסע לגוף חזק ובריא"}
          </p>
        </CardHeader>

        <CardContent className="space-y-6 pt-4">
          <div className="flex rounded-lg bg-secondary p-1">
            <button
              type="button"
              className={`flex-1 rounded-md py-2 text-sm font-medium transition-all ${
                isLogin
                  ? "bg-primary text-primary-foreground shadow-lg"
                  : "text-muted-foreground hover:text-foreground"
              }`}
              onClick={() => setIsLogin(true)}
            >
              התחברות
            </button>
            <button
              type="button"
              className={`flex-1 rounded-md py-2 text-sm font-medium transition-all ${
                !isLogin
                  ? "bg-primary text-primary-foreground shadow-lg"
                  : "text-muted-foreground hover:text-foreground"
              }`}
              onClick={() => setIsLogin(false)}
            >
              הרשמה
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {!isLogin && (
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="fullName" className="text-foreground">שם מלא</Label>
                  <Input
                    id="fullName"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="הזן את שמך המלא"
                    className="bg-secondary border-border text-foreground placeholder:text-muted-foreground text-right"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="phone" className="text-foreground">מספר טלפון</Label>
                  <Input
                    id="phone"
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="05X-XXXXXXX"
                    className="bg-secondary border-border text-foreground placeholder:text-muted-foreground text-left"
                    dir="ltr"
                  />
                </div>
              </div>
            )}

            <div className="space-y-2">
              <Label htmlFor="email" className="text-foreground">אימייל</Label>
              <Input
                id="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="your@email.com"
                className="bg-secondary border-border text-foreground placeholder:text-muted-foreground text-left"
                dir="ltr"
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="password" className="text-foreground">סיסמה</Label>
              <Input
                id="password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="bg-secondary border-border text-foreground placeholder:text-muted-foreground text-left"
                dir="ltr"
                required
                minLength={6}
              />
            </div>

            <Button
              type="submit"
              className="w-full h-12 text-base font-semibold shadow-lg hover:shadow-[var(--neon-glow)]"
              disabled={isLoading}
            >
              {isLoading ? "..." : isLogin ? "התחברות" : "הצטרפו עכשיו"}
            </Button>
          </form>

          <div className="text-center pt-2">
            <button
              type="button"
              onClick={() => navigate("/trainer-auth")}
              className="text-xs text-muted-foreground hover:text-primary transition-colors"
            >
              כניסה כמאמן/ת →
            </button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default Auth;
