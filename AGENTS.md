<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## SQL migration review contract

For any ticket that creates, changes, removes, runs, or depends on SQL migrations,
the ticket must require a reviewer-visible ERD. At planning time, show the
proposed affected tables and relationships, or explicitly identify an unchanged
schema when the work only changes data or migration tooling. Alongside the
preview, explain each migration's definition (the exact schema/data change),
purpose (the need it serves), and responsibilities (the data and invariants it
owns, plus its boundaries). Show the rendered ERD preview and this explanation
to the user, then wait for their explicit confirmation of that proposal before
writing, changing, removing, or running a SQL migration or proceeding with
migration-dependent implementation. Do not treat ticket approval, a previous
migration's confirmation, or silence as confirmation. If the proposed migration
changes materially, show the revised ERD and explanation and obtain fresh
confirmation. Record the confirmation in the ticket/checkpoint.

At implementation review, commit a rendered SVG or PNG of the actual schema
to the Atlas evidence store, embed it in the GO/CFC checkpoint, and show it in
the user-facing handoff.
The diagram must name the affected tables, primary keys, foreign keys, and
relationship cardinalities. Show before and after states when the migration
changes structure; for an unchanged schema, show the current state and say why
it is unchanged. Link each migration file or version to the diagram and verify
the diagram against a fresh migrated database. CK must inspect the rendered
diagram and that comparison before approving the migration work. A Mermaid
source block, migration inventory, or file path alone does not satisfy the
visible ERD requirement.

## Local-first ticket verification

For upcoming tickets, use the disposable local Docker profile for PostgreSQL
development, SQL migration checks, integration tests, and GO/CK evidence. Use
the local `DocumentStore` adapter for disposable byte tests. Reuse the approved
M2-T01/M2-T03 Vercel and Neon connection evidence as the provider baseline;
do not redeploy or repeat live provider probes for each ticket.

Add a Vercel or Neon check only when a ticket's explicit acceptance criterion
requires provider behavior that Docker cannot prove, when that provider path
changes, or at a named deployment/release gate. State the specific reason and
smallest required remote check in the ticket or checkpoint. Local test results
do not claim that a changed production deployment or provider adapter has
been verified remotely. Keep all local test data disposable and preserve the
SQL migration ERD review contract above.
