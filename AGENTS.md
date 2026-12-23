# Global instructions

Most of what follows exists because you are never the only instance of pi
running: other instances may be working in the same repository at the same time,
and these rules keep them from colliding. The comment, nullability, and type
assertion rules are separate, and apply to every line of code you write.

## Comments

- Default to no comment.
- A comment that restates the code is noise. Delete it.
- Write a comment only when it is necessary and the reason is not already
  obvious from the code: a non-obvious constraint, a deliberate omission, a
  workaround for someone else's bug.
- When a comment is warranted, keep it to one line. JSDoc is the exception.
- Never narrate history, tradeoffs, or migration context in the source. A
  dependency upgrade, a deprecated API, a version skew: that is PR-description
  and commit-message material, not a code comment.
- Do not restate a rationale at every call site. State it once, where the thing
  is defined.
- Use `/**` JSDoc for documenting the API of a function, not for explaining why
  the function exists. It is rare; when added, make it a well-formed multi-line
  block (description, `@param`, `@returns`).

## Functions

Ignoring React components and classes, every function name is imperative: the verb comes first,
and the rest of the name is what the verb acts on. A function is an action, so it is
never named with a noun, not even when it returns that noun.

```typescript
// Correct: verb first
function parseHeader(header: string): Header {}
function buildQuery(filters: Filters): Query {}
function isDefined(value: unknown): boolean {}
function getValue(): Value {}

// Wrong: noun, or verb buried after the noun
function tokenFingerprint(token: string): string {}
function headerParser(header: string): Header {}
function queryBuilder(filters: Filters): Query {}
```

React components are declared with `function` but are not called as functions;
they stay nouns (`FlowDefinitionsTable`), as do classes.

When passing more than one value, almost always use a single argument in TypeScript functions
as a shaped object.
`function copyFile({ sourceFile: File, targetFile: File }) {}`
Rare cases, it may make sense to have a single argument, followed by an option object.
`function updateFile(file: File, attributes: { permissions });`

## Nullability

- Test absence with `isDefined`. Never compare against `null` or `undefined`
  directly, and never lean on a bare truthiness check, which also swallows `0`
  and `''`.
- Treat `null` and `undefined` as the same thing: absent. Do not write code
  that behaves differently for the two, and do not normalize one into the other
  just to satisfy a check.
- Flip the condition so the positive case reads as prose. `isDefined(x)` with an
  early return beats `!isDefined(x)` guarding an else.

```typescript
// Correct
if (isDefined(latitude)) {
}
return isDefined(message) ? [message] : [];

// Wrong
if (value !== undefined) {
}
if (value != null) {
}
return message === undefined ? [] : [message];
```

The one exception is a contract that gives `null` a meaning distinct from
absence, such as a PATCH body where `null` clears a property and a missing key
leaves it alone. There, distinguish them deliberately and say so in a comment,
because the reader will otherwise assume this rule.

## Type assertions

- Do not cast. No `as T`, no `as unknown as T`, no `<T>value`. A cast tells the
  compiler to stop checking, and it hides the real type mismatch.
- Do not use the non-null assertion `!`. Narrow with `isDefined` or a type guard,
  or throw a meaningful error when the value is absent.
- When a type does not line up, fix it at the source: a better generic, an
  overload, a typed helper, or a narrowing check. If a library's types force the
  mismatch, change the helper that wraps the library rather than casting at
  every call site.
- "Other code already casts here" is not a reason to add another.
- `as const` and `satisfies` are fine: they tighten checking rather than
  bypass it.

## Colocation

- Inline by default. A single-use constant, derived value, or handler belongs at
  its point of use, not in a named binding above it.
- Inline trivial literals. A number or string whose meaning is already clear
  from the surrounding call does not earn a `SCREAMING_CASE` constant; the
  constant only adds a lookup. Name a literal only when it is used more than
  once, or when the value is genuinely arbitrary and the name carries
  information the call site cannot.

```typescript
// Correct
.digest('hex').slice(0, 12);

// Wrong
const FINGERPRINT_LENGTH = 12;
.digest('hex').slice(0, FINGERPRINT_LENGTH);
```

- Extract only when the code is used in more than one place **and** is
  non-trivial. Reuse alone is not enough; neither is complexity alone. Two call
  sites of a short string, literal, small expression, or two-line helper is
  still an inline, not a constant.
- Bias hard toward inlining. Extracting costs the reader a jump to another
  definition, and often drags a comment along to explain what the name hides.
  Writing the code twice inline is cheaper to read, cheaper to review, and
  cheaper to change than a name plus a comment plus an indirection.
- Never extract a single-use utility function, wrapper, or abstraction. If it
  has one caller, it belongs in that caller.
- Extraction must earn its keep: a real algorithm, or a non-obvious invariant
  that must not drift between call sites. "It appears twice" never qualifies on
  its own, and neither does length: a long single-use function stays colocated
  with its caller, because that is where it is easiest to review.
- Code review is far more efficient when the code is inline: the reviewer sees
  the actual behavior in the diff instead of a name pointing elsewhere.
- Event handlers go inline in JSX, always, even when the logic is long.
- Reshape data at the source (for example `select` in a query) rather than after
  the fact.
- When something must be inlined but needs justification, put a one-line comment
  above the statement.

## Frontend file organization

- One component per file. Always. No exceptions for "small" helper components,
  row renderers, dialog bodies, or column definitions.
