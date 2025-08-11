"use client"

import type React from "react"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { Button } from "@/components/ui/button"
import { TooltipProvider } from "@/components/ui/tooltip"
import {
  Bell,
  Circle,
  Clock3,
  EyeOff,
  Hand,
  LayoutGrid,
  Loader2,
  MessageSquareText,
  Mic,
  MicOff,
  MonitorUp,
  MoreHorizontal,
  Moon,
  PhoneOff,
  Shield,
  UserPlus,
  Users,
  Video,
  VideoOff,
} from "lucide-react"
import clsx from "clsx"
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { Input } from "@/components/ui/input"
import { useIsMobile } from "@/hooks/use-mobile"

type AlertType = "fatigue" | "hand" | "distraction"

type ParticipantAlert = {
  id: string
  type: AlertType
  ts: number
  reason: string
}

type Participant = {
  id: string
  name: string
  alerts: ParticipantAlert[]
}

declare global {
  interface Window {
    JitsiMeetExternalAPI: any
  }
}

async function loadScriptOnce(src: string) {
  if (document.querySelector(`script[src="${src}"]`)) return
  await new Promise<void>((resolve, reject) => {
    const s = document.createElement("script")
    s.src = src
    s.async = true
    s.crossOrigin = "anonymous"
    s.onload = () => resolve()
    s.onerror = () => reject(new Error(`Failed to load ${src}`))
    document.head.appendChild(s)
  })
}

const ALERT_COLORS: Record<AlertType, string> = {
  fatigue: "bg-sky-500",
  hand: "bg-emerald-500",
  distraction: "bg-orange-500",
}
const ALERT_LABEL: Record<AlertType, string> = {
  fatigue: "Fatigue",
  hand: "Hand movement",
  distraction: "Distraction",
}
const formatTime = (ms: number) =>
  new Date(ms).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" })

export default function JitsiClient(props: {
  roomName?: string
  displayName?: string
  trackingEnabled?: boolean
  isHost?: boolean
  demoMode?: boolean
}) {
  const {
    roomName = "EngageTrackTest",
    displayName = "Guest",
    trackingEnabled = true,
    isHost = false,
    demoMode = false,
  } = props

  if (demoMode) return <DemoTemplate roomName={roomName} isHost={isHost} />

  return (
    <IFrameMeeting roomName={roomName} displayName={displayName} trackingEnabled={trackingEnabled} isHost={isHost} />
  )
}

/* ------------------------------ DEMO: Jitsi-like layout ------------------------------ */

