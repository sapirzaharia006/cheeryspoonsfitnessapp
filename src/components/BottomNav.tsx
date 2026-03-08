import { useLocation, useNavigate } from "react-router-dom";
import { Dumbbell, MessageCircle, User, TrendingUp } from "lucide-react";

const NAV_ITEMS = [
  { path: "/dashboard", label: "התוכנית שלי", icon: Dumbbell },
  { path: "/progress", label: "התקדמות", icon: TrendingUp },
  { path: "/chat", label: "צ׳אט עם מאמן", icon: MessageCircle },
  { path: "/profile", label: "פרופיל", icon: User },
];

const BottomNav = () => {
  const location = useLocation();
  const navigate = useNavigate();

  return (
    <nav className="fixed bottom-0 inset-x-0 z-50 border-t border-border/50 bg-card/95 backdrop-blur-sm safe-area-bottom" dir="rtl">
      <div className="mx-auto flex max-w-lg items-center justify-around py-2">
        {NAV_ITEMS.map((item) => {
          const isActive = location.pathname === item.path;
          const Icon = item.icon;
          return (
            <button
              key={item.path}
              onClick={() => navigate(item.path)}
              className={`flex flex-col items-center gap-1 px-4 py-2 rounded-xl transition-all ${
                isActive
                  ? "text-primary"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <Icon className={`h-5 w-5 ${isActive ? "text-primary" : ""}`} />
              <span className="text-[10px] font-medium">{item.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};

export default BottomNav;
