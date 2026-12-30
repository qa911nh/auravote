import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import AdminLoginGate from "@/components/AdminLoginGate";

vi.mock("@/contexts/AdminContext", () => ({ useAdmin: () => ({ isAdmin: false }) }));
vi.mock("@/components/AdminLoginDialog", () => ({
  default: ({ open }: { open: boolean }) => open ? <div role="dialog">Admin Login</div> : null,
}));

afterEach(() => { cleanup(); vi.useRealTimers(); });

describe("hidden Admin login", () => {
  it.each(["Admin", "Admin image"])("requires three quick clicks on %s", (label) => {
    render(<AdminLoginGate label={label} />);
    const gate = screen.getByRole("button", { name: label });
    fireEvent.click(gate);
    fireEvent.click(gate);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    fireEvent.click(gate);
    expect(screen.getByRole("dialog")).toHaveTextContent("Admin Login");
  });

  it("resets clicks after the quick-click window", () => {
    vi.useFakeTimers();
    render(<AdminLoginGate />);
    const gate = screen.getByRole("button", { name: "Admin" });
    fireEvent.click(gate);
    vi.advanceTimersByTime(801);
    fireEvent.click(gate);
    fireEvent.click(gate);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    fireEvent.click(gate);
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });
});