# Skill Benchmark: ai-drama-creator

**Model**: claude-sonnet-4-5
**Date**: 2026-03-26T08:53:30Z
**Evals**: 3 evals, 1 run each per configuration

## Summary

| Metric | With Skill | Without Skill | Delta |
|--------|------------|---------------|-------|
| Pass Rate | 100% ± 0% | 41.3% ± 5.9% | **+58.7%** |
| Time | n/a | n/a | n/a |
| Tokens | n/a | n/a | n/a |

## Per-Eval Results

| Eval | With Skill | Without Skill | Key Failures (without) |
|------|------------|---------------|------------------------|
| 1 — Full Pipeline | 8/8 (100%) | 4/8 (50%) | No voice profiles, no ENV_ codes, no style lock, no seeds |
| 2 — Scripts + Storyboard | 8/8 (100%) | 3/8 (37.5%) | 8 shots instead of 3-5, no continuity bridge, no 9:16, no translation |
| 3 — AI Prompts | 11/11 (100%) | 4/11 (36.4%) | Wrong aspect ratios, invalid Veo durations, no pause markers, landscape FFmpeg |

## Notes

- Skill achieves perfect 100% pass rate across all 27 expectations
- Without skill: format-critical rules (aspect ratio, shot limits, API-specific fields) fail consistently
- Biggest gap in Eval 3: model guesses 16:9/3:4 instead of 9:16, uses 5s duration (invalid for Veo), omits `<#x.x#>` pause markers
