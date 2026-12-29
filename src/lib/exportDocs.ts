import { jsPDF } from 'jspdf';
import {
  AlignmentType,
  BorderStyle,
  Document,
  HeadingLevel,
  Packer,
  Paragraph,
  TextRun,
} from 'docx';
import type { ResumeData, ResumeSectionKey, ResumeStyle } from '../shared/types.ts';
import { SECTION_LABELS } from '../shared/sampleResume.ts';

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

function safeName(title: string) {
  return title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'resume';
}

export function exportResumeToPdf(
  title: string,
  data: ResumeData,
  style: ResumeStyle,
  sectionOrder: ResumeSectionKey[],
) {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 44;
  const maxWidth = pageWidth - margin * 2;
  let y = 50;

  const ensureSpace = (needed: number) => {
    if (y + needed > pageHeight - 48) {
      doc.addPage();
      y = 48;
    }
  };

  // Name & headline
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(20);
  doc.setTextColor(style.accentColor || '#1E293B');
  doc.text(data.personal.fullName || 'Your Name', margin, y);
  y += 18;

  if (data.personal.headline) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(11);
    doc.setTextColor('#475569');
    doc.text(data.personal.headline, margin, y);
    y += 15;
  }

  const contact = [
    data.personal.email,
    data.personal.phone,
    data.personal.location,
    data.personal.website,
    data.personal.linkedin,
    data.personal.github,
  ]
    .filter(Boolean)
    .join('  ·  ');

  if (contact) {
    doc.setFontSize(8.5);
    doc.setTextColor('#64748B');
    const lines = doc.splitTextToSize(contact, maxWidth);
    doc.text(lines, margin, y);
    y += lines.length * 11 + 8;
  }

  const drawHeading = (label: string) => {
    ensureSpace(28);
    y += 8;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(style.accentColor || '#1E293B');
    doc.text(label.toUpperCase(), margin, y);
    y += 4;
    doc.setDrawColor(style.accentColor || '#CBD5E1');
    doc.setLineWidth(0.75);
    doc.line(margin, y, pageWidth - margin, y);
    y += 12;
  };

  const drawParagraph = (text: string, size = 9.5, color = '#1E293B', bold = false) => {
    if (!text.trim()) return;
    doc.setFont('helvetica', bold ? 'bold' : 'normal');
    doc.setFontSize(size);
    doc.setTextColor(color);
    const lines = doc.splitTextToSize(text, maxWidth);
    ensureSpace(lines.length * (size + 3) + 4);
    doc.text(lines, margin, y);
    y += lines.length * (size + 3) + 4;
  };

  for (const key of sectionOrder) {
    if (key === 'summary' && data.summary) {
      drawHeading(SECTION_LABELS.summary);
      drawParagraph(data.summary);
    } else if (key === 'objective' && data.objective) {
      drawHeading(SECTION_LABELS.objective);
      drawParagraph(data.objective);
    } else if ((key === 'experience' || key === 'internships') && data[key].length > 0) {
      drawHeading(SECTION_LABELS[key]);
      for (const exp of data[key]) {
        ensureSpace(34);
        drawParagraph(
          `${exp.role}${exp.company ? ` — ${exp.company}` : ''}  (${exp.startDate || ''}–${exp.current ? 'Present' : exp.endDate || ''})`,
          10,
          '#0F172A',
          true,
        );
        if (exp.location) drawParagraph(exp.location, 8.5, '#64748B');
        for (const bullet of exp.bullets.filter(Boolean)) {
          drawParagraph(`•  ${bullet}`, 9.2, '#334155');
        }
        y += 3;
      }
    } else if (key === 'education' && data.education.length > 0) {
      drawHeading(SECTION_LABELS.education);
      for (const edu of data.education) {
        drawParagraph(
          `${edu.degree}${edu.school ? ` — ${edu.school}` : ''}  (${edu.startDate}–${edu.endDate})`,
          10,
          '#0F172A',
          true,
        );
        if (edu.gpa || edu.location) {
          drawParagraph([edu.location, edu.gpa ? `GPA: ${edu.gpa}` : ''].filter(Boolean).join(' · '), 8.5, '#64748B');
        }
        if (edu.highlights) drawParagraph(edu.highlights, 9.2, '#334155');
      }
    } else if (key === 'projects' && data.projects.length > 0) {
      drawHeading(SECTION_LABELS.projects);
      for (const proj of data.projects) {
        drawParagraph(`${proj.name}${proj.tech ? ` · ${proj.tech}` : ''}`, 10, '#0F172A', true);
        if (proj.description) drawParagraph(proj.description, 9.2, '#334155');
        for (const b of proj.bullets.filter(Boolean)) drawParagraph(`•  ${b}`, 9.2, '#334155');
      }
    } else if (key === 'technicalSkills' && data.technicalSkills.length > 0) {
      drawHeading(SECTION_LABELS.technicalSkills);
      drawParagraph(data.technicalSkills.join('  ·  '));
    } else if (key === 'softSkills' && data.softSkills.length > 0) {
      drawHeading(SECTION_LABELS.softSkills);
      drawParagraph(data.softSkills.join('  ·  '));
    } else if (key === 'certifications' && data.certifications.length > 0) {
      drawHeading(SECTION_LABELS.certifications);
      for (const c of data.certifications) {
        drawParagraph(`${c.name}${c.issuer ? ` — ${c.issuer}` : ''}${c.date ? ` (${c.date})` : ''}`, 9.5);
      }
    } else if (key === 'achievements' && data.achievements.length > 0) {
      drawHeading(SECTION_LABELS.achievements);
      for (const a of data.achievements.filter(Boolean)) drawParagraph(`•  ${a}`);
    } else if (key === 'publications' && data.publications.length > 0) {
      drawHeading(SECTION_LABELS.publications);
      for (const p of data.publications.filter(Boolean)) drawParagraph(`•  ${p}`);
    } else if (key === 'languages' && data.languages.length > 0) {
      drawHeading(SECTION_LABELS.languages);
      drawParagraph(data.languages.join('  ·  '));
    } else if (key === 'volunteer' && data.volunteer.length > 0) {
      drawHeading(SECTION_LABELS.volunteer);
      for (const v of data.volunteer.filter(Boolean)) drawParagraph(`•  ${v}`);
    } else if (key === 'customSections' && data.customSections.length > 0) {
      for (const cs of data.customSections) {
        drawHeading(cs.title || 'Additional');
        for (const item of cs.items.filter(Boolean)) drawParagraph(`•  ${item}`);
      }
    }
  }

  doc.save(`${safeName(title)}.pdf`);
}

