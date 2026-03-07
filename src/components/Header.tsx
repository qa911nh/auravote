import { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Zap, LogIn, LogOut, LayoutDashboard } from "lucide-react";
import { useAdmin } from "@/contexts/AdminContext";
import AdminLoginDialog from "@/components/AdminLoginDialog";

const Header = () => {
  const location = useLocation();
  const { isAdmin, logout } = useAdmin();
  const [loginOpen, setLoginOpen] = useState(false);

  return (
    <>
      <header
        className="sticky top-0 z-50 border-b border-primary-foreground/10 px-6 py-3"
        style={{ background: "var(--gradient-header)" }}
      >
        <div className="mx-auto flex max-w-6xl items-center justify-between">
          <Link to="/" className="flex items-center gap-2 text-primary-foreground">
            <Zap className="h-6 w-6" />
            <span className="text-xl font-bold tracking-tight">AuraVote</span>
          </Link>

          <nav className="flex items-center gap-2">
            {isAdmin ? (
              <>
                {location.pathname !== "/dashboard" && (
                  <Button variant="secondary" size="sm" asChild>
                    <Link to="/dashboard">
                      <LayoutDashboard className="mr-1 h-3.5 w-3.5" />
                      Dashboard
                    </Link>
                  </Button>
                )}
                {location.pathname !== "/" && (
                  <Button variant="secondary" size="sm" asChild>
                    <Link to="/">Home</Link>
                  </Button>
                )}
                <Button variant="secondary" size="sm" onClick={logout}>
                  <LogOut className="mr-1 h-3.5 w-3.5" />
                  Logout
                </Button>
              </>
            ) : (
              <>
                <Button variant="secondary" size="sm" asChild>
                  <Link to="/join">Join Event</Link>
                </Button>
                <Button variant="secondary" size="sm" onClick={() => setLoginOpen(true)}>
                  <LogIn className="mr-1 h-3.5 w-3.5" />
                  Admin
                </Button>
              </>
            )}
          </nav>
        </div>
      </header>

      <AdminLoginDialog open={loginOpen} onOpenChange={setLoginOpen} />
    </>
  );
};

export default Header;
