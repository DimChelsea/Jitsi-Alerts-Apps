"use client"

import { useRouter } from "next/navigation"
import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Switch } from "@/components/ui/switch"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { ShieldAlert, Users, Video } from "lucide-react"
import Image from "next/image"

export default function HomePage() {
  const router = useRouter()
  const [room, setRoom] = useState("EngageTrackTest")
  const [name, setName] = useState("Guest")
  const [tracking, setTracking] = useState(true)

  const goToMeeting = (asHost: boolean, demo?: boolean) => {
    const params = new URLSearchParams({
      name,
      tracking: tracking ? "1" : "0",
      host: asHost ? "1" : "0",
    })
    if (demo) {
      params.append("demo", "1")
    }
    router.push(`/meeting/${encodeURIComponent(room)}?${params.toString()}`)
  }

  return (
    <main className="min-h-screen bg-neutral-950 text-neutral-100">
      <div className="mx-auto max-w-6xl px-6 py-10">
        <header className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Video className="size-6 text-neutral-100" aria-hidden />
            <h1 className="text-xl font-semibold">EngageTrack</h1>
          </div>
        </header>

        <div className="mt-10 grid grid-cols-1 md:grid-cols-2 gap-6">
          <Card className="bg-neutral-900 border-neutral-800">
            <CardHeader>
              <CardTitle>Start or Join a Meeting</CardTitle>
              <CardDescription className="text-neutral-400">
                Dark theme is enabled by default. Summary will be available after the call ends.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="space-y-2">
                <Label htmlFor="room">Room name</Label>
                <Input
                  id="room"
                  value={room}
                  onChange={(e) => setRoom(e.target.value)}
                  placeholder="Enter room"
                  className="bg-neutral-950 border-neutral-800"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="name">Display name</Label>
                <Input
                  id="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Your name"
                  className="bg-neutral-950 border-neutral-800"
                />
              </div>

              <div className="flex items-center justify-between rounded-md border border-neutral-800 p-3">
                <div className="flex items-center gap-3">
                  <ShieldAlert className="size-5 text-amber-400" aria-hidden />
                  <div>
                    <div className="font-medium">Participant tracking</div>
                    <div className="text-sm text-neutral-400">
                      Detect fatigue, hand movement, and distraction locally. Notice is shown to all participants.
                    </div>
                  </div>
                </div>
                <Switch aria-label="Enable participant tracking" checked={tracking} onCheckedChange={setTracking} />
              </div>

              <div className="flex gap-3 flex-wrap">
                <Button onClick={() => goToMeeting(true)} className="bg-emerald-600 hover:bg-emerald-500">
                  Start as host
                </Button>
                <Button variant="outline" onClick={() => goToMeeting(false)} className="border-neutral-700">
                  Join as participant
                </Button>
                <Button
                  variant="secondary"
                  onClick={() => goToMeeting(true, true)}
                  aria-label="Preview demo with mock participants"
                >
                  Preview demo
                </Button>
                <Button variant="secondary" onClick={() => goToMeeting(false, true)} aria-label="Preview demo as guest">
                  Preview guest demo
                </Button>
              </div>

              <div className="text-xs text-neutral-500">
                By joining, you agree to the privacy notice if tracking is enabled. Alerts are visible only to the host.
              </div>
            </CardContent>
          </Card>

          <div className="rounded-lg border border-neutral-800 bg-neutral-900 overflow-hidden">
            <div className="relative aspect-video">
              <Image
                src="/images/screenshot-441.png"
                alt="Design reference of the Jitsi dark-themed call"
                fill
                className="object-cover"
                priority
              />
            </div>
            <div className="p-4 flex items-center gap-3 text-neutral-300">
              <Users className="size-4" aria-hidden />
              <p className="text-sm">Designed to match Jitsi’s dark UI and participant list interactions.</p>
            </div>
          </div>
        </div>
      </div>
    </main>
  )
}
