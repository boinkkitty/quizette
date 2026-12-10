import { focusManager } from '@tanstack/react-query'
import { act, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { afterEach, describe, expect, it } from 'vitest'

import type { User } from '../api/schemas'
import { startQuiz } from '../lib/quizSlot'
import { renderApp } from './app'
import { attempt, historyItem, server, topic, topicQuiz, unauthorized, user } from './server'

const grace: User = { id: 'u2', email: 'grace@example.com', name: 'Grace', avatarUrl: '' }

/** Simulates switching back to the tab. */
function refocus() {
  act(() => {
    focusManager.setFocused(false)
    focusManager.setFocused(true)
  })
}

afterEach(() => {
  focusManager.setFocused(undefined)
})

describe('session guard', () => {
  it('sends an expired session to login from a failed submit, then back to the quiz with its answers', async () => {
    let signedIn = true
    const submits: unknown[] = []
    server.use(
      http.get('/api/auth/me', () => (signedIn ? HttpResponse.json(user) : unauthorized())),
      http.post('/api/auth/login', () => {
        signedIn = true
        return HttpResponse.json(user)
      }),
      http.post('/api/attempts', async ({ request }) => {
        if (!signedIn) return unauthorized()
        submits.push(await request.json())
        return HttpResponse.json(attempt({ id: 'a1' }), { status: 201 })
      }),
      http.get('/api/attempts/a1', () => HttpResponse.json(attempt({ id: 'a1' }))),
    )
    startQuiz(topicQuiz(), user.id)
    const u = userEvent.setup()
    const { router } = renderApp('/quizzes/run')
    const first = (await screen.findAllByRole('radio'))[0]
    if (first === undefined) throw new Error('no options')
    await u.click(first)

    signedIn = false
    for (let i = 0; i < 2; i++) await u.click(screen.getByRole('button', { name: 'Next' }))
    await u.click(screen.getByRole('button', { name: 'Submit quiz' }))
    await u.click(await screen.findByRole('button', { name: 'Submit anyway' }))

    expect(await screen.findByRole('heading', { name: 'Log in to Quizette' })).toBeInTheDocument()
    expect(router.state.location.search).toEqual({ redirect: '/quizzes/run' })

    await u.type(screen.getByLabelText('Email'), 'ada@example.com')
    await u.type(screen.getByLabelText('Password'), 'correct horse')
    await u.click(screen.getByRole('button', { name: 'Log in' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/quizzes/run'))
    expect(await screen.findByText('Question 3 of 3')).toBeInTheDocument()
    await u.click(screen.getByRole('button', { name: 'Previous' }))
    await u.click(screen.getByRole('button', { name: 'Previous' }))
    expect((await screen.findAllByRole('radio'))[0]).toBeChecked()
  })

  it('opens the new user’s dashboard, without the old user’s data, when another tab signed in as them', async () => {
    let me = user
    server.use(
      http.get('/api/auth/me', () => HttpResponse.json(me)),
      http.get('/api/attempts', () => HttpResponse.json([])),
    )
    startQuiz(topicQuiz(), user.id)
    const { router, queryClient } = renderApp('/history')
    await screen.findByRole('heading', { level: 1, name: 'History' })
    expect(screen.getByText('Ada')).toBeInTheDocument()

    me = grace
    server.use(
      http.get('/api/topics', () => HttpResponse.json([topic({ id: 't9', name: 'Physics' })])),
    )
    refocus()

    expect(await screen.findByText('Grace')).toBeInTheDocument()
    await waitFor(() => expect(router.state.location.pathname).toBe('/'))
    expect(queryClient.getQueryData(['attempts'])).toBeUndefined()
    expect(window.sessionStorage.length).toBe(0) // Ada's unfinished quiz is gone too
    expect(await screen.findByRole('heading', { level: 1, name: 'Dashboard' })).toBeInTheDocument()
  })

  // Regression: the guard went to login but kept the cache, so whoever signed in next was
  // shown the previous user's data.
  it('does not show the next user the previous user’s data after an expiry', async () => {
    let me: User | null = user
    server.use(
      http.get('/api/auth/me', () => (me === null ? unauthorized() : HttpResponse.json(me))),
      http.post('/api/auth/login', () => {
        me = grace
        return HttpResponse.json(grace)
      }),
      http.get('/api/attempts', () =>
        HttpResponse.json(
          me?.id === user.id ? [historyItem({ id: 'a1', chapterTitle: 'Ada’s quiz' })] : [],
        ),
      ),
    )
    const u = userEvent.setup()
    const { router } = renderApp('/history')
    expect(await screen.findByText('Ada’s quiz')).toBeInTheDocument()

    me = null
    refocus()
    await screen.findByRole('heading', { name: 'Log in to Quizette' })
    await u.type(screen.getByLabelText('Email'), 'grace@example.com')
    await u.type(screen.getByLabelText('Password'), 'correct horse')
    await u.click(screen.getByRole('button', { name: 'Log in' }))

    await waitFor(() => expect(router.state.location.pathname).toBe('/history'))
    expect(await screen.findByText('No quizzes yet')).toBeInTheDocument()
    expect(screen.queryByText('Ada’s quiz')).not.toBeInTheDocument()
  })

  // Regression: only actions were watched, so a poll that got 401 left the page stuck.
  it('goes to login, then back, when a query gets 401', async () => {
    let signedIn = true
    server.use(
      http.get('/api/auth/me', () => (signedIn ? HttpResponse.json(user) : unauthorized())),
      http.get('/api/attempts', () => (signedIn ? HttpResponse.json([]) : unauthorized())),
    )
    const { router, queryClient } = renderApp('/history')
    await screen.findByRole('heading', { level: 1, name: 'History' })

    signedIn = false
    await act(() => queryClient.refetchQueries({ queryKey: ['attempts'] }))

    expect(await screen.findByRole('heading', { name: 'Log in to Quizette' })).toBeInTheDocument()
    expect(router.state.location.search).toEqual({ redirect: '/history' })
  })

  it('goes to login, then back, when another tab signed out', async () => {
    let signedIn = true
    server.use(
      http.get('/api/auth/me', () => (signedIn ? HttpResponse.json(user) : unauthorized())),
      http.get('/api/attempts', () => HttpResponse.json([])),
    )
    const { router } = renderApp('/history')
    await screen.findByRole('heading', { level: 1, name: 'History' })

    signedIn = false
    refocus()

    expect(await screen.findByRole('heading', { name: 'Log in to Quizette' })).toBeInTheDocument()
    expect(router.state.location.search).toEqual({ redirect: '/history' })
  })

  // Regression: after a session expired mid-quiz, the next person to sign in on the tab
  // was taken back to the previous user's quiz.
  it('does not show the next user a quiz someone else started', async () => {
    startQuiz(topicQuiz(), grace.id)
    const { router } = renderApp('/quizzes/run')
    await waitFor(() => expect(router.state.location.pathname).toBe('/quizzes'))
    expect(window.sessionStorage.length).toBe(0)
  })

  it('does not send signing out back to the page it was on', async () => {
    let signedIn = true
    server.use(
      http.get('/api/auth/me', () => (signedIn ? HttpResponse.json(user) : unauthorized())),
      http.post('/api/auth/logout', () => {
        signedIn = false
        return new HttpResponse(null, { status: 204 })
      }),
      http.get('/api/attempts', () => HttpResponse.json([])),
    )
    const u = userEvent.setup()
    const { router } = renderApp('/history')
    await u.click(await screen.findByRole('button', { name: 'Sign out' }))
    expect(await screen.findByRole('heading', { name: 'Log in to Quizette' })).toBeInTheDocument()
    expect(router.state.location.search).toEqual({ redirect: '/' })
  })
})
