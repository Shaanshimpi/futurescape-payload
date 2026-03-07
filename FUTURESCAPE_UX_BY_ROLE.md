# FutureScape Marketplace — UX by Role (Frontend + /dashboard)

This document defines the intended **end-to-end user experience** for a fully working FutureScape marketplace:

- Artists can **showcase** and manage their artworks.
- Brands can **discover artists**, start **collaborations**, and manage the collaboration lifecycle.
- Artists and brands can **message each other** (ideally within a collaboration context).
- Only **admin** can access Payload’s `/admin` and full CMS features.
- Non-admin roles use `/dashboard`.
- A **manager** role controls permissions via an **access matrix** that drives both **UI visibility** and **API access**.

It also aligns with the current project direction where:

- `/admin` is already restricted to admin users (non-admins are redirected to `/dashboard`).
- `/dashboard` currently routes by role segment (e.g. `/dashboard/artist`, `/dashboard/brand`).

---

## Goals (what “fully working marketplace” means)

- **Public marketplace** (frontend):
  - Browse/search approved public artworks.
  - Browse artist profiles and their approved works.
  - Clear “Call to action” based on authentication/role (sign in, go to dashboard, request collab, etc.).
- **Role dashboards** (`/dashboard/...`):
  - Artists: profile, artworks, collaborations, messages.
  - Brands: discovery, collaboration requests, collaborations, messages.
  - Managers: access matrix, moderation queues, dispute handling, operational tools.
  - Admin: **Payload Admin** (`/admin`) plus optional “light ops” dashboard.
- **Messaging**:
  - Participants-only threads.
  - Preferably scoped to a **collaboration** (so all comms are in context).
- **Consistent access**:
  - A manager-defined **access matrix** governs “what you can see/do”.
  - Backend access control enforces the same rules (UI is never the only guard).

---

## Roles (canonical set)

### Visitor (unauthenticated)
Public marketplace user.

### Artist (authenticated)
Creates and manages artworks, receives collaboration requests, communicates with brands.

### Brand (authenticated)
Discovers artists, proposes collaborations, communicates with artists.

### Manager (authenticated)
Operates the marketplace: controls access matrix, handles moderation/flags, can intervene in disputes. **Cannot access Payload `/admin`**.

### Admin (authenticated)
Full Payload user. **Only role allowed** into `/admin`. Can do everything (including system configuration).

> Note: Today the codebase already uses `artist`, `brand`, `admin` in dashboard routing. This UX spec introduces `manager` as the “access-matrix owner” role you requested.

---

## Route map (high-level)

- **Frontend (public)**
  - `/` landing
  - `/gallery` artwork feed (approved + public)
  - `/artists` artist directory
  - `/artist/[id|slug]` artist profile page + collection
  - `/search` unified search (artists + artworks + styles)
  - `/auth` login/register

- **Dashboard (authenticated, non-admin primary)**
  - `/dashboard` → redirects to role home (e.g. `/dashboard/artist`)
  - `/dashboard/artist`
  - `/dashboard/brand`
  - `/dashboard/manager`
  - `/dashboard/messages` (shared messaging UI)

- **Payload**
  - `/admin` and `/admin/*` → **admin only**
  - `/api/*` → protected by collection access controls and/or custom endpoints

---

## Global UX rules (applies everywhere)

- **Authenticated UI adaptation**
  - Header shows “Dashboard” (routes to role home).
  - CTA buttons change based on role:
    - Artist: “Create artwork”, “View collaborations”, “Messages”.
    - Brand: “Discover artists”, “Request collaboration”, “Messages”.
    - Manager: “Operations”, “Moderation”, “Access matrix”.
    - Admin: “Open Payload Admin”.
- **Hard guardrails**
  - If a user hits a route they don’t have access to:
    - They are redirected to their role’s default dashboard home, or
    - They see a “You don’t have access” page with the next best action.
- **Data ownership rule**
  - Artists can edit **their own** profile + artworks.
  - Brands can edit **their own** brand profile (if present) + collaborations they initiated.
  - Messages/threads are visible only to thread participants (and optionally managers/admins depending on matrix).
- **Moderation rule**
  - Public marketplace only shows **approved** and **public** artworks.

---

## Manager-controlled access matrix (the source of truth)

### What the matrix controls

The access matrix is a set of permissions that the **manager** can adjust. It affects:

- **Navigation visibility** (what appears in UI menus)
- **Route access** (which dashboard pages are reachable)
- **API access** (collection access and custom endpoints)
- **Action-level permissions** (create/update/approve/ban/etc.)

### Matrix model (recommended)

Define a “feature-permission” schema that supports:

- **role**: `artist | brand | manager | admin` (visitor is implicit)
- **resource**: `artworks | artistProfiles | collaborations | threads | messages | users | moderation | analytics | accessMatrix`
- **actions**: `read | create | update | delete | approve | assign | moderate | export`
- **scope**:
  - `own` (only user-owned docs)
  - `participant` (only docs where user is a participant)
  - `all` (all docs)
  - `none`

