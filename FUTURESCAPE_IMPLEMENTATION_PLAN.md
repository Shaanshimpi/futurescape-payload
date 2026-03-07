## FutureScape Marketplace — Implementation Plan & Schema

This document translates the UX spec into a **concrete schema + implementation plan** for this Payload CMS project, with:

- **Project-aligned schema** (collections, relationships, roles).
- A **multi-phase roadmap** with backend + frontend tasks.
- **What you should see after each phase**.
- **UI test checklists** for each phase.
- **Testing log templates** you can fill and paste back so we can validate behavior.
- Explicit focus on **component reuse, minimal layout, and optimized code paths**.

### Non-negotiable product rule: “Dashboard-first” management

- For **artist / brand / manager / admin** roles, day-to-day management must be possible from `/dashboard` (create + edit + status changes). Do **not** direct users to "edit in Payload Admin" as the primary workflow.
- **Payload `/admin`** is **admin-only**. The **manager** role must **not** have access to `/admin`; manager has the same dashboard capabilities as admin (user management, moderation, collaborations) but only inside `/dashboard/manager`.
- **Ownership enforcement**: For creates (e.g. artwork, collaboration), always enforce ownership server-side (e.g. hooks setting `artist` / `brand` from `req.user.id`). Do not rely on client-sent relationship IDs for access.
- Each phase below must include the **minimum self-serve CRUD** needed for that phase’s features (and React Query invalidation for any create/update flows).

---

## 1. Domain schema (current + extensions)

This section is tuned to your existing collections (`Artworks`, `ArtistProfiles`, `Styles`, `Collaborations`, `Threads`, `Messages`, `Users`) and the futurescape API helpers.

### 1.1 Users & roles

**Collection**: `users`

- **Existing (from code + usage)**
  - Auth-enabled (`auth: true`, `auth.tokenExpiration: "24h"`), minimal fields:
    - `name: text`
  - Used in access control as `req.user.role` with values `artist | brand | admin`.
  - Used as `relationTo: 'users'` in:
    - `Artworks.artist`
    - `ArtistProfiles.user`
    - `Collaborations.brand`, `Collaborations.artist`
    - `Threads.participants`
    - `Messages.author`

- **Required fields/extensions**
  - `role: select`
    - Options: `artist`, `brand`, `manager`, `admin`
    - Default: `artist` or `brand` depending on registration path.
  - Optional branding fields for future:
    - `companyName`, `website`, `industry` for brand users.

- **Access**
  - Admin: authenticated (already).
  - Read: **anyone** (required for public artist directory / populated relations); keep sensitive data out of public fields.
  - Update: user can update own profile; manager/admin can update any (per access matrix).

> **Reuse note**: `User.role` is the single source of truth for routing (`/dashboard/[role]`), access helpers (e.g. `adminOnly`, `artistOrAdmin`), and the manager access-matrix UI.

### 1.2 Artworks

**Collection**: `artworks`

- **Key fields (already implemented)**
  - `artist: relationship -> users` (required)
  - `slug` (via `slugField`)
  - `image: upload -> media` (required)
  - `title: text` (required)
  - `description: textarea`
  - `tags: array[{ name: text }]`
  - `category: relationship -> categories`
  - `style: relationship -> styles`
  - `aiTool: select(midjourney | dalle | stable-diffusion | other)`
  - `creationDate: date`
  - `dimensions: group{ width: number, height: number }`
  - `status: select(draft | pending | approved | rejected)` (required)
  - `visibility: select(public | private | unlisted)` (required)
  - `rejectionReason: textarea`

- **Frontend-only fields**
  - Gallery mock data includes a `size` field (`large | wide | tall | standard`) used purely for **grid layout**.
  - This should remain a **client-side concern** (e.g. computed from index or simple heuristics), not a stored schema field, so the collection stays minimal and flexible.

- **Access (implemented)**
  - Read:
    - Visitors: only `status=approved` + `visibility=public`.
    - Authenticated non-admin: own artworks OR approved+public.
    - Admin: all.
  - Create/Update/Delete:
    - Artist: only own artworks.
    - Admin: any.

> **Reuse note**: The same artwork card component should power:
> - Public gallery (`/gallery`).
> - Artist dashboard list.
> - Any brand-side “artworks by this artist” view (future).

### 1.3 Artist profiles

**Collection**: `artist-profiles`

- **Key fields**
  - `user: relationship -> users` (required, unique)
  - `slug`
  - `bio: textarea`
  - `location: text`
  - `website: text`
  - `socialLinks: array[{ platform: text, url: text }]`
  - `avatar: upload -> media`
  - `cover: upload -> media`
  - `title: text` (headline/specialty)
  - `yearsOfExperience: number`
  - `skills: array[{ name: text }]`
  - `categories: relationship -> categories (hasMany)`
  - `availability: select(available | busy | unavailable)`
  - `contact: group{ email, phone }`
  - `verified: checkbox`

