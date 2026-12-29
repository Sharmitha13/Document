import {
  AlignmentType,
  BorderStyle,
  Document,
  Footer,
  Header,
  HeadingLevel,
  Packer,
  PageBreak,
  PageNumber,
  Paragraph,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from 'docx';
import PDFDocument from 'pdfkit';
import type { AppSettings, DocumentationRecord } from '../src/shared/types.ts';

function slugifyFilename(title: string): string {
  return (
    title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '')
      .slice(0, 64) || 'project-documentation'
  );
}

export function getExportFilename(doc: DocumentationRecord, ext: string): string {
  return `${slugifyFilename(doc.title)}.${ext}`;
}

function buildTocLines(doc: DocumentationRecord): string[] {
  return doc.sections
    .filter((s) => s.title !== 'Title Page' && s.title !== 'Table of Contents')
    .map((s, idx) => `${idx + 1}. ${s.title}`);
}

export function buildMarkdownExport(doc: DocumentationRecord, settings: AppSettings): string {
  const lines: string[] = [];
  const p = doc.projectInput;

  if (settings.includeTitlePage) {
    lines.push(`# ${doc.title}`);
    lines.push('');
    if (p.domain) lines.push(`**Domain:** ${p.domain}`);
    lines.push(`**Template:** ${doc.templateName}`);
    if (p.taskId) lines.push(`**Task ID:** ${p.taskId}`);
    if (p.internshipName) lines.push(`**Program:** ${p.internshipName}`);
    if (p.organization) lines.push(`**Organization:** ${p.organization}`);
    if (p.authorName) {
      lines.push(`**Author:** ${p.authorName}${p.authorCode ? ` (${p.authorCode})` : ''}`);
    }
    lines.push(`**Updated:** ${new Date(doc.updatedAt).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}`);
    lines.push('');
    lines.push('---');
    lines.push('');
  }

  if (settings.includeToc) {
    lines.push('## Table of Contents');
    lines.push('');
    for (const line of buildTocLines(doc)) {
      lines.push(`- ${line}`);
    }
    lines.push('');
    lines.push('---');
    lines.push('');
  }

  let sectionCounter = 1;
  for (const section of doc.sections) {
    if (section.title === 'Title Page' || section.title === 'Table of Contents') continue;
    lines.push(`## ${sectionCounter}. ${section.title}`);
    lines.push('');
    if (section.title === 'References' && doc.references.length > 0 && !section.content.trim()) {
      doc.references.forEach((ref, i) => lines.push(`${i + 1}. ${ref}`));
    } else if (section.content.trim()) {
      lines.push(section.content.trim());
    } else {
      lines.push('*[Section pending author input or AI generation.]*');
    }
    if (section.title === 'References' && doc.references.length > 0 && section.content.trim()) {
      lines.push('');
      lines.push('### Saved Bibliography Entries');
      lines.push('');
      doc.references.forEach((ref, i) => lines.push(`${i + 1}. ${ref}`));
    }
    lines.push('');
    sectionCounter += 1;
  }

  if (doc.diagramSuggestions.length > 0) {
    lines.push('---');
    lines.push('');
    lines.push('## Appendix: Recommended Figures and Diagrams');
    lines.push('');
    for (const diag of doc.diagramSuggestions) {
      lines.push(`### ${diag.title} (${diag.type})`);
      lines.push(`*Suggested placement: ${diag.sectionTitle}*`);
      lines.push('');
      lines.push(diag.description);
      lines.push('');
      lines.push('```mermaid');
      lines.push(diag.mermaidSnippet);
      lines.push('```');
      lines.push('');
    }
  }

  return lines.join('\n');
}