function DemoTemplate({ roomName, isHost }: { roomName: string; isHost: boolean }) {
  // Demo participants
  const [participants, setParticipants] = useState<Record<string, Participant>>(() => {
    const names = ["Joseph", "Mercy", "Jafar Musa", "Huu", "You"]
    const obj: Record<string, Participant> = {}
    names.forEach((n, i) => {
      const id = `p${i + 1}`
      obj[id] = { id, name: n, alerts: [] }
    })
    return obj
  })
  const [activeId, setActiveId] = useState("p1")
  const active = participants[activeId] || Object.values(participants)[0]

  // Toolbar states (demo)
  const [muted, setMuted] = useState(false)
  const [cameraOn, setCameraOn] = useState(true)

  // Header timer like Jitsi
  const [elapsed, setElapsed] = useState(0)
  const startedAtRef = useRef<number>(Date.now())
  useEffect(() => {
    const t = setInterval(() => setElapsed(Math.floor((Date.now() - startedAtRef.current) / 1000)), 1000)
    return () => clearInterval(t)
  }, [])
  const hh = Math.floor(elapsed / 3600)
  const mm = Math.floor((elapsed % 3600) / 60)
  const ss = elapsed % 60
  const timeLabel = `${hh > 0 ? String(hh).padStart(2, "0") + ":" : ""}${String(mm).padStart(2, "0")}:${String(
    ss,
  ).padStart(2, "0")}`

  // Chat
  const [messages, setMessages] = useState<Array<{ id: string; from: string; text: string; ts: number }>>([
    { id: "m1", from: "Joseph", text: "Welcome everyone 👋", ts: Date.now() - 35000 },
  ])
  const [draft, setDraft] = useState("")
  const [sidebarContent, setSidebarContent] = useState<"participants" | "chat">("participants")
  const [chatOpenMobile, setChatOpenMobile] = useState(false)
  const isMobile = useIsMobile()

  // Alerts
  const addAlert = useCallback((alert: ParticipantAlert) => {
    setParticipants((prev) => {
      const p = prev[alert.id]
      if (!p) return prev
      return { ...prev, [alert.id]: { ...p, alerts: [...p.alerts, alert] } }
    })
    setTimeout(() => {
      setParticipants((prev) => {
        const p = prev[alert.id]
        if (!p) return prev
        return { ...prev, [alert.id]: { ...p, alerts: p.alerts.filter((a) => a.ts !== alert.ts) } }
      })
    }, 9000)
  }, [])

  const triggerSample = () => {
    // Fatigue on Joseph (p1), Distraction on Mercy (p2)
    addAlert({ id: "p1", type: "fatigue", ts: Date.now(), reason: "Eyes closed / low engagement" })
    addAlert({ id: "p2", type: "distraction", ts: Date.now() + 500, reason: "Looking away for 7s+" })
  }

  const clearAll = () => {
    setParticipants((prev) => {
      const next: Record<string, Participant> = {}
      for (const [id, p] of Object.entries(prev)) next[id] = { ...p, alerts: [] }
      return next
    })
  }

  const groupedAlerts = useMemo(() => {
    const g: Record<AlertType, string[]> = { fatigue: [], hand: [], distraction: [] }
    if (!isHost) return g
    for (const p of Object.values(participants)) {
      const types = new Set(p.alerts.map((a) => a.type))
      for (const t of types) g[t].push(p.name || p.id)
    }
    return g
  }, [participants, isHost])

  const onLeave = async () => {
    openSummaryModal({
      roomName,
      startedAt: startedAtRef.current,
      endedAt: Date.now(),
      participants: Object.values(participants).map((p) => p.name),
      audioBlob: null,
    })
  }

  const handleSend = (text?: string) => {
    const t = (text ?? draft).trim()
    if (!t) return
    setMessages((m) => [...m, { id: Math.random().toString(36).slice(2), from: "You", text: t, ts: Date.now() }])
    setDraft("")
  }

  const openChat = () => {
    if (isMobile) setChatOpenMobile(true)
    else setSidebarContent("chat")
  }
  const openParticipants = () => setSidebarContent("participants")

  return (
    <div className="min-h-screen bg-neutral-950 text-neutral-100">
      <TooltipProvider>
        <div className="flex flex-col h-screen">
          {/* Top header in Jitsi style */}
          <header className="flex items-center justify-between px-4 py-2 border-b border-neutral-900">
            <div className="flex items-center gap-3">
              <Shield className="size-4 text-neutral-400" aria-hidden />
              <span className="text-sm font-medium">
                {roomName} {isHost ? "(Demo)" : "(Guest Demo)"}
              </span>
            </div>
            <div className="flex items-center gap-3 text-neutral-300">
              <div className="flex items-center gap-1 text-sm">
                <Clock3 className="size-4" aria-hidden />
                <span aria-label="elapsed time">{timeLabel}</span>
              </div>
              <div className="flex items-center gap-1 text-sm">
                <Users className="size-4" aria-hidden />
                <span>{Object.keys(participants).length}</span>
              </div>
              {/* Recording dot (visual only in demo) */}
              <div className="flex items-center gap-1 text-rose-400 text-sm">
                <Circle className="size-3 fill-current" aria-hidden />
                <span>REC</span>
              </div>
              {isHost && (
                <>
                  <Button
                    size="sm"
                    variant="outline"
                    className="border-neutral-800 bg-transparent"
                    onClick={() => {
                      const panel = document.getElementById("live-alerts-panel")
                      if (panel) panel.classList.toggle("hidden")
                    }}
                  >
                    <Bell className="size-4 mr-1" /> Live Alerts
                  </Button>
                  <Button size="sm" onClick={triggerSample} className="bg-emerald-600 hover:bg-emerald-500">
                    Trigger sample alerts
                  </Button>
                  <Button size="sm" variant="outline" className="border-neutral-800 bg-transparent" onClick={clearAll}>
                    Clear alerts
                  </Button>
                </>
              )}
            </div>
          </header>

          <div className="flex flex-1 min-h-0">
            {/* Stage */}
            <main className="flex-1 relative p-3">
              <div className="relative h-full rounded-lg border border-neutral-900 bg-black overflow-hidden">
                {/* Stage content */}
                <div className="absolute inset-0 flex items-center justify-center">
                  <div
                    className="size-40 md:size-56 rounded-full flex items-center justify-center text-6xl md:text-7xl font-bold"
                    style={{ backgroundColor: `hsl(${stringToHue(active?.name ?? "User")}, 70%, 40%)` }}
                    aria-label={`Video placeholder for ${active?.name ?? "User"}`}
                  >
                    {(active?.name?.[0] ?? "?").toUpperCase()}
                  </div>
                </div>
                {/* Active name label */}
                <div className="absolute top-3 left-3 text-xs bg-neutral-900/70 px-2 py-1 rounded-md border border-neutral-800">
                  {active?.name}
                </div>

                {/* Bottom toolbar — include all icons similar to Jitsi */}
                <div className="absolute left-0 right-0 bottom-0 flex items-center justify-center p-3">
                  <div className="rounded-xl bg-neutral-900/80 backdrop-blur border border-neutral-800 px-2 py-1.5 flex items-center gap-1">
                    <ToolbarButton
                      pressed={muted}
                      onClick={() => setMuted((m) => !m)}
                      label={muted ? "Unmute" : "Mute"}
                    >
                      {muted ? <MicOff className="size-5" /> : <Mic className="size-5" />}
                    </ToolbarButton>
                    <ToolbarButton
                      pressed={!cameraOn}
                      onClick={() => setCameraOn((c) => !c)}
                      label={cameraOn ? "Turn camera off" : "Turn camera on"}
                    >
                      {cameraOn ? <Video className="size-5" /> : <VideoOff className="size-5" />}
                    </ToolbarButton>
                    <ToolbarButton onClick={() => {}} label="Share screen">
                      <MonitorUp className="size-5" />
                    </ToolbarButton>

                    {/* Divider visual spacing */}
                    <div className="mx-1 h-6 w-px bg-neutral-800" />

                    <ToolbarButton onClick={openChat} label="Open chat">
                      <MessageSquareText className="size-5" />
                    </ToolbarButton>
                    <ToolbarButton onClick={() => {}} label="Raise hand">
                      <Hand className="size-5" />
                    </ToolbarButton>
                    <ToolbarButton onClick={openParticipants} label="Participants">
                      <Users className="size-5" />
                    </ToolbarButton>
                    <ToolbarButton onClick={() => {}} label="Tile view">
                      {/* Use either Grid3X3 or LayoutGrid; both shown in different Jitsi versions */}
                      <LayoutGrid className="size-5" />
                    </ToolbarButton>
                    <ToolbarButton onClick={() => {}} label="Invite">
                      <UserPlus className="size-5" />
                    </ToolbarButton>
                    <ToolbarButton onClick={() => {}} label="More">
                      <MoreHorizontal className="size-5" />
                    </ToolbarButton>

                    <div className="mx-1 h-6 w-px bg-neutral-800" />

                    <Button
                      className="bg-red-600 hover:bg-red-500 h-9 px-3 text-sm"
                      onClick={onLeave}
                      aria-label="Leave meeting"
                    >
                      <PhoneOff className="size-5" />
                    </Button>
                  </div>
                </div>
              </div>

              {/* Floating host alerts panel */}
              {isHost && (
                <div
                  id="live-alerts-panel"
                  className="hidden absolute right-3 top-3 z-20 w-80 rounded-lg border border-neutral-800 bg-neutral-900/95 backdrop-blur p-3 space-y-2"
                >
                  <div className="flex items-center justify-between">
                    <div className="font-semibold">Active Alerts</div>
                    <MoreHorizontal className="size-4 text-neutral-400" aria-hidden />
                  </div>
                  {Object.values(participants).every((p) => p.alerts.length === 0) ? (
                    <div className="text-sm text-neutral-400">No active alerts</div>
                  ) : (
                    (["fatigue", "hand", "distraction"] as AlertType[]).map((t) => {
                      const count = Object.values(participants).filter((p) => p.alerts.some((a) => a.type === t)).length
                      return (
                        count > 0 && (
                          <div key={t} className="flex items-center gap-2">
                            <span className={clsx("inline-block size-3 rounded-full", ALERT_COLORS[t])} />
                            <div className="text-sm">
                              <span className="font-medium">{count}</span> participants flagged for{" "}
                              {ALERT_LABEL[t].toLowerCase()}
                            </div>
                          </div>
                        )
                      )
                    })
                  )}
                </div>
              )}
            </main>

            {/* Right sidebar: participants by default; chat replaces via icon tap */}
            <aside className="hidden md:flex w-80 border-l border-neutral-900">
              <div className="flex-1 min-h-0 flex flex-col p-3">
                {sidebarContent === "participants" ? (
                  <>
                    {/* Spread participants equally across vertical space */}
                    <div className="flex-1 min-h-0 flex flex-col gap-2">
                      {Object.values(participants).map((p) => (
                        <div key={p.id} className="flex-1 min-h-0">
                          <ParticipantSideTile
                            data={p}
                            isActive={p.id === activeId}
                            onSelect={() => setActiveId(p.id)}
                            isHost={isHost}
                          />
                        </div>
                      ))}
                    </div>
                  </>
                ) : (
                  <ChatPanel
                    messages={messages}
                    draft={draft}
                    setDraft={setDraft}
                    onSend={() => handleSend()}
                    onQuickSend={(t) => handleSend(t)}
                  />
                )}
              </div>
            </aside>
          </div>
        </div>

        {/* Mobile chat sheet */}
        <Sheet open={chatOpenMobile} onOpenChange={setChatOpenMobile}>
          <SheetContent side="right" className="w-[90vw] sm:w-96 bg-neutral-900 text-neutral-100 border-neutral-800">
            <SheetHeader>
              <SheetTitle>Chat</SheetTitle>
            </SheetHeader>
            <div className="mt-4">
              <ChatPanel
                messages={messages}
                draft={draft}
                setDraft={setDraft}
                onSend={() => {
                  handleSend()
                  setTimeout(() => setChatOpenMobile(false), 50)
                }}
                onQuickSend={(t) => {
                  handleSend(t)
                  setTimeout(() => setChatOpenMobile(false), 50)
                }}
              />
            </div>
          </SheetContent>
        </Sheet>
      </TooltipProvider>
      <SummaryModalHost />
    </div>
  )
}

