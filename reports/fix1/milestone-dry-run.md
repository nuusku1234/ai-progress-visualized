# Milestone approval: dry runs (C4)

Made with `node scripts/milestone-merge.mjs --dry-run --body <file> --candidates tests/fixtures/milestone-approval/candidates.yaml --pr 12 --today 2026-12-07`. The sample descriptions are the bot's real output on the fixture data (`tests/fixtures/milestone-approval/`), edited the way the owner would. Nothing was changed.

---

## Sample: `body-none-ticked.md`

What the owner left in the description (candidate lines only):

```
- [ ] Introducing mid-conversation instructions in the Gemini API — https://blog.google/innovation-and-ai/technology/developers-tools/gemini-api-mid-conversation-updates/
  Sentence:
- [ ] Introducing MedGemma 2: Our most capable open model for health AI developers — https://research.google/blog/introducing-medgemma-2-our-most-capable-open-model-for-health-ai-developers/
  Sentence:
- [ ] Introducing Mistral Crash Dynamics. — https://mistral.ai/news/mistral-crash-dynamics/
  Sentence:
- [ ] Post Quantum WireGuard, WireGuard v2, ongoing AI discoveries, and so forth — https://lists.zx2c4.com/pipermail/wireguard/2026-December/009817.html
  Sentence:
- [ ] Anthropic and OpenAI should release their secret internal models — https://www.dwarkesh.com/p/no-internal-external-gap
  Sentence:
```

### Comment on the pull request

Nothing was added: no candidate was ticked.

_Posted by the "Add approved milestones" workflow._

### Change to content/milestones.yaml

No change.

(Dry run: nothing was changed.)

---

## Sample: `body-two-ticked.md`

What the owner left in the description (candidate lines only):

```
- [ ] Introducing mid-conversation instructions in the Gemini API — https://blog.google/innovation-and-ai/technology/developers-tools/gemini-api-mid-conversation-updates/
  Sentence:
- [x] Introducing MedGemma 2: Our most capable open model for health AI developers — https://research.google/blog/introducing-medgemma-2-our-most-capable-open-model-for-health-ai-developers/
  Sentence: Google releases MedGemma 2, an open model for building health AI tools.
- [x] Introducing Mistral Crash Dynamics. — https://mistral.ai/news/mistral-crash-dynamics/
  Sentence:
- [ ] Post Quantum WireGuard, WireGuard v2, ongoing AI discoveries, and so forth — https://lists.zx2c4.com/pipermail/wireguard/2026-December/009817.html
  Sentence:
- [ ] Anthropic and OpenAI should release their secret internal models — https://www.dwarkesh.com/p/no-internal-external-gap
  Sentence:
```

### Comment on the pull request

Added 2 milestones to the timeline (it updates within about an hour):

- **Introducing MedGemma 2: Our most capable open model for health AI developers** (2026-12-03): Google releases MedGemma 2, an open model for building health AI tools.
- **Introducing Mistral Crash Dynamics** (2026-12-03): Introducing Mistral Crash Dynamics. _(no sentence was written, so the title was used)_

_Posted by the "Add approved milestones" workflow._

### Change to content/milestones.yaml

Appended:

```yaml
  - date: "2026-12-03"
    title: "Introducing MedGemma 2: Our most capable open model for health AI developers"
    text: "Google releases MedGemma 2, an open model for building health AI tools."
    url: https://research.google/blog/introducing-medgemma-2-our-most-capable-open-model-for-health-ai-developers/
    checked: 2026-12-07
    addedBy: "owner, approved in pull request #12"
  - date: "2026-12-03"
    title: "Introducing Mistral Crash Dynamics"
    text: "Introducing Mistral Crash Dynamics."
    url: https://mistral.ai/news/mistral-crash-dynamics/
    checked: 2026-12-07
    addedBy: "owner, approved in pull request #12 (sentence from the title)"
```

(Dry run: nothing was changed.)

---

## Sample: `body-malformed.md`

What the owner left in the description (candidate lines only):

```
- [x] Introducing mid-conversation instructions in the Gemini API
  Sentence:
- [ ] Introducing MedGemma 2: Our most capable open model for health AI developers — https://research.google/blog/introducing-medgemma-2-our-most-capable-open-model-for-health-ai-developers/
  Sentence:
- [x] Introducing Mistral Crash Dynamics. — https://example.com/not-a-candidate
  Sentence:
- [ ] Post Quantum WireGuard, WireGuard v2, ongoing AI discoveries, and so forth — https://lists.zx2c4.com/pipermail/wireguard/2026-December/009817.html
  Sentence:
- [ ] Anthropic and OpenAI should release their secret internal models — https://www.dwarkesh.com/p/no-internal-external-gap
  Sentence:
```

### Comment on the pull request

Nothing was added.

**Skipped, not published (2):**

- `- [x] Introducing mid-conversation instructions in the Gemini API`: this line is not in the form "- [x] title — https://link", so it was not read.
- `- [x] Introducing Mistral Crash Dynamics. — https://example.com/not-a-candidate`: the link is not one of this week's candidates.

Skipped candidates were not published. To add one later, edit `content/milestones.yaml` on GitHub: copy an existing entry and change it.

_Posted by the "Add approved milestones" workflow._

### Change to content/milestones.yaml

No change.

(Dry run: nothing was changed.)
