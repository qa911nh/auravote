import { describe, expect, it } from "vitest";
import { createCommentData } from "../../supabase/functions/submit-comment/comment-data";

describe("comment creation", () => {
  it("starts new comments with zero votes, without automatically voting for the author", () => {
    const comment = createCommentData({ event_id: "event-id", text: "New comment", author_name: "Dave" }, "127.0.0.1");
    expect(comment.votes).toBe(0);
  });
});