export async function exportResumeToDocx(
  title: string,
  data: ResumeData,
  style: ResumeStyle,
  sectionOrder: ResumeSectionKey[],
) {
  const accentHex = (style.accentColor || '#1E293B').replace('#', '');
  const children: Paragraph[] = [
    new Paragraph({
      alignment: AlignmentType.LEFT,
      children: [
        new TextRun({ text: data.personal.fullName || 'Your Name', bold: true, size: 36, color: accentHex }),
      ],
    }),
  ];

  if (data.personal.headline) {
    children.push(
      new Paragraph({
        spacing: { after: 80 },
        children: [new TextRun({ text: data.personal.headline, size: 22, color: '475569' })],
      }),
    );
  }

  const contact = [
    data.personal.email,
    data.personal.phone,
    data.personal.location,
    data.personal.website,
    data.personal.linkedin,
    data.personal.github,
  ]
    .filter(Boolean)
    .join(' · ');

  if (contact) {
    children.push(
      new Paragraph({
        spacing: { after: 160 },
        children: [new TextRun({ text: contact, size: 18, color: '64748B' })],
      }),
    );
  }

  const addHeading = (text: string) => {
    children.push(
      new Paragraph({
        heading: HeadingLevel.HEADING_2,
        spacing: { before: 200, after: 80 },
        border: { bottom: { color: accentHex, size: 6, style: BorderStyle.SINGLE, space: 2 } },
        children: [new TextRun({ text: text.toUpperCase(), bold: true, size: 20, color: accentHex })],
      }),
    );
  };

  for (const key of sectionOrder) {
    if (key === 'summary' && data.summary) {
      addHeading(SECTION_LABELS.summary);
      children.push(new Paragraph({ children: [new TextRun({ text: data.summary, size: 20 })] }));
    } else if (key === 'objective' && data.objective) {
      addHeading(SECTION_LABELS.objective);
      children.push(new Paragraph({ children: [new TextRun({ text: data.objective, size: 20 })] }));
    } else if ((key === 'experience' || key === 'internships') && data[key].length > 0) {
      addHeading(SECTION_LABELS[key]);
      for (const exp of data[key]) {
        children.push(
          new Paragraph({
            spacing: { before: 100 },
            children: [
              new TextRun({ text: `${exp.role}${exp.company ? ` — ${exp.company}` : ''}`, bold: true, size: 21 }),
              new TextRun({
                text: `   ${exp.startDate}–${exp.current ? 'Present' : exp.endDate}`,
                size: 18,
                color: '64748B',
              }),
            ],
          }),
        );
        for (const bullet of exp.bullets.filter(Boolean)) {
          children.push(
            new Paragraph({ bullet: { level: 0 }, children: [new TextRun({ text: bullet, size: 20 })] }),
          );
        }
      }
    } else if (key === 'education' && data.education.length > 0) {
      addHeading(SECTION_LABELS.education);
      for (const edu of data.education) {
        children.push(
          new Paragraph({
            children: [
              new TextRun({ text: `${edu.degree}${edu.school ? ` — ${edu.school}` : ''}`, bold: true, size: 21 }),
              new TextRun({ text: `   ${edu.startDate}–${edu.endDate}`, size: 18, color: '64748B' }),
            ],
          }),
        );
      }
    } else if (key === 'projects' && data.projects.length > 0) {
      addHeading(SECTION_LABELS.projects);
      for (const proj of data.projects) {
        children.push(
          new Paragraph({
            children: [
              new TextRun({ text: proj.name, bold: true, size: 21 }),
              new TextRun({ text: proj.tech ? ` · ${proj.tech}` : '', size: 18, color: '64748B' }),
            ],
          }),
        );
        if (proj.description) {
          children.push(new Paragraph({ children: [new TextRun({ text: proj.description, size: 20 })] }));
        }
      }
    } else if (key === 'technicalSkills' && data.technicalSkills.length > 0) {
      addHeading(SECTION_LABELS.technicalSkills);
      children.push(new Paragraph({ children: [new TextRun({ text: data.technicalSkills.join(' · '), size: 20 })] }));
    } else if (key === 'softSkills' && data.softSkills.length > 0) {
      addHeading(SECTION_LABELS.softSkills);
      children.push(new Paragraph({ children: [new TextRun({ text: data.softSkills.join(' · '), size: 20 })] }));
    } else if (key === 'certifications' && data.certifications.length > 0) {
      addHeading(SECTION_LABELS.certifications);
      for (const c of data.certifications) {
        children.push(new Paragraph({ children: [new TextRun({ text: `${c.name} — ${c.issuer} (${c.date})`, size: 20 })] }));
      }
    } else if (key === 'achievements' && data.achievements.length > 0) {
      addHeading(SECTION_LABELS.achievements);
      for (const a of data.achievements.filter(Boolean)) {
        children.push(new Paragraph({ bullet: { level: 0 }, children: [new TextRun({ text: a, size: 20 })] }));
      }
    } else if (key === 'languages' && data.languages.length > 0) {
      addHeading(SECTION_LABELS.languages);
      children.push(new Paragraph({ children: [new TextRun({ text: data.languages.join(' · '), size: 20 })] }));
    }
  }

  const doc = new Document({ sections: [{ children }] });
  const blob = await Packer.toBlob(doc);
  downloadBlob(blob, `${safeName(title)}.docx`);
}

