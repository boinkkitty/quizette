# 12. No client-state library; view state lives in the URL

Status: accepted (2026-12-10).

## Context
The frontend keeps server state in TanStack Query. We asked whether it also needs a client-state library such as Zustand or Jotai. An audit of the frontend found that client state falls into three kinds:

- **Component-local state:** form fields, dialog open flags, the quiz runner's current question and answers. Nothing outside the component reads it.
- **The unfinished quiz,** the only state that outlives a page. It sits in one `sessionStorage` slot (`lib/quizSlot.ts`), which ADR 0011 chose so a reload keeps the quiz and closing the tab discards it.
- **View filters** (the History filter, and the chapter and "mistakes only" filters on Results). These were `useState`, so Back from a result or a reload reset them.

No two unrelated components share state that isn't on the server.

## Decision
- **No Zustand, Jotai or similar library.** Server state stays in TanStack Query, local state in `useState`, and the unfinished quiz in its `sessionStorage` slot.
- **View state that should survive navigation goes in the URL,** through TanStack Router's `validateSearch` with a zod schema, as `/quizzes` and `/upload` already do. Filter changes navigate with `replace` and `resetScroll: false`, so they neither fill the Back button nor jump the page.
- **Signed-in pages follow the shared session cookie** (`api/session.ts`, mounted in the `_app` layout). A request rejected with 401, from an action or a query, goes to login and back, and signing in starts from an empty query cache. The current user is refetched whenever the tab regains focus: nobody signed in goes to login and back, and a different user drops the whole query cache and the quiz slot, and opens their dashboard. The quiz slot records who started the quiz and is discarded if anyone else loads it, so it survives an expired session for its owner only.
- Rejected: Zustand with `persist` for the quiz slot. It would duplicate `sessionStorage` and leave two copies to keep in step. Also rejected: syncing tabs through `BroadcastChannel`. It is instant, but it only reaches tabs in the same browser and still needs the focus check for sessions that end on the server.

## Consequences
- One fewer dependency and no global store to reset on sign-out. Sign-out clears the query cache and the quiz slot, and nothing else holds user data.
- Switching back to a tab costs one `/auth/me` request.
- Filtered views can be reloaded, shared and returned to with Back.
- Revisit this if two distant parts of the UI start to share state that isn't stored on the server. Zustand would be the first choice then.
