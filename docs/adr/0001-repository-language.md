# ADR 0001 — Use English throughout the repository

Accepted by the project owner on 2026-12-29.

## Context

English code previously coexisted with Ukrainian documentation, reports, and interface text. The owner wants one consistent language for stored work.

## Decision

Use English for everything in the repository, including Markdown, architecture decision records (ADRs), functional requirements (FRs), context, queue entries, skills, code, comments, tests, reports, solution cards, JSON, HTML, and generated output. Use Ukrainian only for chat with the owner.

## Consequences

This supersedes the previous Ukrainian documentation, report, and interface defaults. Preserve IDs, dates, hashes, technical evidence, and decisions when translating historical records. Maintain labels in `portal/en.json` and regenerate the English site with `build.py`.
