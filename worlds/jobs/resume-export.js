const textEncoder = new TextEncoder();
const xmlDeclaration = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
const wordNamespace = "http://schemas.openxmlformats.org/wordprocessingml/2006/main";
const relationshipsNamespace = "http://schemas.openxmlformats.org/package/2006/relationships";
const officeRelationships = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const contentTypes = "http://schemas.openxmlformats.org/package/2006/content-types";
const utf8Flag = 0x0800;
const dosDate = 0x0021; // 1 January 1980 is the first date representable in a ZIP header.

export const DOCX_MIME = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

const sectionHeadings = new Set([
  "PROFESSIONAL SUMMARY",
  "RELEVANT SKILLS AND EXPERIENCE",
  "EMPLOYMENT EXPERIENCE",
  "ADDITIONAL SKILLS",
  "EDUCATION AND QUALIFICATIONS"
]);

const contents = `${xmlDeclaration}<Types xmlns="${contentTypes}">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
  <Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>
</Types>`;

const relationships = (name, target) => `${xmlDeclaration}<Relationships xmlns="${relationshipsNamespace}">
  <Relationship Id="rId1" Type="${officeRelationships}/${name}" Target="${target}"/>
</Relationships>`;

const styles = `${xmlDeclaration}<w:styles xmlns:w="${wordNamespace}">
  <w:style w:type="paragraph" w:default="1" w:styleId="Normal">
    <w:name w:val="Normal"/>
    <w:pPr><w:spacing w:after="90" w:line="276" w:lineRule="auto"/></w:pPr>
    <w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial"/><w:sz w:val="22"/><w:szCs w:val="22"/></w:rPr>
  </w:style>
  <w:style w:type="paragraph" w:styleId="Title">
    <w:name w:val="Title"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/>
    <w:pPr><w:keepNext/><w:spacing w:after="120"/></w:pPr>
    <w:rPr><w:b/><w:sz w:val="40"/><w:szCs w:val="40"/></w:rPr>
  </w:style>
  <w:style w:type="paragraph" w:styleId="Heading1">
    <w:name w:val="heading 1"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:qFormat/>
    <w:pPr><w:keepNext/><w:spacing w:before="180" w:after="90"/><w:outlineLvl w:val="0"/></w:pPr>
    <w:rPr><w:b/><w:sz w:val="24"/><w:szCs w:val="24"/></w:rPr>
  </w:style>
</w:styles>`;

function xmlText(value) {
  const escaped = { "&": "&amp;", "<": "&lt;", ">": "&gt;" };
  return value
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, "")
    .replace(/[&<>]/g, (character) => escaped[character]);
}

function documentXml(text, resume) {
  const lines = text.trimEnd().split(/\r?\n/);
  const paragraphs = lines.map((line, index) => {
    const style = resume && index === 0 ? "Title" : resume && sectionHeadings.has(line) ? "Heading1" : "Normal";
    return `<w:p><w:pPr><w:pStyle w:val="${style}"/></w:pPr><w:r><w:t xml:space="preserve">${xmlText(line)}</w:t></w:r></w:p>`;
  }).join("");
  return `${xmlDeclaration}<w:document xmlns:w="${wordNamespace}"><w:body>${paragraphs}
    <w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="950" w:right="1050" w:bottom="950" w:left="1050" w:header="420" w:footer="420" w:gutter="0"/></w:sectPr>
  </w:body></w:document>`;
}

const crcTable = Uint32Array.from({ length: 256 }, (_, index) => {
  let value = index;
  for (let bit = 0; bit < 8; bit++) value = (value >>> 1) ^ (value & 1 ? 0xedb88320 : 0);
  return value;
});

function crc32(bytes) {
  let crc = 0xffffffff;
  for (const byte of bytes) crc = crcTable[(crc ^ byte) & 255] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

function zipHeader(length, signature) {
  const view = new DataView(new ArrayBuffer(length));
  view.setUint32(0, signature, true);
  return view;
}

// DOCX is an Open Packaging Convention ZIP. These files use stored entries to
// keep the browser export synchronous and independent of compression libraries.
function zipPackage(parts) {
  const content = [];
  const directory = [];
  let contentLength = 0;
  let directoryLength = 0;

  for (const [path, xml] of parts) {
    const name = textEncoder.encode(path);
    const body = textEncoder.encode(xml);
    const crc = crc32(body);
    const local = zipHeader(30, 0x04034b50);
    local.setUint16(4, 20, true);
    local.setUint16(6, utf8Flag, true);
    local.setUint16(12, dosDate, true);
    local.setUint32(14, crc, true);
    local.setUint32(18, body.length, true);
    local.setUint32(22, body.length, true);
    local.setUint16(26, name.length, true);

    const central = zipHeader(46, 0x02014b50);
    central.setUint16(4, 20, true);
    central.setUint16(6, 20, true);
    central.setUint16(8, utf8Flag, true);
    central.setUint16(14, dosDate, true);
    central.setUint32(16, crc, true);
    central.setUint32(20, body.length, true);
    central.setUint32(24, body.length, true);
    central.setUint16(28, name.length, true);
    central.setUint32(42, contentLength, true);

    content.push(local.buffer, name, body);
    directory.push(central.buffer, name);
    contentLength += local.byteLength + name.length + body.length;
    directoryLength += central.byteLength + name.length;
  }

  const end = zipHeader(22, 0x06054b50);
  end.setUint16(8, parts.length, true);
  end.setUint16(10, parts.length, true);
  end.setUint32(12, directoryLength, true);
  end.setUint32(16, contentLength, true);
  return new Blob([...content, ...directory, end.buffer], { type: DOCX_MIME });
}

export function makeDocx(text, { resume = false } = {}) {
  return zipPackage([
    ["[Content_Types].xml", contents],
    ["_rels/.rels", relationships("officeDocument", "word/document.xml")],
    ["word/document.xml", documentXml(text, resume)],
    ["word/_rels/document.xml.rels", relationships("styles", "styles.xml")],
    ["word/styles.xml", styles]
  ]);
}
