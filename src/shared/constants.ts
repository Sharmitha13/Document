import type { AppSettings, DocumentationTemplate, ImproveAction, ProjectInput } from './types.ts';

export const CANONICAL_SECTIONS: string[] = [
  'Title Page',
  'Abstract',
  'Table of Contents',
  'Introduction',
  'Project Overview',
  'Problem Statement',
  'Existing System',
  'Proposed System',
  'Objectives',
  'Literature Review',
  'System Requirements',
  'Hardware Requirements',
  'Software Requirements',
  'System Architecture',
  'Methodology',
  'Module Description',
  'Implementation Details',
  'Technologies Used',
  'Algorithm Description',
  'Testing and Validation',
  'Results and Discussion',
  'Advantages',
  'Limitations',
  'Future Enhancements',
  'Conclusion',
  'References',
];

export const DEFAULT_TEMPLATES: DocumentationTemplate[] = [
  {
    id: 'academic-project-report',
    name: 'Academic Project Report',
    shortDescription: 'Full 26-section scholarly report suited for university submissions, reviews, and viva evaluations.',
    audience: 'Undergraduate and postgraduate students',
    recommendedPages: '25–40 pages',
    tone: 'Formal academic prose with clear chapter flow',
    sectionTitles: [...CANONICAL_SECTIONS],
  },
  {
    id: 'mini-project-report',
    name: 'Mini Project Report',
    shortDescription: 'Streamlined 16-section report covering problem scope, architecture, modules, testing, and outcomes.',
    audience: 'Semester mini-project teams',
    recommendedPages: '12–18 pages',
    tone: 'Clear, structured, and accessible student tone',
    sectionTitles: [
      'Title Page',
      'Abstract',
      'Table of Contents',
      'Introduction',
      'Problem Statement',
      'Existing System',
      'Proposed System',
      'Objectives',
      'System Requirements',
      'System Architecture',
      'Module Description',
      'Technologies Used',
      'Testing and Validation',
      'Results and Discussion',
      'Conclusion',
      'References',
    ],
  },
  {
    id: 'final-year-project-report',
    name: 'Final Year Project Report',
    shortDescription: 'Comprehensive capstone thesis layout with literature review, hardware/software specs, validation, and future work.',
    audience: 'Final-year capstone & thesis candidates',
    recommendedPages: '40–65 pages',
    tone: 'Rigorous academic style with consistent technical depth',
    sectionTitles: [...CANONICAL_SECTIONS],
  },
  {
    id: 'research-paper',
    name: 'Research Paper',
    shortDescription: 'Conference/journal manuscript format emphasizing abstract, literature review, methodology, results, and references.',
    audience: 'Researchers, faculty, and IEEE/ACM authors',
    recommendedPages: '6–12 pages',
    tone: 'Concise, objective, peer-review ready prose',
    sectionTitles: [
      'Title Page',
      'Abstract',
      'Introduction',
      'Problem Statement',
      'Literature Review',
      'Methodology',
      'Algorithm Description',
      'Implementation Details',
      'Testing and Validation',
      'Results and Discussion',
      'Limitations',
      'Future Enhancements',
      'Conclusion',
      'References',
    ],
  },
  {
    id: 'internship-project-report',
    name: 'Internship Project Report',
    shortDescription: 'Structured industrial internship deliverable tailored for Data Alcott Systems and corporate mentors.',
    audience: 'AI, Data Science, and Software Engineering interns',
    recommendedPages: '18–30 pages',
    tone: 'Professional corporate-academic balance',
    sectionTitles: [...CANONICAL_SECTIONS],
  },
  {
    id: 'technical-documentation',
    name: 'Technical Documentation',
    shortDescription: 'Engineering specification detailing architecture, system requirements, modules, algorithms, and deployment details.',
    audience: 'Software engineers, maintainers, and DevOps teams',
    recommendedPages: '10–25 pages',
    tone: 'Direct, unambiguous engineering documentation',
    sectionTitles: [
      'Title Page',
      'Table of Contents',
      'Project Overview',
      'Objectives',
      'System Requirements',
      'Hardware Requirements',
      'Software Requirements',
      'System Architecture',
      'Module Description',
      'Implementation Details',
      'Technologies Used',
      'Algorithm Description',
      'Testing and Validation',
      'Limitations',
      'Future Enhancements',
      'References',
    ],
  },
];

export const AI_IMPROVE_ACTIONS: Array<{
  id: ImproveAction;
  label: string;
  description: string;
}> = [
  {
    id: 'improve_grammar',
    label: 'Improve grammar',
    description: 'Fix spelling, punctuation, subject-verb agreement, and phrasing.',
  },
  {
    id: 'rewrite_professional',
    label: 'Rewrite professionally',
    description: 'Polish into clean, objective academic and technical prose.',
  },
  {
    id: 'simplify_technical',
    label: 'Simplify technical explanations',
    description: 'Make dense explanations clear and easy for non-specialists to follow.',
  },
  {
    id: 'expand_content',
    label: 'Expand short paragraphs',
    description: 'Add useful context and elaboration without inventing fake results.',
  },
  {
    id: 'summarize_content',
    label: 'Summarize lengthy content',
    description: 'Distill key points into crisp, high-signal paragraphs.',
  },
  {
    id: 'bullets_to_paragraphs',
    label: 'Bullets to paragraphs',
    description: 'Convert bullet lists into cohesive narrative paragraphs.',
  },
  {
    id: 'paragraphs_to_bullets',
    label: 'Paragraphs to bullets',
    description: 'Structure narrative text into clear, scannable bullet points.',
  },
];

