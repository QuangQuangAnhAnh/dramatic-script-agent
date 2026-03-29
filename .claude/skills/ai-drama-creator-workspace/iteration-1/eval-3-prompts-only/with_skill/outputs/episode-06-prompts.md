# Episode 06 Prompts — Midpoint Reveal
**Series:** [AI Drama Series]
**Episode:** 06 — "The Weight of Years"
**Style:** Cinematic dark, deep red and black palette, dramatic lighting
**Format:** 9:16 vertical, 1080p
**Shot plan:** 3 shots × 8s each = 24s (+ 6s music fade out = ~30s)
**Location:** Rooftop at night, rain

---

## SHOT PLAN SUMMARY

| Shot | Type | Duration | Description |
|------|------|----------|-------------|
| 01 | Wide establishing | 8s | Rooftop at night — Lin and David face each other in rain |
| 02 | Extreme close-up | 8s | Lin's face — the moment of realization |
| 03 | Wide trailing | 8s | Lin walks away, David left standing alone in rain |

---

# 5A — NANO BANANA 2: CHARACTER REFERENCE IMAGES

> Generate these once and save the image URL + seed to production-bible.md.
> These reference images are passed as inputs to ALL subsequent scene images.

---

## 5A-1 — Lin (Character Reference)

**Model:** `fal-ai/nano-banana-2` (text-to-image endpoint)

**Prompt:**
```
26-year-old Chinese woman, sleek straight black hair falling to collarbone,
sharp almond-shaped dark eyes, defined cheekbones, composed and intelligent expression,
wearing a deep red qipao with traditional gold trim, form-fitting,
reference sheet pose: facing camera at slight 3/4 angle, neutral expression showing
full face clearly, standing, simple dark neutral background,
low-key dramatic side lighting with deep red accent, cinematic dark atmosphere,
ultra-detailed, sharp focus, character reference sheet
```

**Settings:**
```
Aspect ratio: 9:16
Resolution: 1K
Number of images: 1
Seed: 740612   ← record in production-bible.md
Output format: PNG
```

**After generation:** Save URL as `[LIN_REF_URL]` in production-bible.md. Use in every shot containing Lin.

---

## 5A-2 — David (Character Reference)

**Model:** `fal-ai/nano-banana-2` (text-to-image endpoint)

**Prompt:**
```
35-year-old man, dark hair neatly combed back, cold steel-grey eyes, sharp jawline,
thin lips held in a controlled emotionless line, slight weathering around the eyes,
wearing a charcoal grey suit, white shirt, no tie, collar slightly open — signs of a long night,
reference sheet pose: facing camera at slight 3/4 angle, neutral expression showing
full face clearly, standing, simple dark neutral background,
low-key dramatic top lighting casting shadow under brow, cinematic dark atmosphere,
ultra-detailed, sharp focus, character reference sheet
```

**Settings:**
```
Aspect ratio: 9:16
Resolution: 1K
Number of images: 1
Seed: 293847   ← record in production-bible.md
Output format: PNG
```

**After generation:** Save URL as `[DAVID_REF_URL]` in production-bible.md. Use in every shot containing David.

---

# 5B — NANO BANANA 2: PER-SHOT SCENE IMAGES

> Use image editing endpoint for all shots (characters present).
> Pass [LIN_REF_URL] and/or [DAVID_REF_URL] as image inputs.

---

## 5B — Shot 01: Opening Wide Rooftop

**Model:** `fal-ai/nano-banana-2` (image editing endpoint)

**Prompt:**
```
Lin and David standing apart on a rain-slicked rooftop at night, facing each other
across a gap of several meters, tension filling the air between them,
Lin in red qipao soaked at shoulders, arms at sides, rigid posture — controlled fury,
David in grey suit, hands at sides, face unreadable and cold,
rooftop environment: concrete ledge with city lights glowing deep red and amber far below,
low fog, heavy rain falling vertically catching the red neon glow from surrounding buildings,
wide establishing shot, low camera angle slightly below eye level,
deep red and black color palette, dramatic high-contrast lighting from below and behind,
moody dread and inevitability, cinematic dark atmosphere, 9:16 vertical frame
```

**Settings:**
```
Aspect ratio: 9:16
Resolution: 1K
Image inputs: [LIN_REF_URL], [DAVID_REF_URL]
Seed: 881423
Output format: JPEG
```

**Save output URL as:** `[SHOT01_IMG_URL]`

---

## 5B — Shot 02: Lin Close-Up — Realization