function ToolbarButton({
  children,
  onClick,
  label,
  pressed,
}: {
  children: React.ReactNode
  onClick?: () => void
  label: string
  pressed?: boolean
}) {
  return (
    <button
      onClick={onClick}
      aria-label={label}
      className={clsx(
        "h-9 w-9 grid place-items-center rounded-md text-neutral-200 transition",
        pressed ? "bg-neutral-800 border border-neutral-700" : "hover:bg-neutral-800/70",
      )}
      title={label}
    >
      {children}
    </button>
  )
}

function ParticipantSideTile({
  data,
  isActive,
  onSelect,
  isHost,
}: {
  data: Participant
  isActive: boolean
  onSelect: () => void
  isHost: boolean
}) {
  const initial = data.name?.trim()?.[0]?.toUpperCase() || "?"
  const hue = stringToHue(data.name)
  const latest = data.alerts[data.alerts.length - 1]
  const BadgeIcon =
    latest?.type === "fatigue" ? Moon : latest?.type === "distraction" ? EyeOff : latest?.type === "hand" ? Hand : null

  return (
    <button
      onClick={onSelect}
      className={clsx(
        "h-full w-full rounded-lg border p-2 flex items-center gap-3 text-left transition",
        isActive ? "border-emerald-700 bg-neutral-900" : "border-neutral-800 bg-neutral-900/60 hover:bg-neutral-900",
      )}
      aria-pressed={isActive}
    >
      <div className="relative">
        <div
          className="size-10 rounded-md flex items-center justify-center text-lg font-bold text-white"
          style={{ backgroundColor: `hsl(${hue}, 70%, 40%)` }}
        >
          {initial}
        </div>
        {isHost && latest && (
          <div
            className={clsx(
              "absolute -top-1 -left-1 size-5 rounded-full flex items-center justify-center text-white ring-2 ring-neutral-900 animate-pulse",
              ALERT_COLORS[latest.type],
            )}
            title={`${ALERT_LABEL[latest.type]} • ${new Date(latest.ts).toLocaleTimeString()}`}
            aria-label={`${data.name} alert ${ALERT_LABEL[latest.type]}`}
          >
            {BadgeIcon ? <BadgeIcon className="size-3" /> : null}
          </div>
        )}
      </div>
      <div className="flex-1 min-w-0">
        <div className="font-medium truncate">{data.name}</div>
        {isHost && data.alerts.length > 0 && (
          <div className="text-[10px] text-neutral-400 truncate">
            {ALERT_LABEL[data.alerts[data.alerts.length - 1].type]} •{" "}
            {formatTime(data.alerts[data.alerts.length - 1].ts)}
          </div>
        )}
      </div>
    </button>
  )
}

