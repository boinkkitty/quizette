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
- Rejected: Zustand with `persist` for the quiz slot. It would duplicate `sessionStorage` and leave two copies to keep in step.

## Consequences
- One fewer dependency and no global store to reset on sign-out. Sign-out clears the query cache and the quiz slot, and nothing else holds user data.
- Filtered views can be reloaded, shared and returned to with Back.
- Revisit this if two distant parts of the UI start to share state that isn't stored on the server. Zustand would be the first choice then.
