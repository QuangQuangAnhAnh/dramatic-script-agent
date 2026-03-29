# AI Prompt Templates

All prompts target 9:16 vertical format. Reference the production bible style guide
in every image prompt to maintain visual consistency.

---

## 5A — Nano Banana 2: Character Reference Image

**When:** Once per character, before any episode image generation.
**Model:** `fal-ai/nano-banana-2` (text-to-image endpoint)
**Purpose:** Create the canonical reference image locked to a seed.

### Prompt Format
```
[Age]-year-old [ethnicity] [gender], [hair description], [eye description],
[distinguishing features], [outfit from production bible],
reference sheet pose: facing camera at slight 3/4 angle, neutral expression showing
full face clearly, standing, simple neutral background,
[lighting from style guide], [art style from style guide], ultra-detailed,
sharp focus, character reference sheet
```

### Settings
```
Aspect ratio: 9:16
Resolution: 1K
Number of images: 1
Seed: [pick a number — record this in production-bible.md]
Output format: PNG
```

### After generation
- Save the image URL and seed to the character entry in `production-bible.md`
- This image becomes the required reference input for ALL future appearances of this character

---

## 5B — Nano Banana 2: Per-Shot Scene Image

**When:** For each storyboard shot.
**Model:** `fal-ai/nano-banana-2`
- Use **image editing endpoint** when character(s) appear (pass reference images)
- Use **text-to-image endpoint** for environment-only / no-character shots

### Prompt Format (with character)
```
[Character name], [action/pose from storyboard], [facial expression — be specific],
[outfit — reference production bible exactly],
[location description from ENV entry], [time of day / lighting],
[camera angle from storyboard], [mood descriptor],
[art style from style guide], [color palette hints],
cinematic composition, 9:16 vertical frame
```

### Settings
```
Aspect ratio: 9:16
Resolution: 1K
Image inputs: [character reference image URL(s)] — include refs for EVERY character in shot
Seed: [record per shot if you want reproducibility]
Output format: JPEG (for faster Veo 3.1 upload) or PNG
```

### Key tips
- Pass ALL character reference images appearing in the shot (Nano Banana 2 supports up to 5 consistent characters)
- For recurring environments, also pass a previous shot of that location as a reference to lock the look
- Describe emotion with physical specifics: "jaw tight, eyes glassy, lips slightly parted" beats "sad"
- Include "9:16 vertical frame" in every shot prompt — it affects composition
- Image resolution for Veo 3.1 input should be 720p or higher — use `Resolution: 1K` minimum

---

## 5C — Veo 3.1: Image-to-Video

**When:** After each Nano Banana shot image is approved.
**Model:** `fal-ai/veo3/image-to-video`

### Prompt Format
```
[Primary motion description], [camera movement],
[secondary atmospheric motion — wind, light flicker, breath, rain, etc.],
[emotional intensity], cinematic, [drama genre tone]
```

### Settings
```
Input image: [Nano Banana shot image URL — must be 720p+]
Aspect ratio: 9:16
Duration: [4s / 6s / 8s — match to storyboard timestamp range]
Resolution: 1080p
Generate audio: false (recommended — use Minimax for voice, Suno for music instead)
Negative prompt: blurry, low quality, jump cut, unnatural motion
```

### Duration guidance for 30-second episodes
| Shots | Recommended durations | Total |
|-------|----------------------|-------|
| 3 shots | 8s + 8s + 8s | 24s (pad with music/fade) |
| 4 shots | 6s + 8s + 8s + 6s | 28s |
| 5 shots | 4s + 6s + 6s + 8s + 6s | 30s |

### Motion prompt tips
- Less is more — subtle motions work better than dramatic sweeping moves
- **Close-up / dialogue shot**: "subtle facial micro-expressions, lips moving slightly, eyes alive, slow gentle push in, soft focus depth"
- **Establishing shot**: "slow cinematic pan, atmospheric depth, natural environmental movement, golden hour light shift"
- **Tension shot**: "slight handheld camera sway, charged stillness, breath visible, shadows deepen"
- **Revelation / twist shot**: "sharp rack focus, camera slowly pulls back to reveal, controlled shock energy"
- Keep prompts under 150 characters for best adherence
- Veo 3.1 has built-in audio generation but disable it (`generate_audio: false`) — you'll add Minimax voice and Suno music separately for cleaner control

---

## 5D — Minimax Speech-02 HD: Voice Synthesis

**When:** After episode script is finalized.
**Model:** `fal-ai/minimax/speech-02-hd`