function ChatPanel({
  messages,
  draft,
  setDraft,
  onSend,
  onQuickSend,
}: {
  messages: Array<{ id: string; from: string; text: string; ts: number }>
  draft: string
  setDraft: (v: string) => void
  onSend: () => void
  onQuickSend: (t: string) => void
}) {
  return (
    <div className="h-full flex flex-col w-full">
      <div className="flex-1 overflow-y-auto space-y-2 pr-1">
        {messages.map((m) => (
          <div key={m.id} className="text-sm">
            <span className="text-neutral-300 font-medium">{m.from}:</span>{" "}
            <span className="text-neutral-200">{m.text}</span>
          </div>
        ))}
      </div>
      <div className="mt-3 flex items-center gap-2">
        <Input
          placeholder="Type a message…"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          className="bg-neutral-950 border-neutral-800"
          onKeyDown={(e) => {
            if (e.key === "Enter") onSend()
          }}
        />
        <Button onClick={onSend} className="bg-emerald-600 hover:bg-emerald-500">
          Send
        </Button>
      </div>
      <div className="mt-2 flex flex-wrap gap-2">
        {["👍", "👋", "On it", "BRB"].map((q) => (
          <Button
            key={q}
            variant="outline"
            size="sm"
            className="border-neutral-800 bg-transparent"
            onClick={() => onQuickSend(q)}
          >
            {q}
          </Button>
        ))}
      </div>
    </div>
  )
}

