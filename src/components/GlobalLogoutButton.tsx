import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { LogOut } from "lucide-react";

const GlobalLogoutButton = () => {
  const { user, signOut } = useAuth();

  if (!user) return null;

  return (
    <Button
      variant="ghost"
      size="icon"
      onClick={signOut}
      className="fixed top-4 left-4 z-50 rounded-full bg-card/80 backdrop-blur-sm border border-border/50 shadow-lg hover:bg-destructive hover:text-destructive-foreground"
      title="התנתק"
    >
      <LogOut className="h-4 w-4" />
    </Button>
  );
};

export default GlobalLogoutButton;
