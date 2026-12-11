// kayato-in: reads an input of a sound card (the hi-fi stack plays into it) and hands two of its channels to the
// overlay, which plays them on the A-676's AUX input. Electron's own capture offers only channels 1/2 of a device;
// this reads the device directly, so any pair (or one channel on both sides) can be chosen.
//
//   kayato-in list              stdout: JSON {"devices": [{"uid", "name", "ch"}]}  (devices with inputs)
//   kayato-in run <uid> <a> <b> channels counted from 1; a == b: that channel on both sides
//                                stdout: float32 stereo interleaved PCM
//                                stderr: one JSON line per event: start {rate, ch}, lvl {peak, frames}, err {msg}
import Foundation
import CoreAudio

setvbuf(stderr, nil, _IOLBF, 0)
let SYS = AudioObjectID(kAudioObjectSystemObject)
func log(_ d: [String: Any]) {
  if let j = try? JSONSerialization.data(withJSONObject: d), let s = String(data: j, encoding: .utf8) { fputs(s + "\n", stderr) }
}
func fail(_ msg: String) -> Never { log(["ev": "err", "msg": msg]); exit(1) }
func addr(_ sel: AudioObjectPropertySelector, _ scope: AudioObjectPropertyScope = kAudioObjectPropertyScopeGlobal) -> AudioObjectPropertyAddress {
  AudioObjectPropertyAddress(mSelector: sel, mScope: scope, mElement: kAudioObjectPropertyElementMain)
}
func devices() -> [AudioDeviceID] {
  var a = addr(kAudioHardwarePropertyDevices), size: UInt32 = 0
  guard AudioObjectGetPropertyDataSize(SYS, &a, 0, nil, &size) == noErr, size > 0 else { return [] }
  var ids = [AudioDeviceID](repeating: 0, count: Int(size) / MemoryLayout<AudioDeviceID>.size)
  guard AudioObjectGetPropertyData(SYS, &a, 0, nil, &size, &ids) == noErr else { return [] }
  return ids
}
func string(_ id: AudioObjectID, _ sel: AudioObjectPropertySelector) -> String? {
  var a = addr(sel), s: Unmanaged<CFString>? = nil, size = UInt32(MemoryLayout<Unmanaged<CFString>?>.size)
  guard AudioObjectGetPropertyData(id, &a, 0, nil, &size, &s) == noErr, let v = s else { return nil }
  return v.takeRetainedValue() as String
}
func inChannels(_ id: AudioDeviceID) -> Int {
  var a = addr(kAudioDevicePropertyStreamConfiguration, kAudioDevicePropertyScopeInput), size: UInt32 = 0
  guard AudioObjectGetPropertyDataSize(id, &a, 0, nil, &size) == noErr, size > 0 else { return 0 }
  let p = UnsafeMutableRawPointer.allocate(byteCount: Int(size), alignment: MemoryLayout<AudioBufferList>.alignment)
  defer { p.deallocate() }
  guard AudioObjectGetPropertyData(id, &a, 0, nil, &size, p) == noErr else { return 0 }
  return UnsafeMutableAudioBufferListPointer(p.assumingMemoryBound(to: AudioBufferList.self)).reduce(0) { $0 + Int($1.mNumberChannels) }
}

let args = CommandLine.arguments
if args.count >= 2 && args[1] == "list" {
  let list: [[String: Any]] = devices().compactMap { id in
    let n = inChannels(id)
    guard n > 0, let uid = string(id, kAudioDevicePropertyDeviceUID) else { return nil }
    return ["uid": uid, "name": string(id, kAudioObjectPropertyName) ?? uid, "ch": n]
  }
  if let j = try? JSONSerialization.data(withJSONObject: ["devices": list]), let s = String(data: j, encoding: .utf8) { print(s) }
  exit(0)
}
guard args.count >= 5, args[1] == "run", let ca = Int(args[3]), let cb = Int(args[4]) else { fail("Usage: kayato-in run <uid> <a> <b>") }
guard let dev = devices().first(where: { string($0, kAudioDevicePropertyDeviceUID) == args[2] }) else { fail("Sound card not found") }
let total = inChannels(dev)
if ca < 1 || cb < 1 || ca > total || cb > total { fail("Channel \(max(ca, cb)) does not exist (the device has \(total) inputs)") }

