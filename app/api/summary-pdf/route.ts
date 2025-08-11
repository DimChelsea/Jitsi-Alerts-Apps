import type { NextRequest } from "next/server"
import PDFDocument from "pdfkit"
import type { Readable } from "stream"

// Generate a PDF with branding header, metadata, AI summary, then full transcript.
export const dynamic = "force-dynamic"

export async function POST(req: NextRequest) {
  const { summary, transcript, meta } = await req.json()

  const doc = new PDFDocument({ size: "A4", margin: 48 })
  const stream = doc as unknown as Readable

  const chunks: Buffer[] = []
  // @ts-ignore node types
  stream.on("data", (chunk: Buffer) => chunks.push(chunk))
  const done = new Promise<Buffer>((resolve) => {
    // @ts-ignore node types
    stream.on("end", () => resolve(Buffer.concat(chunks)))
  })

  // Branding Header
  doc.rect(0, 0, doc.page.width, 60).fill("#111827")
  doc.fill("#FFFFFF").fontSize(18).text("EngageTrack — Meeting Summary", 48, 20)
  doc.moveDown()

  doc.fill("#111111")

  // Metadata
  doc
    .moveDown()
    .fontSize(12)
    .fillColor("#111111")
    .text(`Meeting: ${meta?.roomName || ""}`)
  doc.text(`Date: ${meta?.date || ""}`)
  doc.text(`Duration: ${meta?.durationMin || 0} min`)
  doc.text(`Participants: ${(meta?.participants || []).join(", ")}`)
  doc.moveDown()

  // Summary
  doc.fontSize(14).fillColor("#111111").text("AI Summary", { underline: true })
  doc.moveDown(0.5)
  doc
    .fontSize(11)
    .fillColor("#333333")
    .text(summary || "N/A", { align: "left" })
  doc.moveDown()

  // Transcript
  doc.fontSize(14).fillColor("#111111").text("Transcript", { underline: true })
  doc.moveDown(0.5)
  doc
    .fontSize(10)
    .fillColor("#444444")
    .text(transcript || "N/A", { align: "left" })

  doc.end()

  await done

  return new Response(Buffer.concat(chunks), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": 'attachment; filename="meeting-summary.pdf"',
    },
  })
}
