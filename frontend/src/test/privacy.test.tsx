import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'

import { renderApp } from './app'
import { server, unauthorized } from './server'

describe('privacy policy', () => {
  // Google's consent screen links here, so it must open without signing in.
  it('opens without signing in', async () => {
    server.use(http.get('/api/auth/me', unauthorized))
    const { router } = renderApp('/privacy')
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Privacy policy' }),
    ).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/privacy')
    // The address comes from the server's CONTACT_EMAIL, so it's never committed.
    const contacts = await screen.findAllByRole('link', { name: 'privacy@example.com' })
    for (const c of contacts) expect(c).toHaveAttribute('href', 'mailto:privacy@example.com')
  })

  it('points to GitHub issues when the deployment has no contact email', async () => {
    server.use(
      http.get('/api/auth/me', unauthorized),
      http.get('/api/site', () => HttpResponse.json({ contactEmail: '' })),
    )
    renderApp('/privacy')
    const links = await screen.findAllByRole('link', { name: 'Quizette’s GitHub issues' })
    for (const l of links) {
      expect(l).toHaveAttribute('href', 'https://github.com/boinkkitty/quizette/issues')
    }
  })

  it('is linked from the login page and the sidebar', async () => {
    server.use(http.get('/api/auth/me', unauthorized))
    const u = userEvent.setup()
    const login = renderApp('/login')
    await u.click(await screen.findByRole('link', { name: 'Privacy policy' }))
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Privacy policy' }),
    ).toBeInTheDocument()
    login.unmount()

    server.resetHandlers()
    renderApp('/')
    await screen.findByRole('heading', { level: 1, name: 'Dashboard' })
    const nav = screen.getAllByRole('link', { name: 'Privacy policy' })
    expect(nav.length).toBeGreaterThan(0)
    expect(
      within(nav[0]!.parentElement!).getByRole('button', { name: 'Sign out' }),
    ).toBeInTheDocument()
  })
})
