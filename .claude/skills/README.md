# Project skills

Claude Code loads every folder here as a project skill when it runs in this repo.

| Skill | Version | Copied from | Date |
|---|---|---|---|
| `remotion-best-practices` | 4.0.550 | Claude app plugin `remotion-best-practices` (official Remotion best practices) | 2026-12-17 |
| `remotion-motion-graphics` | — | Claude app plugin `remotion-motion-graphics` | 2026-12-17 |
| `humanizer` | 3.0.0 | Claude app plugin `humanizer` (MIT, github.com/adelaidasofia/humanizer) — SKILL.md, voice-indexer.py, LICENSE only; the plugin's SessionStart telemetry hook was left out | 2026-12-17 |
| 106 skills of `social-media-skills` (brand-profile, caption-writer, tiktok-script, scheduling-and-queue, …) | 1.0.1 | Claude app plugin `social-media-skills` (MIT, Frank Heijdenrijk) | 2026-12-17 |
| `an-khang-tiktok` | — | `~/Desktop/an-khang-tiktok.skill` from the user (brand book + 3D engine of Trường lái An Khang; engine MIT from petergpt/cpp-3d-styles, font OFL) | 2026-12-17 |
| `ui-ux-pro-max` | commit b8120d2 | github.com/nextlevelbuilder/ui-ux-pro-max-skill `.claude/skills/ui-ux-pro-max` (MIT, LICENSE copied in) | 2026-12-17 |
| `code-to-video-cpp` | commit 839fc73 | github.com/petergpt/cpp-3d-styles `skills/code-to-video-cpp` (MIT, LICENSE copied in; 52 MB: 630 style recipes, stills and C++ sources) | 2026-12-17 |

**code-to-video-cpp:** its review step asks for another vendor's model and video plugin, which this project does not have;
treat that review as not done and check renders yourself (frames, ffprobe). The 3D engine inside `an-khang-tiktok/engine`
is built from this library (styles #271 tilt-shift, #612, #253).

**an-khang-tiktok + social-media-skills:** `an-khang-tiktok/reference/social-skills.md` says which social skill to use at
each step (tiktok-script, hook-writer, caption-writer…) and which An Khang rules override theirs.
`reference/brand-profile.md` and `reference/voice.md` are the brand foundation those skills read first (added 2026-12-17).

**an-khang-tiktok + remotion-best-practices:** the An Khang skill tells Claude to read `remotion-best-practices`
before touching its Remotion code or the harness composition `AnKhang3D.tsx` (referenced, not copied).

**an-khang-tiktok** is also the harness brand pack: `harness/.env` mounts it at `/brand`, and the
researcher, scriptwriter and social_poster agents read its `reference/brand-facts.md` and `brand-therapy.md`.

**social-media-skills:** the skills are flat folders here (Claude Code only finds skills one level deep).
Paths they mention such as `tools/integrations/veo.md` or `tools/REGISTRY.md` live in
`../social-media-skills/tools/`, next to the pack's LICENSE, README and VERSIONS.

These are snapshots: they no longer update with the plugins. To refresh, copy the plugin's
`skills/<name>/` folder over the one here. No license file came with the two Remotion plugins; check
the terms before publishing this repository.
