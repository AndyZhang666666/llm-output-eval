# Eval Lab

Audit model scores against source text and keep human judgments separate.

[Live demo · review e06](https://andyzhang666666.github.io/llm-output-eval/?sample=e06&dimension=structure&lang=en) · [Portfolio case study](https://andyzhang666666.github.io/cases/trust/) · [Architecture](#architecture)

[中文](README.md) · [Review logic](src/lib/review.ts) · Local checks after installation: `npm run test:core`

[30 Chinese texts, three runs each](https://andyzhang666666.github.io/llm-output-eval/runs/?lang=en) · One diary earned 4, 1 and 4 for coherence. Compare the recorded comments, then switch to the appliance manual. No key or new inference.

Use `npm run check:history` to verify the saved comparisons, scores and quotations offline.

A Chinese scene cuts off as the protagonist reads a name badge. The saved judge gave structure **2/5**. Select a brief, then choose **Locate quotation** to find the unfinished sentence. Would that score be fair if the author intended an opening?

**Try the same passage under two briefs.** Select Full story, dispute the structure comment, record a cause, then switch to Opening. The count drops from 1/5 to 0/5. An opening may have no ending. A cut-off sentence still needs checking. Confirm just this earlier decision to reuse its opinion, cause, note and passage. Reassess the reference score and applicability separately. Unknown is also a valid choice. A portfolio trial stays tentative until confirmed.

[Regression exercise](https://andyzhang666666.github.io/llm-output-eval/bad-cases/?lang=en) · [Compare saved records](https://andyzhang666666.github.io/llm-output-eval/compare/?lang=en)

- The fictional exercise fixes a structural judgment and introduces a dialogue dispute. It writes no reviews. My disputes groups active review issues by dimension, including high-scoring comments.
- Use one distinct record per side with identical source text, the same declared brief and the same non-empty `conditions.rubricId`. Select a dimension to inspect both comments. Missing reviews and requests for context stay separate. Different texts remain available for revision comparison. The comparison JSON includes a summary, recomputed from the records on restore.
- Resolved means that the reviewer now supports a previously disputed dimension. This does not establish model improvement or causation. Check the model and prompt declarations separately.

[Replay a disagreement · G18](https://andyzhang666666.github.io/llm-output-eval/?sample=e06&dimension=structure&lang=en#diary-judge). The same diary received coherence scores of **4, 1 and 4**. Choose a hypothesis, compare the judge’s comments and quotations, then export a proposed handling rule. This exercise uses [three saved runs](validation/results/consistency.json) and leaves the review workspace untouched.

Repeated lines now require a reviewer to choose an occurrence or leave it unresolved. Findings are scoped to a writing brief. A JSON export restores those choices in another browser.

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

- **Demo replay:** six texts and 18 saved outputs. The displayed 2/5 is a historical result.
- **Judge validation:** one author labeled a separate set of 30 examples. The [report and raw results](validation/judge-validation.md) also cover ten pairs tested in both orders.
- **Earlier rubric:** a separate [Creative Eval study](https://github.com/AndyZhang666666/creative-eval) used 40 constructed samples and 32 author-labelled cases. The samples differ across studies.

**What would “zero reversals” hide?** No pair switched winners. In four of the ten pairs, putting the stronger text second made the judge abstain. [Order check](validation/judge-validation.md) · [Review context](src/lib/review-context.ts)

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