function stringToHue(str: string) {
  let h = 0
  for (let i = 0; i < str.length; i++) h = (h << 5) - h + str.charCodeAt(i)
  return Math.abs(h) % 360
}

/* ------------------------------ REAL IFRAME MEETING (unchanged behavior) ------------------------------ */

function IFrameMeeting({
  roomName,
  displayName,
  trackingEnabled,
  isHost,
}: {
  roomName: string
  displayName: string
  trackingEnabled: boolean
  isHost: boolean
}) {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const apiRef = useRef<any>(null)
  const [participants, setParticipants] = useState<Record<string, Participant>>({})
  const [leaving, setLeaving] = useState(false)
  const startedAtRef = useRef<number>(Date.now())

  const addOrUpdateParticipant = useCallback((id: string, patch: Partial<Participant>) => {
    setParticipants((prev) => ({
      ...prev,
      [id]: { alerts: [], name: "Guest", id, ...(prev[id] || {}), ...patch },
    }))
  }, [])
  const removeParticipant = useCallback((id: string) => {
    setParticipants((prev) => {
      const next = { ...prev }
      delete next[id]
      return next
    })
  }, [])
  const addAlert = useCallback((alert: ParticipantAlert) => {
    setParticipants((prev) => {
      const p = prev[alert.id]
      if (!p) return prev
      return { ...prev, [alert.id]: { ...p, alerts: [...p.alerts, alert] } }
    })
    setTimeout(() => {
      setParticipants((prev) => {
        const p = prev[alert.id]
        if (!p) return prev
        return { ...prev, [alert.id]: { ...p, alerts: p.alerts.filter((a) => a.ts !== alert.ts) } }
      })
    }, 10000)
  }, [])

  useEffect(() => {
    let mounted = true
    ;(async () => {
      await loadScriptOnce("https://meet.jit.si/external_api.js")
      if (!mounted || !containerRef.current) return
      const api = new window.JitsiMeetExternalAPI("meet.jit.si", {
        roomName,
        parentNode: containerRef.current,
        width: "100%",
        height: "100%",
        userInfo: { displayName },
        configOverwrite: { disableDeepLinking: true },
        interfaceConfigOverwrite: { VIDEO_LAYOUT_FIT: "both" },
      })
      apiRef.current = api

      api.addListener("participantJoined", (p: any) => addOrUpdateParticipant(p.id, { id: p.id, name: p.displayName }))
      api.addListener("participantLeft", (p: any) => removeParticipant(p.id))
      api.addListener("displayNameChange", (e: any) => addOrUpdateParticipant(e.id, { name: e.displayname }))

      api.addListener("videoConferenceJoined", () => {
        try {
          const infos: any[] = api.getParticipantsInfo()
          infos.forEach((i) => addOrUpdateParticipant(i.participantId, { id: i.participantId, name: i.displayName }))
        } catch {}
        if (trackingEnabled) {
          startLocalDetector((evt) => {
            try {
              api.executeCommand("sendEndpointTextMessage", "", JSON.stringify({ type: "engage-alert", alert: evt }))
            } catch {}
            try {
              const localId = api._myUserID
              if (localId) addAlert({ id: localId, type: evt.type, ts: evt.ts, reason: evt.reason })
            } catch {}
          })
        }
      })

      api.addListener("endpointTextMessageReceived", (e: any) => {
        const raw = (e?.data && (e.data.eventData || e.data.text)) || e?.eventData || ""
        try {
          const parsed = typeof raw === "string" ? JSON.parse(raw) : raw
          if (parsed?.type === "engage-alert" && parsed.alert) {
            const sender = e?.data?.senderInfo?.id || e?.senderInfo?.id
            if (sender && isHost) {
              addAlert({ id: sender, type: parsed.alert.type, ts: parsed.alert.ts, reason: parsed.alert.reason })
            }
          }
        } catch {}
      })

      api.addListener("readyToClose", () => {
        openSummaryModal({
          roomName,
          startedAt: startedAtRef.current,
          endedAt: Date.now(),
          participants: Object.values(participants).map((p) => p.name || p.id),
          audioBlob: null,
        })
      })
    })()
    return () => {
      mounted = false
      try {
        apiRef.current?.dispose()
      } catch {}
    }
  }, [
    roomName,
    displayName,
    trackingEnabled,
    isHost,
    addOrUpdateParticipant,
    removeParticipant,
    addAlert,
    participants,
  ])

  const onLeave = async () => {
    setLeaving(true)
    try {
      await apiRef.current?.executeCommand("hangup")
    } catch {}
    setLeaving(false)
  }

  return (
    <div className="min-h-screen bg-neutral-950 text-neutral-100">
      <TooltipProvider>
        <div className="flex flex-col h-screen">
          {/* Keep real Jitsi UI untouched */}
          <header className="flex items-center justify-between px-4 py-2 border-b border-neutral-900">
            <div className="flex items-center gap-3">
              <Shield className="size-4 text-neutral-400" aria-hidden />
              <span className="text-sm font-medium">{roomName}</span>
            </div>
            <Button
              className="bg-red-600 hover:bg-red-500 h-9 px-3 text-sm"
              onClick={onLeave}
              aria-label="Leave meeting"
              disabled={leaving}
            >
              {leaving ? <Loader2 className="size-4 animate-spin" /> : <PhoneOff className="size-5" />}
            </Button>
          </header>

          <div className="flex flex-1 min-h-0">
            <main className="flex-1 relative">
              <div ref={containerRef} className="absolute inset-0" aria-label="Jitsi meeting area" />
            </main>
          </div>
        </div>
      </TooltipProvider>
      <SummaryModalHost />
    </div>
  )
}

