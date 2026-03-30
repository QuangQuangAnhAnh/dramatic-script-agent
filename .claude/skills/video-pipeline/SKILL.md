---
name: video-pipeline
description: >
  Complete reference for the waoowaoo AI Video Studio video creation pipeline — from novel text input
  to final video output. Covers all 6 stages: Story Analysis, Storyboard Generation, Voice Analysis & TTS,
  Image Generation, Video Generation, and Lip-sync. Use this skill whenever someone asks about how videos
  are created, the pipeline architecture, storyboard generation flow, which LLM prompts are used, what
  AI providers power each stage, how clips/panels/shots work, or any question about the video production
  workflow. Also trigger when debugging or modifying any stage of the pipeline, understanding queue/worker
  architecture, or tracing data flow between stages.
---

# waoowaoo Video Creation Pipeline

This skill documents the full end-to-end pipeline that transforms novel text into finished video. The pipeline has 6 stages, orchestrated via BullMQ job queues across 4 queue types (`text`, `image`, `video`, `voice`).

## Architecture Overview

```
Novel Text
  |
  v
STAGE 1: Story Analysis ──────────────────────────────
  1A. Character Extraction  ┐
  1B. Location Extraction   ├── parallel
  1C. Prop Extraction       ┘
  1D. Clip Segmentation        (sequential after 1A-1C)
  1E. Screenplay Conversion    (per clip)
  1F. Hook Generation          (MANDATORY — always runs after 1E)
  |
  v
STAGE 2: Storyboard Generation (per clip) ────────────
  Phase 0: Hook Storyboard     (MANDATORY — always first, before Clip 1)
  Phase 1: Panel Planning
  Phase 2A: Cinematography  ┐
  Phase 2B: Acting Direction├── parallel
  Phase 3: Detail Refinement   (merge 2A+2B)
  |
  v
STAGE 3: Voice Analysis & TTS ───────────────────────
  3A. Dialogue extraction + panel matching (LLM)
  3B. Text-to-Speech (Bailian TTS)
  |
  v
STAGE 4: Image Generation (per panel) ───────────────
  Panel image via FAL.AI / ARK / Google
  |
  v
STAGE 5: Video Generation (per panel) ───────────────
  Image-to-Video via FAL.AI / ARK / Google
  |
  v
STAGE 6: Lip-sync (optional) ────────────────────────
  Video + audio sync via FAL / Vidu / Bailian
  |
  v
FINAL VIDEO OUTPUT
  [HOOK (8-12s)] → [TITLE CARD] → [Clip 1] → [Clip 2] → ... → [Clip N]
```

## Infrastructure

| Component       | Technology                                    |
|-----------------|-----------------------------------------------|
| Framework       | Next.js 15 + React 19                         |
| Queue/Worker    | Redis + BullMQ (queues: text, image, video, voice) |
| Database        | MySQL + Prisma ORM                            |
| Object Storage  | MinIO                                         |
| Auth            | NextAuth.js                                   |
| LLM Runtime     | `src/lib/ai-runtime/` — unified step executor |
| Retry           | Max 3 attempts, exponential backoff (up to 10s) |
| Streaming       | SSE (Server-Sent Events) for progress         |
| Prompt i18n     | EN + ZH for every prompt template             |

---

## STAGE 1: Story Analysis

**Task type:** `STORY_TO_SCRIPT_RUN`
**Queue:** `text`
**Handler:** `src/lib/workers/handlers/story-to-script.ts`
**Orchestrator:** `src/lib/novel-promotion/story-to-script/orchestrator.ts`
**Input:** Novel text (max 30,000 chars) + episode ID + analysis model selection

Steps 1A, 1B, 1C run in parallel. Then 1D runs. Then 1E runs per clip.

### 1A. Character Profile Extraction

| Field           | Value |
|-----------------|-------|
| **Prompt ID**   | `NP_AGENT_CHARACTER_PROFILE` |
| **Prompt file** | `lib/prompts/novel-promotion/agent_character_profile.en.txt` |
| **LLM role**    | "You are a casting and character-asset analyst" |
| **Provider**    | User-configurable LLM (OpenAI / Google / ARK Doubao / etc.) |
| **Purpose**     | Extract structured character profiles for visual production |

