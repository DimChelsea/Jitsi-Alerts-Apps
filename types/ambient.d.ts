// Ambient types so TS doesn't complain about the global from lib-jitsi-meet
declare global {
  interface Window {
    JitsiMeetJS: any
  }
}
export {}
