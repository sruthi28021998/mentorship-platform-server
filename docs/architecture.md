# Architecture

```mermaid
flowchart LR
  C[Next.js Client] -- REST --> S[Express API]
  C -- Socket.io --> S
  C -- WebRTC P2P --> C2[Other Client]
  S --> DB[(Supabase PostgreSQL)]
  C -- Auth --> A[Supabase Auth]
```

# ER Diagram

```mermaid
erDiagram
  USERS ||--|| PROFILES : has
  PROFILES ||--o{ SESSIONS : mentors
  PROFILES ||--o{ SESSIONS : attends
  SESSIONS ||--o{ MESSAGES : contains
  SESSIONS ||--o{ CODE_SNAPSHOTS : saves
  PROFILES ||--o{ MESSAGES : sends
```