**Input context:** Novel text + existing character library

**Output JSON:**
```json
{
  "characters": [{
    "name": "Canonical Name",
    "aliases": ["alias1"],
    "introduction": "Role, perspective mapping, relationships",
    "gender": "male/female/other",
    "age_range": "young adult",
    "role_level": "S/A/B/C/D",
    "archetype": "character archetype",
    "personality_tags": ["tag1"],
    "era_period": "modern/fantasy/historical/sci-fi",
    "social_class": "elite/middle/common",
    "occupation": "occupation",
    "costume_tier": 3,
    "suggested_colors": ["color1"],
    "primary_identifier": "signature visual marker",
    "visual_keywords": ["keyword1"],
    "expected_appearances": [{"id": 1, "change_reason": "initial appearance"}]
  }],
  "new_characters": [...],
  "updated_characters": [{"name": "...", "updated_introduction": "...", "updated_aliases": [...]}]
}
```

**Key rules:**
- Resolve aliases/titles ("my husband", "boss", "I") to canonical names
- Exclude one-off nameless background extras
- `role_level`: S/A/B/C/D by narrative importance
- `costume_tier`: 1-5 by social identity (not role_level)
- Must include at least one initial appearance

### 1B. Location Extraction

| Field           | Value |
|-----------------|-------|
| **Prompt ID**   | `NP_SELECT_LOCATION` |
| **Prompt file** | `lib/prompts/novel-promotion/select_location.en.txt` |
| **LLM role**    | "You are a location asset extraction specialist" |
| **Purpose**     | Extract locations needing dedicated background assets |

**Output JSON:**
```json
{
  "locations": [{
    "name": "location_name",
    "summary": "short usage summary",
    "has_crowd": false,
    "crowd_description": "",
    "descriptions": [
      "[location_name] wide-angle description 1 (spatial layout, depth, objects, lighting)",
      "[location_name] description 2",
      "[location_name] description 3"
    ]
  }]
}
```

**Key rules:**
- Only include locations where meaningful actions happen
- Exclude abstract/metaphorical spaces
- Deduplicate aliases of same location
- 3 wide-angle environment descriptions per location (no character actions in them)

### 1C. Prop Extraction

| Field           | Value |
|-----------------|-------|
| **Prompt ID**   | `NP_SELECT_PROP` |
| **Prompt file** | `lib/prompts/novel-promotion/select_prop.en.txt` |
| **LLM role**    | "You are a key story prop extractor" |
| **Purpose**     | Identify key props needing visual consistency across scenes |

**Output JSON:**
```json
{
  "props": [{"name": "prop name", "summary": "one-line description"}]
}
```

**Key rules — very conservative extraction:**
- Must be physical, portable ("Can a character take it to another scene?")
- Must reappear across multiple scenes
- Must have explicit story function (weapon, evidence, token, key)
- Usually no more than 3 props; empty array is correct in most cases
- Exclude: furniture, scene-fixed facilities, background items, abstract concepts

### 1D. Clip Segmentation

| Field           | Value |
|-----------------|-------|
| **Prompt ID**   | `NP_AGENT_CLIP` |
| **Prompt file** | `lib/prompts/novel-promotion/agent_clip.en.txt` |
| **LLM role**    | "You are a story clip segmentation expert" |
| **Purpose**     | Split full text into contiguous clip candidates |

**Input context:** Full novel text + character/location/prop libraries from 1A-1C

**Output JSON array:**
```json
[{
  "start": "exact start snippet (>=5 chars)",
  "end": "exact end snippet (>=5 chars)",
  "summary": "short clip summary",
  "location": "best matched location name",
  "characters": ["Character A"],
  "props": ["Prop A"]
}]
```

**Key rules:**
- Clips must be contiguous, ordered, fully covering source text
- Boundary snippets must match source text exactly (validated downstream)
- Prefer natural scene/drama boundaries
- Minimize over-splitting

### 1E. Screenplay Conversion (per clip)

