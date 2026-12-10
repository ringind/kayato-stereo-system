// kayato-tap: hands the Mac's whole sound output (every app except the KAYATO overlay itself) to the overlay.
// A Core Audio process tap (macOS 14.2+) mutes the apps' own output while it runs and delivers their mix,
// which the overlay plays through the A-676 (volume, tone, balance, GR-777). When this program ends, macOS
// lifts the mute at once: the apps play normally again.
//
//   kayato-tap --exclude-tree <pid>
//   stdout: float32 stereo interleaved PCM
//   stderr: one JSON line per event: start {rate}, lvl {peak, apps}, err {msg}
import Foundation
import CoreAudio
import AudioToolbox
import Darwin

setvbuf(stderr, nil, _IOLBF, 0)
func log(_ d: [String: Any]) {
  if let j = try? JSONSerialization.data(withJSONObject: d), let s = String(data: j, encoding: .utf8) { fputs(s + "\n", stderr) }
}
func fail(_ msg: String, _ code: OSStatus = 0) -> Never { log(["ev": "err", "msg": msg, "code": Int(code)]); exit(1) }

let args = CommandLine.arguments
var root: pid_t = 0
if let i = args.firstIndex(of: "--exclude-tree"), i + 1 < args.count { root = pid_t(args[i + 1]) ?? 0 }
if root <= 1 { fail("--exclude-tree <pid> fehlt") }
let SYS = AudioObjectID(kAudioObjectSystemObject)

func addr(_ sel: AudioObjectPropertySelector) -> AudioObjectPropertyAddress {
  AudioObjectPropertyAddress(mSelector: sel, mScope: kAudioObjectPropertyScopeGlobal, mElement: kAudioObjectPropertyElementMain)
}
func readIDs(_ obj: AudioObjectID, _ sel: AudioObjectPropertySelector) -> [AudioObjectID] {
  var a = addr(sel), size: UInt32 = 0
  guard AudioObjectGetPropertyDataSize(obj, &a, 0, nil, &size) == noErr, size > 0 else { return [] }
  var arr = [AudioObjectID](repeating: 0, count: Int(size) / MemoryLayout<AudioObjectID>.size)
  guard AudioObjectGetPropertyData(obj, &a, 0, nil, &size, &arr) == noErr else { return [] }
  return arr
}
func read<T>(_ obj: AudioObjectID, _ sel: AudioObjectPropertySelector, _ def: T) -> T {
  var a = addr(sel), size = UInt32(MemoryLayout<T>.size), v = def
  return AudioObjectGetPropertyData(obj, &a, 0, nil, &size, &v) == noErr ? v : def
}
func readString(_ obj: AudioObjectID, _ sel: AudioObjectPropertySelector) -> String? {
  var a = addr(sel), size = UInt32(MemoryLayout<CFString?>.size)
  var s: Unmanaged<CFString>? = nil
  let err = withUnsafeMutablePointer(to: &s) { AudioObjectGetPropertyData(obj, &a, 0, nil, &size, $0) }
  return err == noErr ? s?.takeRetainedValue() as String? : nil
}
func parent(_ p: pid_t) -> pid_t {
  var info = kinfo_proc(), size = MemoryLayout<kinfo_proc>.size
  var mib: [Int32] = [CTL_KERN, KERN_PROC, KERN_PROC_PID, p]
  return sysctl(&mib, 4, &info, &size, nil, 0) == 0 ? info.kp_eproc.e_ppid : 0
}
// the overlay and all its helper processes (its audio service plays the stack): never tapped, or it would hear itself
func ours(_ p: pid_t) -> Bool {
  var q = p
  for _ in 0..<16 { if q <= 1 { return false }; if q == root || q == getpid() { return true }; q = parent(q) }
  return false
}
// the overlay's short-lived output switcher (kayato-out) shows up as an audio process too, but never plays:
// counting it would rebuild the tap at every switch (a dropout, and the apps unmuted for a moment)
func switcher(_ p: pid_t) -> Bool {
  var buf = [CChar](repeating: 0, count: 64)
  return proc_name(p, &buf, 64) > 0 && String(cString: buf) == "kayato-out"
}
struct Proc { let id: AudioObjectID; let bundle: String; let out: Bool; let own: Bool }
func procs() -> [Proc] {
  readIDs(SYS, kAudioHardwarePropertyProcessObjectList).map { o in
    let pid: pid_t = read(o, kAudioProcessPropertyPID, pid_t(-1))
    return Proc(id: o, bundle: readString(o, kAudioProcessPropertyBundleID) ?? "", out: read(o, kAudioProcessPropertyIsRunningOutput, UInt32(0)) != 0, own: ours(pid) && !switcher(pid))
  }
}

