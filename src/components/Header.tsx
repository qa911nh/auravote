import { Link, useLocation } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Zap } from "lucide-react";

const Header = () => {
  const location = useLocation();
  const isDashboard = location.pathname === "/";

  return (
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
          {isDashboard ? (
            <Button variant="secondary" size="sm" asChild>
              <Link to="/join">Join Event</Link>
            </Button>
          ) : (
            <Button variant="secondary" size="sm" asChild>
              <Link to="/">Dashboard</Link>
            </Button>
          )}
        </nav>
      </div>
    </header>
  );
};

export default Header;
