interface JitsiRoomProps {
  roomName: string
  displayName: string
  trackingEnabled: boolean
  isHost: boolean
  demoMode: boolean
  alerts: any[]
}

export default function JitsiRoom({
  roomName,
  displayName,
  trackingEnabled,
  isHost,
  demoMode,
  alerts,
}: JitsiRoomProps) {
  return (
    <div>
      {/* Your existing Jitsi embed or component */}
      <div id="jitsi-container" />

      {/* Alerts UI */}
      <div className="alerts-container">
        {alerts.map((alert, i) => (
          <div key={i} className="alert">
            {alert.type} detected for {alert.participant} at {new Date(alert.timestamp).toLocaleTimeString()}
          </div>
        ))}
      </div>
    </div>
  )
}