- **Access**
  - Read: `anyone` (public directory + profiles).
  - Create/Update/Delete:
    - Artist: own profile only.
    - Admin: any.

> **Reuse note**: One `ArtistProfileHeader` + `ArtistArtworksGrid` component should be used:
> - On `/artist/[slugOrId]` (public).
> - Inside `/dashboard/artist` “Preview profile” and maybe inline editing (future).

### 1.4 Styles

**Collection**: `styles`

- Simple taxonomy:
  - `title: text`
  - `slug`
- Access:
  - Read: `anyone`.
  - Create/Update/Delete: `authenticated` (or narrowed in matrix later).

> **Reuse note**: Styles feed into filters:
> - Gallery filters, search facets, artist profile tags, collaboration `stylePreferences`.

### 1.5 Collaborations

**Collection**: `collaborations`

- **Key fields**
  - `brand: relationship -> users` (required)
  - `artist: relationship -> users` (required)
  - `slug`
  - `title: text` (required)
  - `description: textarea`
  - `requirements: textarea`
  - `budget: number`
  - `timeline: group{ start: date, end: date }`
  - `deliverables: textarea`
  - `referenceImages: array[{ image: upload -> media }]`
  - `stylePreferences: relationship -> styles (hasMany)`
  - `status: select(draft | submitted | accepted | in_progress | completed | cancelled)`

- **Access (implemented)**
  - Create:
    - Brand only; must match `req.user.id === data.brand`.
  - Read:
    - Brand/artist participants.
    - Admin: all.
  - Update:
    - Brand or artist participant.
    - Admin: all.
  - Delete:
    - Admin only.

- **Hooks**
  - On create: automatically create a `thread` with participants `[brandId, artistId]`.

> **Reuse note**:
> - A single `CollaborationCard` + `CollaborationDetail` component can be used in:
>   - `/dashboard/brand` collaborations tab.
>   - `/dashboard/artist` collaborations tab.
>   - Manager/admin overviews.

### 1.6 Threads

**Collection**: `threads`

- **Key fields**
  - `title: text` (required)
  - `participants: relationship -> users (hasMany)` (required)
  - `collaboration: relationship -> collaborations` (optional, recommended)

- **Access**
  - Read: participants or admin.
  - Create/Update:
    - Participants or admin.
  - Delete:
    - Admin only.

> **Reuse note**: Threads are the canonical chat “rooms,” reused by:
> - `Collaborations` hook on create.
> - `/dashboard/messages` WhatsApp-style sidebar.

### 1.7 Messages

**Collection**: `messages`

- **Key fields**
  - `thread: relationship -> threads` (required)
  - `author: relationship -> users` (required)
  - `body: textarea` (required)
  - `createdAt` (timestamps)

- **Access**
  - Read:
    - Participants in a thread (resolved by cross-lookup).
    - Admin: all.
  - Create:
    - Only if `author === req.user.id` && user is participant in thread.
  - Update/Delete:
    - Admin only (for moderation).

> **Reuse note**: A single `MessageBubble` component handles:
> - Author vs other styling.
> - Reuse across any potential future “inline chat” widgets.

### 1.8 Access Matrix (new collection to add)

**Collection proposal**: `access-matrix`

- **Fields**
  - `role: select(artist | brand | manager | admin)`
  - `resource: select(artworks | artistProfiles | collaborations | threads | messages | users | moderation | accessMatrix | analytics)`
  - `action: select(read | create | update | delete | approve | moderate | export)`
  - `scope: select(own | participant | all | none)`
  - `enabled: checkbox` (default true)

- **Access**
  - Read: `manager`, `admin`.
  - Create/Update/Delete: `manager`, `admin` (configurable).

> **Reuse note**:
> - Shared helper functions (server-side + client-side) should consume this matrix to:
>   - Drive nav visibility (React).
>   - Enforce non-trivial access rules in custom endpoints.

### 1.9 Curated collections (future extension, optional)

The `/collections` page currently uses `MOCK_COLLECTIONS` with fields like `title`, `count`, `concept`, `image`, and a background `color`. For now this remains a **purely presentational mock**, but the plan leaves open scope to add:

- An optional `collections` (or `curatedSets`) collection later with:
  - `title`, `slug`, `concept`, `heroImage`, `artworks: relationship -> artworks (hasMany)`, `sortOrder`.
- No changes are required in early phases; Phase 1+ can continue to use mock data and layout, and real data can be mapped into the same shape when/if such a collection is introduced.

---

## 2. Frontend structure & reuse strategy

### 2.1 Routes (existing & target)

- `(frontend)` group:
  - `/` (landing)
  - `/gallery` (public artworks feed)
  - `/artists` (artist directory)
  - `/artist/[id|slug]` (artist profile)
  - `/search` (search entrypoint)
  - `/posts`, `/posts/[slug]` (editorial content)
  - `/collections` (static page now, can later show curated sets)
  - `/auth` (login/register via `AuthPage`)
  - `/dashboard` + `/dashboard/{artist,brand,admin}` + `/dashboard/messages`

