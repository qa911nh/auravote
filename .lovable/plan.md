

# AuraVote Clone - Build Plan

## Phase 1: This Implementation (Design System + Database + Dashboard)

### 1. Design System Updates (`src/index.css`, `tailwind.config.ts`)
- Update primary color to a blue/indigo theme matching AuraVote's style
- Add a subtle gradient header background
- Add custom CSS variables for status colors (live = green, ended = gray)

### 2. Database Schema (Lovable Cloud migrations)

**`events` table:**
- `id` (uuid, PK), `title` (text), `code` (text, unique 6-char), `pin` (text, nullable), `status` (text: 'live'/'ended'), `moderation_enabled` (boolean), `created_by` (uuid, FK auth.users), `created_at` (timestamptz)

**`questions` table:**
- `id` (uuid, PK), `event_id` (uuid, FK events), `text` (text), `author_name` (text, nullable), `votes` (int, default 0), `is_answered` (boolean), `is_highlighted` (boolean), `is_hidden` (boolean), `is_approved` (boolean, default true), `created_at` (timestamptz)

**`question_votes` table (prevent double-voting):**
- `id` (uuid, PK), `question_id` (uuid, FK questions), `voter_id` (text), `created_at` (timestamptz), unique(question_id, voter_id)

**`polls` table:**
- `id` (uuid, PK), `event_id` (uuid, FK events), `question` (text), `options` (jsonb), `is_active` (boolean), `created_at` (timestamptz)

**`poll_responses` table:**
- `id` (uuid, PK), `poll_id` (uuid, FK polls), `option_index` (int), `voter_id` (text), `created_at` (timestamptz), unique(poll_id, voter_id)

RLS: Event creators can manage their events. Public read for questions/polls via event code. Enable realtime on questions, polls, poll_responses.

### 3. Frontend Pages & Components

**New files to create:**

- `src/lib/types.ts` - TypeScript interfaces for Event, Question, Poll
- `src/pages/Dashboard.tsx` - Event list grid with "Create Event" button (replaces Index)
- `src/pages/EventAdmin.tsx` - Admin view with Q&A and Polls tabs
- `src/pages/JoinEvent.tsx` - Audience join page (enter code + optional PIN)
- `src/pages/AudienceView.tsx` - Audience Q&A and poll participation
- `src/components/EventCard.tsx` - Card showing event name, date, code badge, status, question/poll counts
- `src/components/CreateEventDialog.tsx` - Dialog form: title, optional PIN, moderation toggle
- `src/components/Header.tsx` - App header with logo and nav

**Route updates in `App.tsx`:**
- `/` → Dashboard
- `/event/:eventId` → EventAdmin
- `/join` → JoinEvent
- `/audience/:eventCode` → AudienceView

### 4. Mock Data First Approach
- Build all UI with local mock data arrays initially
- Wire up Supabase in a subsequent step to keep this iteration focused on UI

### Technical Notes
- Use `crypto.randomUUID()` for IDs and a helper to generate 6-char alphanumeric event codes
- Use existing shadcn components: Card, Badge, Button, Dialog, Tabs, Input, Switch
- Store voter identity via `localStorage` anonymous ID (no auth required for audience)

