// The project's small XLSX writer needs only these little-endian byte operations on both the server and client.
export class Bytes extends Uint8Array {
  static alloc(n: number) {
    return new Bytes(n);
  }
  static encode(text: string) {
    return new Bytes(new TextEncoder().encode(text));
  }
  static concat(chunks: Bytes[]) {
    const result = Bytes.alloc(chunks.reduce((s, x) => s + x.length, 0));
    let offset = 0;
    for (const c of chunks) {
      result.set(c, offset);
      offset += c.length;
    }
    return result;
  }
  writeUInt16LE(n: number, p = 0) {
    new DataView(this.buffer).setUint16(p, n, true);
  }
  writeUInt32LE(n: number, p = 0) {
    new DataView(this.buffer).setUint32(p, n, true);
  }
  copy(to: Bytes, offset: number, from: number, end: number) {
    to.set(this.slice(from, end), offset);
  }
}

type Cell = string | number | null;
const xml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
const main = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
const office = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const packageRelationships = "http://schemas.openxmlformats.org/package/2006/relationships";

function escapeXml(value: string) {
  return value
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

function columnName(index: number) {
  let name = "";
  for (let column = index + 1; column > 0; column = Math.floor((column - 1) / 26)) {
    name = String.fromCharCode(65 + ((column - 1) % 26)) + name;
  }
  return name;
}

// XLSX is a ZIP package. These small XML parts use the ZIP stored method.
function zip(parts: Record<string, string>) {
  const local: Bytes[] = [];
  const directory: Bytes[] = [];
  let offset = 0;
  let directorySize = 0;
  for (const [path, content] of Object.entries(parts)) {
    const name = Bytes.encode(path);
    const data = Bytes.encode(xml + content);
    let crc = 0xffffffff;
    for (const byte of data) {
      crc ^= byte;
      for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
    }
    crc = (crc ^ 0xffffffff) >>> 0;

    const entry = Bytes.alloc(30);
    entry.writeUInt32LE(0x04034b50);
    entry.writeUInt16LE(20, 4);
    entry.writeUInt16LE(33, 12); // DOS date: 1980-01-01
    entry.writeUInt32LE(crc, 14);
    entry.writeUInt32LE(data.length, 18);
    entry.writeUInt32LE(data.length, 22);
    entry.writeUInt16LE(name.length, 26);
    local.push(entry, name, data);

    const reference = Bytes.alloc(46);
    reference.writeUInt32LE(0x02014b50);
    reference.writeUInt16LE(20, 4);
    entry.copy(reference, 6, 4, 30);
    reference.writeUInt32LE(offset, 42);
    directory.push(reference, name);
    offset += entry.length + name.length + data.length;
    directorySize += reference.length + name.length;
  }

  const end = Bytes.alloc(22);
  end.writeUInt32LE(0x06054b50);
  end.writeUInt16LE(Object.keys(parts).length, 8);
  end.writeUInt16LE(Object.keys(parts).length, 10);
  end.writeUInt32LE(directorySize, 12);
  end.writeUInt32LE(offset, 16);
  return Bytes.concat([...local, ...directory, end]);
}

export function createAttendanceWorkbook(
  headers: string[],
  rows: Cell[][],
  sheet: "Monthly Attendance" | "Company Reports" = "Monthly Attendance",
) {
  if (headers.length > 16384) throw new Error("Too many columns for Excel.");
  const columns = headers.map((_, index) => columnName(index));
  const contents = [headers, ...rows]
    .map((row, index) => {
      const number = index + 1;
      const cells = row
        .map((value, column) => {
          if (value === null) return "";
          const address = columns[column] + number;
          return typeof value === "number"
            ? `<c r="${address}"><v>${value}</v></c>`
            : `<c r="${address}" t="inlineStr"><is><t xml:space="preserve">${escapeXml(value)}</t></is></c>`;
        })
        .join("");
      return `<row r="${number}">${cells}</row>`;
    })
    .join("");

  return zip({
    "[Content_Types].xml":
      '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>',
    "_rels/.rels": `<Relationships xmlns="${packageRelationships}"><Relationship Id="rId1" Type="${office}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    "xl/workbook.xml": `<workbook xmlns="${main}" xmlns:r="${office}"><bookViews><workbookView/></bookViews><sheets><sheet name="${sheet}" sheetId="1" r:id="rId1"/></sheets></workbook>`,
    "xl/_rels/workbook.xml.rels": `<Relationships xmlns="${packageRelationships}"><Relationship Id="rId1" Type="${office}/worksheet" Target="worksheets/sheet1.xml"/></Relationships>`,
    "xl/worksheets/sheet1.xml": `<worksheet xmlns="${main}"><sheetViews><sheetView workbookViewId="0"><pane xSplit="2" ySplit="1" topLeftCell="C2" activePane="bottomRight" state="frozen"/></sheetView></sheetViews><cols><col min="1" max="2" width="15" customWidth="1"/>${headers.length > 2 ? `<col min="3" max="${headers.length}" width="28" customWidth="1"/>` : ""}</cols><sheetData>${contents}</sheetData><autoFilter ref="A1:${columns.at(-1)}${rows.length + 1}"/></worksheet>`,
  });
}