- `(payload)` group:
  - `/admin/[[...segments]]` (Payload)
  - `/api/*` endpoints, including futurescape helpers (e.g. `/api/futurescape/my-threads`).

### 2.2 Core reusable components

- `DashboardShell`
  - Single layout for **all dashboards**:
    - Shared header, logout, minimal nav, consistent typography.
    - Accepts `title`, `navLinks`, `extraHeader`, `userLabel`.
  - Avoids duplicating layout code across `artist`, `brand`, `admin`, `manager`.

- Cards & lists
  - `ArtworkCard`:
    - Used in `/gallery`, `/artist/[id]`, and dashboard lists.
  - `ArtistCard`:
    - Used in `/artists` and Brand “Discovery” tab.
  - `CollaborationCard` & `CollaborationList`.
  - `ThreadListItem`, `MessageBubble`.

- Forms
  - `FormSection` wrapper (label, help text, error display).
  - Shared dropdown and toggle components (e.g. for `aiTool`, `status`, `availability`).

- Hooks
  - `useAuth` (already in place; auth state is backed by React Query `['me']`).
  - `useDashboardRedirect` (optional helper around `/dashboard` routing).
  - Data hooks around `futurescapeApi` functions (`useArtistProfiles`, `useMyArtworks`, etc.) for composable and cacheable fetches — use **React Query** (`useQuery` / `useMutation`) so all consumers share the same cache and stay in sync.

### 2.3 React Query (TanStack Query)

- **Purpose**: Single source of truth for server state (auth, artworks, profiles, collaborations, messages). Fixes `/auth` → `/dashboard` redirect (context updates after login via cache invalidation). Reduces duplicate requests and keeps UI in sync.
- **Setup**
  - `QueryClientProvider` wraps the app (e.g. in `Providers`); `AuthProvider` and all pages use the same client.
- **Auth**
  - Query key: `['me']`. `AuthProvider` uses `useQuery(['me'], fetchMe)` for current user; `login` / `register` are mutations that on success call `invalidateQueries(['me'])` and `refetch()` so `/dashboard` sees the user before or as the redirect happens.
  - Logout clears session and sets query data to `{ user: null }` (and optionally invalidates).
- **Where to use**
  - **Phase 0**: Auth only (`['me']`, login/register/logout mutations).
  - **Phase 1**: `useQuery(['approvedArtworks', filters])`, `useQuery(['artistProfiles'])`, `useQuery(['artistProfile', slugOrId])` for gallery and artist pages; keep mock-as-initial then hydrate from query data when successful.
  - **Phase 2–3**: `useQuery(['myArtistProfile', userId])`, `useQuery(['myArtworks', userId])`, `useQuery(['collabsArtist', userId])`, `useQuery(['collabsBrand', userId])`; mutations for create/update invalidate the relevant query keys.
  - **Phase 4**: `useQuery(['threads'], ..., { refetchInterval })`, `useQuery(['messages', threadId], ..., { refetchInterval })`; `createMessage` mutation invalidates `['messages', threadId]`.
  - **Phase 5**: `useQuery(['accessMatrix'])` for manager UI.
- **Convention**: Keep `futurescapeApi` as the fetch layer; wrap calls in `queryFn` or call from mutations. Use consistent query keys so invalidation is predictable.

> **Optimization note**: Prefer **colocating data fetching with pages** using the existing `futurescapeApi` helpers inside React Query, and reuse **pure presentational components** across contexts to keep bundle size smaller and avoid duplication.

---

## 3. Multi-phase implementation plan

Each phase includes:

- Backend & frontend tasks.
- What you should see after completion.
- UI tests you can run.
- A **testing log template** to fill in.

### Phase 0 — Foundation & schema alignment

**Goal**: Ensure schema + auth + routing baseline are correct before adding new UX.

#### Backend
- Add/confirm `User.role` select with options: `artist`, `brand`, `manager`, `admin`.
- Ensure `users` collection access supports:
  - **Public registration** for `artist|brand` roles only.
  - **Self-service account updates** (user can update their own `name/email/password`).
  - Admin/manager can update any user (future manager UI still comes later).
- Ensure collections array includes new domain collections:
  - `Artworks`, `ArtistProfiles`, `Styles`, `Collaborations`, `Threads`, `Messages`.
- Add new `access-matrix` collection (schema above) but do not yet wire it into runtime logic (read-only UX later).
- Confirm `/admin` layout restricts access to `role === 'admin'` (already done in `(payload)/admin/layout.tsx`).

