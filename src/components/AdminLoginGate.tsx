import { useEffect, useRef, useState } from "react";
import { useAdmin } from "@/contexts/AdminContext";
import AdminLoginDialog from "@/components/AdminLoginDialog";

const AdminLoginGate = ({ label = "Admin" }: { label?: string }) => {
  const { isAdmin } = useAdmin();
  const [open, setOpen] = useState(false);
  const clicks = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  const handleClick = () => {
    clicks.current += 1;
    if (timer.current) clearTimeout(timer.current);
    if (clicks.current >= 3) {
      clicks.current = 0;
      setOpen(true);
    } else {
      timer.current = setTimeout(() => { clicks.current = 0; }, 800);
    }
  };

  if (isAdmin) return null;

  return (
    <>
      <button
        type="button"
        aria-label={label}
        onClick={handleClick}
        className="absolute left-1/2 top-1/2 z-10 h-10 w-14 -translate-x-1/2 -translate-y-1/2 rounded-md border-none bg-transparent cursor-default focus:outline-none"
      />
      <AdminLoginDialog open={open} onOpenChange={setOpen} />
    </>
  );
};

export default AdminLoginGate;