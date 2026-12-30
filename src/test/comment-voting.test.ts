import { beforeEach, describe, expect, it, vi } from "vitest";
import { voteQuestion } from "@/lib/supabase-helpers";

const { rpc } = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { rpc } }));

beforeEach(() => rpc.mockReset());

describe("signed comment votes", () => {
  it("preserves -1 when a thumbs down vote is returned", async () => {
    rpc.mockResolvedValue({ data: -1, error: null });
    expect(await voteQuestion("comment", -1)).toBe(-1);
    expect(rpc).toHaveBeenCalledWith("vote_question", { target_question_id: "comment", vote_delta: -1 });
  });

  it("switches a sole thumbs up to thumbs down by undoing +1 and applying -1", async () => {
    rpc.mockResolvedValueOnce({ data: 0, error: null }).mockResolvedValueOnce({ data: -1, error: null });
    expect(await voteQuestion("comment", -1)).toBe(0);
    expect(await voteQuestion("comment", -1)).toBe(-1);
  });
});