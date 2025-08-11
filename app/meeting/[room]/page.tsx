"use client"

import { useSearchParams } from "next/navigation"
import dynamic from "next/dynamic"
import * as React from "react"
import { useEffect, useState } from "react"
import FrameSender from "@/components/FrameSender"

const JitsiRoom = dynamic(() => import("@/components/jitsi/jitsi-client"), { ssr: false })

export default function MeetingPage({ params }: { params: Promise<{ room: string }> }) {
  const unwrappedParams = React.use(params) // unwrap the Promise
  const q = useSearchParams()
  const name = q.get("name") || "Guest"
  const tracking = q.get("tracking") === "1"
  const isHost = q.get("host") === "1"
  const demoMode = q.get("demo") === "1"
  const [alerts, setAlerts] = useState<any[]>([])

  useEffect(() => {
    const ws = new WebSocket("ws://localhost:5001") // Your backend WS URL
    ws.onmessage = (event) => {
      const data = JSON.parse(event.data)
      setAlerts(prev => [...prev, data])
    }
    return () => ws.close()
  }, [])

  return (
    <>
      <JitsiRoom
        roomName={decodeURIComponent(unwrappedParams.room)}
        displayName={name}
        trackingEnabled={tracking}
        isHost={isHost}
        demoMode={demoMode}
        alerts={alerts}  // Pass alerts to JitsiRoom for UI updates
      />
      {tracking && (
        <FrameSender
          meetingId={decodeURIComponent(unwrappedParams.room)}
          participantId={name}
          apiBase={"ws://localhost:5001"}
          fps={3}
          width={320}
          height={240}
          onAnalysis={(data) => {
            console.log("Analysis result from FrameSender", data)
          }}
        />
      )}
    </>
  )
}
