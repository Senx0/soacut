# Contributing

Corrections, questions, and disagreements are as welcome as code.

> [!WARNING]
> **Never share real ISMS records here**, not in an issue, not in a pull request, not in a screenshot, and not with the names changed. They describe how to get into a company. The fictional company in `examples/baydar`, or a new folder from `soacut init`, is enough to show almost anything.

## What helps most

- **A decision you disagree with.** Which controls can stop an attacker is the judgement of this project, and it lives in one column of [`catalog.ts`](packages/core/src/catalog.ts). If a control is in the wrong group, name it, and describe one attack that it would or would not stop.
- **An answer that surprised you.** The smallest set of files that shows it, and what you expected.
- **A sentence that is hard to understand**, in English or in Arabic.
- **A weakness that someone could abuse** goes to a private place. [SECURITY.md](SECURITY.md) says where.

## Set up

You need Node.js 22.12 or newer.

```sh
npm install
npx playwright install chromium
npm run build
npm test
```

`npm run dev` opens the website and follows your edits. `npm start` opens the terminal menu, and builds everything again first if you changed something.

## Before you open a pull request

```sh
npm run format
npm run typecheck
npm run build
npm test
npm run e2e
```

If you changed anything on a screen, run `npm run look` and open the pictures in `look/`: in English and in Arabic, narrow and wide.

## The rules of the code

- **Logic lives once**, in `packages/core`, with no Node code and no browser code in it. What a page of the website shows is worked out in `packages/web/src/logic.ts`, and the components only draw it.
- **The specification comes first.** What the engine decides, what the commands print, and the files in `examples/baydar` are fixed by [`docs/SPEC.md`](docs/SPEC.md), and the tests compare them letter by letter. To change one of them, open an issue before you write code.
- **Every sentence exists in English and in Arabic.** They are in `packages/core/src/messages.ts`, `packages/web/src/strings.ts`, and `packages/cli/src/home/texts.ts`. If you can write only one of the two, put the same text in both places and say so in the pull request.
- **Same files, same date, same answer.** No randomness, no network, and no AI in the engine.
- **The website sends nothing anywhere**: no server, no analytics, no external fonts or scripts.
- **No new library** before an issue has agreed on it.
- **No text from the ISO standard.** Use the numbers of controls and clauses, with your own wording.
- **Every example in the README is a test.** `packages/cli/test/readme.test.ts` runs them, so change the README together with what it describes.

What you contribute is published under the [MIT licence](LICENSE) of the project.