| Field           | Value |
|-----------------|-------|
| **Prompt ID**   | `NP_SCREENPLAY_CONVERSION` |
| **Prompt file** | `lib/prompts/novel-promotion/screenplay_conversion.en.txt` |
| **LLM role**    | "You are a screenplay conversion specialist" |
| **Purpose**     | Convert clip text into structured screenplay JSON |

**Output JSON:**
```json
{
  "clip_id": "...",
  "original_text": "...",
  "scenes": [{
    "scene_number": 1,
    "heading": {"int_ext": "INT/EXT", "location": "name", "time": "morning/day/evening/night"},
    "description": "scene setup",
    "characters": ["Character A"],
    "content": [
      {"type": "action", "text": "action description"},
      {"type": "dialogue", "character": "Character A", "parenthetical": "cue", "lines": "spoken line"},
      {"type": "voiceover", "character": "Narrator", "text": "voiceover content"}
    ]
  }]
}
```

**Key rules:**
- Do not invent new events — preserve original story facts
- Resolve aliases to canonical character names
- Content types: `action`, `dialogue`, `voiceover`

---

### 1F. Hook Generation ⚠️ MANDATORY

**RULE: Every episode MUST begin with a hook sequence. No exceptions.**

The hook is a short (8–12 second) flash-forward to the most emotionally charged moment in the episode. It plays before Clip 1 and is always followed by a title card + time label (e.g. *"3 months earlier..."*). Its purpose is to retain viewers in the first 3–5 seconds before they scroll away.

**Hook strategy selection (pick the best fit):**

| Strategy | When to use | Technique |
|----------|-------------|-----------|
| **Flash-forward** ⭐ (default) | Story has a strong emotional climax (confession, confrontation, reunion) | Show the peak moment from the final clip, then cut back to the beginning |
| **Conflict hook** | Story opens with a strong antagonist action | Open with the most dramatic conflict scene |
| **Mystery hook** | Story has a strong visual mystery or prop reveal | Open with an unexplained charged image that raises questions |

**Output JSON (appended to Stage 1 final artifact):**
```json
{
  "hook": {
    "strategy": "flash_forward",
    "source_clip_index": 6,
    "source_panel_indices": [4, 5, 6],
    "duration_target": 10,
    "time_label": "3 months earlier...",
    "panels": [
      {
        "panel_id": "H1",
        "description": "visual description of hook panel",
        "characters": [{"name": "Character", "appearance": "appearance name"}],
        "location": "location name",
        "scene_type": "emotion|epic|suspense",
        "shot_type": "close-up",
        "camera_move": "slow push in",
        "video_prompt": "motion prompt for video generation",
        "duration": 3,
        "has_dialogue": true,
        "dialogue": {
          "speaker": "Character Name",
          "content": "spoken line",
          "emotionStrength": 0.5
        },
        "photographyPlan": {
          "composition": "...",
          "lighting": "...",
          "color_palette": "...",
          "atmosphere": "...",
          "technical_notes": "..."
        },
        "actingNotes": [
          {"name": "Character Name", "acting": "observable physical description"}
        ]
      }
    ]
  }
}
```

**Hook production rules:**
- Always **3 panels** (H1, H2, H3), total 8–12 seconds
- H1 and H2 typically carry dialogue → require TTS (Bailian) + Lip-sync (FAL/Vidu/Bailian)
- H3 is typically a pure emotion/reaction beat → silent
- Hook panels run through Stages 3–6 exactly like regular panels
- Hook panels reuse character refs already generated — never require new character ref images
- Hook panels may require a new location ref if the location hasn't appeared in earlier clips
- Final assembly order: `[H1] [H2] [H3] [TITLE CARD] [Clip 1, Panel 1] ...`
- The title card (e.g. *"3 months earlier..."*) is a static text overlay added in final video assembly — not a generated panel

**Stage 1 final artifact:** `clips.split` containing character/location/prop libraries, clip list with boundaries, screenplay results per clip, **and hook definition**.

---

## STAGE 2: Storyboard Generation

