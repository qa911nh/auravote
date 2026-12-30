import { Link, useLocation } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Zap, LogOut, LayoutDashboard } from "lucide-react";
import { useAdmin } from "@/contexts/AdminContext";
import AdminLoginGate from "@/components/AdminLoginGate";

const Header = () => {
  const location = useLocation();
  const { isAdmin, logout } = useAdmin();

  return (
    <>
      <header
        className="sticky top-0 z-50 border-b border-header-foreground/10 px-6 py-3"
        style={{ background: "var(--gradient-header)" }}
      >
        <AdminLoginGate />
        <div className="mx-auto flex max-w-4xl items-center justify-between">
          <Link to="/" className="flex items-center gap-2 text-header-foreground">
            <Zap className="h-6 w-6" />
            <span className="text-xl font-bold tracking-tight">AuraVote</span>
          </Link>

          <nav className="flex items-center gap-2">
            {isAdmin ? (
              <>
                {location.pathname !== "/dashboard" && (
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
            ) : null}
          </nav>
        </div>
      </header>

    </>
  );
};

export default Header;
