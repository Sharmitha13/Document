import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import {
  DEFAULT_SETTINGS,
  DEFAULT_TEMPLATES,
  SAMPLE_PROJECT_INPUT,
  SECTION_ORDER_SLUG,
} from '../src/shared/constants.ts';
import type {
  AppSettings,
  DocumentSection,
  DocumentationRecord,
  DocumentationTemplate,
  GenerationHistoryEntry,
  ProjectInput,
} from '../src/shared/types.ts';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DOCUMENTS_FILE = path.join(DATA_DIR, 'documents.json');
const TEMPLATES_FILE = path.join(DATA_DIR, 'templates.json');
const HISTORY_FILE = path.join(DATA_DIR, 'history.json');
const SETTINGS_FILE = path.join(DATA_DIR, 'settings.json');

export function countWords(text: string): number {
  const cleaned = text
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/[#*_>`|~[\]()-]/g, ' ')
    .trim();
  if (!cleaned) return 0;
  return cleaned.split(/\s+/).filter(Boolean).length;
}

export function estimateReadingTime(wordCount: number): number {
  if (wordCount <= 0) return 0;
  return Math.max(1, Math.ceil(wordCount / 200));
}

export function recalcDocumentMetrics(doc: DocumentationRecord): DocumentationRecord {
  let totalWords = 0;
  const sections = doc.sections.map((section, idx) => {
    const wc = countWords(section.content);
    totalWords += wc;
    return {
      ...section,
      order: idx + 1,
      wordCount: wc,
    };
  });

  const nonEmptyCount = sections.filter((s) => s.content.trim().length > 0).length;
  const status =
    nonEmptyCount === 0
      ? 'draft'
      : nonEmptyCount >= sections.length
        ? 'completed'
        : 'in_progress';

  return {
    ...doc,
    sections,
    wordCount: totalWords,
    readingTimeMinutes: estimateReadingTime(totalWords),
    status,
  };
}

export function buildInitialSections(sectionTitles: string[], projectInput: ProjectInput): DocumentSection[] {
  const now = new Date().toISOString();
  return sectionTitles.map((title, idx) => {
    let initialContent = '';
    if (title === 'Title Page') {
      initialContent = [
        `# ${projectInput.title || 'Untitled Project'}`,
        '',
        `**Domain:** ${projectInput.domain || '[Not specified]'}`,
        `**Document Type:** Project Documentation Report`,
        projectInput.taskId ? `**Task ID:** ${projectInput.taskId}` : '',
        projectInput.internshipName ? `**Program:** ${projectInput.internshipName}` : '',
        projectInput.organization ? `**Organization:** ${projectInput.organization}` : '',
        projectInput.authorName
          ? `**Submitted By:** ${projectInput.authorName}${projectInput.authorCode ? ` (${projectInput.authorCode})` : ''}`
          : '',
        `**Date:** ${new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}`,
      ]
        .filter((line) => line !== undefined)
        .join('\n');
    }

    return {
      id: SECTION_ORDER_SLUG(title, idx),
      order: idx + 1,
      title,
      content: initialContent,
      status: initialContent ? 'edited' : 'pending',
      wordCount: countWords(initialContent),
      updatedAt: now,
    };
  });
}

function createSampleDocument(): DocumentationRecord {
  const now = new Date().toISOString();
  const template = DEFAULT_TEMPLATES.find((t) => t.id === 'internship-project-report') || DEFAULT_TEMPLATES[0];
  const sampleSections: Record<string, string> = {
    'Title Page': [
      `# ${SAMPLE_PROJECT_INPUT.title}`,
      '',
      `**Domain:** ${SAMPLE_PROJECT_INPUT.domain}`,
      `**Document Type:** Internship Project Report`,
      `**Task ID:** ${SAMPLE_PROJECT_INPUT.taskId}`,
      `**Internship:** ${SAMPLE_PROJECT_INPUT.internshipName}`,
      `**Organization:** ${SAMPLE_PROJECT_INPUT.organization}`,
      `**Submitted By:** ${SAMPLE_PROJECT_INPUT.authorName} (${SAMPLE_PROJECT_INPUT.authorCode})`,
      `**Date:** ${new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}`,
    ].join('\n'),
    Abstract:
      'The AI Project Documentation Assistant is a web-based documentation workbench created to help students, developers, and researchers transform concise project briefs into well-structured academic and technical reports. Rather than drafting every chapter manually in static word processors, users provide structured inputs covering the problem statement, existing and proposed systems, objectives, technologies, algorithms, and modules. The platform uses the Google Gemini API together with Natural Language Processing (NLP) heuristics to generate section-specific drafts, rewrite individual passages across seven editing modes, evaluate completeness and readability, and export formatted PDF, DOCX, Markdown, and TXT documents. This starter document illustrates the report structure; use the AI Generator tab to generate or refine remaining sections with live Gemini output.',
    'Table of Contents':
      'The Table of Contents is generated automatically during live preview and export based on all active document sections and headings.',
    Introduction:
      'Clear technical documentation is an essential deliverable for academic projects, corporate internships, and software engineering initiatives. However, preparing a complete report often consumes substantial effort because teams must organize findings across many standard sections while maintaining consistent terminology and formal writing style.\n\nThis project addresses that gap by combining guided project intake with generative AI drafting and automated NLP quality analysis. Every generated section remains editable by the author, ensuring factual accuracy and human oversight before submission.',
    'Project Overview': SAMPLE_PROJECT_INPUT.overview,
    'Problem Statement': SAMPLE_PROJECT_INPUT.problemStatement,
    'Existing System': SAMPLE_PROJECT_INPUT.existingSystem,
    'Proposed System': SAMPLE_PROJECT_INPUT.proposedSystem,
    Objectives: SAMPLE_PROJECT_INPUT.objectives
      .split('\n')
      .map((line) => `- ${line.replace(/^\d+\.\s*/, '')}`)
      .join('\n'),
  };

  const sections: DocumentSection[] = template.sectionTitles.map((title, idx) => {
    const content = sampleSections[title] || '';
    return {
      id: SECTION_ORDER_SLUG(title, idx),
      order: idx + 1,
      title,
      content,
      status: content ? 'edited' : 'pending',
      wordCount: countWords(content),
      updatedAt: now,
    };
  });

  const baseDoc: DocumentationRecord = {
    id: 'sample-ai-pr-003',
    title: SAMPLE_PROJECT_INPUT.title,
    templateId: template.id,
    templateName: template.name,
    status: 'in_progress',
    projectInput: { ...SAMPLE_PROJECT_INPUT },
    sections,
    references: [
      'Google AI for Developers. Gemini API Documentation. Add verified publication URL and access date before final submission.',
      'Kincaid, J. P., Fishburne, R. P., Rogers, R. L., & Chissom, B. S. (1975). Derivation of new readability formulas (Automated Readability Index, Fog Count and Flesch Reading Ease Formula).',
    ],
    diagramSuggestions: [
      {
        id: 'diag-arch',
        title: 'High-Level System Architecture',
        type: 'Architecture Diagram',
        sectionTitle: 'System Architecture',
        description: 'Shows flow between the React workspace, Express API layer, Gemini engine, NLP quality checker, JSON storage, and document exporters.',
        mermaidSnippet: `flowchart LR\n  UI[React Documentation Studio] --> API[Express REST API]\n  API --> AI[Gemini Generation Engine]\n  API --> NLP[NLP Quality Checker]\n  API --> EXP[PDF / DOCX / MD / TXT Exporters]\n  API --> STORE[(JSON File Storage)]`,
      },
      {
        id: 'diag-workflow',
        title: 'End-to-End Report Generation Workflow',
        type: 'Flowchart',
        sectionTitle: 'Methodology',
        description: 'Depicts how a user progresses from entering project details through template selection, AI section generation, editing, quality audit, and export.',
        mermaidSnippet: `flowchart TD\n  A[Enter Project Details] --> B[Select Template]\n  B --> C[Generate Sections with Gemini]\n  C --> D[Review & Refine in Editor]\n  D --> E[Run NLP Quality Check]\n  E --> F[Export PDF / DOCX / MD / TXT]`,
      },
    ],
    wordCount: 0,
    readingTimeMinutes: 0,
    qualityScore: null,
    createdAt: now,
    updatedAt: now,
    lastGeneratedAt: null,
  };

  return recalcDocumentMetrics(baseDoc);
}

async function ensureDir(): Promise<void> {
  await fs.mkdir(DATA_DIR, { recursive: true });
}

async function readJsonFile<T>(filePath: string, fallback: T): Promise<T> {
  await ensureDir();
  try {
    const raw = await fs.readFile(filePath, 'utf-8');
    return JSON.parse(raw) as T;
  } catch (err) {
    const code = (err as NodeJS.ErrnoException).code;
    if (code === 'ENOENT') {
      await writeJsonFile(filePath, fallback);
      return fallback;
    }
    throw err;
  }
}

async function writeJsonFile<T>(filePath: string, data: T): Promise<void> {
  await ensureDir();
  const tempPath = `${filePath}.${crypto.randomUUID()}.tmp`;
  await fs.writeFile(tempPath, JSON.stringify(data, null, 2), 'utf-8');
  await fs.rename(tempPath, filePath);
}

export async function getDocuments(): Promise<DocumentationRecord[]> {
  return readJsonFile<DocumentationRecord[]>(DOCUMENTS_FILE, [createSampleDocument()]);
}

export async function getDocumentById(id: string): Promise<DocumentationRecord | null> {
  const docs = await getDocuments();
  return docs.find((d) => d.id === id) || null;
}

export async function saveDocuments(docs: DocumentationRecord[]): Promise<void> {
  await writeJsonFile(DOCUMENTS_FILE, docs);
}

export async function upsertDocument(doc: DocumentationRecord): Promise<DocumentationRecord> {
  const docs = await getDocuments();
  const updated = recalcDocumentMetrics({
    ...doc,
    updatedAt: new Date().toISOString(),
  });
  const existingIdx = docs.findIndex((d) => d.id === updated.id);
  if (existingIdx >= 0) {
    docs[existingIdx] = updated;
  } else {
    docs.unshift(updated);
  }
  await saveDocuments(docs);
  return updated;
}

export async function deleteDocument(id: string): Promise<boolean> {
  const docs = await getDocuments();
  const next = docs.filter((d) => d.id !== id);
  if (next.length === docs.length) return false;
  await saveDocuments(next);
  return true;
}

export async function getTemplates(): Promise<DocumentationTemplate[]> {
  return readJsonFile<DocumentationTemplate[]>(TEMPLATES_FILE, DEFAULT_TEMPLATES);
}

export async function saveTemplates(templates: DocumentationTemplate[]): Promise<void> {
  await writeJsonFile(TEMPLATES_FILE, templates);
}

export async function getHistory(): Promise<GenerationHistoryEntry[]> {
  return readJsonFile<GenerationHistoryEntry[]>(HISTORY_FILE, []);
}

export async function appendHistory(entry: Omit<GenerationHistoryEntry, 'id' | 'timestamp'>): Promise<void> {
  const history = await getHistory();
  const record: GenerationHistoryEntry = {
    ...entry,
    id: crypto.randomUUID(),
    timestamp: new Date().toISOString(),
  };
  history.unshift(record);
  await writeJsonFile(HISTORY_FILE, history.slice(0, 120));
}

export async function getSettings(): Promise<AppSettings> {
  const stored = await readJsonFile<Partial<AppSettings>>(SETTINGS_FILE, DEFAULT_SETTINGS);
  return { ...DEFAULT_SETTINGS, ...stored };
}

export async function saveSettings(settings: AppSettings): Promise<AppSettings> {
  const merged = { ...DEFAULT_SETTINGS, ...settings };
  await writeJsonFile(SETTINGS_FILE, merged);
  return merged;
}

export function generateId(prefix = 'doc'): string {
  return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
}
