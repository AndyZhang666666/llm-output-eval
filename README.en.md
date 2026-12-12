# Eval Lab

Audit model scores against source text and keep human judgments separate.

[Live demo · review e06](https://andyzhang666666.github.io/llm-output-eval/?sample=e06&dimension=structure&lang=en) · [Portfolio case study](https://andyzhang666666.github.io/cases/trust/) · [Architecture](#architecture)

[中文](README.md) · [Review logic](src/lib/review.ts) · Local checks after installation: `npm run test:core`

A Chinese scene cuts off as the protagonist reads a name badge. The saved judge gave structure **2/5**. Choose **Locate quotation** to find the unfinished sentence. Would that score be fair if the author intended an opening?

![Historical e06 review showing the structure score and its highlighted source sentence](docs/screenshots/e06-quote.jpg)

[Original 16:9 capture and provenance](https://github.com/AndyZhang666666/AndyZhang666666/blob/4aefc9a95d9ee1e4d9be3c4e159f8d1c4612904a/docs/editorial/projects/eval.md)

## Why I built it

A reviewer can find the quoted sentence and still disagree with the verdict. To resolve the disagreement, they need the original assessment, the intended use of the draft and a record of their own reasoning.

## Three product decisions

1. **Keep the original score.** Editing it in place would erase disagreement. A reviewer adds a separate finding that the next reader can challenge.
2. **Start with a saved verdict.** Requiring a fresh call would make a key and a changing output part of every visit. Anyone can replay the same assessment.
3. **Tie findings to the draft version.** Carrying a finding into every revision would make it look current. A reviewer checks the passage again after each edit.

## Architecture

```mermaid
flowchart LR
    A[Saved verdict and source] --> B[Locate quote]
    B --> C[Human review]
    D[Personal draft and purpose] --> C
    C --> E[Review record or revision]
    E --> F[Export report]
```

The browser keeps the original score and the reviewer's finding in separate fields. A personal draft can have observations and revisions without a model score. [Review logic](src/lib/review.ts) · [Purpose and rubric applicability](src/lib/review-context.ts) · [Revision workflow](docs/TASK-LOOPS-20261111.md)

## What the evaluation covers

- **Judge validation:** one author labeled a separate set of 30 examples. Reversing ten pairs produced no outright reversals.
- **Judge validation:** 30 examples scored against one author's labels. Among ten pairs with order reversed, none flipped winner, but four switched to abstaining. Inspect the [report and raw results](validation/judge-validation.md) before interpreting agreement.
- **Earlier rubric:** a separate [Creative Eval study](https://github.com/AndyZhang666666/creative-eval) used 40 constructed samples and 32 author-labelled cases. The samples differ across studies.

**What would “zero reversals” hide?** In four of the ten pairs, putting the stronger text second turned a preference into an abstention. A reviewer who only counts reversals would miss those four changes. [Order check](validation/judge-validation.md) · [Review context](src/lib/review-context.ts)

## Limits and next checks

Locating a quote establishes that the text exists. Reviewers decide whether it supports the criticism. A second independent annotator would help distinguish rubric ambiguity from judge error. A prompt or model change warrants a fresh run on a fixed set. Browser-local drafts can be lost when storage is cleared; export important reviews.

## Quick start

With Node.js 20, run from the repository root.

```sh
npm ci
npm run test:core
npm run dev
```

Open `http://localhost:3000/llm-output-eval/`. Replay and [manual draft review](https://andyzhang666666.github.io/llm-output-eval/workspace/) work without a key. [Release history](CHANGELOG.md) · [Original full guide](https://github.com/AndyZhang666666/llm-output-eval/blob/077f0ebd8522b7cd3d3367ea4ad1f6ba39d1a82e/README.en.md) · [Third-party notices](public/licenses/README.md)
