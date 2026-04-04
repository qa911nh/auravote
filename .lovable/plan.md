

## Throttled Comment List Reordering

### Current Behavior
- Realtime question changes are already buffered in `use-event-realtime.ts` and flushed every 15 seconds
- However, local vote changes (from `handleVote`) update `questions` state immediately, causing instant reorder since sorting happens inline during render
- The sorting logic lives directly in the render function of `AudienceView.tsx` (lines 285-293)

### Approach

Separate "data state" from "display order" so vote updates change data immediately (vote counts update visually) but the list order only reshuffles on a 10-second timer, with an interaction guard.

### Plan

#### 1. Create a `useThrottledSort` hook (`src/hooks/use-throttled-sort.ts`)
- Accepts the raw `questions` array and the sort function
- Maintains a `displayOrder` state — an array of question IDs representing the current visual order
- Runs a 10-second interval that re-sorts and updates `displayOrder`
- **Interaction guard**: tracks whether the user is focused on a text input or hovering a vote button via refs. If active, delays the next reorder by 5 additional seconds
- Exposes: `sortedQuestions` (questions arranged by `displayOrder`), `registerVoteRef` callback, `registerInputRef` callback

#### 2. Update `AudienceView.tsx`
- Replace the inline sorting IIFE with the `useThrottledSort` hook
- Wire up interaction guard refs: add `onMouseEnter`/`onMouseLeave` on vote buttons, track `onFocus`/`onBlur` on input fields
- Add CSS transition for smooth reorder: wrap each comment card with `style={{ transition: 'transform 0.4s ease' }}` and use a CSS `order` property based on the card's position in `displayOrder`, so cards animate to new positions via flexbox order transitions
- For the FLIP animation: before applying new order, capture each card's bounding rect, apply the new order, then use `requestAnimationFrame` to calculate deltas and apply a temporary `transform` that animates to zero

#### 3. Reduce existing buffer interval
- Change the existing 15-second flush in `use-event-realtime.ts` to 10 seconds to align with the new reorder cadence (both flush data and reorder at the same rhythm)

### Technical Details

**`useThrottledSort` hook outline:**
```text
- State: displayOrderIds (string[]), isInteracting (ref)
- On mount: set initial order from questions
- 10s interval:
    if isInteracting.current → reschedule in 5s, return
    compute new sorted order
    set displayOrderIds
- questions changes (new inserts/deletes): 
    add new IDs to top / remove deleted IDs immediately
    (order reshuffling still waits for timer)
- Return sorted array by mapping displayOrderIds to question objects
```

**FLIP animation approach:**
- Before state update: snapshot `getBoundingClientRect()` for each card
- After React re-renders with new order: compute delta, apply inverse transform, animate to `transform: none` via `requestAnimationFrame`
- Use `data-comment-id` attributes to match elements pre/post reorder

**Interaction guard:**
- Track via a ref `isInteracting.current` (boolean)
- Vote buttons: `onMouseEnter` sets true, `onMouseLeave` sets false
- Input fields: `onFocus` sets true, `onBlur` sets false

### Files Modified
- **New**: `src/hooks/use-throttled-sort.ts`
- **Edit**: `src/pages/AudienceView.tsx` — use hook, wire refs, add FLIP animation
- **Edit**: `src/hooks/use-event-realtime.ts` — change 15s → 10s interval