final class Engine {
  var tap = AudioObjectID(kAudioObjectUnknown), agg = AudioObjectID(kAudioObjectUnknown), proc: AudioDeviceIOProcID?
  var excluded: [AudioObjectID] = [], outDev = AudioObjectID(0)
  let io = DispatchQueue(label: "kayato.io", qos: .userInteractive), wq = DispatchQueue(label: "kayato.write")
  var peak: Float = 0, frames = 0, rate: Float64 = 0
  let lock = NSLock()

  func stop() {
    if let p = proc { AudioDeviceStop(agg, p); AudioDeviceDestroyIOProcID(agg, p) }
    proc = nil
    if agg != 0 { AudioHardwareDestroyAggregateDevice(agg) }
    agg = 0
    if tap != 0 { AudioHardwareDestroyProcessTap(tap) }
    tap = 0
  }

  func start(_ ex: [AudioObjectID]) {
    stop(); excluded = ex
    let d = CATapDescription(stereoGlobalTapButExcludeProcesses: ex)
    d.uuid = UUID(); d.muteBehavior = .muted; d.isPrivate = true; d.name = "KAYATO Stereo System"
    var t = AudioObjectID(0)
    var e = AudioHardwareCreateProcessTap(d, &t)
    if e != noErr { fail("Abgriff nicht möglich", e) }
    tap = t
    outDev = read(SYS, kAudioHardwarePropertyDefaultOutputDevice, AudioObjectID(0))
    guard let uid = readString(outDev, kAudioDevicePropertyDeviceUID) else { fail("kein Ausgabegerät") }
    let fmt: AudioStreamBasicDescription = read(tap, kAudioTapPropertyFormat, AudioStreamBasicDescription())
    if fmt.mFormatFlags & kAudioFormatFlagIsFloat == 0 || fmt.mBitsPerChannel != 32 { fail("unerwartetes Format \(fmt.mFormatFlags)/\(fmt.mBitsPerChannel)") }
    let desc: [String: Any] = [
      kAudioAggregateDeviceNameKey: "KAYATO Stereo System",
      kAudioAggregateDeviceUIDKey: UUID().uuidString,
      kAudioAggregateDeviceMainSubDeviceKey: uid,
      kAudioAggregateDeviceIsPrivateKey: true,
      kAudioAggregateDeviceIsStackedKey: false,
      kAudioAggregateDeviceTapAutoStartKey: true,
      kAudioAggregateDeviceSubDeviceListKey: [[kAudioSubDeviceUIDKey: uid]],
      kAudioAggregateDeviceTapListKey: [[kAudioSubTapDriftCompensationKey: true, kAudioSubTapUIDKey: d.uuid.uuidString]]
    ]
    var a = AudioObjectID(0)
    e = AudioHardwareCreateAggregateDevice(desc as CFDictionary, &a)
    if e != noErr { fail("Hilfsgerät nicht möglich", e) }
    agg = a
    e = AudioDeviceCreateIOProcIDWithBlock(&proc, agg, io) { [weak self] _, inData, _, _, _ in self?.got(inData) }
    if e != noErr { fail("Tonverarbeitung nicht möglich", e) }
    e = AudioDeviceStart(agg, proc)
    if e != noErr { fail("Start nicht möglich", e) }
    // the tap's own format may name another rate than the device it runs on: what arrives is the aggregate device's clock
    let devRate: Float64 = read(agg, kAudioDevicePropertyNominalSampleRate, Float64(0))
    rate = devRate > 0 ? devRate : fmt.mSampleRate
    log(["ev": "start", "rate": rate, "tapRate": fmt.mSampleRate, "ch": Int(fmt.mChannelsPerFrame), "excluded": ex.count])
  }

  func got(_ inData: UnsafePointer<AudioBufferList>) {
    let abl = UnsafeMutableAudioBufferListPointer(UnsafeMutablePointer(mutating: inData))
    // the aggregate device lists the inputs of the output device first (e.g. the 6 inputs of an audio interface),
    // the tap's own stream last: an interleaved stereo buffer, or one buffer per channel
    let k = abl.count; guard k > 0 else { return }
    let planar = k >= 2 && abl[k - 1].mNumberChannels == 1 && abl[k - 2].mNumberChannels == 1
    let i0 = planar ? k - 2 : k - 1
    guard let p0 = abl[i0].mData else { return }
    var out: [Float]
    let ch0 = Int(abl[i0].mNumberChannels), n0 = Int(abl[i0].mDataByteSize) / 4
    let b0 = UnsafeBufferPointer(start: p0.assumingMemoryBound(to: Float.self), count: n0)
    if !planar && ch0 == 2 { out = Array(b0) } // interleaved stereo
    else if planar, let p1 = abl[k - 1].mData { // one buffer per channel
      let b1 = UnsafeBufferPointer(start: p1.assumingMemoryBound(to: Float.self), count: Int(abl[k - 1].mDataByteSize) / 4)
      let n = min(b0.count, b1.count); out = [Float](repeating: 0, count: n * 2)
      for i in 0..<n { out[2 * i] = b0[i]; out[2 * i + 1] = b1[i] }
    } else { // mono or more channels: take the first (pair)
      let frames = n0 / max(1, ch0); out = [Float](repeating: 0, count: frames * 2)
      for i in 0..<frames { out[2 * i] = b0[i * ch0]; out[2 * i + 1] = b0[i * ch0 + min(1, ch0 - 1)] }
    }
    var m: Float = 0
    for x in out { let v = abs(x); if v > m { m = v } }
    lock.lock(); if m > peak { peak = m }; frames += out.count / 2; lock.unlock()
    let data = out.withUnsafeBufferPointer { Data(buffer: $0) }
    wq.async { FileHandle.standardOutput.write(data) } // the overlay gone: SIGPIPE ends this program, and the mute with it
  }

