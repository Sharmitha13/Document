export type PageRoute =
  | 'dashboard'
  | 'new'
  | 'generator'
  | 'editor'
  | 'templates'
  | 'documents'
  | 'checker'
  | 'about'
  | 'settings';

export type ImproveAction =
  | 'improve_grammar'
  | 'rewrite_professional'
  | 'simplify_technical'
  | 'expand_content'
  | 'summarize_content'
  | 'bullets_to_paragraphs'
  | 'paragraphs_to_bullets';

export type ExportFormat = 'pdf' | 'docx' | 'md' | 'txt';

export type DocumentStatus = 'draft' | 'in_progress' | 'completed';

export type SectionStatus = 'pending' | 'generating' | 'generated' | 'edited' | 'missing_info' | 'error';

export interface ProjectInput {
  title: string;
  domain: string;
  overview: string;
  problemStatement: string;
  existingSystem: string;
  proposedSystem: string;
  objectives: string;
  technologiesUsed: string;
  programmingLanguages: string;
  datasetInfo: string;
  algorithmsUsed: string;
  modules: string;
  expectedResults: string;
  targetAudience: string;
  additionalInfo: string;
  authorName: string;
  authorCode: string;
  organization: string;
  taskId: string;
  internshipName: string;
}

export interface DocumentSection {
  id: string;
  order: number;
  title: string;
  content: string;
  status: SectionStatus;
  wordCount: number;
  updatedAt: string;
  notes?: string;
}

export interface DiagramSuggestion {
  id: string;
  title: string;
  type: 'Flowchart' | 'Architecture Diagram' | 'Sequence Diagram' | 'ER Diagram' | 'Block Diagram' | 'Chart / Plot';
  sectionTitle: string;
  description: string;
  mermaidSnippet: string;
}

export interface QualityCategoryScore {
  key: string;
  label: string;
  score: number;
  maxScore: number;
  status: 'strong' | 'fair' | 'needs_work';
  summary: string;
}

export interface QualityIssue {
  id: string;
  severity: 'high' | 'medium' | 'low';
  category: string;
  sectionId?: string;
  sectionTitle?: string;
  message: string;
  recommendation: string;
}

export interface QualityReport {
  overallScore: number;
  grade: string;
  evaluatedAt: string;
  wordCount: number;
  readingTimeMinutes: number;
  sentenceCount: number;
  avgSentenceLength: number;
  fleschReadingEase: number;
  passiveVoiceRatio: number;
  completedSectionCount: number;
  totalSectionCount: number;
  missingSections: string[];
  thinSections: string[];
  missingProjectFields: string[];
  repeatedPhrases: Array<{ phrase: string; count: number }>;
  duplicateSentences: Array<{ sentence: string; count: number }>;
  techConsistency: Array<{ term: string; found: boolean; occurrences: number }>;
  categories: QualityCategoryScore[];
  issues: QualityIssue[];
  disclaimer: string;
}

export interface DocumentationRecord {
  id: string;
  title: string;
  templateId: string;
  templateName: string;
  status: DocumentStatus;
  projectInput: ProjectInput;
  sections: DocumentSection[];
  references: string[];
  diagramSuggestions: DiagramSuggestion[];
  wordCount: number;
  readingTimeMinutes: number;
  qualityScore: number | null;
  createdAt: string;
  updatedAt: string;
  lastGeneratedAt: string | null;
}

export interface DocumentationTemplate {
  id: string;
  name: string;
  shortDescription: string;
  audience: string;
  recommendedPages: string;
  tone: string;
  sectionTitles: string[];
  isCustom?: boolean;
}

export interface GenerationHistoryEntry {
  id: string;
  documentId: string;
  documentTitle: string;
  templateName: string;
  action: string;
  sectionTitle?: string;
  status: 'success' | 'error';
  message: string;
  timestamp: string;
}

export interface AppSettings {
  authorName: string;
  authorCode: string;
  organization: string;
  internshipName: string;
  taskId: string;
  defaultTemplateId: string;
  writingTone: 'academic' | 'concise_technical' | 'accessible_student';
  defaultExportFormat: ExportFormat;
  includeTitlePage: boolean;
  includeToc: boolean;
  includePageNumbers: boolean;
  paperSize: 'A4' | 'Letter';
  autoSaveEnabled: boolean;
  theme: 'light' | 'dark';
}
