# Output File Templates

---

## Story Bible — `story-bible.md`

```markdown
# [Series Title]

## Logline
[One sentence that makes someone desperate to watch. Lead with the hook, not the setup.]

## World & Setting
- **Time period:**
- **Location(s):**
- **Atmosphere:** [e.g. "neon-soaked city where loyalty means everything"]

## Core Conflict
[The central tension that drives all 10 episodes — one sentence]

## Themes
1. [Theme 1]
2. [Theme 2]
3. [Theme 3, optional]

## Target Language(s)
[List all. Primary language first.]

## 10-Episode Arc

| Ep | Title | Story Beat | Cliffhanger/Hook |
|----|-------|-----------|-----------------|
| 01 | | Hook + world intro | |
| 02 | | Rising tension | |
| 03 | | First obstacle | |
| 04 | | Escalation | |
| 05 | | First major twist | |
| 06 | | Midpoint — point of no return | |
| 07 | | Dark moment begins | |
| 08 | | All seems lost | |
| 09 | | Climax | |
| 10 | | Resolution + [S2 hook optional] | |
```

---

## Production Bible — `production-bible.md`

```markdown
# [Series Title] — Production Bible

## Visual Style Guide
- **Art style:** [e.g. photorealistic cinematic / dark stylized / warm naturalistic]
- **Color palette:**
  - Primary: [color + mood, e.g. "deep teal — isolation, mystery"]
  - Secondary: [color + mood]
  - Accent: [color + mood]
  - Avoid: [colors that break the mood]
- **Lighting:** [e.g. "low-key moody, always motivated light source, heavy shadows"]
- **Camera style:** [e.g. "intimate close-ups, shallow DOF, slow push-ins"]
- **Reference aesthetic:** [e.g. "like Euphoria meets Squid Game color grading"]

---

## Characters

### [Character Name]
**Role:** [Protagonist / Antagonist / Supporting]
**Appears in episodes:** [list]
**Nano Banana reference image seed:** [fill after first gen]
**Nano Banana reference image URL:** [fill after first gen]

#### Appearance
- Age: [exact number, e.g. "27-year-old woman"]
- Ethnicity / skin tone: [specific]
- Hair: [color, length, style, e.g. "jet black, shoulder-length, straight, often tucked behind one ear"]
- Eyes: [color + shape]
- Build: [specific]
- Signature outfit (Ep 1–5): [detailed — color, fabric, fit]
- Signature outfit (Ep 6–10): [if changes — why it changes narratively]
- Distinguishing features: [scar, tattoo, jewelry, always-worn item]

#### Voice Profile (ElevenLabs)
- Voice ID: [assign after selection]
- Tone: [e.g. "low, controlled, warm beneath the surface"]
- Accent: [specific]
- Pacing: [slow / medium / fast — and when it changes]
- Emotional range: [e.g. "stoic default, cracks under betrayal"]
- Language(s) this character speaks: []

---

## Environment Library

### ENV_[CODE]: [Location Name]
- **Description:** [what it looks, feels, smells like]
- **Appears in episodes:** []
- **Time of day typically shown:** []
- **Key visual elements:** [what always appears in frame — makes it recognizable]
- **Mood:** []
- **Image gen reference prompt fragment:** [reusable text snippet for Nano Banana]
```

---

## Episode Script — `scripts/episode-NN-script.md`

```markdown
# Episode [NN]: [Episode Title]
**Duration target:** 30 seconds
**Primary language:** [language]
**Characters:** [names]
**Locations:** [ENV codes]

---

## Continuity Bridge
- **Carries over from Ep [N-1]:** [what the audience remembers / is wondering]
- **Plants for Ep [N+1]:** [what this episode sets up]

---

## Opening Hook (0–3s)
[Describe the visual that opens the episode. Must arrest attention immediately.
No dialogue needed — what does the viewer SEE that makes them stop scrolling?]

---

## Scene 1 — [Scene Name] (3–[X]s)
**Location:** ENV_[CODE]
**Characters:** [who is here]
**Action:** [what physically happens]

**Dialogue:**
> **[Character]:** "[line — max 15 words]"
> **[Character]:** "[response]"

**Narration (if any):**
> "[narrator line]"

---

## Scene 2 — [Scene Name] ([X]–[Y]s)
[same structure]

---

## Scene 3 / Closing Beat ([Y]–30s)
[same structure]

**Cliffhanger:** [The final moment — the last image or line that hangs in the air]

---

## Translation Block (if multilingual)
[Paste translated version of all dialogue/narration here, labeled by language]
```

---

## Episode Storyboard — `storyboards/episode-NN-storyboard.md`

```markdown
# Episode [NN] Storyboard
**Total shots:** [3–5]
**Aspect ratio:** 9:16 (all shots)
**Style reference:** [pull 1-line summary from production bible style guide]

---

## Shot 01 — [Shot Name]
**Timestamp:** 0–[X]s
**Shot type:** [Establishing / Close-up / Extreme close-up / Over-shoulder / POV / Two-shot / Insert]
**Characters:** [names + what they're doing]
**Location:** ENV_[CODE]
**Camera:** [angle + movement, e.g. "low angle, slow push toward face"]
**Emotion/mood for viewer:** [what they feel]
**Dialogue playing:** "[exact text from script]"
**Notes for image gen:** [anything unusual about this specific shot]

---

## Shot 02 — [Shot Name]
[same structure]

---
[continue for all shots]

## Shot Sequence Summary
| Shot | Timestamp | Type | Characters | Location |
|------|-----------|------|-----------|---------|
| 01   |           |      |           |         |
[one row per shot — quick reference]
```
