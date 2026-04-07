import { createContext, useContext, useState, useCallback, type ReactNode } from "react";


const DEFAULT_PASSWORD = "admin123";
const STORAGE_KEY = "auravote_admin";
const PASSWORD_KEY = "auravote_admin_password";

const getAdminPassword = () => localStorage.getItem(PASSWORD_KEY) || DEFAULT_PASSWORD;
export const setAdminPassword = (pw: string) => {
  if (pw.trim()) {
    localStorage.setItem(PASSWORD_KEY, pw.trim());
  } else {
    localStorage.removeItem(PASSWORD_KEY);
  }
};
export const getCurrentPassword = () => getAdminPassword();

interface AdminContextType {
  isAdmin: boolean;
  login: (password: string) => boolean;
  logout: () => void;
}

const AdminContext = createContext<AdminContextType | null>(null);

export const AdminProvider = ({ children }: { children: ReactNode }) => {
  const [isAdmin, setIsAdmin] = useState(() => {
    return sessionStorage.getItem(STORAGE_KEY) === "true";
  });

  const login = useCallback((password: string) => {
    if (password === getAdminPassword()) {
      setIsAdmin(true);
      sessionStorage.setItem(STORAGE_KEY, "true");
      return true;
    }
    return false;
  }, []);

  const logout = useCallback(() => {
    setIsAdmin(false);
    sessionStorage.removeItem(STORAGE_KEY);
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
