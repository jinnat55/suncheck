// Minimal EXIF reader: DateTimeOriginal (or DateTime) from the first 128 KB of a JPEG.
export async function readExifDate(file) {
  try {
    const buf = await file.slice(0, 131072).arrayBuffer(), v = new DataView(buf);
    if (v.getUint16(0) !== 0xFFD8) return null;
    let o = 2;
    while (o < v.byteLength - 4) {
      const marker = v.getUint16(o), len = v.getUint16(o + 2);
      if (marker === 0xFFE1 && v.getUint32(o + 4) === 0x45786966) return parseTiff(v, o + 10);
      if ((marker & 0xFF00) !== 0xFF00) break;
      o += 2 + len;
    }
  } catch { /* fall through */ }
  return null;
}
function parseTiff(v, t) {
  const le = v.getUint16(t) === 0x4949, u16 = (p) => v.getUint16(p, le), u32 = (p) => v.getUint32(p, le);
  const str = (p, n) => { let s = ""; for (let i = 0; i < n - 1; i++) s += String.fromCharCode(v.getUint8(p + i)); return s; };
  const readIfd = (ifd, want) => {
    const n = u16(t + ifd), out = {};
    for (let i = 0; i < n; i++) {
      const e = t + ifd + 2 + i * 12, tag = u16(e), type = u16(e + 2), cnt = u32(e + 4);
      if (!want.includes(tag)) continue;
      out[tag] = type === 2 ? str(cnt > 4 ? t + u32(e + 8) : e + 8, cnt) : u32(e + 8);
    }
    return out;
  };
  const ifd0 = readIfd(u32(t + 4), [0x0132, 0x8769]);
  const exif = ifd0[0x8769] ? readIfd(ifd0[0x8769], [0x9003]) : {};
  return normalize(exif[0x9003] || ifd0[0x0132]);
}
function normalize(s) {
  const m = s && /^(\d{4}):(\d\d):(\d\d) (\d\d):(\d\d):(\d\d)/.exec(s);
  return m ? Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]) : null;
}
export function parseTimestamp(s) {
  const m = /^(\d{4})-(\d\d)-(\d\d)[ T](\d\d):(\d\d)(?::(\d\d))?/.exec(s.trim());
  if (m) return Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +(m[6] || 0));
  const u = /^(\d{1,2})\/(\d{1,2})\/(\d{4})[ T](\d{1,2}):(\d\d)(?::(\d\d))?/.exec(s.trim());   // US style
  return u ? Date.UTC(+u[3], +u[1] - 1, +u[2], +u[4], +u[5], +(u[6] || 0)) : null;
}