#### Frontend
- **React Query**: Add `@tanstack/react-query`; wrap app in `QueryClientProvider`. Use `useQuery(['me'], fetchMe)` in `AuthProvider` for current user; expose `login` / `register` as helpers that call the login/register APIs, then `invalidateQueries(['me'])` and `refetch()` so the auth cache updates before redirect. Use `useMutation` for login/register so `/auth` form can `await login()` or `await register()` then `router.replace('/dashboard')` — dashboard will then see `user` from the same cache (fixes “stay on /auth” bug).
- Confirm `/dashboard` layout redirects correctly based on `user.role`.
- Verify `AuthProvider` correctly exposes `user.role` and `useAuth` is used everywhere we need role-based rendering.
- Add simple **“role pill”** component in the global header or dashboard header for quick visual validation.
- Add `/dashboard/settings` (shared across roles):
  - Update `name` + `email` + optional password change.
  - After save: invalidate `['me']` so headers and role pills update immediately.

#### After Phase 0, you should see
- Logging in as:
  - Artist: lands on `/dashboard/artist`.
  - Brand: lands on `/dashboard/brand`.
  - Admin: can open `/admin`; non-admins get redirected to `/dashboard`.
  - (Manager may still route to a fallback; dedicated UI comes in Phase 5.)
- Collections visible in Payload admin with the fields described above.

#### Phase 0 — UI tests
- **Test 0.1: Role-based `/dashboard` redirect**
  - Create test users: `artistUser`, `brandUser`, `adminUser`.
  - Login as each and hit `/dashboard`:
    - Artist → redirected to `/dashboard/artist`.
    - Brand → redirected to `/dashboard/brand`.
    - Admin → redirected to `/dashboard/admin` (or other configured admin dashboard).
- **Test 0.2: `/admin` protection**
  - Logged out: hitting `/admin` should redirect to `/dashboard` or `/auth` (depending on auth state).
  - Logged in as non-admin: `/admin` → `/dashboard`.
  - Logged in as admin: `/admin` loads Payload UI.
- **Test 0.3: Dashboard settings (self-service)**
  - Log in as artist/brand:
    - Visit `/dashboard/settings`.
    - Update `name` and save.
    - Confirm dashboard header label updates (no hard refresh required).

#### Phase 0 — Testing log template

```text
[Phase 0] Foundation & schema alignment
Date:
Branch/commit:
Env (dev/stage):

Test 0.1 — Role-based /dashboard redirect
- Artist user:
  URL visited:
  Final URL:
  Observed UI:
- Brand user:
  URL visited:
  Final URL:
  Observed UI:
- Admin user:
  URL visited:
  Final URL:
  Observed UI:

Test 0.2 — /admin protection
- Logged-out:
  URL visited:
  Final URL:
  Observed UI:
- Non-admin user:
  URL visited:
  Final URL:
  Observed UI:
- Admin user:
  URL visited:
  Final URL:
  Observed UI:

Console errors? (yes/no + snippets):
Network anomalies? (failed requests + status codes):
Overall result: PASS / FAIL / MIXED
```

---

### Phase 1 — Public marketplace basics (Gallery + Artist profiles)

**Goal**: Make `/gallery` and `/artist/[id]` fully powered by real data, with reusable artwork & artist components.

#### Backend
- Ensure `Artworks` read access for visitors only returns `approved + public` (already implemented).
- Ensure `ArtistProfiles` read is open (`anyone`).
- Seed some sample data:
  - 3–5 artist users with profiles.
  - 10–20 artworks across categories/styles.

#### Frontend
- Build or refine:
  - `ArtworkCard` (image, title, artist name, category/style, AI tool).
  - `ArtistCard` (avatar, name, title/specialty, location).
  - `/gallery` page:
    - Use `useQuery(['approvedArtworks', filters], () => fetchApprovedArtworks(...))` from React Query; keep `MOCK_ARTWORKS` as initial dataset; when `query.status === 'success'`, **overlay/replace** the list with `query.data.items` mapped into the same shape. On failure, keep mocks.
    - Responsive grid layout (modern, minimal).
  - `/artists` page:
    - Use `useQuery(['artistProfiles'], fetchArtistProfiles)`; same pattern — mock first, then hydrate from query data when successful.
    - Grid/list of `ArtistCard`.
  - `/artist/[id|slug]` page:
    - Use `useQuery(['artistProfile', slugOrId], () => fetchArtistProfileBySlugOrId(slugOrId))`; keep `MOCK_PROFILE` as baseline; mapped profile should have `name`, `handle`, `bio`, `location`, `verified`, `stack`, `collection`.

- **Reuse & optimization**
  - Artwork cards should be **pure presentational** components reused later in dashboards.
  - Favor simple, responsive CSS (Tailwind) rather than custom heavy CSS.
  - Avoid re-fetching the same data multiple times; reuse API helpers.

#### After Phase 1, you should see
- `/gallery` shows real artworks from Payload, responsive and fast.
- `/artists` lists artist profiles.
- `/artist/[slug]` shows a detailed profile and associated artworks.
- No role is required to browse, but CTAs differ when logged in.