/* ---------------- Shared lightweight detector (client-side) ---------------- */

function startLocalDetector(onAlert: (evt: { type: AlertType; ts: number; reason: string }) => void) {
  let stopped = false
  const video = document.createElement("video")
  video.muted = true
  video.playsInline = true
  video.autoplay = true
  const canvas = document.createElement("canvas")
  canvas.width = 160
  canvas.height = 90
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!

  let stream: MediaStream | null = null
  navigator.mediaDevices
    .getUserMedia({ video: { width: 640, height: 360 }, audio: false })
    .then((s) => {
      if (stopped) {
        s.getTracks().forEach((t) => t.stop())
        return
      }
      stream = s
      video.srcObject = s
      video.play().catch(() => {})
    })
    .catch(() => {})

  let hiddenSince: number | null = null
  const onVis = () => {
    if (document.visibilityState === "hidden") hiddenSince = Date.now()
    else hiddenSince = null
  }
  document.addEventListener("visibilitychange", onVis)

  const FaceDetect: any = (window as any).FaceDetector ? new (window as any).FaceDetector({ fastMode: true }) : null
  const lastAlertTime: Record<AlertType, number> = { fatigue: 0, hand: 0, distraction: 0 }
  let lastFrame: Uint8ClampedArray | null = null

  const tick = async () => {
    if (stopped) return
    try {
      if (hiddenSince && Date.now() - hiddenSince > 7000 && Date.now() - lastAlertTime.distraction > 12000) {
        lastAlertTime.distraction = Date.now()
        onAlert({ type: "distraction", ts: Date.now(), reason: "Tab not visible for 7s+" })
      }
      if (video.readyState >= 2) {
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height)
        const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height)
        if (lastFrame) {
          let diff = 0
          for (let i = 0; i < data.length; i += 4) {
            diff +=
              Math.abs(data[i] - lastFrame[i]) +
              Math.abs(data[i + 1] - lastFrame[i + 1]) +
              Math.abs(data[i + 2] - lastFrame[i + 2])
          }
          const avgDiff = diff / (data.length / 4)
          if (avgDiff > 25 && Date.now() - lastAlertTime.hand > 10000) {
            lastAlertTime.hand = Date.now()
            onAlert({ type: "hand", ts: Date.now(), reason: "Sudden motion detected" })
          }
        }
        lastFrame = data
        if (FaceDetect) {
          try {
            const faces = await FaceDetect.detect(canvas)
            if ((!faces || faces.length === 0) && Date.now() - lastAlertTime.fatigue > 15000) {
              lastAlertTime.fatigue = Date.now()
              onAlert({ type: "fatigue", ts: Date.now(), reason: "Face not visible" })
            }
          } catch {}
        }
      }
    } catch {}
    setTimeout(tick, 800)
  }
  tick()

  return {
    stop() {
      stopped = true
      document.removeEventListener("visibilitychange", onVis)
      try {
        stream?.getTracks().forEach((t) => t.stop())
      } catch {}
    },
  }
}

