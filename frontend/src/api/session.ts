import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useRouter } from '@tanstack/react-router'
import { useEffect, useRef } from 'react'

import { isApiError } from './client'
import { keys, meQuery } from './queries'

/**
 * useSessionGuard keeps a signed-in page in step with the session cookie, which every tab
 * shares. userId is the user the page was loaded for.
 *
 * - An action rejected as unauthorized means the session ended, so it goes to login and
 *   comes back here afterwards. An unfinished quiz survives this in its slot.
 * - The current user is fetched again whenever the tab regains focus. If nobody is signed
 *   in any more (signed out in another tab or on the server), it goes to login the same
 *   way. If someone else is signed in (another tab signed in as them), it drops every
 *   cached query, which belonged to the previous user, and opens their dashboard.
 *
 * A navigation already headed for /login (signing out, or a page whose loader got a 401)
 * is left alone.
 */
export function useSessionGuard(userId: string): void {
  const qc = useQueryClient()
  const router = useRouter()
  const { data: me } = useQuery({ ...meQuery, refetchOnWindowFocus: 'always' })
  const current = useRef(userId)

  useEffect(
    () =>
      qc.getMutationCache().subscribe((event) => {
        if (event.type !== 'updated' || event.action.type !== 'error') return
        const { error } = event.action
        if (isApiError(error) && error.status === 401 && qc.getQueryData(keys.me) !== null) {
          qc.setQueryData(keys.me, null)
        }
      }),
    [qc],
  )

  useEffect(() => {
    if (me === undefined || router.latestLocation.pathname === '/login') return
    if (me === null) {
      void router.navigate({
        to: '/login',
        search: { redirect: router.latestLocation.href },
        replace: true,
      })
      return
    }
    if (me.id !== current.current) {
      current.current = me.id
      qc.clear()
      qc.setQueryData(keys.me, me)
      void router.navigate({ to: '/', replace: true })
    }
  }, [me, qc, router])
}
