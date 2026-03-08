import { useNavigate, useLocation } from "react-router-dom";
import { MessageCircle } from "lucide-react";

const FloatingChatButton = () => {
  const navigate = useNavigate();
  const location = useLocation();

  // Hide on chat page itself and on auth pages
  if (location.pathname === "/chat" || location.pathname === "/auth" || location.pathname === "/trainer-auth") {
    return null;
  }

  return (
    <button
      onClick={() => navigate("/chat")}
      className="fixed bottom-20 left-4 z-[9999] flex h-14 w-14 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg hover:bg-primary/90 transition-all hover:scale-105 active:scale-95"
      aria-label="פתח צ׳אט עם מאמן AI"
    >
      <MessageCircle className="h-6 w-6" />
    </button>
  );
};

export default FloatingChatButton;