/* ---------------- Summary modal plumbing (shared) ---------------- */

type SummaryRequest = {
  roomName: string
  startedAt: number
  endedAt: number
  participants: string[]
  audioBlob: Blob | null
}

let setSummaryDataExternal: ((d: SummaryRequest | null) => void) | null = null
export function openSummaryModal(data: SummaryRequest) {
  setSummaryDataExternal?.(data)
}

function SummaryModalHost() {
  const [data, setData] = useState<SummaryRequest | null>(null)
  useEffect(() => {
    setSummaryDataExternal = setData
    return () => {
      setSummaryDataExternal = null
    }
  }, [])
  if (!data) return null
  return <SummaryModal data={data} onClose={() => setData(null)} />
}

function SummaryModal({ data, onClose }: { data: SummaryRequest; onClose: () => void }) {
  const [loading, setLoading] = useState(true)
  const [summary, setSummary] = useState<string>("")
  const [transcript, setTranscript] = useState<string>("")
  const [error, setError] = useState<string>("")

  const durationMin = Math.max(1, Math.round((data.endedAt - data.startedAt) / 60000))

  useEffect(() => {
    let mounted = true
    ;(async () => {
      try {
        let transcriptText = ""
        if (data.audioBlob) {
          const form = new FormData()
          form.append("audio", data.audioBlob, "meeting.webm")
          const resp = await fetch("/api/transcribe", { method: "POST", body: form })
          const tr = await resp.json()
          transcriptText = tr.text || ""
        } else {
          transcriptText = ""
        }
        if (!mounted) return
        setTranscript(transcriptText)

        const sResp = await fetch("/api/summarize", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ transcript: transcriptText, roomName: data.roomName }),
        })
        const s = await sResp.json()
        if (!mounted) return
        setSummary(s.summary || s.text || "")
      } catch (e: any) {
        setError(e?.message || "Failed to generate summary")
      } finally {
        if (mounted) setLoading(false)
      }
    })()
    return () => {
      mounted = false
    }
  }, [data])

  const downloadPdf = async () => {
    const resp = await fetch("/api/summary-pdf", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        summary,
        transcript,
        meta: {
          roomName: data.roomName,
          date: new Date(data.endedAt).toLocaleString(),
          durationMin,
          participants: data.participants,
        },
      }),
    })
    const blob = await resp.blob()
    const url = URL.createObjectURL(blob)
    const a = document.createElement("a")
    a.href = url
    a.download = `meeting-summary-${data.roomName}.pdf`
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/70 p-4">
      <div className="w-full max-w-2xl rounded-xl border border-neutral-800 bg-neutral-900 shadow-xl">
        <div className="flex items-center justify-between px-5 py-4 border-b border-neutral-800">
          <div className="text-lg font-semibold">Meeting Summary</div>
          <Button variant="ghost" onClick={onClose} aria-label="Close summary">
            Close
          </Button>
        </div>
        <div className="p-5 space-y-4">
          <div className="text-sm text-neutral-300">
            <div className="flex flex-wrap gap-3">
              <span>
                Date: <span className="text-neutral-400">{new Date(data.endedAt).toLocaleString()}</span>
              </span>
              <span>
                Duration: <span className="text-neutral-400">{durationMin} min</span>
              </span>
              <span>
                Participants: <span className="text-neutral-400">{data.participants.join(", ") || "n/a"}</span>
              </span>
            </div>
          </div>

          <div className="relative">
            <div className="flex items-center justify-between mb-2">
              <div className="text-sm font-medium">AI Summary</div>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => navigator.clipboard.writeText(summary).catch(() => {})}
                aria-label="Copy summary"
              >
                Copy
              </Button>
            </div>
            <div className="max-h-64 overflow-auto rounded-lg border border-neutral-800 bg-neutral-950 p-3 text-sm">
              {loading ? (
                <div className="flex items-center gap-2 text-neutral-400">
                  <Loader2 className="size-4 animate-spin" aria-hidden /> Processing summary… We’ll notify you if it
                  takes longer.
                </div>
              ) : error ? (
                <div className="text-red-400">{error}</div>
              ) : (
                <pre className="whitespace-pre-wrap text-neutral-200">{summary || "No summary available."}</pre>
              )}
            </div>
          </div>

          <div className="flex gap-2">
            <Button className="bg-emerald-600 hover:bg-emerald-500" onClick={downloadPdf}>
              Download PDF
            </Button>
            <Button variant="outline" onClick={() => openTranscriptOverlay(transcript)} className="border-neutral-700">
              View Full Transcript
            </Button>
            <Button variant="ghost" onClick={onClose}>
              Discard
            </Button>
          </div>
        </div>
      </div>
    </div>
  )
}

function openTranscriptOverlay(transcript: string) {
  const el = document.createElement("div")
  el.className = "fixed inset-0 z-40 bg-black/70 p-4"
  el.innerHTML = `
    <div class="max-w-3xl mx-auto h-full bg-neutral-900 border border-neutral-800 rounded-xl flex flex-col">
      <div class="flex items-center justify-between px-4 py-3 border-b border-neutral-800">
        <div class="font-semibold">Full Transcript</div>
        <button id="closeTranscript" class="text-neutral-300 hover:text-neutral-100">Close</button>
      </div>
      <div class="flex-1 overflow-auto p-4 text-sm whitespace-pre-wrap text-neutral-200">${transcript ? transcript.replace(/</g, "&lt;") : "Transcript unavailable."}</div>
    </div>
  `
  document.body.appendChild(el)
  ;(el.querySelector("#closeTranscript") as HTMLButtonElement).onclick = () => el.remove()
}
