# Expense Tracker project map

This personal practice project turns a pasted transaction SMS into a structured expense with Gemini. A React app calls a Spring Cloud Gateway, and five Java services handle routing, authentication, profiles, AI extraction, and expenses. Kafka connects two workflows where the HTTP response and the downstream database write happen separately.

**Resume bullet**

> Built a Java 21 expense tracker with Spring Cloud Gateway, JWT authentication, role-based access control, and Kafka consumers that provision user profiles and persist expenses extracted from transaction SMS by Gemini.

**60-second interview walkthrough**

> I split account credentials, profile data, and expenses across three services and used a gateway as the browser’s API entry point. On signup, Auth stores a BCrypt password hash, returns tokens, and publishes a Kafka event that User Service uses to create the profile. For SMS ingestion, Chatbot calls Gemini synchronously and publishes the parsed transaction. Expense Service consumes that event and writes it to MySQL. The interesting design trade-offs are visibility after an asynchronous write, the extra Auth call on every protected request, and the work needed to make retries safe and enforce ownership at each service boundary.

[Architecture](#architecture-and-stack) · [HTTP APIs](#http-api-map) · [Authentication](#authentication-and-authorization) · [Flows](#end-to-end-flows) · [Production roadmap](#production-readiness-roadmap) · [Interview questions](#backend-interview-questions)

## Architecture and stack

```mermaid
flowchart LR
    FE["React SPA"] -->|"HTTP / JSON"| GW["Spring Cloud Gateway"]
    GW -->|"Routes and bearer validation"| AUTH["Auth Service"]
    GW -->|"Profile routes"| USER["User Service"]
    GW -->|"SMS extraction"| CHAT["Chatbot Service"]
    GW -->|"Expense routes"| EXP["Expense Service"]
    CHAT -->|"Synchronous API call"| GEM["Gemini 2.5 Flash"]
    AUTH -->|"user-events"| K["Apache Kafka"]
    K -->|"user-events"| USER
    CHAT -->|"expense_transactions"| K
    K -->|"expense_transactions"| EXP
    AUTH --> A[("auth_db2")]
    USER --> U[("user_service_db")]
    EXP --> E[("expense_service")]
```

The three database names represent separate MySQL schemas configured on the same Compose MySQL instance. Gateway and Chatbot have no application database. The port column shows the application’s configured port, which also matches the intended host-facing port in Compose.

| Component | Port | Responsibility |
| --- | --- | --- |
| `expense-tracker-frontend` | 5173 | React 18 SPA with React Router 6, Axios, Vite 5, and Tailwind CSS 3. |
| `gateway-service` | 8080 | Spring Cloud Gateway and WebFlux. Routes requests, handles browser CORS, and calls Auth over HTTP with `WebClient` to validate JWTs and resolve identity. |
| `auth-service` | 8081 | Spring Security, JJWT 0.12.5, and JPA. Owns credentials, account roles, and refresh tokens. Publishes signup events. |
| `user_service` | 8082 | Spring Security, JPA, and MapStruct. Maintains a profile projection from Auth events and serves profile reads. The Compose service is named `user-service`. |
| `chatbot-service` | 8083 | Spring MVC and Google Gen AI SDK. Calls `gemini-2.5-flash`, parses its output, and publishes expense events. |
| `expense-service` | 8084 | Spring MVC, Spring Data JPA, and Jackson. Consumes expense events and handles expense writes and reads. |
| Kafka / MySQL | 9092 / 3306 | Compose runs Kafka 3.7.0 in single-node KRaft mode and MySQL 8.3.0 with a named data volume. |

All five services use Java 21 and Maven. Gateway pairs Spring Boot 3.3.5 with Spring Cloud 2023.0.3. Auth and User use Boot 3.5.6, and Chatbot and Expense use 3.5.7. The domain services use servlet-based Spring MVC. Gateway uses the reactive stack to forward HTTP traffic.

Sources [Compose](docker-compose.yml) · [Gateway POM](expense-tracker-backend/gateway-service/pom.xml) · [Auth POM](expense-tracker-backend/auth-service/pom.xml) · [User POM](expense-tracker-backend/user_service/pom.xml) · [Chatbot POM](expense-tracker-backend/chatbot-service/pom.xml) · [Expense POM](expense-tracker-backend/expense-service/pom.xml) · [Frontend package](expense-tracker-frontend/package.json)

### Frontend features and backend calls

| Screen | Behaviour |
| --- | --- |
| `/register`, `/login` | Collect credentials, call Auth, store the token pair and account summary, and open the dashboard. |
| `/dashboard` | Accepts a pasted SMS, displays the parsed result, and reads the current user’s expense history. The expense table fetches on mount and on manual refresh. It does not refetch when the separate SMS form returns. |
| `/profile` | Reads `/api/user/me` from Auth for the signed-in account summary. Detailed profile data lives in User Service. |
| `/admin` | Shows the profile list from `/api/users` to an administrator. Public signup always assigns `ROLE_USER`. |
| Logout | Clears local session state. There is no logout API or server-side revocation step wired to this action. |

Sources [React routes](expense-tracker-frontend/src/App.jsx) · [SMS form](expense-tracker-frontend/src/components/SMSForm.jsx) · [Expense table](expense-tracker-frontend/src/components/ExpenseTable.jsx) · [Profile page](expense-tracker-frontend/src/pages/ProfilePage.jsx) · [Admin page](expense-tracker-frontend/src/pages/AdminPage.jsx)

## HTTP API map

Paths are shown as seen by the client. Gateway forwards paths as written. The access column describes the configured checks on the intended gateway path. Service-level gaps are detailed below.

| Method and path | Owner | Access | Request and response |
| --- | --- | --- | --- |
| `POST /api/auth/register` | Auth | Public | Required `username`, `email`, `password`, `firstName`, `lastName`. Optional `phoneNumber`, `dateOfBirth`, `address`, `city`, `state`, `country`, `postalCode`. Returns `201` and an auth response. |
| `POST /api/auth/login` | Auth | Public | `username`, `password`. Returns `200` and an auth response. |
| `POST /api/auth/refresh` | Auth | Valid refresh token | `refreshToken` in JSON. Returns `200` with a new access JWT and the same refresh token. |
| `GET /api/auth/v1/gateway/validate` | Auth | Valid access JWT | Gateway's validation call goes directly to Auth. Returns `userId`, `username`, `email`, `role`, `isAuthenticated`, and `timestamp`. The gateway’s broad Auth route also matches this path. |
| `GET /api/user/me` | Auth | USER or ADMIN | Returns the authenticated account’s `id`, `username`, `email`, and `role`. |
| `GET /api/admin/test` | Auth | ADMIN | Returns a message to demonstrate the admin role check. |
| `GET /api/users` | User | ADMIN | Returns a list of detailed profiles. Used by the admin screen. |
| `DELETE /api/users` | User | ADMIN | Placeholder. Returns a text message without deleting data. |
| `GET /api/users/{userId}` | User | USER or ADMIN | Returns a detailed profile by numeric ID. No ownership check is implemented. |
| `GET /api/users/username/{username}` | User | USER or ADMIN | Returns a detailed profile by username. No ownership check is implemented. |
| `GET /api/users/health` | User | USER or ADMIN | Returns a plain-text liveness message. |
| `POST /api/ai/gemini/generate` | Chatbot | Valid access JWT at gateway | Required `prompt`. Optional `systemInstruction`, `temperature`, and `maxOutputTokens`. Returns the parsed expense DTO and initiates Kafka publication. |
| `GET /expense/v1/getExpense` | Expense | Valid access JWT at gateway | Reads the forwarded `X-User-Name` and returns matching expenses, or an empty list. |
| `POST /expense/v1/addExpense` | Expense | Valid access JWT at gateway | Direct write API with no wired frontend control. Accepts an expense DTO with body-supplied `user_name`. The handler returns a boolean, including `200 false` when the service catches a persistence failure. |

An auth response has `accessToken`, `refreshToken`, `tokenType` (`Bearer`), `expiresIn` in seconds, and `user`. Expense JSON uses `amount`, `merchant`, `currency`, `created_at`, and `user_name`. The Expense Service DTO also exposes `external_id`. Several controllers handle errors differently. Auth returns field validation errors as `400` and bad credentials as `401`. Profile lookup failures currently become `400`, and the expense GET handler maps caught exceptions to `404`.

Sources [Auth controllers](expense-tracker-backend/auth-service/src/main/java/com/practice/auth_service/controller) · [Registration DTO](expense-tracker-backend/auth-service/src/main/java/com/practice/auth_service/dto/RegisterRequest.java) · [User controller](expense-tracker-backend/user_service/src/main/java/com/practice/user_service/controller/UserController.java) · [Gemini controller](expense-tracker-backend/chatbot-service/src/main/java/com/practice/chatbot_service/controller/GeminiController.java) · [Expense controller](expense-tracker-backend/expense-service/src/main/java/com/practice/expense_service/controller/ExpenseController.java)

## Authentication and authorization

### Credential and token lifecycle

1. **Register.** Auth validates the request, checks unique username and email, hashes the password with BCrypt, and persists an enabled account with `ROLE_USER`. Unique constraints in MySQL also enforce account uniqueness.
2. **Log in.** Spring Security’s `AuthenticationManager` delegates to a DAO authentication provider. It looks up the user and checks the supplied password against the BCrypt hash. Login and registration both issue a token pair.
3. **Use the access JWT.** Auth signs the token with an HMAC key derived from a Base64-configured secret. The JWT carries username as subject, role, issued-at time, and expiry. The default lifetime is 15 minutes. Auth’s servlet filter validates the token, reloads the user, and builds the Spring Security context from database authorities. A role change in the database can therefore take effect on a subsequent request even while the JWT's role claim is stale.
4. **Refresh.** The refresh token used by the API is an opaque UUID stored in MySQL with a seven-day default expiry. The model is one refresh token per user. Login replaces the existing token. Refresh looks up the token, checks expiry, and issues a fresh access JWT while returning the same UUID. The frontend’s Axios interceptor attempts a refresh on `401`, queues concurrent failures from that client instance, and retries with the new access token. Frontend storage is `localStorage`.
5. **Log out.** The React context clears its tokens and account summary. Previously issued access JWTs can still be valid until expiry, and a still-valid refresh token remains usable until expiry or replacement.

### Gateway and service checks

| Gateway route predicate | Forwarded service |
| --- | --- |
| `/api/auth/**`, `/api/user/**`, `/api/admin/**` | Auth |
| `/api/users/**` | User |
| `/api/ai/gemini/**` | Chatbot |
| `/expense/v1/**` | Expense |

- The custom gateway filter skips bearer validation for paths under `/api/auth/` ending in `/login`, `/register`, or `/refresh`. The controller mappings above define the actual public POST APIs. Other matched requests require a bearer header. Gateway calls Auth’s validation endpoint for each protected request and maps validation errors, including verifier outages, to `401`.
- Gateway appends `X-User-Id`, `X-User-Role`, `X-User-Email`, and `X-User-Name` from Auth’s validation response and forwards the original authorization header. It does not sanitize incoming identity headers first. CORS allows the development frontend origin `http://localhost:5173`.
- Auth checks JWT authentication and applies its own route and method role rules. User Service builds a Spring Security context from forwarded ID, email, and role headers. Admin listing and the delete placeholder are guarded by `@PreAuthorize`. Profile lookups have a role check and lack a per-profile ownership check. Chatbot and expense reads consume the forwarded username. The direct expense write uses the request DTO’s owner.
- React’s route guard controls navigation and display based on cached account details. Server-side checks determine actual access. Auth’s password login checks the enabled flag, while its JWT filter and refresh flow currently lack an explicit enabled-account check.

Sources [Auth service](expense-tracker-backend/auth-service/src/main/java/com/practice/auth_service/service/AuthService.java) · [JWT filter](expense-tracker-backend/auth-service/src/main/java/com/practice/auth_service/config/JwtAuthenticationFilter.java) · [JWT service](expense-tracker-backend/auth-service/src/main/java/com/practice/auth_service/service/JwtService.java) · [Token defaults](expense-tracker-backend/auth-service/src/main/resources/application.properties) · [Refresh token service](expense-tracker-backend/auth-service/src/main/java/com/practice/auth_service/service/RefreshTokenService.java) · [Gateway routes](expense-tracker-backend/gateway-service/src/main/resources/application.yml) · [Gateway filter](expense-tracker-backend/gateway-service/src/main/java/com/practice/gateway_service/filter/AuthenticationFilter.java) · [User identity filter](expense-tracker-backend/user_service/src/main/java/com/practice/user_service/security/GatewayIdentityFilter.java) · [Axios client](expense-tracker-frontend/src/services/api.js) · [Auth context](expense-tracker-frontend/src/contexts/AuthContext.jsx)

## End-to-end flows

### Registration → profile

1. Browser sends registration to Gateway, which forwards it to Auth. Inside the registration transaction, Auth saves the account, initiates publication of a `CREATED` event, and creates the tokens.
2. The producer sends JSON to `user-events` with `userId` as the Kafka key. It carries the user ID, account and profile fields, type, and timestamp. It leaves credentials and tokens out of the event.
3. User Service consumes with group `user-service-group` by default, creates a row in `user_profiles` keyed by the Auth user ID, and skips an existing ID during create. The projection also has update and delete handlers. The Auth producer has matching helpers, but no current HTTP flows emit those events.
4. Registration can succeed before a matching profile is visible. The Kafka send runs asynchronously from inside the MySQL transaction. A send failure can leave an account without a profile, and a MySQL rollback after publication can leave a profile without a committed account. A key gives per-partition ordering for a given user, while cross-system consistency still requires an explicit design.

### SMS → Gemini → expense history

1. Browser posts the pasted SMS as `prompt`. Gateway authenticates the request and forwards it to Chatbot. Chatbot calls Gemini synchronously with a system instruction and attempts to parse the returned JSON.
2. Chatbot sets the expense’s username from Gateway’s identity header, initiates an asynchronous send to `expense_transactions`, and returns the parsed DTO. The producer supplies no Kafka record key. The HTTP result confirms extraction when valid fields are returned. It does not confirm broker acknowledgment or database persistence.
3. Expense Service consumes the JSON in `expense-info-consumer-group` and saves through JPA. Its model uses `BigDecimal` for the amount and a SQL timestamp for the transaction date. The service defaults missing currency to `inr`, and the entity fills a missing timestamp and external UUID. Generating a new UUID at insert does not deduplicate repeated events.
4. The dashboard reads expenses by forwarded username. Once the consumer’s write commits, a later read can see it. The separate direct-write endpoint bypasses Gemini and Kafka. The dashboard sums amounts in the browser and labels the result with the first row’s currency, so the displayed total is only meaningful for a single currency.

Both consumers catch exceptions without signaling failure to the listener container, and the expense consumer also ignores a failed `createExpense` boolean. User Service enables Kafka auto-commit, and neither consumer has an application-level retry and dead-letter flow for these failures. This combination can produce both lost business writes and duplicate rows on replay. Profile creation has a duplicate check, but expenses have no stable event ID or uniqueness constraint for replay.

Sources [User event producer](expense-tracker-backend/auth-service/src/main/java/com/practice/auth_service/producer/UserEventProducer.java) · [Profile consumer](expense-tracker-backend/user_service/src/main/java/com/practice/user_service/consumer/AuthServiceConsumer.java) · [Profile writes](expense-tracker-backend/user_service/src/main/java/com/practice/user_service/services/UserService.java) · [Gemini service](expense-tracker-backend/chatbot-service/src/main/java/com/practice/chatbot_service/service/GeminiService.java) · [Expense producer](expense-tracker-backend/chatbot-service/src/main/java/com/practice/chatbot_service/eventProducer/ExpenseProducer.java) · [Expense consumer](expense-tracker-backend/expense-service/src/main/java/com/practice/expense_service/consumer/ExpenseConsumer.java) · [Expense entity](expense-tracker-backend/expense-service/src/main/java/com/practice/expense_service/entities/Expense.java)

## Production readiness roadmap

| Priority | Work | Evidence it is complete |
| --- | --- | --- |
| **P0 · Enforce ownership and service trust** | Expose the frontend and gateway at the edge. Keep domain services, Kafka, and MySQL on private networks. Strip and replace all inbound identity headers, authenticate service-to-service traffic, and enforce ownership in the service that reads or writes the data. Use the immutable Auth user ID for new expense records and backfill existing username-owned rows before enforcing the new constraint. Restrict profile lookup to self or admin. Bind direct writes to the authenticated owner or remove the unused route. | Integration tests verify regular-user and admin access, service ingress restrictions, header handling, and isolation between accounts. |
| **P0 · Protect credentials and sensitive data** | Move tracked `.env` configuration to a secret manager or ignored local config and add a placeholder-only example. Rotate any real credentials that were committed. Remove API-key, raw SMS, and profile payload logging. Minimize and redact the data sent to Gemini and define SMS and event retention. Enforce disabled-account checks in both bearer validation and refresh. Add server-side logout, hashed refresh tokens, rotation with reuse detection, and a browser session design with appropriate cookie and CSRF controls. | No secret or raw SMS appears in CI or application logs. Disabled accounts and revoked refresh sessions fail the auth tests. |
| **P0 · Make deployment reproducible** | Align service listen ports, gateway route targets, and Compose port mappings. Compose publishes host `8081–8084` from container `8080`, while the apps default to `8081–8084` and Gateway uses those latter ports on service DNS. Add readiness gates for Kafka, MySQL, and services. Serve a production frontend build and use environment-configured API origins or a same-origin proxy. The current Axios base URL is absolute, and Vite’s development proxy only matches `/api`. | A clean Compose startup passes gateway smoke tests for every service and a browser can reach both API route families. |
| **P1 · Make writes recoverable** | Use a transactional outbox for Auth registration so the account and event are committed together. For SMS ingestion, choose the contract explicitly. Wait for broker acknowledgment if success means accepted for processing, or persist an ingestion job and outbox record if it must survive restarts before publication. Carry a stable event ID and version, persist duplicate detection with the business write, surface consumer failures, and configure bounded retries and a dead-letter topic with a replay procedure. | With Kafka or MySQL interrupted and restored, pending work recovers. Replaying an event does not create a second row. Invalid payloads are observable and recoverable. |
| **P1 · Bound dependency failures and validate expenses** | Set gateway and Gemini timeouts, rate limits, and clear failure mappings. Distinguish invalid credentials (`401`), forbidden actions (`403`), missing rows (`404`), and unavailable dependencies (`503`). Use structured Gemini output with server-owned instructions and validate amount, ISO currency, timestamp, and merchant before publishing. Expose ingestion status to the UI and refresh the table when storage succeeds. | Mocked provider failures, invalid output, and delayed writes produce specific, actionable UI states. The client refreshes tokens only for eligible authentication failures. |
| **P2 · Improve operations and growth** | Introduce Flyway migrations, least-privilege database identities, backups with restore drills, and paginated expense history indexed by owner and transaction date. Calculate totals by currency or apply a documented conversion policy. Add OpenAPI, CI, MySQL and Kafka integration tests, readiness endpoints, structured logs, tracing, and alerts on auth latency, Gemini errors, Kafka lag, and dead-letter volume. Add Kafka replication and database recovery targets when deployment requirements justify them. | CI covers signup through profile creation, refresh, RBAC, SMS through persistence, and duplicate delivery. Operators can trace a request across HTTP and Kafka and verify that backups restore. |

Sources [Current Compose wiring](docker-compose.yml) · [Frontend container](expense-tracker-frontend/Dockerfile) · [Vite proxy](expense-tracker-frontend/vite.config.js) · [Gateway filter](expense-tracker-backend/gateway-service/src/main/java/com/practice/gateway_service/filter/AuthenticationFilter.java) · [Gemini client setup](expense-tracker-backend/chatbot-service/src/main/java/com/practice/chatbot_service/config/GeminiClientConfig.java)

## Backend interview questions

| Question | Answer grounded in this code |
| --- | --- |
| **Why use a gateway?** | It gives the browser one entry point and centralizes routing, CORS, and authentication lookups. The business services still own role and resource policies. Gateway calls Auth on every protected request, so Auth latency and availability affect all protected APIs. |
| **Why call Auth for a signed JWT?** | The current design also resolves a database-backed identity and current role. It trades latency and coupling for fresh identity decisions. Local verification with asymmetric signing and JWKS would remove that HTTP call for routine requests. The design would then need an explicit plan for role changes, disabled users, and revocation. |
| **What does the refresh token add?** | A short-lived JWT handles routine API access. A longer-lived database token renews it. The UUID can be invalidated centrally, but refresh currently reuses it, and browser logout does not invalidate it. One token per user also means a new login replaces the previous refresh session. |
| **Where do authentication and authorization differ?** | Auth establishes who is calling. Spring Security applies role checks in Auth and User Service, while resource access also needs ownership. An authenticated USER can currently read detailed profile records beyond their own. Role checks alone do not enforce that boundary. |
| **Why use Kafka here?** | Consumers own profile and expense writes and can process them independently of the producer’s HTTP call. I used Kafka to practice event-driven design. For a small single-developer deployment, a modular monolith and a durable job runner would be simpler to operate. |
| **What consistency and delivery guarantees do you have?** | The profile and expense views are eventually consistent. An HTTP success does not guarantee the downstream write. A MySQL transaction and a Kafka send do not form an atomic commit. An outbox makes the intent durable, and consumer-side deduplication is needed because delivery can repeat. |
| **When should the consumer commit its offset?** | After the durable business write succeeds, or after a failure has been reliably handed to an error path. If the process dies between writing and committing the offset, replay is expected. Use a stable event ID and a database uniqueness constraint in the same transaction as the write. |
| **What if Gemini is slow or returns invalid data?** | It runs on the request path, so its latency affects the user. The current service parses provider text and initiates a send when it has a non-null response. Production needs bounded timeouts, explicit failure responses, server-owned instructions, and schema validation before publication. |
| **How would you scale expense history?** | Add cursor pagination ordered by timestamp plus a stable tie-breaker and index by owner and that sort key. Keep money in decimal form, validate currency, and aggregate by currency. Use query plans and measured latency to justify further optimizations. |
| **What would you test first?** | Test role and ownership at the gateway and downstream entry points, refresh and disabled-account behaviour, registration to profile creation, and SMS to persisted expense with Gemini stubbed. Then test duplicate delivery, invalid provider output, and broker or database recovery with real Kafka and MySQL containers. |

## Verification scope

This map reflects a source and configuration review of commit `7ef0807`. Runtime behaviour, deployment, and external Gemini calls were not exercised for this document. The checked-in backend tests are mostly Spring context skeletons, some commented out. The roadmap describes proposed work. The resume bullet describes what the repository implements and leaves performance, uptime, and production deployment unclaimed.
