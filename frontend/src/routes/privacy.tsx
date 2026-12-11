import { useQuery } from '@tanstack/react-query'
import { createFileRoute, Link } from '@tanstack/react-router'
import type { ReactNode } from 'react'

import { siteQuery } from '../api/queries'

/** Where requests go when the deployment has no CONTACT_EMAIL. */
const ISSUES_URL = 'https://github.com/boinkkitty/quizette/issues'

const UPDATED = '11 December 2026'

/**
 * The privacy policy. It's public, outside the signed-in layout, because Google's consent
 * screen links to it. Keep it in step with what the code does: the schema (backend/migrations),
 * ADR 0003 (documents are never stored), ADR 0010 (deleting keeps what attempts refer to) and
 * the LLM adapters. The contact address comes from the server's CONTACT_EMAIL, never from
 * this file: the repository is public.
 */
export const Route = createFileRoute('/privacy')({
  // prefetchQuery never throws: without the contact the page still renders.
  loader: ({ context }) => context.queryClient.prefetchQuery(siteQuery),
  component: PrivacyPage,
})

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-3">
      <h2 className="text-lg font-semibold tracking-tight">{title}</h2>
      {children}
    </section>
  )
}

function PrivacyPage() {
  const { data: site } = useQuery(siteQuery)
  const email = site?.contactEmail ?? ''
  const mail =
    email !== '' ? (
      <a href={`mailto:${email}`} className="font-medium text-primary hover:underline">
        {email}
      </a>
    ) : (
      <a href={ISSUES_URL} className="font-medium text-primary hover:underline">
        Quizette’s GitHub issues
      </a>
    )
  return (
    <div className="mx-auto max-w-2xl px-4 py-10 md:py-16">
      <Link to="/" className="text-sm font-semibold text-primary hover:underline">
        Quizette
      </Link>
      <h1 className="mt-6 text-3xl font-semibold tracking-tight">Privacy policy</h1>
      <p className="mt-1 text-sm text-muted-foreground">Last updated {UPDATED}</p>

      <div className="mt-8 space-y-8 text-sm leading-6 [&_li]:ml-5 [&_li]:list-disc [&_ul]:space-y-2">
        <p>
          Quizette turns lecture PDFs into practice quizzes. This page explains what it keeps about
          you, who else handles it, and how to have it removed.
        </p>

        <Section title="What Quizette stores">
          <ul>
            <li>
              <strong>Your account:</strong> your email address, name and profile picture link. If
              you sign in with Google or GitHub, Quizette also keeps that account’s ID so it can
              recognise you. It never sees your Google or GitHub password. If you sign up with a
              password, only a bcrypt hash of it is stored.
            </li>
            <li>
              <strong>Your sign-in sessions:</strong> a random token kept in a cookie. Only a hash
              of the token is stored. A session lasts 30 days, and expired ones are deleted.
            </li>
            <li>
              <strong>What you make:</strong> your topics, chapter titles, the questions generated
              from your PDFs, and your quiz attempts, answers and scores.
            </li>
            <li>
              <strong>About each upload:</strong> the file name, its size, a SHA-256 fingerprint of
              the file, and processing details such as which AI model answered, how many tokens it
              used and how long it took. Not the file itself.
            </li>
          </ul>
        </Section>

        <Section title="Your PDFs">
          <ul>
            <li>
              Uploaded PDFs are never saved. Each one is processed in memory and then discarded.
            </li>
            <li>
              To write questions, the PDF, or text extracted from it, is sent to Google’s Gemini
              API. Quizette uses Gemini’s free tier, under which Google may use what it receives to
              improve its products, and people at Google may read it.
            </li>
            <li>
              If Gemini is unavailable, the document may instead be sent to a free AI model through
              OpenRouter, which passes it to that model’s provider. Free providers may also log what
              they receive or use it for training.
            </li>
            <li>
              <strong>
                So don’t upload documents that contain personal, confidential or sensitive
                information.
              </strong>
            </li>
          </ul>
        </Section>

        <Section title="Cookies and browser storage">
          <ul>
            <li>
              <code>qz_session</code> keeps you signed in for up to 30 days. It can’t be read by
              scripts on the page.
            </li>
            <li>
              While you sign in with Google or GitHub, a second cookie protects that sign-in. It
              expires after 10 minutes.
            </li>
            <li>
              A quiz you haven’t finished is kept in your browser tab only, so a reload doesn’t lose
              it. Closing the tab or signing out clears it.
            </li>
            <li>There are no analytics, advertising or tracking cookies.</li>
          </ul>
        </Section>

        <Section title="Who else handles your data">
          <ul>
            <li>
              <strong>Render</strong> hosts the app. Its logs record each request’s route, status
              and timing, and your user ID when you’re signed in. Render may keep its own network
              logs.
            </li>
            <li>
              <strong>Neon</strong> hosts the database that holds everything listed under “What
              Quizette stores”.
            </li>
            <li>
              <strong>Google (Gemini)</strong> and <strong>OpenRouter</strong> receive your PDFs to
              generate questions, as described above.
            </li>
            <li>
              <strong>Google</strong> and <strong>GitHub</strong> handle sign-in if you use them,
              and share your email address, name and profile picture with Quizette.
            </li>
          </ul>
          <p>Quizette doesn’t sell your data or share it with anyone else.</p>
        </Section>

        <Section title="Deleting your data">
          <ul>
            <li>
              You can delete chapters and topics in the app. If a past quiz used a chapter, its
              questions are kept, hidden, so that quiz’s results still make sense.
            </li>
            <li>
              To delete your whole account and everything in it, including those kept questions,
              contact {mail} from the address you signed up with.
            </li>
          </ul>
        </Section>

        <Section title="Changes and contact">
          <p>
            If this policy changes, the date at the top changes too. Questions about your data go to{' '}
            {mail}.
          </p>
        </Section>
      </div>
    </div>
  )
}