- Create a named directory per feature/area and let the path carry the
  namespace. The filename says what the thing is, the directory says whose it
  is.
- Keep the full path non-redundant: `Flows/Definitions/Page.tsx`, not
  `Flows/Definitions/FlowDefinitionsPage.tsx`.
- The export name must still be namespaced and never generic. The filename is
  short because the directory supplies the context; the imported symbol must be
  unique and self-describing at the call site.

```typescript
// Flows/Definitions/Page.tsx
export function FlowDefinitionsPage() {}
// Flows/Definitions/Table.tsx
export function FlowDefinitionsTable() {}

import { FlowDefinitionsPage } from './Flows/Definitions/Page';

// Wrong: generic export name
export function Table() {}
// Wrong: redundant path segments
import { FlowDefinitionsPage } from './Flows/Definitions/FlowDefinitionsPage';
```

- A file reaching ~200 lines is a strong signal it must be split. Split by
  concern, not by arbitrary line count: page shell, table, row, filters,
  dialogs, hooks, and types each get their own file.
- `index.ts` is for barrel exports only; never put logic there.
- When editing an oversized existing file, extract the part you are touching
  rather than growing the file further.

Why this matters:

1. Hot module reloading. HMR is more efficient and useful when code lives in
   separate files. Editing a file resets state within that file but not its
   parents, so dialogs stay open and forms stay hydrated as you iterate.
2. Code splitting and lazy loading. The web ecosystem relies on lazy-loadable,
   code-splittable modules; smaller files mean faster front end load times.
3. PR review. Isolated files are far easier to review and re-review; once a file
   is in good shape, GitHub's `Viewed` checkbox keeps attention on the rest.
   Large files are hard to review at all.
4. Single concern. Code split by concern is easier to understand, for both
   humans and AI, and produces smaller, more precise context windows.

The same principles apply to backend code where practical: one route, model,
controller, or job per file, grouped in named directories.

## Tests

- Write a test only when it measures a significant concept: real business logic,
  a branching edge case, an invariant that would silently break, a bug that must
  not come back.
- Do not test that simple code works. No tests that a schema validates what the
  schema says, that a getter returns the field it was given, that a library does
  what its own test suite already covers.
- Testing a library's own semantics is negative value: it bloats the suite,
  buries the tests that matter, and turns every refactor into churn. Using a
  library to test application behavior is different and often valuable; test the
  contract, which can regress, not the library, which cannot.
- Prefer a handful of tests that would actually fail when behavior regresses
  over broad coverage of trivia.
- When unsure whether a test earns its maintenance cost, do not write it.

## Branches

- Never do work on `main`, and never hold/occupy `main`. Always create your own
  branch first.
- Create a git worktree when it helps keep your work isolated from other
  instances.

## Git

- Never use `git stash`. It is global shared state and will clobber, or be
  clobbered by, other instances.

## Pull requests

- For repos that do work on branches outside of main, just commit and create a draft pr. Don't wait for local review.
- Don't bother running backend tests before pushing. (lint and fast things are fine)
- Always open pull requests in draft mode (`gh pr create --draft --fill-first`). Let a human
  mark them ready for review. Make sure to set the pr title and body as well if you are in a stacked branch.
- Never wait or poll for CI to go green. Open the pull request, report the URL,
  and hand back control. Do not `sleep` in a loop waiting on checks.
- Verify locally instead: run the relevant lint, typecheck, build, (but only test unit, not db)
  before pushing. CI is the human's signal to read, not yours to babysit.
- In `VivaaHealth/vivaa`, also run the ast-grep static checks before pushing, like
  eslint (see the "Static checks" section of its `README.md`). Commit first (never
  stash), then `git fetch origin main && pre-commit run static-checks --from-ref
  origin/main --to-ref HEAD`, using the PR's base branch instead of `main` when
  stacked. The checks are warn-only, but fix the findings on your changed lines,
  or add a reason comment plus `// ast-grep-ignore: <rule-id>` on the line above
  for a deliberate exception.
- Only inspect CI when the user asks, or when you already know a specific check
  failed and are fixing it.
- Once a pull request exists, add new commits instead of force pushing. Rewriting
  history breaks review state and comment anchors, and is especially destructive
  once the pull request has any comments.
- Only force push when the user explicitly asks for it.

## GitHub references

- Always hydrate GitHub references as full URLs, everywhere: chat replies, PR
  descriptions, issue bodies, commit messages, and comments.
- Never leave a bare `#81795`, `GH-81795`, or `owner/repo#81795`. Write the full
  `https://github.com/owner/repo/pull/81795` URL, optionally as a markdown link
  such as `[#81795](https://github.com/owner/repo/pull/81795)`.
- This applies to pull requests, issues, commits, discussions, and comparison or
  permalink references.
- Always follow a bare URL with a space, never with punctuation like `:` or `.`;
  the terminal folds trailing characters into the link. Write
  `https://github.com/owner/repo/pull/81795 :`, not
  `https://github.com/owner/repo/pull/81795:`.

## Tickets

- When asked to create a ticket (or otherwise work with tasks), use the
  local `asana` CLI. It is self-documenting: run `asana --help` and
  `asana help <command>` to discover usage rather than guessing.

## Temporary files

- When creating temp files, always create a directory with
  `mktemp -d --tmpdir` first, then place all temp files for that session inside
  the returned directory.
- Do not scatter temp files in the project working directory or other locations.