export function exportResumeToTxt(
  title: string,
  data: ResumeData,
  sectionOrder: ResumeSectionKey[],
) {
  const lines: string[] = [
    data.personal.fullName || 'Your Name',
    data.personal.headline,
    [data.personal.email, data.personal.phone, data.personal.location, data.personal.website]
      .filter(Boolean)
      .join(' | '),
    '',
  ];
  for (const key of sectionOrder) {
    if (key === 'summary' && data.summary) {
      lines.push('PROFESSIONAL SUMMARY', data.summary, '');
    } else if ((key === 'experience' || key === 'internships') && data[key].length > 0) {
      lines.push(SECTION_LABELS[key].toUpperCase());
      for (const e of data[key]) {
        lines.push(`${e.role} - ${e.company} (${e.startDate}–${e.current ? 'Present' : e.endDate})`);
        e.bullets.filter(Boolean).forEach((b) => lines.push(`- ${b}`));
      }
      lines.push('');
    } else if (key === 'education' && data.education.length > 0) {
      lines.push('EDUCATION');
      for (const ed of data.education) lines.push(`${ed.degree} - ${ed.school} (${ed.startDate}–${ed.endDate})`);
      lines.push('');
    } else if (key === 'technicalSkills' && data.technicalSkills.length > 0) {
      lines.push('TECHNICAL SKILLS', data.technicalSkills.join(', '), '');
    }
  }
  downloadBlob(new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' }), `${safeName(title)}.txt`);
}

export async function exportCoverLetterToPdf(title: string, content: string) {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const maxWidth = doc.internal.pageSize.getWidth() - 96;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.text(title, 48, 64);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(11);
  const lines = doc.splitTextToSize(content, maxWidth);
  doc.text(lines, 48, 96);
  doc.save(`${safeName(title)}.pdf`);
}

export async function exportCoverLetterToDocx(title: string, content: string) {
  const paragraphs = content
    .split(/\n{2,}/)
    .map((block) => new Paragraph({ spacing: { after: 200 }, children: [new TextRun({ text: block, size: 22 })] }));
  const doc = new Document({
    sections: [
      {
        children: [
          new Paragraph({ spacing: { after: 240 }, children: [new TextRun({ text: title, bold: true, size: 28 })] }),
          ...paragraphs,
        ],
      },
    ],
  });
  const blob = await Packer.toBlob(doc);
  downloadBlob(blob, `${safeName(title)}.docx`);
}