#### Phase 1 — UI tests
- **Test 1.1: Public gallery**
  - As a logged-out visitor:
    - Visit `/gallery`; verify:
      - Cards show title, image, artist, style, AI tool.
      - Only approved+public artworks are visible (compare to Payload).
  - Resize browser to mobile width; verify layout remains clean and readable.
- **Test 1.2: Artist directory + profile**
  - Visit `/artists`; verify at least several artist cards load without errors.
  - Click a card to go to `/artist/[slug]`; verify:
    - Profile header shows avatar, name, title, location, bio.
    - Artworks grid shows this artist’s approved artworks only.

#### Phase 1 — Testing log template

```text
[Phase 1] Public marketplace basics
Date:
Branch/commit:

Test 1.1 — Public gallery
- URL:
- Number of cards:
- Example card (copy visible text):
- Confirm only approved+public (yes/no + how checked):

Test 1.2 — Artist directory + profile
- /artists loads? (yes/no)
- Clicked artist slug/id:
- Profile header fields observed:
- Approx. artwork count on profile:

Console errors?:
Network issues? (non-2xx responses for API calls?):
Overall result: PASS / FAIL / MIXED
```

---

### Phase 2 — Artist dashboard (profile + artworks + collaborations)

**Goal**: Make `/dashboard/artist` a working hub for artists.

#### Backend
- Ensure `Artworks` and `ArtistProfiles` access rules for authors/admin are correct (already mostly done). Enforce artist ownership on artwork create via hooks (set `artist` from `req.user.id`); do not rely on client-sent `artist`.
- Ensure `Collaborations` access rules allow artists to read/update collaborations where they are `artist`.

#### Frontend
- Use **React Query** for dashboard data: `useQuery(['myArtistProfile', userId], ...)`, `useQuery(['myArtworks', userId], ...)`, `useQuery(['collabsArtist', userId], ...)`; mutations for update/create invalidate the relevant keys.
- `/dashboard/artist` (reuse `DashboardShell`):
  - **Profile tab**:
    - If no profile exists: **create profile** in-dashboard (POST `/api/artist-profiles`) bound to `createArtistProfile`.
    - Otherwise: edit form bound to `fetchMyArtistProfile` / `updateArtistProfile`.
    - Expose **full profile fields** in the form: bio, location, title, **avatar** (upload or URL), **website**, **social links**, **availability**, **categories/skills** (if in schema). Minimal, modern form sections.
  - **Artworks tab**:
    - Uses `fetchMyArtworks` (via `useQuery`).
    - Render artworks with **ArtworkCard** (or a compact variant of the same component used on gallery/artist profile) in a grid or card list; include status badges.
    - “New artwork” CTA → `/dashboard/artist/artworks/new`.
    - Each artwork supports **in-dashboard actions**:
      - Edit details (route: `/dashboard/artist/artworks/[id]`).
      - Submit for review (draft/rejected → pending).
      - Toggle visibility (public ↔ private).
    - **Delete**: optional, owner/admin only; must be **confirm-heavy** (e.g. two-step: "Delete" opens a confirmation modal/dialog; user must confirm again or type "delete" before final DELETE).
  - **Collaborations tab**:
    - Uses `fetchCollaborationsAsArtist`.
    - Cards showing title + status + brand.
    - Accept/Decline buttons where appropriate (wired to `updateCollaboration`).
- `/dashboard/artist/artworks/new`:
  - File upload + metadata form.
  - On submit: POST to `/api/artworks`, status `draft` or `pending`.
- `/dashboard/artist/artworks/[id]`:
  - Edit artwork metadata (title, description, visibility).
  - Status control: draft ↔ pending (resubmit if rejected).
  - Optional delete with **confirm-heavy** flow (see Artworks tab above).

- **Reuse & optimization**
  - Use **ArtworkCard** (or its compact variant) for the artist dashboard artworks list so gallery, profile, and dashboard share the same card component.
  - Use shared button + badge components for status across dashboards.
  - Keep logic thin: submit forms via simple handlers; no heavy client state frameworks.

#### After Phase 2, you should see
- Logging in as an **artist**:
  - `/dashboard/artist` shows 3 tabs: Profile, Artworks, Collaborations.
  - Can create an artist profile from the Profile tab if one doesn’t exist.
  - Can create artworks and see them appear in the Artworks list.
  - Can edit existing artworks + submit them for review from within the dashboard.
  - Can delete an artwork only via a confirm-heavy flow (e.g. confirmation modal or type-to-confirm).
  - Can see collaborations created by brands (once Phase 3 is done) and respond.

#### Phase 2 — UI tests
- **Test 2.0: Create profile (first time)**
  - As an `artist` with no existing profile:
    - Go to `/dashboard/artist#profile`.
    - Create profile with display name, bio, location.
    - Refresh; the profile now shows the edit form (not the create form).