**Model:** `fal-ai/nano-banana-2` (image editing endpoint)

**Prompt:**
```
Lin, extreme close-up on face, the precise moment of horrified realization,
eyes wide and glassy — pupils slightly dilated, jaw tight and slightly dropped,
lips parted as if the breath has left her body, brows drawn in — not yet tears, pure shock,
raindrops on her forehead and cheeks, a strand of wet black hair across her temple,
red qipao collar at frame bottom, background soft bokeh of dark rooftop and red neon,
extreme close-up shot, shallow depth of field, camera at eye level,
deep red and black palette, single dramatic light source from below left casting sharp shadows,
emotional devastation, cinematic dark atmosphere, 9:16 vertical frame
```

**Settings:**
```
Aspect ratio: 9:16
Resolution: 1K
Image inputs: [LIN_REF_URL]
Seed: 556901
Output format: JPEG
```

**Save output URL as:** `[SHOT02_IMG_URL]`

---

## 5B — Shot 03: Lin Walks Away — David Alone in Rain

**Model:** `fal-ai/nano-banana-2` (image editing endpoint)

**Prompt:**
```
Lin walking away from David toward the rooftop exit door, back to camera,
red qipao visible against dark concrete, posture straight and decisive — not broken, resolved,
David standing alone behind her, grey suit darkened by rain, one hand slightly raised
then falling to his side — a man who has lost something he cannot name,
rooftop environment at night, heavy rain, city red-amber glow from far below,
wide shot, camera slightly elevated looking down at both figures,
Lin in foreground moving away, David receding in background,
deep red and black palette, rain catching neon light, shadow and distance,
emotional finality, cinematic dark atmosphere, 9:16 vertical frame
```

**Settings:**
```
Aspect ratio: 9:16
Resolution: 1K
Image inputs: [LIN_REF_URL], [DAVID_REF_URL]
Seed: 334782
Output format: JPEG
```

**Save output URL as:** `[SHOT03_IMG_URL]`

---

# 5C — VEO 3.1: IMAGE-TO-VIDEO

**Model:** `fal-ai/veo3/image-to-video`

---

## 5C — Shot 01 Video

**Input image:** `[SHOT01_IMG_URL]` (must be 720p+)

**Prompt:**
```
Slow cinematic push forward, rain falling heavily catching red neon light,
both figures perfectly still as tension builds, distant city lights shimmer below,
fog curling across rooftop, charged stillness before the storm breaks
```

**Settings:**
```
Aspect ratio: 9:16
Duration: 8s
Resolution: 1080p
Generate audio: false
Negative prompt: blurry, low quality, jump cut, unnatural motion, shaky cam
```

**Save output as:** `shot01.mp4`

---

## 5C — Shot 02 Video

**Input image:** `[SHOT02_IMG_URL]` (must be 720p+)

**Prompt:**
```
Subtle facial micro-expressions shifting — shock deepening to understanding to grief,
eyes glassing over, lips trembling almost imperceptibly, rain on skin,
slow gentle push in toward her eyes, soft focus depth, charged silence
```

**Settings:**
```
Aspect ratio: 9:16
Duration: 8s
Resolution: 1080p
Generate audio: false
Negative prompt: blurry, low quality, jump cut, unnatural motion, over-emoting
```

**Save output as:** `shot02.mp4`

---

## 5C — Shot 03 Video

**Input image:** `[SHOT03_IMG_URL]` (must be 720p+)

**Prompt:**
```
Lin walks steadily away, red qipao shifting with each step, David's hand rises slightly
then drops — a defeated gesture, camera holds wide as distance grows between them,
rain intensifies, red neon reflects in rooftop puddles, David does not follow
```

**Settings:**
```
Aspect ratio: 9:16
Duration: 8s
Resolution: 1080p
Generate audio: false
Negative prompt: blurry, low quality, jump cut, unnatural motion, stumbling
```

**Save output as:** `shot03.mp4`

---

# 5D — MINIMAX SPEECH-02 HD: VOICE SYNTHESIS

**Model:** `fal-ai/minimax/speech-02-hd`

---

## Lin — Line 1 (Confrontation)

```
Voice ID: [LIN_VOICE_ID from production-bible.md]
Language: en

Text:
"You used my family.<#1.0#> All of it — the debt, the move, my father's business —
<#0.8#> that was you.<#1.5#> Every single year."

Settings:
- Emotion: angry
- Speed: 0.9
- Pitch: 0
- Volume: 1
```