**Task type:** `SCRIPT_TO_STORYBOARD_RUN`
**Queue:** `text`
**Handler:** `src/lib/workers/handlers/script-to-storyboard.ts`
**Orchestrator:** `src/lib/novel-promotion/script-to-storyboard/orchestrator.ts`

Processes each clip through 4 phases. Phase 2A and 2B run in parallel.

### Phase 1: Panel Planning

| Field           | Value |
|-----------------|-------|
| **Prompt ID**   | `NP_AGENT_STORYBOARD_PLAN` |
| **Prompt file** | `lib/prompts/novel-promotion/agent_storyboard_plan.en.txt` |
| **LLM role**    | "You are a storyboard planning director" |
| **Max tokens**  | 2,600 |
| **Purpose**     | Create initial panel sequence for a clip |

**Input context:** Character library (names, appearances, full descriptions) + location names + prop descriptions + clip metadata + clip content

**Output JSON array:**
```json
[{
  "panel_number": 1,
  "description": "visual action description",
  "characters": [{"name": "Character", "appearance": "appearance name"}],
  "location": "location name",
  "scene_type": "daily|emotion|action|epic|suspense",
  "source_text": "exact or near-exact source excerpt",
  "shot_type": "medium shot",
  "camera_move": "static",
  "video_prompt": "short visual motion prompt",
  "duration": 3
}]
```

### Phase 2A: Cinematography Rules (parallel with 2B)

| Field           | Value |
|-----------------|-------|
| **Prompt ID**   | `NP_AGENT_CINEMATOGRAPHER` |
| **Prompt file** | `lib/prompts/novel-promotion/agent_cinematographer.en.txt` |
| **LLM role**    | "You are a cinematography planner" |
| **Max tokens**  | 2,400 |
| **Purpose**     | Generate photography rules per panel |

**Output JSON array:**
```json
[{
  "panel_number": 1,
  "composition": "framing and layout rule",
  "lighting": "light direction and quality",
  "color_palette": "dominant palette",
  "atmosphere": "visual mood",
  "technical_notes": "camera/depth/motion notes"
}]
```

**Key rules:** Maintain continuity across neighboring panels; adapt to scene_type and story rhythm; technical_notes must be actionable by image/video generation.

### Phase 2B: Acting Direction (parallel with 2A)

| Field           | Value |
|-----------------|-------|
| **Prompt ID**   | `NP_AGENT_ACTING_DIRECTION` |
| **Prompt file** | `lib/prompts/novel-promotion/agent_acting_direction.en.txt` |
| **LLM role**    | "You are an experienced Acting Director" |
| **Max tokens**  | 2,400 |
| **Purpose**     | Generate per-character visual acting instructions |

**Output JSON array:**
```json
[{
  "panel_number": 1,
  "characters": [{
    "name": "Character Name",
    "acting": "emotional state + facial expression + body language + gaze direction"
  }]
}]
```

**Key rules:**
- Only observable descriptions (no abstract words like "sad" without visual evidence)
- Adapt to `scene_type` (daily/emotion/action/epic/suspense)
- Each panel is independent — same character can have different states across panels

### Phase 3: Detail Refinement (merge 2A + 2B)

| Field           | Value |
|-----------------|-------|
| **Prompt ID**   | `NP_AGENT_STORYBOARD_DETAIL` |
| **Prompt file** | `lib/prompts/novel-promotion/agent_storyboard_detail.en.txt` |
| **LLM role**    | "You are a senior storyboard detail refiner" |
| **Max tokens**  | 2,600 |
| **Purpose**     | Merge photography + acting into refined panels with motion-ready video prompts |

**Input:** Panels JSON (Phase 1 + 2A + 2B merged) + character age/gender + location descriptions

**Output:** Complete panel objects with all Phase 1 fields + `photographyPlan` (from 2A) + `actingNotes` (from 2B) + improved `video_prompt`.

**Key rules:**
- Prefer age+gender wording in video_prompt for camera directions
- Panels with empty description or location "无" are filtered out

---

## STAGE 3: Voice Analysis & TTS

### 3A. Dialogue Analysis

**Task type:** `VOICE_ANALYZE`
**Queue:** `text`
**Handler:** `src/lib/workers/handlers/voice-analyze.ts`