### Format (one block per dialogue line or narration segment)
```
## [Character Name] — Line [N]
Voice ID: [Minimax voice ID from production bible]
Language: [language code, e.g. vi, en, zh, es, ko, ja]

Text:
"[exact dialogue/narration — use <#1.5#> for dramatic pauses in seconds]"

Settings:
- Emotion: [happy / sad / angry / fearful / disgusted / surprised / neutral]
- Speed: [0.7 for slow dramatic / 1.0 normal / 1.3 for fast urgent]
- Pitch: [0 default / +2 for younger voice feel / -3 for gravelly]
- Volume: 1
```

### Pause marker examples
```
"I trusted you.<#1.2#> How could you do this to me."
"She's gone.<#2.0#> She's actually gone."
"Wait—<#0.5#>what did you just say?"
```

### Emotion matching guide
| Scene type | Emotion tag | Speed | Notes |
|------------|-------------|-------|-------|
| Betrayal reveal | angry or fearful | 0.9 | Let the anger build slowly |
| Tender moment | neutral or happy | 0.85 | Warmth without sentimentality |
| Shock/twist | surprised | 1.0 | Let the pause do the work |
| Dark moment | sad | 0.75 | Barely holding together |
| Confrontation | angry | 1.1 | Controlled, not screaming |
| Narration | neutral | 0.9 | Steady, cinematic tone |

### Tips for multilingual series
- Assign a dedicated voice ID per character per language in production-bible.md
- For Vietnamese: use voice IDs with native Vietnamese pronunciation; don't use EN voices with VI text
- For mixed-language scripts: one API call per language segment

---

## 5E — Suno: Music & SFX

**When:** One music prompt per episode (optionally separate SFX prompt).

### Episode Music Format
```
Genre: [cinematic dramatic / tense orchestral / melancholic piano / dark electronic /
        emotional strings / suspenseful ambient — choose to match episode beat]
Mood: [2–3 descriptors matching the emotional arc of this specific episode]
Tempo: [slow 55–70 BPM / medium 85–100 BPM / tense variable]
Key instruments: [e.g. "solo piano, distant strings, subtle heartbeat percussion"]
Duration: 30 seconds
Structure: [e.g. "builds from silence, peaks at 22s to match the cliffhanger, fades"]
Avoid: [e.g. "no upbeat rhythm, no vocals, no major key resolutions, no brass fanfare"]
```

### Episode-type music guide
| Episode beat | Suggested style |
|-------------|----------------|
| Ep 1 (hook) | Intriguing, mysterious — builds curiosity |
| Ep 2–3 (rising) | Tension mounting — subtle unease |
| Ep 4–5 (twist) | Dissonant strings, sudden silence moments |
| Ep 6 (midpoint) | Emotional peak — full orchestral swell |
| Ep 7–8 (dark) | Sparse, desolate — piano in minor key |
| Ep 9 (climax) | Intense, driving, unstoppable energy |
| Ep 10 (resolution) | Bittersweet — resolution but lingering emotion |

---

## 5F — FFmpeg: Merge Sequence

**When:** All video clips, voice, and music are ready for an episode.

### File Checklist (complete before running)
```
Video clips (from Veo 3.1):
  - shot01.mp4  ([X]s, 1080x1920)
  - shot02.mp4  ([X]s, 1080x1920)
  - shot03.mp4  ([X]s, 1080x1920)
  [+ more if applicable]

Audio:
  - voice_ep[NN].mp3    (from Minimax)
  - music_ep[NN].mp3    (from Suno)

Output: ep[NN]_[series-slug]_final.mp4
```

### FFmpeg Command Template
```bash
ffmpeg \
  -i shot01.mp4 -i shot02.mp4 -i shot03.mp4 \
  -i voice_ep01.mp3 \
  -i music_ep01.mp3 \
  -filter_complex "
    [0:v][1:v][2:v]concat=n=3:v=1:a=0[video];
    [3:a]volume=1.0[voice];
    [4:a]volume=0.20[music];
    [voice][music]amix=inputs=2:duration=first[audio]
  " \
  -map "[video]" -map "[audio]" \
  -c:v libx264 -c:a aac \
  -vf "scale=1080:1920,setsar=1" \
  -r 30 -shortest \
  ep01_series-name_final.mp4
```

### Adjustments
- **Music volume**: `0.20` keeps it clearly under dialogue; raise to `0.35` for instrumental/narration-only sections
- **Resolution**: `scale=1080:1920` = 1080p 9:16 — adjust if Veo outputs at a different size
- **4+ shots**: add `-i shot04.mp4` and change `concat=n=4` accordingly
- **Captions**: add `-vf "scale=1080:1920,subtitles=ep01_subs.srt"` to burn in subtitles
- **Crossfade between shots**: add `xfade=transition=fade:duration=0.3` in concat filter for smooth transitions
- Pass this command to your FFmpeg API endpoint as a shell command string