**Notes:** Controlled pace lets the accusation land one beat at a time. The 1.5s pause after "that was you" overlays Shot 02 (close-up realization).

---

## David — Line 1 (Confession)

```
Voice ID: [DAVID_VOICE_ID from production-bible.md]
Language: en

Text:
"I needed your loyalty.<#1.2#> I made sure you had nowhere else to go."

Settings:
- Emotion: neutral
- Speed: 0.85
- Pitch: -2
- Volume: 1
```

**Notes:** Emotionless delivery is more chilling than remorse. Cold and factual.

---

## Lin — Line 2 (Exit — Shot 03)

```
Voice ID: [LIN_VOICE_ID from production-bible.md]
Language: en

Text:
"Then we're done.<#2.0#>"

Settings:
- Emotion: sad
- Speed: 0.75
- Pitch: 0
- Volume: 1
```

**Notes:** Three words. The 2.0s trailing silence carries Shot 03 as she walks away.

**Export all three lines mixed in order:** David Line 1 → Lin Line 1 → Lin Line 2
**Export as:** `voice_ep06.mp3`

---

# 5E — SUNO: MUSIC

**Duration:** 30 seconds

```
Genre: cinematic dramatic orchestral
Mood: devastating, inevitable, quietly shattered
Tempo: slow, 58 BPM, 4/4
Key instruments: solo cello carrying main theme, sparse piano on off-beats,
                 low sustained strings underneath, distant rain texture in mix,
                 single muted heartbeat percussion pulse every 4 bars
Duration: 30 seconds
Structure: opens in near-silence with solo cello, strings enter at 10s,
           piano swells at 18s building toward emotional peak at 22s
           matching Lin's walk away, fades to near-silence by 28s,
           last two seconds silent rain texture only
Avoid: no upbeat rhythm, no major key resolution, no brass fanfare,
       no vocals, no percussion fills, no hopeful cadence at end
```

**Export as:** `music_ep06.mp3`

---

# 5F — FFMPEG: MERGE COMMAND

## File Checklist

```
Video clips (from Veo 3.1):
  - shot01.mp4   (8s, 1080x1920)
  - shot02.mp4   (8s, 1080x1920)
  - shot03.mp4   (8s, 1080x1920)

Audio:
  - voice_ep06.mp3   (from Minimax — all lines mixed in order)
  - music_ep06.mp3   (from Suno — 30s)

Output: ep06_[series-slug]_final.mp4
```

## FFmpeg Command

```bash
ffmpeg \
  -i shot01.mp4 -i shot02.mp4 -i shot03.mp4 \
  -i voice_ep06.mp3 \
  -i music_ep06.mp3 \
  -filter_complex "
    [0:v][1:v][2:v]concat=n=3:v=1:a=0[video];
    [3:a]volume=1.0[voice];
    [4:a]volume=0.22[music];
    [voice][music]amix=inputs=2:duration=first[audio]
  " \
  -map "[video]" -map "[audio]" \
  -c:v libx264 -c:a aac \
  -vf "scale=1080:1920,setsar=1" \
  -r 30 -shortest \
  ep06_series-slug_final.mp4
```

## Adjustments for this episode
- Music at `0.22` (above default 0.20) — Shot 03 has no dialogue; music carries emotional weight alone
- Total video: 24s; Suno track 30s — `-shortest` trims to 24s
- Optional crossfade between shots:
  ```
  [0:v][1:v]xfade=transition=fade:duration=0.3:offset=7.7[v01];
  [v01][2:v]xfade=transition=fade:duration=0.3:offset=15.4[video];
  ```

---

## Production Checklist — Episode 06

- [ ] 5A-1 Lin reference image generated — seed and URL saved to production-bible.md
- [ ] 5A-2 David reference image generated — seed and URL saved to production-bible.md
- [ ] 5B Shot 01 scene image approved
- [ ] 5B Shot 02 scene image approved
- [ ] 5B Shot 03 scene image approved
- [ ] 5C Shot 01 video (shot01.mp4) approved
- [ ] 5C Shot 02 video (shot02.mp4) approved
- [ ] 5C Shot 03 video (shot03.mp4) approved
- [ ] 5D voice_ep06.mp3 generated and timed
- [ ] 5E music_ep06.mp3 generated
- [ ] 5F FFmpeg merge executed — ep06_series-slug_final.mp4 reviewed
- [ ] Continuity check: cliffhanger from Ep 05 addressed, Ep 07 setup confirmed
