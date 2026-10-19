const GRAVITY = 9.81 // m/s², what a resting phone's accelerometer reads

// Shake detector for DeviceMotion readings. Returns `detect(accel, nowMs)`, true when that reading starts a new shake.
// A shake is a reading far from resting gravity; readings inside `cooldownMs` of the last one belong to the same shake,
// so one vigorous shake (several events) never counts twice. `accel` is { x, y, z } from accelerationIncludingGravity.
export function createShakeCounter({ threshold = 12, cooldownMs = 400 } = {}) {
  let last = -Infinity
  return (accel, now) => {
    if (accel?.x == null || accel.y == null || accel.z == null) return false // some browsers send nulls
    const strength = Math.abs(Math.hypot(accel.x, accel.y, accel.z) - GRAVITY)
    if (strength < threshold || now - last < cooldownMs) return false
    last = now
    return true
  }
}