| Field           | Value |
|-----------------|-------|
| **Prompt ID**   | `NP_VOICE_ANALYSIS` |
| **Prompt file** | `lib/prompts/novel-promotion/voice_analysis.en.txt` |
| **LLM role**    | "You are a dialogue voice-line analyzer" |
| **Purpose**     | Extract spoken dialogue, assign speaker, estimate emotion, map to panels |

**Input context:** Episode novel text + character library + character introductions + storyboard JSON

**Output JSON array:**
```json
[{
  "lineIndex": 1,
  "speaker": "canonical name from character library",
  "content": "dialogue text",
  "emotionStrength": 0.3,
  "matchedPanel": {"storyboardId": "id", "panelIndex": 0}
}]
```

**Key rules:**
- Extract spoken dialogue only (quoted speech, direct speech, inner speech to be voiced)
- Exclude pure narration and action-only descriptions
- `emotionStrength`: 0.1–0.5 scale
- Match panels by order + speaker consistency + semantic relevance
- `matchedPanel: null` if no reliable match

### 3B. Text-to-Speech

**Task type:** `VOICE_LINE`
**Queue:** `voice`

| Field           | Value |
|-----------------|-------|
| **Provider**    | Bailian TTS (Alibaba DashScope) |
| **Generator**   | `BailianTTSGenerator` at `src/lib/generators/audio/bailian.ts` |
| **Endpoint**    | `https://dashscope.aliyuncs.com/api/v1/audio/tts` |
| **Input**       | `text`, `voice` (voice ID), `rate` (default 1.0) |
| **Output**      | `audio_url` (MP3 file) |

---

## STAGE 4: Image Generation

**Task type:** `IMAGE_PANEL`
**Queue:** `image`
**Handler:** `src/lib/workers/handlers/panel-image-task-handler.ts`

| Field           | Value |
|-----------------|-------|
| **Prompt ID**   | `NP_SINGLE_PANEL_IMAGE` |
| **Prompt file** | `lib/prompts/novel-promotion/single_panel_image.en.txt` |
| **LLM role**    | "You are a professional storyboard image artist" |
| **Purpose**     | Generate one high-quality image per panel |

**Input:** Storyboard panel data (composition, characters, action) + source text + style requirement + aspect ratio + reference images (optional)

**Providers:**
- FAL.AI — `FalImageGenerator` (`src/lib/generators/fal.ts`)
- ARK (Volcano Engine) — `ArkImageGenerator` (`src/lib/generators/ark.ts`)
- Google — Google image models (`src/lib/generators/video/google.ts`)

**Hard constraints:**
- No text, subtitles, labels, numbers, watermarks in image
- Single frame only (no collage)
- Exact aspect ratio compliance
- If storyboard conflicts with source text, keep narrative logic from source text

---

## STAGE 5: Video Generation (Image-to-Video)

**Task type:** `VIDEO_PANEL`
**Queue:** `video`

**Input:** Panel image + `video_prompt` (from storyboard Phase 3) + duration

### Providers & Models

| Provider | Model | Model ID |
|----------|-------|----------|
| FAL.AI | Wan 2.6 | `wan/v2.6/image-to-video` |
| FAL.AI | Veo 3.1 | `fal-ai/veo3.1/fast/image-to-video` |
| FAL.AI | Sora 2 | `fal-ai/sora-2/image-to-video` |
| FAL.AI | Kling 2.5 Turbo Pro | `fal-kling-v25-turbo-pro` |
| FAL.AI | Kling 3 Standard | `fal-kling-v3-standard` |
| FAL.AI | Kling 3 Pro | `fal-kling-v3-pro` |
| ARK (Volcano) | Seedance 1.0 Pro | `doubao-seedance-1-0-pro-250528` |
| ARK (Volcano) | Seedance 1.0 Lite | `doubao-seedance-1-0-lite-i2v-250428` |
| ARK (Volcano) | Seedance 1.5 Pro | `doubao-seedance-1-5-pro-251215` |
| Google | Veo | `GoogleVeoVideoGenerator` |