### Default matrix (starting point)

| Resource / Action | Visitor | Artist | Brand | Manager | Admin |
|---|---:|---:|---:|---:|---:|
| Public artworks (read approved+public) | ✅ | ✅ | ✅ | ✅ | ✅ |
| Artworks (create/update own drafts) | ❌ | ✅ (own) | ❌ | ✅ (all, if needed) | ✅ |
| Artworks (submit for review) | ❌ | ✅ (own) | ❌ | ✅ (all) | ✅ |
| Artworks (approve/reject) | ❌ | ❌ | ❌ | ✅ | ✅ |
| Artist profiles (read public) | ✅ | ✅ | ✅ | ✅ | ✅ |
| Artist profiles (update own) | ❌ | ✅ (own) | ❌ | ✅ (all, limited) | ✅ |
| Collaborations (create request) | ❌ | ❌ | ✅ (own) | ✅ (all) | ✅ |
| Collaborations (accept/decline) | ❌ | ✅ (participant) | ✅ (participant) | ✅ (all) | ✅ |
| Threads (read) | ❌ | ✅ (participant) | ✅ (participant) | ✅ (all*) | ✅ |
| Messages (read/create) | ❌ | ✅ (participant) | ✅ (participant) | ✅ (all*) | ✅ |
| Users (read/list) | ❌ | ❌ | ❌ | ✅ (limited fields) | ✅ |
| Access matrix (read/update) | ❌ | ❌ | ❌ | ✅ | ✅ |
| Payload `/admin` | ❌ | ❌ | ❌ | ❌ | ✅ |

\* For privacy: you can set Manager threads/messages to **metadata-only** (e.g. participants + timestamps) unless a dispute escalates.

### UX implications of matrix changes

- If manager disables a feature for a role:
  - The navigation item disappears.
  - Deep links redirect to a safe location.
  - Server rejects the action with 403, and the UI shows “Permission denied”.
- If manager changes scopes:
  - Lists automatically shrink/expand (e.g. own-only vs all).
  - “Edit” buttons appear/disappear.

---

## Frontend UX by role

### Visitor (unauthenticated)
- **Landing**
  - Sees marketplace positioning, featured artworks, “How it works”.
  - CTAs: “Explore gallery”, “Browse artists”, “Sign in / Create account”.
- **Gallery**
  - Can browse approved public artworks.
  - Can filter by style/category, search by title/artist.
  - Artwork detail shows:
    - Title, artist display name, style, prompt/description (if public), image, tags.
    - CTA: “Sign in to contact / collaborate”.
- **Artist profiles**
  - Can view profile + approved public artworks.
  - CTA: “Sign in as a brand to request collaboration”.
- **Auth**
  - Registration asks user type (Artist / Brand). (Manager/Admin are created by admin.)

### Artist
- **Frontend header**
  - Shows “Dashboard”, “Messages”, “Submit artwork”.
- **Gallery / artist pages**
  - Can browse like visitor.
  - “My status” cues (e.g. badge for own artworks if visible in lists).
- **Actions**
  - Can publish/submit artworks from dashboard; once approved, they appear publicly.

### Brand
- **Frontend header**
  - Shows “Dashboard”, “Messages”, “Discover artists”.
- **Artist profile page**
  - Prominent CTA: “Request collaboration”.
  - “Save artist” / “Shortlist” (optional roadmap).

### Manager
- **Frontend header**
  - Shows “Operations dashboard”.
  - No marketplace CTAs; primary flow is operational.

### Admin
- **Frontend header**
  - Shows “Open Payload Admin”.
  - Optional link to `/dashboard/admin` if you keep a lightweight ops dashboard.

---

## Dashboard UX by role

### Shared: `/dashboard` root
- If not authenticated → redirect to `/auth`.
- If authenticated → redirect to the user’s role home (artist/brand/manager/admin).

### Shared: `/dashboard/messages`
- “Chats list” on the left, conversation on the right.
- Threads are grouped by collaboration (recommended) and show:
  - Other participant(s)
  - Collaboration title/status
  - Last message preview + timestamp
- Messaging rules:
  - Only participants can send/read (unless matrix gives manager/admin access).
  - If a collaboration is cancelled/closed:
    - Either read-only (recommended), or still open based on matrix.

---

### Artist dashboard: `/dashboard/artist`
Primary goal: **manage my public presence and portfolio**, respond to brands.

- **Home / Tabs**
  - **Profile**
    - Edit display name, bio, location, skills/styles, verification status (if applicable).
    - “Preview public profile” link.
  - **Artworks**
    - List of own artworks (draft/pending/approved/rejected).
    - Create new artwork (upload + metadata).
    - Submit for review (pending).
    - If rejected, shows rejection reason and “Resubmit”.
  - **Collaborations**
    - Incoming requests list (submitted).
    - Actions: accept / decline / request changes.
    - Each collaboration has:
      - Overview: brand, scope, requirements, timeline, budget (optional)
      - “Message” deep-link to the correct thread
