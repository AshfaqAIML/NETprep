# @netprep/cbt-sdk

Integration SDK for the NETPrep Unified CBT System's portable namespace
(`/api/cbt/v1`). Framework-free ES modules:

| Entry | Purpose |
| --- | --- |
| `.` (`src/client.js`) | `CbtClient` (full v1 surface) + `embedCbt` (iframe embedding with secure session handoff and lifecycle events) |
| `./react` (`src/react.js`) | `useCbtSession` + `CbtExamEmbed` React bindings |
| `./issuer` (`src/issuer.js`) | `mintIdentityAssertion` — mint signed identity assertions from a **host backend only** |

## Quick start (vanilla)

```js
import { CbtClient, embedCbt } from '@netprep/cbt-sdk'

// The assertion is minted by YOUR backend (see "Authentication" below).
const cbt = new CbtClient({ baseUrl: 'https://cbt.example.org', assertion })

const exams = await cbt.listExams()
const { session, paper } = await cbt.createSession('GATE-CS-2027')

const embed = await embedCbt(document.querySelector('#exam'), {
  baseUrl: 'https://cbt.example.org',
  session: session.id,
  assertion,
  theme: 'dark',
  onEvent: (event) => console.log(event.type, event),
})
// events: cbt:ready, cbt:started, cbt:saved, cbt:submitted, cbt:result, cbt:error
```

## Quick start (React)

```jsx
import { CbtExamEmbed, useCbtSession } from '@netprep/cbt-sdk/react'

function Exam({ baseUrl, assertion }) {
  const { session, paper, error, pending } = useCbtSession(baseUrl, assertion, 'UGC-NET-DEC-2026')
  if (error) return <p>{error.message}</p>
  if (pending || !session) return <p>Preparing the examination…</p>
  return (
    <CbtExamEmbed
      baseUrl={baseUrl}
      session={session.id}
      assertion={assertion}
      onEvent={(event) => console.log(event.type)}
      style={{ height: '80vh' }}
    />
  )
}
```

## Authentication

The v1 namespace accepts two identities, resolved in this order:

1. **Identity assertions** (modes B/C/D): HMAC-SHA256-signed tokens minted
   by a trusted issuer configured on the CBT deployment via
   `CBT_IDENTITY_SECRETS` (`{"<issuer>": "<secret>"}`). Mint them in your
   backend:

   ```js
   import { mintIdentityAssertion } from '@netprep/cbt-sdk/issuer'

   const { assertion } = mintIdentityAssertion({
     issuer: 'my-website',
     secret: process.env.CBT_MY_WEBSITE_SECRET,
     subject: user.id,          // server-side user id only
     name: user.displayName,
     ttlSec: 60 * 60 * 4,
   })
   // Hand `assertion` to the browser; it never sees the secret.
   ```

2. **The NETPrep session cookie** (mode A): no assertion needed when the
   SDK runs inside the NETPrep origin.

Never accept a raw user id from a browser and never ship a signing secret
to frontend code. Assertions expire; mint a fresh one per session handoff.

## Embedding contract

- The iframe URL is `/embed/cbt?session=…&token=…&origin=…&theme=light|dark|contrast`.
- Configure the deployment's `CBT_EMBED_ALLOWED_ORIGINS` so the container
  only posts lifecycle events to approved host origins; an unlisted
  origin receives no events.
- The container is responsive (min 540px height recommended) and renders
  its own palette, timer, navigation and submission flow — it never
  depends on host CSS.

## API surface (v1)

| Method | Endpoint |
| --- | --- |
| `listExams()` | `GET /api/cbt/v1/exams` |
| `examDetail(code)` | `GET /api/cbt/v1/exams/{code}` |
| `examEligibility(code)` | `GET /api/cbt/v1/exams/{code}/eligibility` |
| `createSession(code)` | `POST /api/cbt/v1/sessions` |
| `getSession(id)` | `GET /api/cbt/v1/sessions/{id}` |
| `getSessionQuestions(id)` | `GET /api/cbt/v1/sessions/{id}/questions` |
| `saveResponse(id, response)` | `POST /api/cbt/v1/sessions/{id}/responses` |
| `flagQuestion(id, questionId, marked)` | `POST /api/cbt/v1/sessions/{id}/flags` |
| `submitSession(id, reason)` | `POST /api/cbt/v1/sessions/{id}/submit` |
| `getResult(id)` | `GET /api/cbt/v1/results/{id}` |
| `history(limit, offset)` | `GET /api/cbt/v1/history` |
| `embedConfig()` | `GET /api/cbt/v1/embed` |
| `adminListQuestions(query)` | `GET /api/cbt/v1/admin/questions` |
| `adminCreateQuestion(question)` | `POST /api/cbt/v1/admin/questions` |
| `adminUpdateQuestion(id, patch)` | `PATCH /api/cbt/v1/admin/questions/{id}` |
| `adminWorkflowAction(id, action)` | `POST /api/cbt/v1/admin/questions/{id}` |

Admin methods require an assertion carrying `roles: ['admin' | 'reviewer']`
or a NETPrep staff session.
