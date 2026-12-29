import { beforeEach, describe, expect, it } from "vitest";
import {
  clearAdminPassword,
  getAdminPassword,
  requireAdminPassword,
  setAdminPassword,
} from "@/lib/admin-session";

describe("admin session", () => {
  beforeEach(() => {
    sessionStorage.clear();
  });

  it("rejects admin operations without a verified password", () => {
    expect(() => requireAdminPassword()).toThrow("Admin login required");
  });

  it("keeps the verified password only for the current session", () => {
    setAdminPassword("test-password");
    expect(getAdminPassword()).toBe("test-password");
    expect(requireAdminPassword()).toBe("test-password");

    clearAdminPassword();
    expect(getAdminPassword()).toBeNull();
  });
});
