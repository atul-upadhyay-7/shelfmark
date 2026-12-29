# Contributing through Winter of Code 2027

This is the whole path from "I would like to work on Shelfmark" to "my change is
merged", for someone taking part in Elite Coders Winter of Code 2027. It takes
about ten minutes to read and it saves a week of back and forth.

If you are not taking part in Winter of Code, [CONTRIBUTING.md](../CONTRIBUTING.md)
is the shorter version and it applies to you the same way.

## 1. Join the Discord

The invite comes with your first issue assignment. Everything about approach,
scope and who is doing what happens there, not in issue threads.

## 2. Find an issue you can actually finish

Issues labelled `woc-2027` are sized for a first contribution. Each one states
what happens now, what correct behaviour looks like, the files involved and an
acceptance checklist. Read the whole issue before you claim it.

Do not claim an issue someone else already has. If you find a problem that has no
issue, open one using the bug report or feature request form and wait for a
maintainer to size it.

## 3. Claim it

Comment `/assign` on the issue. The workflow assigns it to you if it is free and
you are not already holding two other open issues. Two open issues per person at
a time, so finish or hand back before you take a third.

## 4. Explain your approach on Discord first

Post what you plan to change and why, before you write it. A maintainer replies.
This is not a gate to make you wait: it is the step that stops you spending two
days on an approach that will not be merged.

## 5. Make the change

```
npm test                 # the suite must pass before and after
npm run check:manifests  # both manifests still point at real files
```

Keep the change to what the issue asked for. A pull request that also renames
files or reformats unrelated code takes ten times longer to review.

## 6. Open the pull request

Use the pull request template and fill it in properly. Two things in it are read
by a workflow, so they are worth getting right:

- **The Winter of Code box.** Tick it if this pull request is part of your Winter
  of Code work. It adds the `woc-2027` label for you.
- **What kind of change is this.** Tick what is true. It decides the type label:
  a bug fix, a new feature, documentation, tests, a refactor, or an accessibility
  fix. If your change only touches docs or only touches tests, the label is worked
  out from the files as well.

Labels are applied for you when the pull request is merged. You do not need to add
any by hand, and you should not: the label is how the project counts what it did.

## 7. Review

A maintainer reads it, usually within a couple of days. Expect comments. Answer
them in the pull request rather than on Discord, so the reasoning stays with the
change.

If you disagree with a comment, say so once with your reasoning. If the maintainer
holds the line, make the change or close the pull request. Both are fine endings.

## What gets a pull request sent back

- Tests fail, or a logic change has no test.
- The change does more than the issue asked for.
- New dependencies, network calls or telemetry. Shelfmark stays local.
- Code that runs a contributor's page content, or anything that evaluates text.
- The approach was never raised on Discord.

## After it merges

The merge adds the type label to your pull request automatically, and your name
stays in the history as the author of the commit. Pick up the next `woc-2027`
issue whenever you are ready.


