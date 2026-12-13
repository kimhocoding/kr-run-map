/**
 * Tiny zero-dependency JPEG EXIF reader (DateTimeOriginal + GPS Lat/Lng).
 * Gracefully returns null for PNG/WebP/HEIC or stripped images without ever throwing.
 */

export interface PhotoExifResult {
  dateIso?: string; // YYYY-MM-DD
  lat?: number;
  lng?: number;
}

function readAscii(view: DataView, offset: number, length: number): string {
  let out = "";
  for (let i = 0; i < length; i++) {
    if (offset + i >= view.byteLength) break;
    const code = view.getUint8(offset + i);
    if (code === 0) break;
    out += String.fromCharCode(code);
  }
  return out.trim();
}

function readRational(view: DataView, offset: number, little: boolean): number {
  if (offset + 8 > view.byteLength) return 0;
  const num = view.getUint32(offset, little);
  const den = view.getUint32(offset + 4, little);
  return den === 0 ? 0 : num / den;
}

function readDms(view: DataView, offset: number, little: boolean): number | null {
  if (offset + 24 > view.byteLength) return null;
  const deg = readRational(view, offset, little);
  const min = readRational(view, offset + 8, little);
  const sec = readRational(view, offset + 16, little);
  const val = deg + min / 60 + sec / 3600;
  return Number.isFinite(val) && val > 0 ? val : null;
}

export async function extractPhotoExif(file: File): Promise<PhotoExifResult | null> {
  try {
    // Only scan first 128KB (EXIF APP1 lives near header)
    const slice = file.slice(0, 131072);
    const buffer = await slice.arrayBuffer();
    const view = new DataView(buffer);

    if (view.byteLength < 12 || view.getUint16(0, false) !== 0xffd8) {
      return null; // Not JPEG
    }

    let offset = 2;
    while (offset + 4 < view.byteLength) {
      const marker = view.getUint16(offset, false);
      offset += 2;
      if (marker === 0xffe1) {
        // APP1
        if (offset + 10 > view.byteLength) return null;
        if (readAscii(view, offset + 2, 4) !== "Exif") return null;

        const tiffStart = offset + 8;
        const endian = view.getUint16(tiffStart, false);
        const little = endian === 0x4949;
        if (!little && endian !== 0x4d4d) return null;

        const firstIfdOffset = view.getUint32(tiffStart + 4, little);
        const ifd0 = tiffStart + firstIfdOffset;
        if (ifd0 + 2 > view.byteLength) return null;

        const result: PhotoExifResult = {};
        let exifIfdPtr = 0;
        let gpsIfdPtr = 0;

        const entries0 = view.getUint16(ifd0, little);
        for (let i = 0; i < entries0; i++) {
          const entry = ifd0 + 2 + i * 12;
          if (entry + 12 > view.byteLength) break;
          const tag = view.getUint16(entry, little);
          if (tag === 0x8769) {
            exifIfdPtr = tiffStart + view.getUint32(entry + 8, little);
          } else if (tag === 0x8825) {
            gpsIfdPtr = tiffStart + view.getUint32(entry + 8, little);
          } else if (tag === 0x0132 && !result.dateIso) {
            const count = view.getUint32(entry + 4, little);
            const valOff = tiffStart + view.getUint32(entry + 8, little);
            const rawDate = readAscii(view, valOff, count);
            const m = rawDate.match(/^(\d{4}):(\d{2}):(\d{2})/);
            if (m) result.dateIso = `${m[1]}-${m[2]}-${m[3]}`;
          }
        }

        // Exif SubIFD -> DateTimeOriginal (0x9003)
        if (exifIfdPtr && exifIfdPtr + 2 < view.byteLength) {
          const count = view.getUint16(exifIfdPtr, little);
          for (let i = 0; i < count; i++) {
            const entry = exifIfdPtr + 2 + i * 12;
            if (entry + 12 > view.byteLength) break;
            const tag = view.getUint16(entry, little);
            if (tag === 0x9003 || tag === 0x9004) {
              const len = view.getUint32(entry + 4, little);
              const valOff = tiffStart + view.getUint32(entry + 8, little);
              const rawDate = readAscii(view, valOff, len);
              const m = rawDate.match(/^(\d{4}):(\d{2}):(\d{2})/);
              if (m) {
                result.dateIso = `${m[1]}-${m[2]}-${m[3]}`;
                break;
              }
            }
          }
        }

        // GPS IFD
        if (gpsIfdPtr && gpsIfdPtr + 2 < view.byteLength) {
          const count = view.getUint16(gpsIfdPtr, little);
          let latRef = "N";
          let lngRef = "E";
          let latVal: number | null = null;
          let lngVal: number | null = null;

          for (let i = 0; i < count; i++) {
            const entry = gpsIfdPtr + 2 + i * 12;
            if (entry + 12 > view.byteLength) break;
            const tag = view.getUint16(entry, little);
            if (tag === 0x0001) {
              latRef = readAscii(view, entry + 8, 2);
            } else if (tag === 0x0002) {
              latVal = readDms(view, tiffStart + view.getUint32(entry + 8, little), little);
            } else if (tag === 0x0003) {
              lngRef = readAscii(view, entry + 8, 2);
            } else if (tag === 0x0004) {
              lngVal = readDms(view, tiffStart + view.getUint32(entry + 8, little), little);
            }
          }

          if (latVal !== null && lngVal !== null) {
            const signedLat = latRef === "S" ? -latVal : latVal;
            const signedLng = lngRef === "W" ? -lngVal : lngVal;
            if (signedLat >= -90 && signedLat <= 90 && signedLng >= -180 && signedLng <= 180) {
              result.lat = Number(signedLat.toFixed(5));
              result.lng = Number(signedLng.toFixed(5));
            }
          }
        }

        return result.dateIso || result.lat !== undefined ? result : null;
      } else if ((marker & 0xff00) !== 0xff00) {
        break;
      } else {
        if (offset + 2 > view.byteLength) break;
        const size = view.getUint16(offset, false);
        offset += size;
      }
    }
    return null;
  } catch {
    return null;
  }
}
