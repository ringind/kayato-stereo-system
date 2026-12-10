// kayato-out: lists the Mac's sound outputs and sets which one the Mac plays through (the A-676 SPEAKERS selector).
//
//   kayato-out list       stdout: JSON {"current": uid, "devices": [{"uid", "name"}]}  (devices that can play sound)
//   kayato-out set <uid>  makes that device the Mac's sound output; stdout: JSON {"ok": true} or {"err": "..."}
import Foundation
import CoreAudio

let SYS = AudioObjectID(kAudioObjectSystemObject)
func addr(_ sel: AudioObjectPropertySelector, _ scope: AudioObjectPropertyScope = kAudioObjectPropertyScopeGlobal) -> AudioObjectPropertyAddress {
  AudioObjectPropertyAddress(mSelector: sel, mScope: scope, mElement: kAudioObjectPropertyElementMain)
}
func out(_ d: [String: Any]) -> Never {
  if let j = try? JSONSerialization.data(withJSONObject: d), let s = String(data: j, encoding: .utf8) { print(s) }
  exit(d["err"] == nil ? 0 : 1)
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
func outChannels(_ id: AudioDeviceID) -> Int {
  var a = addr(kAudioDevicePropertyStreamConfiguration, kAudioDevicePropertyScopeOutput), size: UInt32 = 0
  guard AudioObjectGetPropertyDataSize(id, &a, 0, nil, &size) == noErr, size > 0 else { return 0 }
  let p = UnsafeMutableRawPointer.allocate(byteCount: Int(size), alignment: MemoryLayout<AudioBufferList>.alignment)
  defer { p.deallocate() }
  guard AudioObjectGetPropertyData(id, &a, 0, nil, &size, p) == noErr else { return 0 }
  return UnsafeMutableAudioBufferListPointer(p.assumingMemoryBound(to: AudioBufferList.self)).reduce(0) { $0 + Int($1.mNumberChannels) }
}
func current() -> AudioDeviceID {
  var a = addr(kAudioHardwarePropertyDefaultOutputDevice), id = AudioDeviceID(0), size = UInt32(MemoryLayout<AudioDeviceID>.size)
  AudioObjectGetPropertyData(SYS, &a, 0, nil, &size, &id)
  return id
}
// the outputs a person can pick: those with output channels, without the system's own hidden helpers
func outputs() -> [(id: AudioDeviceID, uid: String, name: String)] {
  devices().compactMap { id in
    guard outChannels(id) > 0, let uid = string(id, kAudioDevicePropertyDeviceUID), let name = string(id, kAudioObjectPropertyName),
          !uid.hasPrefix("CADefaultDeviceAggregate"), name != "KAYATO Stereo System" else { return nil }
    return (id, uid, name)
  }
}

let args = CommandLine.arguments
switch args.count > 1 ? args[1] : "" {
case "list":
  let cur = current(), list = outputs()
  out(["current": list.first { $0.id == cur }?.uid ?? "", "devices": list.map { ["uid": $0.uid, "name": $0.name] }])
case "set" where args.count > 2:
  guard let d = outputs().first(where: { $0.uid == args[2] }) else { out(["err": "Ausgabegerät nicht gefunden"]) }
  var a = addr(kAudioHardwarePropertyDefaultOutputDevice), id = d.id
  let e = AudioObjectSetPropertyData(SYS, &a, 0, nil, UInt32(MemoryLayout<AudioDeviceID>.size), &id)
  if e != noErr { out(["err": "Umschalten abgelehnt (\(e))"]) }
  out(["ok": true, "name": d.name])
default:
  out(["err": "kayato-out list | set <uid>"])
}
