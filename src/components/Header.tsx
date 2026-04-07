import { useState, useRef } from "react";
import { Link, useLocation } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Zap, LogOut, LayoutDashboard } from "lucide-react";
import { useAdmin } from "@/contexts/AdminContext";
import { getCurrentPassword } from "@/contexts/AdminContext";
import AdminLoginDialog from "@/components/AdminLoginDialog";

const Header = () => {
  const location = useLocation();
  const { isAdmin, logout } = useAdmin();
  const [loginOpen, setLoginOpen] = useState(false);
  const clickCountRef = useRef(0);
  const clickTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const handleHiddenClick = () => {
    clickCountRef.current += 1;
    if (clickTimerRef.current) clearTimeout(clickTimerRef.current);
    if (clickCountRef.current >= 3) {
      clickCountRef.current = 0;
      setLoginOpen(true);
    } else {
      clickTimerRef.current = setTimeout(() => {
        clickCountRef.current = 0;
      }, 800);
    }
  };

  return (
    <>
      <header
        className="sticky top-0 z-50 border-b border-primary-foreground/10 px-6 py-3"
        style={{ background: "var(--gradient-header)" }}
      >
        <div className="mx-auto flex max-w-4xl items-center justify-between">
          <Link to="/" className="flex items-center gap-2 text-primary-foreground">
            <Zap className="h-6 w-6" />
            <span className="text-xl font-bold tracking-tight">AuraVote</span>
          </Link>

          <nav className="flex items-center gap-2">
            {isAdmin ? (
              <>
                {location.pathname !== "/dashboard" && getCurrentPassword() === "admin123" && (
                  <Button variant="secondary" size="icon" className="h-7 w-7" asChild>
                    <Link to="/dashboard">
                      <LayoutDashboard className="h-3.5 w-3.5" />
                    </Link>
                  </Button>
                )}
                <Button variant="secondary" size="icon" className="h-7 w-7" onClick={logout}>
                  <LogOut className="h-3.5 w-3.5" />
                </Button>
              </>
            ) : (
              <button
                onClick={handleHiddenClick}
                className="h-7 w-14 rounded-md border-none bg-transparent cursor-default focus:outline-none"
                aria-label="Admin"
                type="button"
              />
            )}
          </nav>
        </div>
      </header>

      <AdminLoginDialog open={loginOpen} onOpenChange={setLoginOpen} />
    </>
  );
};

export default Header;
