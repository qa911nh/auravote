import { createContext, useContext, useState, useCallback, type ReactNode } from "react";
import { supabase } from "@/integrations/supabase/client";
import { getAdminPassword, setAdminPassword, clearAdminPassword } from "@/lib/admin-session";

const STORAGE_KEY = "auravote_admin";

interface AdminContextType {
  isAdmin: boolean;
  login: (password: string) => Promise<boolean>;
  logout: () => void;
}

const AdminContext = createContext<AdminContextType | null>(null);

export const AdminProvider = ({ children }: { children: ReactNode }) => {
  const [isAdmin, setIsAdmin] = useState(() => {
    return sessionStorage.getItem(STORAGE_KEY) === "true" && !!getAdminPassword();
  });

  const login = useCallback(async (password: string) => {
    try {
      const { data, error } = await (supabase as any).rpc("verify_admin_password", {
        candidate_password: password,
      });
      if (!error && data === true) {
        setIsAdmin(true);
        sessionStorage.setItem(STORAGE_KEY, "true");
        setAdminPassword(password);
        return true;
      }
    } catch {
      // Treat unavailable verification as a failed login.
    }
    return false;
  }, []);

  const logout = useCallback(() => {
    setIsAdmin(false);
    sessionStorage.removeItem(STORAGE_KEY);
    clearAdminPassword();
  }, []);

  return (
    <AdminContext.Provider value={{ isAdmin, login, logout }}>
      {children}
    </AdminContext.Provider>
  );
};

export const useAdmin = () => {
  const ctx = useContext(AdminContext);
  if (!ctx) throw new Error("useAdmin must be used within AdminProvider");
  return ctx;
};