- **Test 2.1: Artist profile editing**
  - As an `artist`:
    - Go to `/dashboard/artist#profile`.
    - Change `Bio` and `Location`, save.
    - Reload page; changes persist.
    - Visit `/artist/[your slug]` and confirm updates are visible.
- **Test 2.2: New artwork flow**
  - `/dashboard/artist#artworks` → click “New artwork”.
  - Fill required fields; upload an image; submit.
  - Verify:
    - No console errors.
    - Artwork appears in the Artworks tab with correct status.
- **Test 2.3: Edit + submit artwork**
  - From `/dashboard/artist#artworks`, click “Edit” on an artwork.
  - Update title/description, set status to “Pending review”, save.
  - Verify the list reflects the new status.
- **Test 2.4: Delete artwork (confirm-heavy)**
  - From artwork edit or list, trigger "Delete"; confirm a second step (modal or type "delete") is required before the artwork is actually deleted.

#### Phase 2 — Testing log template

```text
[Phase 2] Artist dashboard
Date:
Artist user id/email:

Test 2.1 — Profile editing
- Old bio:
- New bio:
- Save result (success/error message):
- After reload, bio:
- Public profile URL & observed bio:

Test 2.2 — New artwork
- Title entered:
- Status selected:
- Result message or error:
- Appears in Artworks list? (yes/no + status):

Console logs:
Network logs for /api/artist-profiles and /api/artworks:
Overall result: PASS / FAIL / MIXED
```

---

### Phase 3 — Brand dashboard (discovery + new requests + collaborations)

**Goal**: Complete `/dashboard/brand` as the counterpart to artist tools.

#### Backend
- Ensure `Collaborations` access rules allow:
  - Brands to create collaborations with `brand == req.user.id` (enforce in hooks; do not rely on client-sent `brand`).
  - Brands to read and update only their own collaborations; **brand must not change status** (e.g. to accepted/completed)—brand may only edit metadata (title, description, requirements) and **cancel** (set status to cancelled when `draft` or `submitted`). Artists and admin/manager handle accept/decline and other status transitions.
- Confirm `fetchArtistProfiles` and `createCollaboration` endpoints behave as expected.
- **Brand profile**: If users (or a separate brand-profiles collection) store brand fields (companyName, website, industry), ensure brand users can update their own profile via dashboard (no Payload Admin).

#### Frontend
- Use **React Query** for brand dashboard: `useQuery(['artistProfiles'])`, `useQuery(['collabsBrand', userId], ...)`; `createCollaboration` mutation invalidates collab queries.
- `/dashboard/brand` (reuse `DashboardShell`) is brand self-serve:
  - **Discovery tab**:
    - Shows artists via `fetchArtistProfiles`.
    - “Request” CTA preselects an artist and routes (or switches) to the New Request view.
  - **New request tab**:
    - In-dashboard form that submits via `createCollaboration` (status: `submitted`).
    - Artist can be preselected from Discovery.
    - **Deep-link support**: `/dashboard/brand?artist={id}#new` or `?tab=new&artist={id}` should open the new-request flow with the given artist preselected (e.g. from artist profile "Request collaboration" link).
  - **Collaborations tab**:
    - Shows brand collaborations via `fetchCollaborationsAsBrand`.
    - Collaboration entries show status and support **edit metadata** (title/description/requirements) and **cancel** when status is `draft|submitted`. **No other status changes** by brand (e.g. no marking completed).
    - Entries link to `/dashboard/messages?collaboration={id}`.
  - **Settings / Profile** (or inline): Brand can **edit their own profile** (company name, website, industry, etc.) from the dashboard—all editable fields available in-dashboard, no Payload Admin required.
- **Reuse & optimization**
  - Reuse `ArtistCard` and `CollaborationCard`.
  - Keep form + list components dumb and reusable across Brand/Artist dashboards.
  - Avoid Payload Admin dependency for brand workflows.

#### After Phase 3, you should see
- Brand user can:
  - Visit public artist profiles.
  - Offer a collaboration from the artist's profile itself.
  - See their requests in the Brand dashboard’s Collaborations tab.
  - See corresponding collaborations appear for artists as well.

#### Phase 3 — UI tests
- **Test 3.1: Initiate collaboration from profile**
  - As a brand:
    - Visit an artist’s public profile (`/artist/[artist-slug]`).
    - Confirm “Request Collaboration” button/CTA is visible.
- **Test 3.2: Create collaboration request**
  - Use the inline form on the artist profile.
  - Submit a valid collaboration.
  - Confirm:
      - It appears in Brand’s Collaborations tab.
      - It appears in Artist’s Collaborations tab (log in as that artist).

#### Phase 3 — Testing log template

