import PDFDocument from "pdfkit";
import { inflateSync } from "node:zlib";

const pngSignature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

export function validateReceiptLogo(data) {
  try {
    if (!Buffer.isBuffer(data) || data.length < 24) return null;
    const png = data.subarray(0, 8).equals(pngSignature);
    const jpeg = data[0] === 0xff && data[1] === 0xd8 && data[data.length - 2] === 0xff && data[data.length - 1] === 0xd9;
    if (!png && !jpeg) return null;

    if (png) {
      let offset = 8;
      let ended = false;
      const chunks = [];
      while (offset + 12 <= data.length) {
        const length = data.readUInt32BE(offset);
        const end = offset + length + 12;
        if (end > data.length) return null;
        const type = data.toString("ascii", offset + 4, offset + 8);
        if (offset === 8 && (type !== "IHDR" || length !== 13)) return null;
        if (type === "IDAT") chunks.push(data.subarray(offset + 8, offset + 8 + length));
        if (type === "IEND") { ended = length === 0 && end === data.length; break; }
        offset = end;
      }
      if (!ended || !chunks.length) return null;
      const width = data.readUInt32BE(16);
      const height = data.readUInt32BE(20);
      if (!width || !height || width > 2048 || height > 2048 || width * height > 4_000_000) return null;
      inflateSync(Buffer.concat(chunks), { maxOutputLength: 32 * 1024 * 1024 });
    }

    const document = new PDFDocument({ autoFirstPage: false });
    const image = document.openImage(data);
    if (!image.width || !image.height || image.width > 2048 || image.height > 2048 || image.width * image.height > 4_000_000) return null;
    return png ? "image/png" : "image/jpeg";
  } catch {
    return null;
  }
}