  func takePeak() -> (Float, Int) { lock.lock(); defer { lock.unlock() }; let p = (peak, frames); peak = 0; frames = 0; return p }
}

// macOS asks once ("System Audio Recording"); without the permission the tap would deliver silence and still mute every app.
// Checked through TCC (as Apple's own sample tools do); not allowed: stop here and leave the sound alone.
typealias PreflightFn = @convention(c) (CFString, CFDictionary?) -> Int
typealias RequestFn = @convention(c) (CFString, CFDictionary?, @convention(block) (Bool) -> Void) -> Void
if let tcc = dlopen("/System/Library/PrivateFrameworks/TCC.framework/Versions/A/TCC", RTLD_NOW),
   let pre = dlsym(tcc, "TCCAccessPreflight"), let req = dlsym(tcc, "TCCAccessRequest") {
  let service = "kTCCServiceAudioCapture" as CFString
  var st = unsafeBitCast(pre, to: PreflightFn.self)(service, nil) // 0 allowed, 1 denied, else not asked yet
  if st != 0 && st != 1 {
    log(["ev": "perm", "state": "ask"])
    let sem = DispatchSemaphore(value: 0); var ok = false
    unsafeBitCast(req, to: RequestFn.self)(service, nil) { granted in ok = granted; sem.signal() }
    sem.wait(); st = ok ? 0 : 1
  }
  if st != 0 { fail("Erlaubnis fehlt") }
}

let eng = Engine()
// wait until the overlay's own audio is known: tapping it would feed its output back into itself
var own: [AudioObjectID] = []
for _ in 0..<60 {
  own = procs().filter { $0.own }.map { $0.id }.sorted()
  if !own.isEmpty { break }
  usleep(50_000)
}
if own.isEmpty { fail("eigener Ton nicht gefunden") }
eng.start(own)

// keep the exclusion current (the overlay may start more audio processes). A new output device needs no new tap:
// the tap takes every app wherever it plays, and the old device keeps the clock. Rebuilding it would unmute the apps
// for a moment (louder, doubled). Only when that device is gone (unplugged) does it start again on the current one.
func check() {
  let ps = procs()
  let ex = ps.filter { $0.own }.map { $0.id }.sorted()
  let alive: UInt32 = read(eng.outDev, kAudioDevicePropertyDeviceIsAlive, UInt32(0))
  if (!ex.isEmpty && ex != eng.excluded) || alive == 0 { eng.start(ex.isEmpty ? eng.excluded : ex) }
}
var pa = addr(kAudioHardwarePropertyProcessObjectList)
AudioObjectAddPropertyListenerBlock(SYS, &pa, DispatchQueue.main) { _, _ in check() }
var da = addr(kAudioHardwarePropertyDefaultOutputDevice)
AudioObjectAddPropertyListenerBlock(SYS, &da, DispatchQueue.main) { _, _ in check() }

let timer = DispatchSource.makeTimerSource(queue: .main)
timer.schedule(deadline: .now() + 1, repeating: 1)
timer.setEventHandler {
  if getppid() == 1 { eng.stop(); exit(0) } // the overlay is gone
  check()
  let apps = procs().filter { !$0.own && $0.out }.map { $0.bundle }
  let (pk, fr) = eng.takePeak()
  log(["ev": "lvl", "peak": Double(pk), "frames": fr, "apps": apps]) // frames: what really arrived in this second
}
timer.resume()
signal(SIGTERM, SIG_IGN); signal(SIGINT, SIG_IGN)
let sigs = [SIGTERM, SIGINT].map { s -> DispatchSourceSignal in
  let src = DispatchSource.makeSignalSource(signal: s, queue: .main)
  src.setEventHandler { eng.stop(); exit(0) }
  src.resume(); return src
}
dispatchMain()
