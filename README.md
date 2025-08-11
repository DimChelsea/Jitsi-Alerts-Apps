# EngageTrack — Jitsi-Based Video Call App

- Dark UI by default with responsive layout.
- Built on lib-jitsi-meet for full control over tiles and overlays.
- Local, privacy-first participant tracking (fatigue, hand movement, distraction) with host alerts.
- Post-call AI summary modal with transcript, PDF export, and full transcript view.

Quick start:
1. Click Start as host or Join as participant from the home page.
2. If you have an OpenAI API key, add it in your project environment as OPENAI_API_KEY to enable real transcription and AI summary. Without it, mock data is used.

Notes:
- Summarization uses the AI SDK generateText with OpenAI models. [^2]
- The in-browser detection uses tab visibility, simple frame differencing, and FaceDetector API when available; you can plug in MediaPipe for higher fidelity.

Privacy:
- Tracking runs on the client and signals alerts via the conference data channel to the host only.
