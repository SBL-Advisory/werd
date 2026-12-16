---
description: Raise the app version (patch, minor or major) and release the changelog's Unreleased notes
argument-hint: patch | minor | major
---

Raise Werd's version name with `npm run version:bump -- $ARGUMENTS` (default `patch` when no argument is given).

1. Check that `CHANGELOG.md` has notes under `## [Unreleased]` for the changes on this branch. If a change is missing, add a line for it first (under `### Added`, `### Changed` or `### Fixed`, with the issue number).
2. Run the command. It updates `package.json`, `package-lock.json` and `CHANGELOG.md`, and fails without writing anything if the Unreleased section is empty.
3. Do not edit the Play version code: EAS raises it on each production build.
4. Report the old and new version.
