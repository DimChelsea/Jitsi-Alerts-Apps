import type { NextRequest } from "next/server"

// Minimal server route to accept audio and (optionally) call Whisper API for ASR.
// If no OPENAI_API_KEY is configured, it returns a mocked transcript.

export const dynamic = "force-dynamic"

export async function POST(req: NextRequest) {
  const form = await req.formData()
  const file = form.get("audio") as File | null

  // If no audio, return empty
  if (!file) {
    return new Response(JSON.stringify({ text: "" }), { status: 200, headers: { "Content-Type": "application/json" } })
  }

  const apiKey = process.env.OPENAI_API_KEY
  if (!apiKey) {
    // Fallback mock for local testing
    const mock =
      "This is a mock transcript generated without API keys. Discussed agenda items, action points, and decisions."
    return new Response(JSON.stringify({ text: mock, mock: true }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    })
  }

  // Forward to OpenAI Whisper (audio/transcriptions)
  const upstreamForm = new FormData()
  upstreamForm.append("file", file, file.name)
  upstreamForm.append("model", "whisper-1")
  upstreamForm.append("response_format", "text")

  const res = await fetch("https://api.openai.com/v1/audio/transcriptions", {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}` },
    body: upstreamForm,
  })

  if (!res.ok) {
    const errorText = await res.text()
    return new Response(JSON.stringify({ error: "Transcription failed", detail: errorText }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    })
  }

  const text = await res.text()
  return new Response(JSON.stringify({ text }), { status: 200, headers: { "Content-Type": "application/json" } })
}
