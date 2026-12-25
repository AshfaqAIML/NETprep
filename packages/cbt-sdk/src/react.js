/**
 * CS Prep CBT Integration SDK — React bindings.
 *
 * Copy this file into any React host (it has no build-time dependency on
 * CS Prep itself) or import it from the package:
 *
 *   import { CbtExamEmbed, useCbtSession } from '@netprep/cbt-sdk/react'
 *
 *   function Exam({ baseUrl, assertion, examCode }) {
 *     const { session, paper, error, submit } = useCbtSession(baseUrl, assertion, examCode)
 *     return session
 *       ? <CbtExamEmbed baseUrl={baseUrl} session={session.id} assertion={assertion} onEvent={console.log} />
 *       : <p>Loading…</p>
 *   }
 *
 * The hooks talk strictly to /api/cbt/v1. The identity assertion is
 * minted by the host's backend and never contains a signing secret.
 */

import * as React from 'react'
import { CbtClient, embedCbt } from './client.js'

/** Drives a full session lifecycle over the v1 namespace. */
export function useCbtSession(baseUrl, assertion, examCode) {
  const [session, setSession] = React.useState(null)
  const [paper, setPaper] = React.useState(null)
  const [error, setError] = React.useState(null)
  const [pending, setPending] = React.useState(false)

  const client = React.useMemo(
    () => new CbtClient({ baseUrl, assertion }),
    [assertion, baseUrl],
  )

  React.useEffect(() => {
    let cancelled = false
    if (!examCode) return undefined
    setPending(true)
    setError(null)
    client
      .createSession(examCode)
      .then((payload) => {
        if (cancelled) return
        setSession(payload.session)
        setPaper(payload.paper)
      })
      .catch((startError) => {
        if (!cancelled) setError(startError)
      })
      .finally(() => {
        if (!cancelled) setPending(false)
      })
    return () => {
      cancelled = true
    }
  }, [client, examCode])

  const saveResponse = React.useCallback(
    async (response) => session && client.saveResponse(session.id, response),
    [client, session],
  )

  const submit = React.useCallback(
    async (reason = 'manual') => session && client.submitSession(session.id, reason),
    [client, session],
  )

  return { session, paper, error, pending, saveResponse, submit, client }
}

/** The embedded examination container with lifecycle-event forwarding. */
export function CbtExamEmbed({
  baseUrl,
  session,
  assertion,
  theme = 'light',
  hostOrigin,
  onEvent,
  className,
  style,
}) {
  const ref = React.useRef(null)
  const [error, setError] = React.useState(null)
  const eventRef = React.useRef(onEvent)

  React.useEffect(() => {
    eventRef.current = onEvent
  }, [onEvent])

  React.useEffect(() => {
    let handle = null
    let cancelled = false
    if (!ref.current) return undefined
    embedCbt(ref.current, {
      baseUrl,
      session,
      assertion,
      theme,
      hostOrigin,
      onEvent: (event) => eventRef.current?.(event),
    })
      .then((embedded) => {
        if (cancelled) {
          embedded.destroy()
          return
        }
        handle = embedded
      })
      .catch((embedError) => setError(embedError))
    return () => {
      cancelled = true
      handle?.destroy()
    }
  }, [assertion, baseUrl, hostOrigin, session, theme])

  return (
    <div
      ref={ref}
      className={className}
      style={{ minHeight: 540, ...style }}
    >
      {error ? (
        <p style={{ color: 'crimson' }}>
          The examination could not be embedded: {error.message}
        </p>
      ) : null}
    </div>
  )
}
