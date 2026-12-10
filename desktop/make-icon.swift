// Draws the app icon from the KAYATO logo photo (assets/kayato-icon.webp): the photo fills a rounded square on
// Apple's 1024-px icon grid (824 px body, 100 px margin, soft shadow), saved as PNG. Called by build.mjs.
// Usage: swift make-icon.swift <logo image> <out.png>
import AppKit

let args = CommandLine.arguments
guard args.count == 3, let logo = NSImage(contentsOfFile: args[1]),
      let src = logo.cgImage(forProposedRect: nil, context: nil, hints: nil) else {
  FileHandle.standardError.write("Logo nicht lesbar\n".data(using: .utf8)!); exit(1)
}
let S = 1024, body = CGRect(x: 100, y: 100, width: 824, height: 824), radius: CGFloat = 185
let cs = CGColorSpace(name: CGColorSpace.sRGB)!
guard let ctx = CGContext(data: nil, width: S, height: S, bitsPerComponent: 8, bytesPerRow: 0, space: cs,
                          bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue) else { exit(1) }
let shape = CGPath(roundedRect: body, cornerWidth: radius, cornerHeight: radius, transform: nil)
ctx.saveGState()
ctx.setShadow(offset: CGSize(width: 0, height: -10), blur: 28, color: CGColor(gray: 0, alpha: 0.35))
ctx.addPath(shape); ctx.setFillColor(CGColor(gray: 0.2, alpha: 1)); ctx.fillPath()
ctx.restoreGState()
ctx.addPath(shape); ctx.clip()
// the badge sits in the middle of the photo: crop to a square around it, a little tighter than the photo
let w = CGFloat(src.width), h = CGFloat(src.height), side = min(w, h) * 0.86
let crop = src.cropping(to: CGRect(x: (w - side) / 2, y: (h - side) / 2, width: side, height: side)) ?? src
ctx.interpolationQuality = .high
ctx.draw(crop, in: body)
// a thin light edge, like the glass rim of macOS icons
ctx.addPath(shape); ctx.setStrokeColor(CGColor(gray: 1, alpha: 0.18)); ctx.setLineWidth(4); ctx.strokePath()
guard let out = ctx.makeImage(), let png = NSBitmapImageRep(cgImage: out).representation(using: .png, properties: [:]) else { exit(1) }
try! png.write(to: URL(fileURLWithPath: args[2]))
