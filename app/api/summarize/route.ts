import type { NextRequest } from "next/server"
import { generateText } from "ai"
import { openai } from "@ai-sdk/openai"

// Uses the AI SDK to summarize the transcript text. See AI SDK docs for generateText usage. [^2]

export const dynamic = "force-dynamic"

export async function POST(req: NextRequest) {
  const { transcript, roomName } = await req.json()

  // If no API key, return a deterministic mock summary
  if (!process.env.OPENAI_API_KEY) {
    const mock = `Meeting "${roomName}" Summary:
- Objective: Demo without API key.
- Key Topics: Introductions, goals, and next steps.
- Action Items: Share notes, schedule follow-up.
- Decisions: Proceed with prototype and tracking alerts.`
    return new Response(JSON.stringify({ summary: mock, mock: true }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    })
  }

  const { text } = await generateText({
    model: openai("gpt-4o"),
    system: "You are a meeting assistant. Produce concise, structured summaries with bullets and headings.",
    prompt: `Summarize the following meeting transcript in a concise, actionable format with bullets and short headings. Include action items and decisions.

Room: ${roomName}
Transcript:
${transcript || "(empty)"}
`,
  })

  return new Response(JSON.stringify({ summary: text }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  })
}