function stripInlineMd(text: string): string {
  return text
    .replace(/\*\*(.*?)\*\*/g, '$1')
    .replace(/\*(.*?)\*/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1');
}

export function buildTxtExport(doc: DocumentationRecord, settings: AppSettings): string {
  const md = buildMarkdownExport(doc, settings);
  return md
    .replace(/^# (.*)$/gm, (_, t: string) => `${t.toUpperCase()}\n${'='.repeat(Math.min(72, t.length))}`)
    .replace(/^## (.*)$/gm, (_, t: string) => `\n${t}\n${'-'.repeat(Math.min(72, t.length))}`)
    .replace(/^### (.*)$/gm, (_, t: string) => `\n${t}`)
    .replace(/```mermaid[\s\S]*?```/g, '[Mermaid diagram snippet omitted in plain text export — see Markdown export]')
    .replace(/\*\*(.*?)\*\*/g, '$1')
    .replace(/\*(.*?)\*/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/^---$/gm, '='.repeat(60))
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

interface ParsedTable {
  rows: string[][];
}

function parseMarkdownTable(lines: string[], startIndex: number): { table: ParsedTable; nextIndex: number } | null {
  const rowLines: string[] = [];
  let i = startIndex;
  while (i < lines.length && lines[i].trim().startsWith('|') && lines[i].trim().endsWith('|')) {
    rowLines.push(lines[i].trim());
    i += 1;
  }
  if (rowLines.length < 2) return null;
  const rows = rowLines
    .filter((line) => !/^\|[\s:|-]+\|$/.test(line))
    .map((line) =>
      line
        .slice(1, -1)
        .split('|')
        .map((cell) => stripInlineMd(cell.trim()))
    );
  if (rows.length === 0) return null;
  return { table: { rows }, nextIndex: i };
}

export async function buildPdfBuffer(doc: DocumentationRecord, settings: AppSettings): Promise<Buffer> {
  return new Promise<Buffer>((resolve, reject) => {
    const pageSize = settings.paperSize === 'Letter' ? 'LETTER' : 'A4';
    const pdf = new PDFDocument({
      size: pageSize,
      margins: { top: 64, bottom: 64, left: 60, right: 60 },
      bufferPages: true,
      info: {
        Title: doc.title,
        Author: doc.projectInput.authorName || settings.authorName,
        Subject: doc.templateName,
        Creator: 'AI Project Documentation Assistant',
      },
    });

    const chunks: Buffer[] = [];
    pdf.on('data', (chunk: Buffer) => chunks.push(chunk));
    pdf.on('end', () => resolve(Buffer.concat(chunks)));
    pdf.on('error', reject);

    const contentWidth = pdf.page.width - pdf.page.margins.left - pdf.page.margins.right;
    const navy = '#0F172A';
    const accent = '#3730A3';
    const bodyColor = '#1E293B';
    const muted = '#64748B';

    // Title Page
    if (settings.includeTitlePage) {
      pdf.rect(0, 0, pdf.page.width, 16).fill(navy);
      pdf.rect(0, 16, pdf.page.width, 4).fill(accent);

      pdf.y = 140;
      pdf
        .font('Helvetica')
        .fontSize(11)
        .fillColor(accent)
        .text(doc.templateName.toUpperCase(), { align: 'left', characterSpacing: 1.4 });

      pdf.moveDown(0.8);
      pdf
        .font('Helvetica-Bold')
        .fontSize(26)
        .fillColor(navy)
        .text(doc.title, { align: 'left', lineGap: 4 });

      if (doc.projectInput.domain) {
        pdf.moveDown(0.6);
        pdf.font('Helvetica').fontSize(13).fillColor(muted).text(doc.projectInput.domain);
      }

      pdf.moveDown(2);
      pdf
        .strokeColor('#CBD5E1')
        .lineWidth(1)
        .moveTo(pdf.page.margins.left, pdf.y)
        .lineTo(pdf.page.width - pdf.page.margins.right, pdf.y)
        .stroke();

      pdf.moveDown(2);

      const metaRows: Array<[string, string]> = [];
      if (doc.projectInput.taskId) metaRows.push(['Task ID', doc.projectInput.taskId]);
      if (doc.projectInput.internshipName) metaRows.push(['Program', doc.projectInput.internshipName]);
      if (doc.projectInput.organization) metaRows.push(['Organization', doc.projectInput.organization]);
      if (doc.projectInput.authorName) {
        metaRows.push([
          'Submitted By',
          `${doc.projectInput.authorName}${doc.projectInput.authorCode ? ` (${doc.projectInput.authorCode})` : ''}`,
        ]);
      }
      metaRows.push([
        'Date Generated',
        new Date(doc.updatedAt).toLocaleDateString('en-US', {
          year: 'numeric',
          month: 'long',
          day: 'numeric',
        }),
      ]);
      metaRows.push(['Word Count', `${doc.wordCount.toLocaleString()} words (${doc.readingTimeMinutes} min read)`]);

      for (const [label, value] of metaRows) {
        const rowY = pdf.y;
        pdf.font('Helvetica-Bold').fontSize(10).fillColor(muted).text(label, pdf.page.margins.left, rowY, { width: 130 });
        pdf.font('Helvetica').fontSize(10.5).fillColor(bodyColor).text(value, pdf.page.margins.left + 135, rowY, { width: contentWidth - 135 });
        pdf.moveDown(0.75);
      }

      pdf.addPage();
    }

    // Table of Contents
    if (settings.includeToc) {
      pdf.font('Helvetica-Bold').fontSize(18).fillColor(navy).text('Table of Contents');
      pdf.moveDown(0.4);
      pdf
        .strokeColor('#CBD5E1')
        .lineWidth(0.75)
        .moveTo(pdf.page.margins.left, pdf.y)
        .lineTo(pdf.page.width - pdf.page.margins.right, pdf.y)
        .stroke();
      pdf.moveDown(0.9);

      const tocEntries = buildTocLines(doc);
      for (const entry of tocEntries) {
        pdf.font('Helvetica').fontSize(11).fillColor(bodyColor).text(entry, { lineGap: 5 });
      }
      pdf.addPage();
    }

    // Helper for rendering a section's Markdown cleanly in PDFKit
    const renderMarkdownBlock = (raw: string) => {
      const lines = raw.split(/\r?\n/);
      let i = 0;
      let inCodeBlock = false;
      let codeLines: string[] = [];

      while (i < lines.length) {
        const line = lines[i];
        const trimmed = line.trim();

        if (trimmed.startsWith('```')) {
          if (inCodeBlock) {
            pdf.moveDown(0.3);
            const blockText = codeLines.join('\n');
            const height = pdf.heightOfString(blockText, { width: contentWidth - 20 });
            if (pdf.y + height + 20 > pdf.page.height - pdf.page.margins.bottom) {
              pdf.addPage();
            }
            const startY = pdf.y;
            pdf.rect(pdf.page.margins.left, startY, contentWidth, height + 14).fill('#F1F5F9');
            pdf
              .font('Courier')
              .fontSize(8.5)
              .fillColor('#0F172A')
              .text(blockText, pdf.page.margins.left + 10, startY + 7, { width: contentWidth - 20 });
            pdf.y = startY + height + 22;
            inCodeBlock = false;
            codeLines = [];
          } else {
            inCodeBlock = true;
          }
          i += 1;
          continue;
        }

        if (inCodeBlock) {
          codeLines.push(line);
          i += 1;
          continue;
        }

        if (!trimmed) {
          pdf.moveDown(0.35);
          i += 1;
          continue;
        }

        if (trimmed.startsWith('|') && trimmed.endsWith('|')) {
          const parsed = parseMarkdownTable(lines, i);
          if (parsed) {
            const cols = Math.max(1, parsed.table.rows[0].length);
            const colWidth = contentWidth / cols;
            pdf.moveDown(0.25);
            for (let r = 0; r < parsed.table.rows.length; r += 1) {
              const row = parsed.table.rows[r];
              const isHeader = r === 0;
              let rowHeight = 20;
              for (let c = 0; c < cols; c += 1) {
                const cellH = pdf.heightOfString(row[c] || '', { width: colWidth - 10 });
                rowHeight = Math.max(rowHeight, cellH + 10);
              }
              if (pdf.y + rowHeight > pdf.page.height - pdf.page.margins.bottom) {
                pdf.addPage();
              }
              const rowY = pdf.y;
              for (let c = 0; c < cols; c += 1) {
                const cellX = pdf.page.margins.left + c * colWidth;
                if (isHeader) {
                  pdf.rect(cellX, rowY, colWidth, rowHeight).fill('#F1F5F9');
                }
                pdf.rect(cellX, rowY, colWidth, rowHeight).strokeColor('#CBD5E1').lineWidth(0.5).stroke();
                pdf
                  .font(isHeader ? 'Helvetica-Bold' : 'Helvetica')
                  .fontSize(8.8)
                  .fillColor(isHeader ? navy : bodyColor)
                  .text(row[c] || '', cellX + 5, rowY + 5, { width: colWidth - 10 });
              }
              pdf.y = rowY + rowHeight;
            }
            pdf.moveDown(0.5);
            i = parsed.nextIndex;
            continue;
          }
        }

        if (trimmed.startsWith('### ')) {
          pdf.moveDown(0.45);
          pdf.font('Helvetica-Bold').fontSize(11.5).fillColor(navy).text(stripInlineMd(trimmed.slice(4)));
          pdf.moveDown(0.25);
        } else if (trimmed.startsWith('## ')) {
          pdf.moveDown(0.55);
          pdf.font('Helvetica-Bold').fontSize(13).fillColor(navy).text(stripInlineMd(trimmed.slice(3)));
          pdf.moveDown(0.25);
        } else if (trimmed.startsWith('# ')) {
          pdf.moveDown(0.5);
          pdf.font('Helvetica-Bold').fontSize(14).fillColor(navy).text(stripInlineMd(trimmed.slice(2)));
          pdf.moveDown(0.3);
        } else if (/^[-*]\s+/.test(trimmed)) {
          pdf
            .font('Helvetica')
            .fontSize(10)
            .fillColor(bodyColor)
            .text(`•  ${stripInlineMd(trimmed.replace(/^[-*]\s+/, ''))}`, {
              indent: 12,
              lineGap: 3,
            });
          pdf.moveDown(0.12);
        } else if (/^\d+\.\s+/.test(trimmed)) {
          pdf
            .font('Helvetica')
            .fontSize(10)
            .fillColor(bodyColor)
            .text(stripInlineMd(trimmed), { indent: 12, lineGap: 3 });
          pdf.moveDown(0.12);
        } else {
          pdf
            .font('Helvetica')
            .fontSize(10.2)
            .fillColor(bodyColor)
            .text(stripInlineMd(trimmed), { align: 'left', lineGap: 3.5 });
          pdf.moveDown(0.2);
        }
        i += 1;
      }
    };

    // Body sections
    let sectionNum = 1;
    for (const section of doc.sections) {
      if (section.title === 'Title Page' || section.title === 'Table of Contents') continue;

      if (pdf.y > pdf.page.height - pdf.page.margins.bottom - 120) {
        pdf.addPage();
      }

      if (sectionNum > 1) {
        pdf.moveDown(0.9);
      }

      pdf
        .font('Helvetica-Bold')
        .fontSize(15)
        .fillColor(navy)
        .text(`${sectionNum}. ${section.title}`);

      pdf.moveDown(0.2);
      pdf
        .strokeColor('#E2E8F0')
        .lineWidth(0.75)
        .moveTo(pdf.page.margins.left, pdf.y)
        .lineTo(pdf.page.width - pdf.page.margins.right, pdf.y)
        .stroke();
      pdf.moveDown(0.5);

      if (section.content.trim()) {
        renderMarkdownBlock(section.content.trim());
      } else {
        pdf
          .font('Helvetica-Oblique')
          .fontSize(9.8)
          .fillColor(muted)
          .text('No content drafted for this section yet.');
      }

      if (section.title === 'References' && doc.references.length > 0) {
        pdf.moveDown(0.4);
        doc.references.forEach((ref, idx) => {
          pdf
            .font('Helvetica')
            .fontSize(9.8)
            .fillColor(bodyColor)
            .text(`${idx + 1}. ${ref}`, { indent: 10, lineGap: 3 });
          pdf.moveDown(0.15);
        });
      }

      sectionNum += 1;
    }

    // Headers & Footers with page numbers
    const pageRange = pdf.bufferedPageRange();
    for (let p = 0; p < pageRange.count; p += 1) {
      pdf.switchToPage(p);
      if (settings.includeTitlePage && p === 0) continue;

      pdf
        .font('Helvetica')
        .fontSize(8.2)
        .fillColor(muted)
        .text(
          doc.title,
          pdf.page.margins.left,
          28,
          { width: contentWidth, align: 'right', lineBreak: false }
        );

      if (settings.includePageNumbers) {
        pdf
          .font('Helvetica')
          .fontSize(8.5)
          .fillColor(muted)
          .text(
            `Page ${p + 1} of ${pageRange.count}`,
            pdf.page.margins.left,
            pdf.page.height - 38,
            { width: contentWidth, align: 'center', lineBreak: false }
          );
      }
    }

    pdf.end();
  });
}

function buildDocxParagraphsFromMarkdown(raw: string): Array<Paragraph | Table> {
  const nodes: Array<Paragraph | Table> = [];
  const lines = raw.split(/\r?\n/);
  let i = 0;
  let inCode = false;
  let codeBuf: string[] = [];

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (trimmed.startsWith('```')) {
      if (inCode) {
        nodes.push(
          new Paragraph({
            spacing: { before: 120, after: 120 },
            children: [
              new TextRun({
                text: codeBuf.join('\n'),
                font: 'Courier New',
                size: 18,
                color: '0F172A',
              }),
            ],
          })
        );
        inCode = false;
        codeBuf = [];
      } else {
        inCode = true;
      }
      i += 1;
      continue;
    }

    if (inCode) {
      codeBuf.push(line);
      i += 1;
      continue;
    }

    if (!trimmed) {
      i += 1;
      continue;
    }

    if (trimmed.startsWith('|') && trimmed.endsWith('|')) {
      const parsed = parseMarkdownTable(lines, i);
      if (parsed) {
        const tableRows = parsed.table.rows.map(
          (row, rIdx) =>
            new TableRow({
              children: row.map(
                (cell) =>
                  new TableCell({
                    shading: rIdx === 0 ? { fill: 'F1F5F9' } : undefined,
                    margins: { top: 80, bottom: 80, left: 100, right: 100 },
                    borders: {
                      top: { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1' },
                      bottom: { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1' },
                      left: { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1' },
                      right: { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1' },
                    },
                    children: [
                      new Paragraph({
                        children: [
                          new TextRun({
                            text: cell,
                            bold: rIdx === 0,
                            size: 20,
                            color: rIdx === 0 ? '0F172A' : '1E293B',
                          }),
                        ],
                      }),
                    ],
                  })
              ),
            })
        );
        nodes.push(
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: tableRows,
          })
        );
        i = parsed.nextIndex;
        continue;
      }
    }

    if (trimmed.startsWith('### ')) {
      nodes.push(
        new Paragraph({
          heading: HeadingLevel.HEADING_3,
          spacing: { before: 180, after: 80 },
          children: [new TextRun({ text: stripInlineMd(trimmed.slice(4)), bold: true, color: '0F172A' })],
        })
      );
    } else if (trimmed.startsWith('## ')) {
      nodes.push(
        new Paragraph({
          heading: HeadingLevel.HEADING_2,
          spacing: { before: 220, after: 100 },
          children: [new TextRun({ text: stripInlineMd(trimmed.slice(3)), bold: true, color: '0F172A' })],
        })
      );
    } else if (trimmed.startsWith('# ')) {
      nodes.push(
        new Paragraph({
          heading: HeadingLevel.HEADING_1,
          spacing: { before: 240, after: 120 },
          children: [new TextRun({ text: stripInlineMd(trimmed.slice(2)), bold: true, color: '0F172A' })],
        })
      );
    } else if (/^[-*]\s+/.test(trimmed)) {
      nodes.push(
        new Paragraph({
          bullet: { level: 0 },
          spacing: { before: 40, after: 40 },
          children: [new TextRun({ text: stripInlineMd(trimmed.replace(/^[-*]\s+/, '')), size: 22 })],
        })
      );
    } else if (/^\d+\.\s+/.test(trimmed)) {
      nodes.push(
        new Paragraph({
          spacing: { before: 40, after: 40 },
          indent: { left: 360 },
          children: [new TextRun({ text: stripInlineMd(trimmed), size: 22 })],
        })
      );
    } else {
      nodes.push(
        new Paragraph({
          spacing: { before: 80, after: 120, line: 320 },
          children: [new TextRun({ text: stripInlineMd(trimmed), size: 22, color: '1E293B' })],
        })
      );
    }

    i += 1;
  }

  return nodes;
}

export async function buildDocxBuffer(doc: DocumentationRecord, settings: AppSettings): Promise<Buffer> {
  const children: Array<Paragraph | Table> = [];
  const p = doc.projectInput;

  if (settings.includeTitlePage) {
    children.push(
      new Paragraph({
        spacing: { before: 1200, after: 200 },
        children: [
          new TextRun({
            text: doc.templateName.toUpperCase(),
            bold: true,
            size: 20,
            color: '3730A3',
          }),
        ],
      }),
      new Paragraph({
        spacing: { after: 220 },
        children: [
          new TextRun({
            text: doc.title,
            bold: true,
            size: 48,
            color: '0F172A',
          }),
        ],
      })
    );

    if (p.domain) {
      children.push(
        new Paragraph({
          spacing: { after: 600 },
          children: [new TextRun({ text: p.domain, size: 26, color: '475569' })],
        })
      );
    }

    const metaPairs: Array<[string, string]> = [];
    if (p.taskId) metaPairs.push(['Task ID: ', p.taskId]);
    if (p.internshipName) metaPairs.push(['Internship Program: ', p.internshipName]);
    if (p.organization) metaPairs.push(['Organization: ', p.organization]);
    if (p.authorName) {
      metaPairs.push(['Submitted By: ', `${p.authorName}${p.authorCode ? ` (${p.authorCode})` : ''}`]);
    }
    metaPairs.push([
      'Date: ',
      new Date(doc.updatedAt).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' }),
    ]);

    for (const [k, v] of metaPairs) {
      children.push(
        new Paragraph({
          spacing: { after: 120 },
          children: [
            new TextRun({ text: k, bold: true, size: 22, color: '475569' }),
            new TextRun({ text: v, size: 22, color: '0F172A' }),
          ],
        })
      );
    }

    children.push(new Paragraph({ children: [new PageBreak()] }));
  }

  if (settings.includeToc) {
    children.push(
      new Paragraph({
        heading: HeadingLevel.HEADING_1,
        spacing: { after: 200 },
        children: [new TextRun({ text: 'Table of Contents', bold: true, color: '0F172A' })],
      })
    );
    for (const entry of buildTocLines(doc)) {
      children.push(
        new Paragraph({
          spacing: { after: 90 },
          children: [new TextRun({ text: entry, size: 22, color: '1E293B' })],
        })
      );
    }
    children.push(new Paragraph({ children: [new PageBreak()] }));
  }

  let sectionNum = 1;
  for (const section of doc.sections) {
    if (section.title === 'Title Page' || section.title === 'Table of Contents') continue;

    children.push(
      new Paragraph({
        heading: HeadingLevel.HEADING_1,
        spacing: { before: 320, after: 140 },
        children: [
          new TextRun({
            text: `${sectionNum}. ${section.title}`,
            bold: true,
            color: '0F172A',
          }),
        ],
      })
    );

    if (section.content.trim()) {
      children.push(...buildDocxParagraphsFromMarkdown(section.content.trim()));
    } else {
      children.push(
        new Paragraph({
          children: [
            new TextRun({
              text: 'No content drafted for this section yet.',
              italics: true,
              color: '64748B',
            }),
          ],
        })
      );
    }

    if (section.title === 'References' && doc.references.length > 0) {
      doc.references.forEach((ref, idx) => {
        children.push(
          new Paragraph({
            spacing: { before: 60, after: 60 },
            children: [new TextRun({ text: `${idx + 1}. ${ref}`, size: 21 })],
          })
        );
      });
    }

    sectionNum += 1;
  }

  const wordDoc = new Document({
    creator: doc.projectInput.authorName || settings.authorName,
    title: doc.title,
    sections: [
      {
        properties: {
          page: {
            margin: { top: 1080, bottom: 1080, left: 1080, right: 1080 },
          },
        },
        headers: {
          default: new Header({
            children: [
              new Paragraph({
                alignment: AlignmentType.RIGHT,
                children: [new TextRun({ text: doc.title, size: 18, color: '64748B' })],
              }),
            ],
          }),
        },
        footers: settings.includePageNumbers
          ? {
              default: new Footer({
                children: [
                  new Paragraph({
                    alignment: AlignmentType.CENTER,
                    children: [
                      new TextRun({ text: 'Page ', size: 18, color: '64748B' }),
                      new TextRun({ children: [PageNumber.CURRENT], size: 18, color: '64748B' }),
                      new TextRun({ text: ' of ', size: 18, color: '64748B' }),
                      new TextRun({ children: [PageNumber.TOTAL_PAGES], size: 18, color: '64748B' }),
                    ],
                  }),
                ],
              }),
            }
          : undefined,
        children,
      },
    ],
  });

  return Packer.toBuffer(wordDoc);
}