```text
[Phase 3] Brand dashboard (v2)
Date:
Brand user id/email:

Test 3.1 — Collaboration request from profile
- Artist profile visited:
- "Request Collaboration" button visible? (yes/no):
- UI for collaboration form triggered? (yes/no):

Test 3.2 — New collaboration
- Artist selected:
- Title:
- Result message:
- Brand Collaborations tab shows item? (yes/no + status):
- Artist Collaborations tab shows item? (yes/no + status):

Console logs:
Network logs for /api/collaborations:
Overall result: PASS / FAIL / MIXED
```

---

### Phase 4 — Messaging (Threads + Messages + /dashboard/messages)

**Goal**: Enable in-context messaging between artist & brand for collaborations.

#### Backend
- Confirm `Threads` and `Messages` access rules are functioning and performant.
- Ensure the custom endpoint `/api/futurescape/my-threads` returns only threads where the user is a participant.
- Optionally add a field on `Collaborations` to indicate whether messaging is enabled/locked.

#### Frontend
- Messaging data: **current polling** (e.g. `setInterval` or React Query `refetchInterval`) is acceptable; no requirement to move to WebSockets. Use `useQuery` with optional `refetchInterval` or existing polling—either is fine.
- `/dashboard/messages`:
  - Sidebar:
    - Uses `fetchThreadsForUser` (via `useQuery` or existing fetch + polling).
    - Lists each thread with title + counterpart names.
  - Chat panel:
    - **Simple chat log only**: list messages in order; send new messages. No typing indicators, no read receipts or read state—keep the UI minimal.
    - Uses `fetchMessagesForThread` (with polling or refetchInterval) and `createMessage` mutation to send.
  - Deep-link from collaboration cards:
    - `/dashboard/messages?collaboration={id}` selects the matching thread.

- **Reuse & optimization**
  - Reuse `DashboardShell` for layout.
  - `ThreadListItem` and `MessageBubble` should be **dumb** components reused if you later embed chat elsewhere.
  - Consider basic virtualized scrolling only if message volume grows; start simple.

#### After Phase 4, you should see
- From both Artist and Brand dashboards:
  - Clicking “Message” on a collaboration takes you to `/dashboard/messages` with the right thread selected.
  - You can send messages; both sides see them within seconds.

#### Phase 4 — UI tests
- **Test 4.1: Threads listing**
  - As either participant:
    - Visit `/dashboard/messages`.
    - Confirm a thread exists for each collaboration where you’re a participant.
- **Test 4.2: Message send/receive**
  - Open a thread.
  - Send a message; check it appears.
  - Log in as the other role (brand/artist) and verify the message appears in the same thread.

#### Phase 4 — Testing log template

```text
[Phase 4] Messaging
Date:
Users (artist / brand identifiers):

Test 4.1 — Threads listing
- /dashboard/messages loads?:
- Threads count:
- Example thread title & participants:

Test 4.2 — Send/receive
- Thread id:
- Message text:
- Appears immediately on sender side?:
- Appears on receiver side after refresh?:

Console logs:
Network logs for /api/futurescape/my-threads and /api/messages:
Overall result: PASS / FAIL / MIXED
```

---

### Phase 5 — Manager role & access matrix UI

**Goal**: Introduce `manager` role; give manager the **same dashboard capabilities as admin** (user management, moderation, collaborations) inside `/dashboard/manager`; **only admin** may access Payload `/admin`. Access matrix drives all listed permissions; no day-to-day reliance on Payload Admin for manager or admin.

#### Backend
- Add `manager` option to `User.role`.
- Implement `access-matrix` collection with appropriate access rules (manager and admin can read/update).
- Create helper functions:
  - `getPermissionsForRole(role)` to retrieve matrix entries.
  - Utility guards to interpret entries (`can(role, resource, action, { scope })`).
- **Matrix-driven permissions** (all of these toggles affect nav and API behavior):
  - Brand: create collaboration.
  - Artist: create artwork.
  - Artist: accept/decline collaboration.
  - Brand: cancel collaboration (when draft/submitted).
  - Admin/manager: moderate artworks (approve/reject).
- Ensure **moderation** (artwork approve/reject) supports a **custom rejection reason**: when rejecting an artwork, admin/manager sets `rejectionReason` via a text field (no fixed list)—stored in `Artworks.rejectionReason`.

#### Frontend
- **Admin and manager dashboards**: `/dashboard/admin` and `/dashboard/manager` must offer the **same set of tabs and capabilities** (user management, moderation, collaborations overview, etc.). Only difference: **admin** can additionally open Payload at `/admin`; **manager must not** have access to `/admin`.
- `/dashboard/manager` (and `/dashboard/admin` for consistency):
  - Uses `DashboardShell`.
  - Tabs:
    - **Access Matrix**: Table UI to view/edit matrix entries; search/filter by role/resource.
    - **Preview as role**: Simulated navigation/menu preview for each role.
    - **Moderation**: List of artworks pending/approved/rejected; approve/reject actions with **custom rejection reason** (textarea) when rejecting.
    - **Users** (and any other tabs needed so manager/admin can do all edits from dashboard—no "use Payload Admin" instructions).