export const DEFAULT_SETTINGS: AppSettings = {
  authorName: 'Sharmitha S',
  authorCode: 'DAS017657',
  organization: 'Data Alcott Systems',
  internshipName: 'Free Online AI & Data Science Internship',
  taskId: 'AI-PR-003',
  defaultTemplateId: 'internship-project-report',
  writingTone: 'academic',
  defaultExportFormat: 'pdf',
  includeTitlePage: true,
  includeToc: true,
  includePageNumbers: true,
  paperSize: 'A4',
  autoSaveEnabled: true,
  theme: 'light',
};

export const SAMPLE_PROJECT_INPUT: ProjectInput = {
  title: 'AI Project Documentation Assistant',
  domain: 'Project & Research Assistance / Generative AI & NLP',
  overview:
    'A web-based documentation studio that takes structured project details and uses Google Gemini together with NLP text analysis to generate, refine, evaluate, and export complete academic and technical project reports.',
  problemStatement:
    'Students, interns, and developers spend significant time formatting and drafting repetitive report sections manually, often resulting in inconsistent terminology, missing chapters, uneven writing quality, and poorly formatted final submissions.',
  existingSystem:
    'Most users rely on manual word processors (Microsoft Word, Google Docs) or static LaTeX/Word templates. While templates outline headings, they do not adapt content to the project context, verify missing technical details, detect duplicated text, or assist with rewriting.',
  proposedSystem:
    'An integrated AI-powered documentation workspace combining structured project intake forms, template-driven section generation using Google Gemini, individual section regeneration, seven NLP rewriting modes, an automated heuristic quality checker, and multi-format export (PDF, DOCX, Markdown, TXT).',
  objectives:
    '1. Automate structured project report drafting from concise user-supplied details.\n2. Support 26 standard academic and engineering sections with template selection.\n3. Enable independent editing, regeneration, and AI rewriting of single sections.\n4. Evaluate documentation completeness, readability, repetition, and technical consistency.\n5. Export clean, print-ready PDF, DOCX, Markdown, and TXT files.',
  technologiesUsed:
    'Google Gemini API, Natural Language Processing (NLP), RESTful Web APIs, Markdown Rendering, PDF Generation, DOCX Generation, JSON File Storage',
  programmingLanguages: 'Python, TypeScript, JavaScript, HTML5, CSS3',
  datasetInfo:
    'No external model training dataset is required; the system processes user-entered project metadata, section drafts, and JSON template definitions directly at runtime.',
  algorithmsUsed:
    'Prompt-grounded Large Language Model text generation (Gemini), Flesch Reading Ease formula, n-gram repetition detection, sentence normalization and duplicate checking, keyword-to-body technical consistency matching.',
  modules:
    '1. Dashboard & Analytics Module\n2. Project Information Intake Module\n3. Template Management Module\n4. AI Section Generator Module\n5. Document Editor & AI Content Refiner\n6. Automated Table of Contents & Diagram Suggestion Module\n7. NLP Documentation Quality Checker\n8. Multi-Format Export Engine (PDF, DOCX, MD, TXT)',
  expectedResults:
    'Users can move from a structured project brief to an edited, quality-checked, properly formatted report across all required sections in a fraction of the time needed for manual drafting, while retaining full human control to verify facts and add genuine experimental outcomes.',
  targetAudience:
    'University students, internship trainees (such as Data Alcott Systems interns), software developers, and academic researchers preparing project reports.',
  additionalInfo:
    'Task ID: AI-PR-003. Internship: Free Online AI & Data Science Internship at Data Alcott Systems. The application emphasizes honest academic writing and explicitly flags missing factual details rather than fabricating benchmarks or citations.',
  authorName: 'Sharmitha S',
  authorCode: 'DAS017657',
  organization: 'Data Alcott Systems',
  taskId: 'AI-PR-003',
  internshipName: 'Free Online AI & Data Science Internship',
};

export const PROJECT_INPUT_FIELD_LABELS: Array<{ key: keyof ProjectInput; label: string; required?: boolean }> = [
  { key: 'title', label: 'Project Title', required: true },
  { key: 'domain', label: 'Project Domain', required: true },
  { key: 'overview', label: 'Project Overview', required: true },
  { key: 'problemStatement', label: 'Problem Statement', required: true },
  { key: 'existingSystem', label: 'Existing System' },
  { key: 'proposedSystem', label: 'Proposed System', required: true },
  { key: 'objectives', label: 'Objectives', required: true },
  { key: 'technologiesUsed', label: 'Technologies Used' },
  { key: 'programmingLanguages', label: 'Programming Languages' },
  { key: 'datasetInfo', label: 'Dataset Information' },
  { key: 'algorithmsUsed', label: 'Algorithms Used' },
  { key: 'modules', label: 'Modules' },
  { key: 'expectedResults', label: 'Expected Results' },
  { key: 'targetAudience', label: 'Target Audience' },
];

export const SECTION_ORDER_SLUG = (title: string, index: number): string => {
  const clean = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
  return `${String(index + 1).padStart(2, '0')}-${clean || 'section'}`;
};
