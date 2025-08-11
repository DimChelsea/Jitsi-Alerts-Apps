"use client"

import React, { useEffect, useRef } from "react"

interface FrameSenderProps {
  meetingId: string
  participantId: string
  apiBase: string // WebSocket URL e.g. ws://localhost:5001
  fps: number
  width: number
  height: number
  onAnalysis?: (data: any) => void
}

export default function FrameSender({
  meetingId,
  participantId,
  apiBase,
  fps,
  width,
  height,
  onAnalysis,
}: FrameSenderProps) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const wsRef = useRef<WebSocket | null>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const frameInterval = 1000 / fps
  const ws = new WebSocket("ws://localhost:5001")


  useEffect(() => {
    // Set up webcam video stream
    async function startVideo() {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ video: true })
        if (videoRef.current) {
          videoRef.current.srcObject = stream
          videoRef.current.play()
        }
      } catch (err) {
        console.error("Error accessing webcam", err)
      }
    }
    startVideo()
  }, [])

  useEffect(() => {
    if (!apiBase) return

    const ws = new WebSocket(apiBase)
    wsRef.current = ws

    ws.onopen = () => {
      console.log("FrameSender WS connected")
    }

    ws.onmessage = (event) => {
      const data = JSON.parse(event.data)
      if (onAnalysis) onAnalysis(data)
    }

    ws.onerror = (event) => {
      console.error("WebSocket error event:", event)
    }

    return () => {
      ws.close()
      wsRef.current = null
    }
  }, [apiBase, onAnalysis])

  useEffect(() => {
    let intervalId: NodeJS.Timeout

    function sendFrame() {
      if (!videoRef.current || !canvasRef.current || !wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) {
        return
      }
      const ctx = canvasRef.current.getContext("2d")
      if (!ctx) return
      ctx.drawImage(videoRef.current, 0, 0, width, height)
      canvasRef.current.toBlob((blob) => {
        if (blob) {
          blob.arrayBuffer().then(buffer => {
            wsRef.current?.send(buffer)
          })
        }
      }, "image/jpeg", 0.5)
    }

    intervalId = setInterval(sendFrame, frameInterval)

    return () => clearInterval(intervalId)
  }, [fps, width, height])

  return (
    <>
      <video ref={videoRef} width={width} height={height} style={{ display: "none" }} />
      <canvas ref={canvasRef} width={width} height={height} style={{ display: "none" }} />
    </>
  )
}