- **Reuse & optimization**
  - Reuse existing table and form components (or build generic `DataTable`).
  - Keep manager UI data-driven; no hard-coded privileges.

#### After Phase 5, you should see
- Logging in as `manager`: `/dashboard/manager` shows the same tabs as admin dashboard (Access Matrix, Moderation, Users, etc.); manager cannot open `/admin`.
- Logging in as `admin`: Can use `/dashboard/admin` for all management and also open `/admin` for Payload backoffice.
- Toggling a matrix permission (e.g. brand create collaboration, artist create artwork, artist accept/decline, brand cancel, admin moderation) changes visible nav and API behavior (403 when disabled).
- Moderation: rejecting an artwork allows entering a custom rejection reason (saved to `rejectionReason`).

#### Phase 5 — UI tests
- **Test 5.1: Manager dashboard access**
  - Log in as a manager; `/dashboard` → `/dashboard/manager`.
- **Test 5.2: Permission toggle**
  - Disable “Brand: create Collaboration”.
  - As a brand:
    - “New collaboration” UI should disappear or show disabled state.
    - Direct POST attempts should fail with clear error.

#### Phase 5 — Testing log template

```text
[Phase 5] Manager & access matrix
Date:
Manager user id/email:

Test 5.1 — Manager dashboard
- /dashboard redirect target:
- Tabs visible:

Test 5.2 — Permission toggle (Brand create Collaboration)
- Matrix entry before:
- Matrix entry after:
- Brand UI behavior (nav + New tab visibility):
- API behavior (status codes, error messages):

Console logs:
Relevant network logs:
Overall result: PASS / FAIL / MIXED
```

---

### Phase 6 — Polish, performance & duplication cleanup

**Goal**: Ensure the codebase is **modern, minimal, and DRY**, and that backend access discipline is consistent.

#### Tasks
- **Local API and access discipline**: Audit all uses of Payload Local API (e.g. `payload.find()`, `payload.create()`, `payload.update()`) in custom endpoints, hooks, and scripts. Ensure **`overrideAccess`** is not used (or is explicitly `false`) when operating on behalf of the current request user, so that collection access rules are always enforced. Use `overrideAccess: true` only where explicitly required (e.g. system tasks, seed scripts) and document why.
- Identify duplicated layout / header / footer structures and replace with:
  - `DashboardShell` for dashboards.
  - A single shared `SiteLayout` for public pages.
- Extract duplicated card and form markup into reusable components:
  - `ArtworkCard`, `ArtistCard`, `CollaborationCard`, `FormSection`.
- Optimize data flow:
  - Use `futurescapeApi` helpers consistently instead of raw `fetch`.
  - Avoid double-fetching the same resource in nested components.
- Performance:
  - Ensure image components use optimized sizes (and lazy loading where appropriate).
  - Check for unnecessary re-renders in dashboard pages (memoize where it clearly helps).

#### After Phase 6, you should see
- A consistent, modern visual language across all pages.
- Minimal code duplication when looking across dashboard and public UI.
- Smooth navigation and snappy loads on typical hardware.

#### Phase 6 — Testing log template

```text
[Phase 6] Polish & performance
Date:

UX sanity:
- Any sections that visually look inconsistent?:
- Any duplicated UI patterns you still see?:

Performance:
- First load time (rough manual feel):
- Navigation speed between dashboard tabs:

Console warnings/errors:
Lighthouse or similar scores (if run):
Overall impression & remaining rough edges:
```

---

### Phase 6 — Audit status (current)

- **overrideAccess audit**: Done. `overrideAccess: true` appears only in (1) `src/app/(payload)/api/futurescape/my-threads/route.ts` (documented: required for participant-based thread filtering) and (2) `src/scripts/seed-futurescape.ts` (documented: seed script, no request user). All other Local API usage uses explicit `overrideAccess: false` or does not override.
- **DashboardShell**: In use for all dashboard routes (artist, brand, manager, admin).
- **SiteLayout**: Public pages use `FrontendShell`; no separate SiteLayout component added.
- **Reusable components**: `ArtworkCard` exists and is used; `ArtistCard` / `CollaborationCard` / `FormSection` not yet extracted (optional polish).
- **Data flow**: Dashboards use `futurescapeApi` consistently; no raw `fetch` in dashboard flows.
- **Remaining**: Optional extraction of ArtistCard/CollaborationCard/FormSection; image optimization and memoization as needed.

---

## 4. How to use this plan

- Start with **Phase 0**, move sequentially.
- After each phase:
  - Run the **UI tests**.
  - Fill in the **testing log template** for that phase.
  - Paste the log into our chat; I can cross-check expected behavior against this plan and help debug mismatches.
- Throughout implementation:
  - Prefer **reusing the shared components and hooks** described here.
  - Avoid copy-pasting layout or card markup; move it into a component instead.
  - Keep styles minimal, consistent, and utility-based for a clean modern look.