**Generator classes:**
- `FalVideoGenerator` — `src/lib/generators/fal.ts`
- `ArkVideoGenerator` / `ArkSeedanceVideoGenerator` — `src/lib/generators/ark.ts`
- `GoogleVeoVideoGenerator` — `src/lib/generators/video/google.ts`
- `OpenAICompatibleVideoGenerator` — for compatible endpoints

**ARK Seedance specifics:** Supports batch mode, draft mode, configurable resolution (480p/720p/1080p), first/last frame control, 2-12 sec duration. Seedance 1.5 Pro supports audio generation.

---

## STAGE 6: Lip-sync (Optional)

**Task type:** `LIP_SYNC`
**Handler:** `src/lib/lipsync/index.ts`

**Input:** Video clip + audio voice line
**Output:** Video with synchronized lip movements

### Providers

| Provider | Function |
|----------|----------|
| FAL Lip-sync | `submitFalLipSync` |
| Vidu Lip-sync | `submitViduLipSync` |
| Bailian Lip-sync | `submitBailianLipSync` |

All providers return a `requestId` for async status tracking.

---

## Key Source File Map

| Component | Path |
|-----------|------|
| **All prompts** | `lib/prompts/novel-promotion/` (47 files, EN + ZH) |
| **Story orchestrator** | `src/lib/novel-promotion/story-to-script/orchestrator.ts` |
| **Storyboard orchestrator** | `src/lib/novel-promotion/script-to-storyboard/orchestrator.ts` |
| **Worker handlers** | `src/lib/workers/handlers/` (46 handlers) |
| **FAL generator** | `src/lib/generators/fal.ts` |
| **ARK generator** | `src/lib/generators/ark.ts` |
| **Bailian TTS** | `src/lib/generators/audio/bailian.ts` |
| **Google video** | `src/lib/generators/video/google.ts` |
| **Lip-sync** | `src/lib/lipsync/` |
| **LLM runtime** | `src/lib/ai-runtime/` |
| **Model gateway** | `src/lib/model-gateway/` |
| **Prompt i18n** | `src/lib/prompt-i18n/` |
| **Prompt loader** | `lib/prompts/proxy.ts` |
| **Config service** | `src/lib/config-service.ts` |

## LLM Prompt Summary Table

| # | Stage | Prompt ID | Role | Output |
|---|-------|-----------|------|--------|
| 1 | 1A | `NP_AGENT_CHARACTER_PROFILE` | casting analyst | Character profiles (role, visuals, appearances) |
| 2 | 1B | `NP_SELECT_LOCATION` | location specialist | Locations + 3 wide-angle descriptions each |
| 3 | 1C | `NP_SELECT_PROP` | prop extractor | Key portable cross-scene props |
| 4 | 1D | `NP_AGENT_CLIP` | clip segmentation expert | Clips with exact boundary markers |
| 5 | 1E | `NP_SCREENPLAY_CONVERSION` | screenplay specialist | Structured scenes (heading/action/dialogue/voiceover) |
| 6 | **1F** | *(LLM reasoning)* | **hook director** | **Hook panels (H1–H3), strategy, time label — MANDATORY** |
| 7 | 2.1 | `NP_AGENT_STORYBOARD_PLAN` | planning director | Panel sequence with shots, camera, motion prompts |
| 8 | 2.2A | `NP_AGENT_CINEMATOGRAPHER` | cinematography planner | Composition, lighting, color, atmosphere |
| 9 | 2.2B | `NP_AGENT_ACTING_DIRECTION` | acting director | Facial expression, body language, gaze |
| 10 | 2.3 | `NP_AGENT_STORYBOARD_DETAIL` | detail refiner | Refined panels with motion-ready video prompts |
| 11 | 3A | `NP_VOICE_ANALYSIS` | voice-line analyzer | Speaker + emotion + panel matching |
| 12 | 4 | `NP_SINGLE_PANEL_IMAGE` | image artist | Image generation instruction |

## JSON Safety Convention

All prompts enforce: quotation marks in text (`""''`) must be converted to corner brackets `「」` inside JSON string values. This prevents broken JSON from dialogue quotes.