var rateA = addr(kAudioDevicePropertyNominalSampleRate), rate = Float64(48000), rsz = UInt32(MemoryLayout<Float64>.size)
AudioObjectGetPropertyData(dev, &rateA, 0, nil, &rsz, &rate)

let lock = NSLock(), wq = DispatchQueue(label: "out")
var peak: Float = 0, frames = 0
var proc: AudioDeviceIOProcID? = nil
// the input arrives as one interleaved buffer or one buffer per channel (or a mix): find channel c across the buffers
func channel(_ abl: UnsafeMutableAudioBufferListPointer, _ c: Int) -> (UnsafePointer<Float>, Int, Int)? {
  var base = 0
  for b in abl {
    let n = Int(b.mNumberChannels)
    if c < base + n, let p = b.mData { return (UnsafePointer(p.assumingMemoryBound(to: Float.self)) + (c - base), n, Int(b.mDataByteSize) / 4 / max(1, n)) }
    base += n
  }
  return nil
}
let st = AudioDeviceCreateIOProcIDWithBlock(&proc, dev, nil) { _, inData, _, _, _ in
  let abl = UnsafeMutableAudioBufferListPointer(UnsafeMutablePointer(mutating: inData))
  guard let (pa, sa, na) = channel(abl, ca - 1), let (pb, sb, nb) = channel(abl, cb - 1) else { return }
  let n = min(na, nb); if n == 0 { return }
  var out = [Float](repeating: 0, count: n * 2), m: Float = 0
  for i in 0..<n {
    let l = pa[i * sa], r = pb[i * sb]
    out[2 * i] = l; out[2 * i + 1] = r
    m = max(m, abs(l), abs(r))
  }
  lock.lock(); if m > peak { peak = m }; frames += n; lock.unlock()
  let data = out.withUnsafeBufferPointer { Data(buffer: $0) }
  wq.async { FileHandle.standardOutput.write(data) } // the overlay gone: SIGPIPE ends this program
}
if st != noErr || proc == nil { fail("Input cannot be opened (\(st))") }
// macOS asks for the microphone permission here the first time; without it the input stays silent
if AudioDeviceStart(dev, proc) != noErr { fail("Input does not start (microphone permission?)") }
log(["ev": "start", "rate": rate, "ch": total])

func stop() { if let p = proc { AudioDeviceStop(dev, p); AudioDeviceDestroyIOProcID(dev, p) }; proc = nil }
let timer = DispatchSource.makeTimerSource(queue: .main)
timer.schedule(deadline: .now() + 1, repeating: 1)
timer.setEventHandler {
  if getppid() == 1 { stop(); exit(0) } // the overlay is gone
  var alive = UInt32(1), asz = UInt32(MemoryLayout<UInt32>.size), aa = addr(kAudioDevicePropertyDeviceIsAlive)
  AudioObjectGetPropertyData(dev, &aa, 0, nil, &asz, &alive)
  if alive == 0 { stop(); fail("Sound card disconnected") }
  lock.lock(); let p = peak, f = frames; peak = 0; frames = 0; lock.unlock()
  log(["ev": "lvl", "peak": Double(p), "frames": f])
}
timer.resume()
signal(SIGTERM, SIG_IGN); signal(SIGINT, SIG_IGN)
let sigs = [SIGTERM, SIGINT].map { s -> DispatchSourceSignal in
  let src = DispatchSource.makeSignalSource(signal: s, queue: .main)
  src.setEventHandler { stop(); exit(0) }
  src.resume(); return src
}
dispatchMain()
