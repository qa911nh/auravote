

## Problem

The event banner image only displays on the admin event page (`/event/:id` → `EventAdmin.tsx`). The audience-facing page (`/audience/:slug` → `AudienceView.tsx`) has no image rendering code at all. Both views should show the banner.

## Plan

**Edit `src/pages/AudienceView.tsx`**: Add the same image banner block above the event title (around line 213, inside the `<main>` tag, before the title `<div>`):

```tsx
{event.image_url && (
  <div className="mb-4 w-full rounded-lg overflow-hidden border border-border">
    <img
      src={event.image_url}
      alt={event.title}
      className="w-full h-48 object-cover"
    />
  </div>
)}
```

This is a single-line addition mirroring the existing EventAdmin implementation.

