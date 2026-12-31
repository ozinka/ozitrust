# OziTrust context

OziTrust records what a tool can do and separately assesses whether to use a specific version. Follow the [queue](QUEUE.md) for work in progress, [reviews](reviews/) for evidence, and the [solutions index](solutions.json) for use cases.

## Decisions on 2026-12-29

- The owner decides when work starts. A bare link queues a task. A backlog request lists pending work and shows deferred items separately. The owner explicitly requested completion of the existing TailRemote and RustDesk reviews.
- Services and approaches can be indexed without a binary. A card describes a task and a possible application. A security review requires a separate request. The first example is 21st.dev.
- The owner chose English for the entire repository and Ukrainian only for chat. [ADR 0001](docs/adr/0001-repository-language.md) supersedes the earlier decision to keep reports and interface text in Ukrainian. The portal reads English labels from `portal/en.json`.
- Record changes here when they affect future sessions. Include the date, reason, and consequences. Mark superseded decisions and distinguish proposals from approved work.

## Decisions on 2026-12-30

- The owner wants new projects added to the catalog immediately with a description and repository screenshots or GIFs where available. A security review still requires an explicit request. Unreviewed projects must have no security assessment.
- The owner requested an immediate security review of Leech, with emphasis on macOS.

## Future ideas

A local MCP server could search solutions by task and tag and return matching reviews separately. Each stable card ID already supports a direct link such as `#solution/21st-dev`. Server implementation has not been requested.
