/**
 * CS Prep CBT Integration SDK — client core (v1 namespace).
 *
 * Framework-free ES module (browser + Node/bundlers). The SDK lets any
 * host application drive the portable CBT backend over /api/cbt/v1 with
 * a signed identity assertion:
 *
 *   const cbt = new CbtClient({ baseUrl, assertion })
 *   const exams = await cbt.listExams()
 *   const { session, paper } = await cbt.createSession('GATE-CS-2027')
 *   const embed = await embedCbt(container, { baseUrl, session: session.id, assertion, theme: 'dark' })
 *
 * The assertion is minted server-side by the host's own backend (or a
 * trusted identity provider) and configured in CBT_IDENTITY_SECRETS on
 * the CBT deployment. Never ship a signing secret to the browser.
 */

export const CBT_EVENTS = [
  'cbt:ready',
  'cbt:started',
  'cbt:saved',
  'cbt:submitted',
  'cbt:result',
  'cbt:error',
  'cbt:exit',
]

export class CbtClientError extends Error {
  constructor(message, code, status) {
    super(message)
    this.name = 'CbtClientError'
    this.code = code
    this.status = status
  }
}

export class CbtClient {
  /**
   * @param {{
   *   baseUrl?: string,
   *   assertion?: string | null,
   *   fetchImpl?: typeof fetch,
   * }} options
   */
  constructor(options = {}) {
    this.baseUrl = (options.baseUrl || '').replace(/\/$/, '')
    this.assertion = options.assertion || null
    this.fetchImpl = options.fetchImpl || globalThis.fetch.bind(globalThis)
  }

  async #call(path, init = {}) {
    const headers = { 'Content-Type': 'application/json', ...(init.headers || {}) }
    if (this.assertion) headers.Authorization = `Bearer ${this.assertion}`
    const res = await this.fetchImpl(`${this.baseUrl}/api/cbt/v1${path}`, {
      ...init,
      headers,
    })
    const body = await res.json().catch(() => ({}))
    if (!res.ok) {
      throw new CbtClientError(
        typeof body.error === 'string' ? body.error : `Request failed (${res.status})`,
        body.code,
        res.status,
      )
    }
    return body
  }

  /** Examination discovery and listing. */
  listExams() {
    return this.#call('/exams')
  }

  /** Examination details (pattern, marking, instructions, availability). */
  examDetail(examCode) {
    return this.#call(`/exams/${encodeURIComponent(examCode)}`)
  }

  /** Candidate eligibility for one examination. */
  examEligibility(examCode) {
    return this.#call(`/exams/${encodeURIComponent(examCode)}/eligibility`)
  }

  /** Session creation (or resume). Body: { examCode }. */
  createSession(examCode) {
    return this.#call('/sessions', { method: 'POST', body: JSON.stringify({ examCode }) })
  }

  /** Session retrieval (state without the paper). */
  getSession(sessionId) {
    return this.#call(`/sessions/${encodeURIComponent(sessionId)}`)
  }

  /** Question delivery: sanitized paper + session state. */
  getSessionQuestions(sessionId) {
    return this.#call(`/sessions/${encodeURIComponent(sessionId)}/questions`)
  }

  /** Answer persistence for one question. */
  saveResponse(sessionId, response) {
    return this.#call(`/sessions/${encodeURIComponent(sessionId)}/responses`, {
      method: 'POST',
      body: JSON.stringify(response),
    })
  }

  /** Question flagging (mark for review / unmark). */
  flagQuestion(sessionId, questionId, markedForReview) {
    return this.#call(`/sessions/${encodeURIComponent(sessionId)}/flags`, {
      method: 'POST',
      body: JSON.stringify({ questionId, markedForReview }),
    })
  }

  /** Session submission and evaluation. */
  submitSession(sessionId, reason = 'manual') {
    return this.#call(`/sessions/${encodeURIComponent(sessionId)}/submit`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    })
  }

  /** Result retrieval (resultId is the session id). */
  getResult(resultId) {
    return this.#call(`/results/${encodeURIComponent(resultId)}`)
  }

  /** Examination history (paginated). */
  history(limit = 20, offset = 0) {
    return this.#call(`/history?limit=${limit}&offset=${offset}`)
  }

  /** Embedding configuration (allowed origins + event names). */
  embedConfig() {
    return this.#call('/embed')
  }

  /**
   * Demo-only assertion minting (requires CBT_DEMO_ASSERTIONS=1 on the
   * CBT deployment). Production hosts mint assertions in their own
   * backend from a configured issuer secret.
   */
  requestDemoAssertion(candidateName) {
    return this.#call('/auth/demo-assertion', {
      method: 'POST',
      body: JSON.stringify({ candidateName }),
    })
  }

  /* -------- administrative question-bank operations -------- */

  adminListQuestions(query = {}) {
    const qs = new URLSearchParams(
      Object.fromEntries(Object.entries(query).filter(([, v]) => v !== undefined)),
    )
    return this.#call(`/admin/questions${qs.toString() ? `?${qs}` : ''}`)
  }

  adminCreateQuestion(question) {
    return this.#call('/admin/questions', {
      method: 'POST',
      body: JSON.stringify(question),
    })
  }

  adminUpdateQuestion(questionId, patch) {
    return this.#call(`/admin/questions/${encodeURIComponent(questionId)}`, {
      method: 'PATCH',
      body: JSON.stringify({ patch }),
    })
  }

  adminWorkflowAction(questionId, action, notes) {
    return this.#call(`/admin/questions/${encodeURIComponent(questionId)}`, {
      method: 'POST',
      body: JSON.stringify({ action, notes }),
    })
  }
}

