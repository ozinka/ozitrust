# OziTrust

> Open source is visible. Trust is verified.

OziTrust is a personal catalog for finding useful software and deciding whether to install a particular release. Reviews assess source behavior and evidence linking a downloaded file to its source and build.

The catalog also covers agent instructions, templates, scripts, and documentation at pinned commits. A project can have separate reviews for its CLI and skills.

[Queue](QUEUE.md) · [Context and decisions](CONTEXT.md) · [Agent instructions](AGENTS.md) · [Language policy](docs/adr/0001-repository-language.md)

All repository content is in English. Chat with the owner is in Ukrainian.

## Queue and solutions

Send a link to queue a task. Ask for the backlog to see pending reviews and indexing tasks, with deferred work listed separately. The [backlog skill](.agents/skills/ozitrust-backlog/SKILL.md) reads local records without changing them.

Explicitly request a review of a named item, the next task, or the active queue to start work. Name any paused or deferred task you want to resume.

Ask for a use case overview to add a card to the [solutions index](solutions.json). Search [Solutions](site/index.html#solutions) by task, name, or tag. Stable IDs support future integrations. A card alone carries no security recommendation.

## Request a review

For example, ask to review a link for macOS arm64 via Homebrew. Version, platform, and installation method are optional.

1. The agent identifies the official repository, version, and commit. Defaults are the latest stable release and available Windows x64 and macOS arm64 builds.
2. Following the [review instructions](AGENTS.md), the agent examines code, dependencies, build, publication, and file provenance.
3. The chat response includes a recommendation, main risks, gaps, and links. The repository stores a JSON record of the date, model, evidence, and assessment.

You can request a review of a specific binary or direct file link. The [LeanREA procedure](docs/leanrea/README.md) covers static inspection without execution or submission to external scanners. Results distinguish provenance, signs of malicious behavior, and coverage limits.

## Recommendations

| Recommendation | Action |
| --- | --- |
| Recommended | Use the reviewed scenario, commit and paths, or exact file SHA-256. |
| Conditional | Meet the report conditions first, such as disabling an optional integration. |
| Defer decision | Wait for the missing evidence. |
| Avoid | Do not use this target because of significant risk or a confirmed mismatch. |

Risk and coverage are separate. A favorable finding cannot guarantee safety. Replacing a file under the same tag requires a new review.

## Browse the catalog

Open [site/index.html](site/index.html) with JavaScript enabled. It contains the entire portal and its data and works offline without a server or installed dependencies. To host on Synology, copy it to a web server directory with appropriate permissions. Anyone with access to the HTML can read every included report.

- Select a recommendation card to filter reviews. Select it again to clear that filter. Card counts show overall totals.
- Search by name, repository, description, category, tags, or version. Combine words in any order.
- Combine filters for category, OS, architecture, channel, recommendation, risk, provenance, model, and inclusive UTC date range.
- Each repository has one row showing totals for matching reviews. Open a project to view all versions and platforms regardless of filters. Open a review at `site/index.html#review/<id>` to inspect evidence and gaps. Returning to the catalog preserves filters.

## Update the catalog

Use Python 3.10 or newer. Save new JSON files under `reviews/` using the [report format](AGENTS.md#report-format). Retain earlier records. Run these commands from the repository root.

```sh
python3 build.py
python3 -B -m unittest discover -s tests
```

The generator validates records and builds `site/index.html` from `portal/`. Refresh the browser after rebuilding. Tests use synthetic reports in temporary directories.

Automatic release tracking, isolated builds, and comparisons with official files remain future work.
