# Contributing to Splash Rush

A short report about a confusing first match is as welcome as a code change. Please write issues, pull requests, code comments and documentation in English. Game translations use their own languages.

## Choose a starting point

- [Search issues](https://github.com/LeonMAG/splash-rush/issues) before opening one. For a bug, describe the mode, venue, browser, input device, what you did and what happened. Even an occasional bug is worth reporting.
- Small fixes can go straight to a pull request. For larger gameplay changes, start an issue with the player experience you want to improve. A short example helps others try it.
- Keep plans and open questions in issues. Explain implemented changes in pull requests. Save durable experiments and design decisions in the [development notebook](docs/README.md).

## Make a change

1. Fork the repository if you need write access. Create a topic branch from the latest `main`.
2. Run `npm ci`. Use `npm test` for the simulation and `npm run build` for the standalone game. Try your change in `dist/Splash-Rush.html`. See [development and browser tests](docs/development.md) for focused checks.
3. Keep the patch focused. For a rule change, add a small regression test when practical. For interface changes, check a narrow viewport, a longer translation and right-to-left Arabic. Keep keyboard, gamepad and reduced-motion behavior in mind.
4. Open a pull request against `main`. Link the issue if there is one. Use `Closes #123` when the PR resolves it or `Refs #123` for partial work. Tell reviewers what changed, how you checked it and any limits. Documentation-only fixes need no game build.

## AI assistance is welcome

Use an assistant for exploration, code, tests, translation or editing. Read the diff, check claims and make sure you can explain what you submit. Mention uncertain translations, generated assets or checks you could not run. No prompt transcript is needed. Never include secrets, private conversations, unlicensed assets or personal data in prompts or contributions. Credit sources and preserve relevant licenses.

## Review

External contributions need one approving review from a maintainer with write access before merge. Repository administrators can merge at their discretion, including urgent fixes. Contributors can ask for early feedback with a draft PR. Keep feedback specific and kind.