/**
 * Embed the CS Prep CBT examination container into a DOM element.
 *
 * Creates a responsive iframe pointed at /embed/cbt with a secure session
 * handoff (the identity assertion travels in the URL fragment-less query
 * to the same-origin embed page and is presented as a Bearer header from
 * there; the host page itself never receives it back), forwards lifecycle
 * events, and honours the deployment's allowed-origin configuration.
 *
 * @param {HTMLElement} container
 * @param {{
 *   baseUrl: string,
 *   session: string,
 *   assertion: string,
 *   hostOrigin?: string,
 *   theme?: 'light' | 'dark' | 'contrast',
 *   onEvent?: (event: { type: string } & Record<string, unknown>) => void,
 * }} options
 * @returns {Promise<{ iframe: HTMLIFrameElement, destroy: () => void }>}
 */
export async function embedCbt(container, options) {
  const { baseUrl, session, assertion, hostOrigin, theme, onEvent } = options
  if (!container || !baseUrl || !session || !assertion) {
    throw new CbtClientError(
      'embedCbt requires a container, baseUrl, session and assertion',
      'INVALID_EMBED_OPTIONS',
      400,
    )
  }

  let config = { allowedOrigins: [], restrictOrigins: false }
  try {
    const res = await fetch(`${baseUrl.replace(/\/$/, '')}/api/cbt/v1/embed`)
    if (res.ok) config = await res.json()
  } catch {
    /* fall back to unrestricted */
  }
  const targetOrigin = hostOrigin || globalThis.location?.origin || '*'
  if (config.restrictOrigins && !(config.allowedOrigins || []).includes(targetOrigin)) {
    throw new CbtClientError(
      `Origin ${targetOrigin} is not in the deployment's CBT_EMBED_ALLOWED_ORIGINS`,
      'ORIGIN_NOT_ALLOWED',
      403,
    )
  }

  const url = new URL('/embed/cbt', baseUrl)
  url.searchParams.set('session', session)
  url.searchParams.set('token', assertion)
  url.searchParams.set('origin', targetOrigin)
  if (theme) url.searchParams.set('theme', theme)

  const iframe = document.createElement('iframe')
  iframe.src = url.toString()
  iframe.title = 'CS Prep CBT examination'
  iframe.setAttribute('allow', 'fullscreen')
  iframe.style.width = '100%'
  iframe.style.height = '100%'
  iframe.style.border = '0'
  iframe.style.minHeight = '540px'
  container.appendChild(iframe)

  const handleMessage = (event) => {
    if (event.origin !== new URL(baseUrl).origin) return
    if (event.source !== iframe.contentWindow) return
    if (!event.data || event.data.source !== 'cbt-embed') return
    if (onEvent) onEvent(event.data)
  }
  globalThis.addEventListener('message', handleMessage)

  return {
    iframe,
    destroy() {
      globalThis.removeEventListener('message', handleMessage)
      iframe.remove()
    },
  }
}