- **Notifications**
  - New collaboration request
  - Collaboration status updates
  - New message
  - Artwork approved/rejected
- **Guardrails**
  - Can only edit own docs unless matrix says otherwise.

---

### Brand dashboard: `/dashboard/brand`
Primary goal: **find artists and run collaborations**.

- **Home / Tabs**
  - **Discovery**
    - List of artists (filter by style/location/skills).
    - Artist card → view profile, view portfolio, request collaboration.
  - **New request**
    - Form: choose artist, title, description, requirements, attachments (optional).
    - On submit: creates a collaboration in `submitted` status.
  - **Collaborations**
    - Outgoing requests + active collaborations.
    - Actions: cancel request, update requirements, mark completed (optional).
    - “Message” deep-link to the collaboration thread.
- **Notifications**
  - Artist accepted/declined request
  - New message
  - Manager/admin moderation updates (if applicable)
- **Guardrails**
  - Brands should not be able to message arbitrary artists outside a collaboration unless matrix allows “cold messages”.

---

### Manager dashboard: `/dashboard/manager` (the access-matrix owner)
Primary goal: **operate and tune the marketplace** without Payload Admin.

- **Access Matrix**
  - UI to edit the role→resource→action→scope table.
  - “Preview as role” mode:
    - See what an Artist/Brand would see (nav + pages) without changing accounts.
  - “Change log” of permission edits (who/when/what).
- **Moderation**
  - Artwork review queue (pending): approve / reject with reason.
  - Reported content queue (optional).
- **User operations**
  - View users list (limited fields), change role (if allowed), suspend/ban (if implemented).
- **Disputes (optional roadmap)**
  - Escalate a collaboration to “dispute”.
  - Temporary manager visibility into thread metadata or full message history depending on matrix.

---

### Admin experience (Payload-first)

#### Payload Admin: `/admin`
Admin uses Payload for:

- Creating/editing collections and fields
- Managing users and privileged roles
- Running migrations/seeding
- Advanced content editing and global settings

#### Optional lightweight admin dashboard: `/dashboard/admin`
If kept, it should be focused on “quick ops”:

- Pending artworks list + approve/reject
- Users list (read-only or limited actions)
- Collaborations overview
- Link to open Payload Admin

Admin should not be forced to use `/dashboard` for core CMS tasks.

---

## Onboarding + authentication flows

### Sign up
- User chooses account type:
  - **Artist**: must create artist profile after first login (wizard).
  - **Brand**: must create brand profile after first login (wizard) (recommended even if not yet implemented).
- Manager/Admin accounts are created by Admin only.

### First-login wizards (recommended)
- **Artist wizard**
  - Profile: name, location, bio, styles/skills, avatar.
  - First artwork upload (optional).
- **Brand wizard**
  - Company name, website, industry, location, brand avatar.
  - “Post a collaboration brief” (optional).

---

## “What changes on the frontend based on role” (concrete examples)

- **Visitor**
  - Sees “Sign in” and “Explore”.
  - Cannot message or request collaboration.
- **Artist**
  - Sees “Dashboard”, “Submit artwork”, “Messages”.
  - Sees status of own artworks (draft/pending/approved) in dashboard.
- **Brand**
  - Sees “Dashboard”, “Discover artists”, “Messages”.
  - Sees “Request collaboration” CTAs on artist pages.
- **Manager**
  - Sees “Operations” only; marketplace browsing is secondary.
- **Admin**
  - Sees “Open Payload Admin” prominently.

---

## Error/edge-state UX (must be handled)

- **Permission denied (403)**
  - UI: “You don’t have access to this action.”
  - Next action: “Go to dashboard home” + “Contact support/manager”.
- **Not authenticated**
  - Redirect to `/auth` and then back to intended destination after login (recommended).
- **Missing profile**
  - Artist without profile sees “Create your profile” wizard link.
- **Empty states**
  - No artworks yet → “Create your first artwork”
  - No collaborations → “Browse artists” (brand) / “Wait for requests” (artist)
  - No threads → “Start a collaboration to message”

---

## Acceptance criteria (definition of done)

- Non-admin users cannot access `/admin` (always redirected).
- Each role’s dashboard home loads and only shows allowed features.
- Frontend CTAs are role-aware and never offer actions the user can’t perform.
- Manager can change the access matrix and it immediately affects:
  - navigation visibility
  - route availability
  - API enforcement (no “UI-only” security)
- Artists can create artworks and submit for review; only approved artworks appear publicly.
- Brands can create collaboration requests; artists can accept/decline; both can message within collaboration threads.

