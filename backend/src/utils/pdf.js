// Makes a simple PDF file with plain text, using no library.
//
// A PDF is a text format made of numbered "objects": the page, the font, the
// text to draw, and an index (xref) that says where each object starts in the
// file. This file builds those pieces in order.
//
// Limits: plain text only, Helvetica font, A4 pages, characters outside
// basic ASCII are replaced with "?".

const PAGE_WIDTH = 595;
const PAGE_HEIGHT = 842;
const LINES_PER_PAGE = 44;

// Escapes characters that have a meaning inside a PDF text string.
const escapeText = (value) =>
  String(value)
    .replace(/[^\x20-\x7e]/g, '?')
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');

// lines: array of { text, size?, bold? }. Lines are split across pages automatically.
export function buildPdf(lines) {
  const pages = [];
  for (let i = 0; i < lines.length; i += LINES_PER_PAGE) pages.push(lines.slice(i, i + LINES_PER_PAGE));
  if (pages.length === 0) pages.push([]);

  // Object 1: catalog. Object 2: page list. Object 3: font.
  // Then, for each page: a page object and a content object.
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    `<< /Type /Pages /Kids [${pages.map((_, i) => `${4 + i * 2} 0 R`).join(' ')}] /Count ${pages.length} >>`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
  ];

  pages.forEach((pageLines, i) => {
    const pageNumber = 4 + i * 2;
    const contentNumber = pageNumber + 1;

    let y = PAGE_HEIGHT - 60;
    const drawing = pageLines
      .map((line) => {
        const size = line.size ?? 11;
        const command = `BT /F1 ${size} Tf 50 ${y} Td (${escapeText(line.text)}) Tj ET`;
        y -= size + 9;
        return command;
      })
      .join('\n');

    objects.push(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_WIDTH} ${PAGE_HEIGHT}] ` +
        `/Resources << /Font << /F1 3 0 R >> >> /Contents ${contentNumber} 0 R >>`
    );
    objects.push(`<< /Length ${drawing.length} >>\nstream\n${drawing}\nendstream`);
  });

  // Build the file, remembering where each object starts.
  let output = '%PDF-1.4\n';
  const offsets = [];
  objects.forEach((body, index) => {
    offsets.push(output.length);
    output += `${index + 1} 0 obj\n${body}\nendobj\n`;
  });

  const xrefStart = output.length;
  // Each index entry must be exactly 20 characters long.
  output += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (const offset of offsets) output += `${String(offset).padStart(10, '0')} 00000 n \n`;
  output += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF\n`;

  return Buffer.from(output, 'latin1');
}
