# Project subagents

| Agent | Source | Date |
|---|---|---|
| `video-editor` | `davila7/claude-code-templates`, `cli-tool/components/agents/ffmpeg-clip-team/video-editor.md` (branch main) — same file `npx claude-code-templates@latest --agent ffmpeg-clip-team/video-editor` installs | 2026-12-17 |

Snapshot copied as-is. It uses the `ffmpeg` command through Bash: install ffmpeg on the machine
(or run it inside the harness Docker image) before asking it to edit video.
