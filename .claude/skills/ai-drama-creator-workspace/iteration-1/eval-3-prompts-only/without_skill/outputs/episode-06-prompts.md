# Episode 6 AI Production Prompts

---

## EPISODE 06 — MIDPOINT REVEAL: "THE WEIGHT OF YEARS"

**Scene:** Lin discovers David has manipulated her family for years. Rooftop confrontation at night.
**Style:** Cinematic dark, deep red and black palette, dramatic lighting.
**Characters:**
- **Lin** — 26-year-old Chinese woman, sleek black hair, sharp eyes, red qipao
- **David** — 35-year-old man, grey suit, cold expression

---

## 1. IMAGE PROMPTS — Nano Banana (fal-ai/nano-banana-2)

### Shot 1 — Opening Wide Rooftop Shot

```
Model: fal-ai/nano-banana-2

Prompt:
"Cinematic wide-angle shot of a rain-soaked rooftop at night in a modern Asian city.
A young Chinese woman in a red qipao stands at the far left edge of the frame, her
sleek black hair catching the rain. A man in a grey suit stands at center-right,
facing her with a cold, composed expression. The city skyline glows with deep red
neon reflections on the wet concrete. Dramatic chiaroscuro lighting, high contrast
deep red and black color palette, volumetric rain, cinematic 2.39:1 anamorphic
aspect ratio. Epic drama mood. Highly detailed, photorealistic, 8K."

Negative prompt:
"cartoon, anime, bright colors, daytime, cheerful, low contrast, blurry,
watermark, text overlay, distorted faces"

Aspect ratio: 16:9
Steps: 40
Guidance scale: 7.5
Seed: 1061
```

### Shot 2 — Close-Up of Lin's Face Realizing the Truth

```
Model: fal-ai/nano-banana-2

Prompt:
"Extreme close-up portrait of a 26-year-old Chinese woman with sleek black hair and
sharp, expressive dark eyes. She wears a red qipao with intricate embroidery visible
at the collar. Her expression is a devastating mix of shock, betrayal, and contained
fury — jaw tight, eyes glistening with restrained tears, rain droplets running down
her face. The lighting is harsh side-lit from the left, casting deep shadows.
Background is blurred city neon in deep red and black bokeh. Cinematic color grade,
ultra-realistic skin texture, dramatic emotional portrait, 8K."

Negative prompt:
"cartoon, anime, cheerful expression, bright background, overexposed, soft lighting,
distorted features, text, watermark"

Aspect ratio: 3:4
Steps: 45
Guidance scale: 8.0
Seed: 2049
```

### Shot 3 — Lin Walking Away, David in Rain

```
Model: fal-ai/nano-banana-2

Prompt:
"Cinematic medium-wide shot from behind. A young Chinese woman in a red qipao walks
away across a rain-soaked rooftop toward the far edge, her silhouette sharp against
the dark neon-lit city skyline. A man in a grey suit stands motionless in the center
of the frame behind her, rain soaking through his clothes, head slightly bowed.
Puddles reflect deep red neon light. Heavy rain, volumetric atmosphere, long lens
compression, cinematic dark mood, 2.39:1 letterbox, photorealistic, 8K."

Aspect ratio: 16:9
Steps: 40
Guidance scale: 7.5
Seed: 3072
```

---

## 2. VIDEO PROMPTS — Veo 3.1 (fal-ai/veo3/image-to-video)

### Shot 1 Video — Wide Rooftop, Establishing

```
Model: fal-ai/veo3/image-to-video
Input image: [output from Nano Banana Shot 1]

Prompt:
"Slow cinematic push-in from a wide establishing angle toward the two figures on
the rain-soaked rooftop. Camera begins high and slightly tilted, gradually leveling
as it drifts forward. Rain falls steadily. Lin's red qipao ripples slightly in the
wind. David stands completely still. Neon city lights shimmer in the wet concrete."

Duration: 6 seconds
Aspect ratio: 16:9
Seed: 4010
```

### Shot 2 Video — Lin's Face, Revelation Moment

```
Model: fal-ai/veo3/image-to-video
Input image: [output from Nano Banana Shot 2]

Prompt:
"Subtle animated close-up. Lin's expression shifts from disbelief to understanding
to barely contained anguish over 4 seconds. Her eyes glisten. A single rain droplet
traces slowly down her left cheek. Her jaw tightens. Minimal camera movement."

Duration: 5 seconds
Aspect ratio: 3:4
Seed: 5023
```

### Shot 3 Video — Lin Walks Away

```
Model: fal-ai/veo3/image-to-video
Input image: [output from Nano Banana Shot 3]

Prompt:
"Lin walks steadily away from camera across the wet rooftop. David remains in the
rain, growing smaller as Lin recedes. Camera is locked off, static. Rain intensifies
slightly in the final 2 seconds."

Duration: 8 seconds
Aspect ratio: 16:9
Seed: 6034
```

---

## 3. VOICE PROMPTS — Minimax Speech 02 HD (fal-ai/minimax/speech-02-hd)

### Lin — Line 1

```
Text: "All of it. Every decision. Every loss. It was you."
Voice: Chinese female, late 20s, controlled but cracking
Emotion: Barely restrained devastation
Speed: 0.82
Language: English
```

### Lin — Line 2

```
Text: "I don't hate you, David. That would mean you still matter."
Voice: Chinese female, late 20s, ice-cold delivery
Emotion: Controlled contempt, finality
Speed: 0.78
Language: English
```

### David — Line 1

```
Text: "Everything I did, I did to protect what was necessary."
Voice: Male, mid-30s, baritone, authoritative
Emotion: Cold rationalization
Speed: 0.85
Language: English
```

### David — Line 2

```
Text: "Lin."
Voice: Male, mid-30s, single word, vulnerability
Speed: 0.70
Language: English
```

---

## 4. MUSIC PROMPT — Suno

```
Style tags: cinematic orchestral, dark drama, Chinese instrument fusion,
slow build tension, emotional confrontation, rainy atmosphere, no lyrics

Prompt: "Slow, haunting orchestral piece. Begins with a sparse erhu melody —
mournful and restrained. Low cello drones underneath. Rain ambience woven in.
Strings swell with dissonance at midpoint. Final third strips back to erhu alone.
D minor. 52 BPM. 2:30 duration."
```

---

## 5. FFMPEG MERGE COMMAND

```bash
ffmpeg \
  -i shot01_rooftop_wide.mp4 \
  -i shot02_lin_closeup.mp4 \
  -i shot03_lin_walkaway.mp4 \
  -i vo_lin_line1.wav \
  -i vo_lin_line2.wav \
  -i vo_david_line1.wav \
  -i vo_david_line2.wav \
  -i ep06_score.mp3 \
  -filter_complex "
    [0:v]scale=1920:1080,setsar=1,fade=t=in:st=0:d=1[v0];
    [1:v]scale=1920:1080,setsar=1[v1];
    [2:v]scale=1920:1080,setsar=1,fade=t=out:st=6:d=2[v2];
    [v0][v1][v2]concat=n=3:v=1:a=0[vout];
    [3:a]adelay=1000|1000[vo1];
    [5:a]adelay=3500|3500[vo2];
    [4:a]adelay=14000|14000[vo3];
    [6:a]adelay=17500|17500[vo4];
    [vo1][vo2][vo3][vo4][7:a]amix=inputs=5:duration=longest:weights=1 1 1 1 0.35[aout]
  " \
  -map "[vout]" -map "[aout]" \
  -c:v libx264 -c:a aac -b:a 320k \
  -pix_fmt yuv420p \
  -t 00:00:19 \
  episode_06_midpoint_reveal.mp4
```
