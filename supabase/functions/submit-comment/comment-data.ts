export function createCommentData(
  input: { event_id: string; text: string; author_name?: string | null; is_approved?: boolean },
  clientIp: string,
) {
  return {
    event_id: input.event_id,
    text: input.text,
    author_name: input.author_name || null,
    is_approved: input.is_approved ?? true,
    ip_address: clientIp,
    votes: 0,
  };
}