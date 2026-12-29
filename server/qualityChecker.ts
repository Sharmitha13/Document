import { PROJECT_INPUT_FIELD_LABELS } from '../src/shared/constants.ts';
import type {
  DocumentationRecord,
  QualityCategoryScore,
  QualityIssue,
  QualityReport,
} from '../src/shared/types.ts';
import { countWords, estimateReadingTime } from './storage.ts';

function stripMarkdown(text: string): string {
  return text
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/^#+\s+/gm, '')
    .replace(/[*_`~>]/g, '')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/\|/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function splitSentences(text: string): string[] {
  const cleaned = stripMarkdown(text);
  if (!cleaned) return [];
  return cleaned
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.split(/\s+/).length >= 4);
}

function countSyllables(word: string): number {
  const w = word.toLowerCase().replace(/[^a-z]/g, '');
  if (!w) return 0;
  if (w.length <= 3) return 1;
  const trimmed = w.replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, '').replace(/^y/, '');
  const matches = trimmed.match(/[aeiouy]{1,2}/g);
  return matches ? Math.max(1, matches.length) : 1;
}

function extractTechnicalTerms(doc: DocumentationRecord): string[] {
  const raw = [
    doc.projectInput.technologiesUsed,
    doc.projectInput.programmingLanguages,
    doc.projectInput.algorithmsUsed,
  ]
    .filter(Boolean)
    .join(',');

  const seen = new Set<string>();
  const terms: string[] = [];
  for (const part of raw.split(/[,;\n/]+/)) {
    const clean = part.replace(/\(.*?\)/g, '').trim();
    if (clean.length >= 2 && clean.length <= 42) {
      const key = clean.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        terms.push(clean);
      }
    }
  }
  return terms.slice(0, 18);
}

function countTermOccurrences(haystack: string, term: string): number {
  const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const regex = new RegExp(`\\b${escaped}\\b`, 'gi');
  const matches = haystack.match(regex);
  return matches ? matches.length : 0;
}

function statusFromRatio(score: number, maxScore: number): 'strong' | 'fair' | 'needs_work' {
  const ratio = maxScore > 0 ? score / maxScore : 0;
  if (ratio >= 0.78) return 'strong';
  if (ratio >= 0.5) return 'fair';
  return 'needs_work';
}

export function evaluateDocumentationQuality(doc: DocumentationRecord): QualityReport {
  const sections = doc.sections;
  const totalSectionCount = sections.length || 1;
  const bodySections = sections.filter(
    (s) => s.title !== 'Table of Contents' && s.title !== 'Title Page'
  );

  const missingSections: string[] = [];
  const thinSections: string[] = [];
  let completedSectionCount = 0;

  for (const section of sections) {
    const wc = countWords(section.content);
    const isMeta = section.title === 'Title Page' || section.title === 'Table of Contents';
    if (wc === 0) {
      missingSections.push(section.title);
    } else if (!isMeta && wc < 45) {
      thinSections.push(section.title);
      completedSectionCount += 1;
    } else {
      completedSectionCount += 1;
    }
  }

  const fullText = bodySections.map((s) => s.content).join('\n\n');
  const plainText = stripMarkdown(fullText);
  const allWords = plainText.match(/[A-Za-z0-9'-]+/g) || [];
  const totalWordCount = sections.reduce((sum, s) => sum + countWords(s.content), 0);
  const sentences = splitSentences(fullText);
  const sentenceCount = sentences.length;
  const avgSentenceLength =
    sentenceCount > 0 ? Math.round((allWords.length / sentenceCount) * 10) / 10 : 0;

  // Flesch Reading Ease estimate
  const syllableTotal = allWords.reduce((sum, word) => sum + countSyllables(word), 0);
  let fleschReadingEase = 0;
  if (allWords.length > 0 && sentenceCount > 0) {
    const rawFlesch =
      206.835 - 1.015 * (allWords.length / sentenceCount) - 84.6 * (syllableTotal / allWords.length);
    fleschReadingEase = Math.max(0, Math.min(100, Math.round(rawFlesch * 10) / 10));
  }

  // Passive voice heuristic
  const passiveRegex = /\b(is|are|was|were|be|been|being)\s+[a-z]+ed\b/i;
  const passiveMatches = sentences.filter((s) => passiveRegex.test(s)).length;
  const passiveVoiceRatio =
    sentenceCount > 0 ? Math.round((passiveMatches / sentenceCount) * 1000) / 10 : 0;

  // Duplicate sentences
  const sentenceFreq = new Map<string, { display: string; count: number }>();
  for (const s of sentences) {
    const normalized = s.toLowerCase().replace(/[^a-z0-9\s]/g, '').replace(/\s+/g, ' ').trim();
    if (normalized.split(' ').length < 7) continue;
    const prev = sentenceFreq.get(normalized);
    if (prev) {
      prev.count += 1;
    } else {
      sentenceFreq.set(normalized, { display: s, count: 1 });
    }
  }
  const duplicateSentences = Array.from(sentenceFreq.values())
    .filter((entry) => entry.count > 1)
    .sort((a, b) => b.count - a.count)
    .slice(0, 6)
    .map((entry) => ({ sentence: entry.display, count: entry.count }));

  // Repeated 5-grams
  const ngramMap = new Map<string, number>();
  const lowerWords = allWords.map((w) => w.toLowerCase()).filter((w) => w.length > 1);
  for (let i = 0; i <= lowerWords.length - 5; i += 1) {
    const phrase = lowerWords.slice(i, i + 5).join(' ');
    if (/(table of contents|author input needed|pending execution|add verified)/.test(phrase)) continue;
    ngramMap.set(phrase, (ngramMap.get(phrase) || 0) + 1);
  }
  const repeatedPhrases = Array.from(ngramMap.entries())
    .filter(([, count]) => count >= 3)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([phrase, count]) => ({ phrase, count }));

  // Missing project input fields
  const missingProjectFields: string[] = [];
  for (const field of PROJECT_INPUT_FIELD_LABELS) {
    const value = doc.projectInput[field.key];
    if (!value || !String(value).trim()) {
      missingProjectFields.push(field.label);
    }
  }

  // Technical consistency check
  const techTerms = extractTechnicalTerms(doc);
  const techConsistency = techTerms.map((term) => {
    const occurrences = countTermOccurrences(plainText, term);
    return { term, found: occurrences > 0, occurrences };
  });

  // Grammar & placeholder heuristics
  const placeholderMatches = (fullText.match(/\[(author input needed|pending|add verified|tbd|todo)[^\]]*\]/gi) || []).length;
  const headingJumpIssues = sections.filter((s) => /^#\s+/m.test(s.content) && s.title !== 'Title Page').length;

  // Score categories (Total = 100)
  const completenessScore = Math.round(
    (Math.max(0, completedSectionCount - thinSections.length * 0.45) / totalSectionCount) * 30
  );

  let readabilityScore = 0;
  if (sentenceCount > 0) {
    const lengthScore =
      avgSentenceLength >= 12 && avgSentenceLength <= 24
        ? 10
        : avgSentenceLength >= 9 && avgSentenceLength <= 29
          ? 7
          : 4;
    const fleschScore =
      fleschReadingEase >= 35 && fleschReadingEase <= 75
        ? 6
        : fleschReadingEase >= 20
          ? 4
          : 2;
    const passiveScore = passiveVoiceRatio <= 28 ? 4 : passiveVoiceRatio <= 45 ? 2 : 1;
    readabilityScore = lengthScore + fleschScore + passiveScore;
  }

  const repetitionPenalty = Math.min(15, duplicateSentences.length * 4 + repeatedPhrases.length * 1.5);
  const originalityScore = Math.max(0, Math.round(15 - repetitionPenalty));

  const filledFields = PROJECT_INPUT_FIELD_LABELS.length - missingProjectFields.length;
  const projectInfoScore = Math.round((filledFields / PROJECT_INPUT_FIELD_LABELS.length) * 15);

  const headingScore = Math.max(
    0,
    Math.round(
      (sections.length >= 8 ? 6 : 3) +
        (headingJumpIssues === 0 ? 4 : Math.max(0, 4 - headingJumpIssues))
    )
  );

  const foundTechCount = techConsistency.filter((t) => t.found).length;
  const techScore =
    techConsistency.length > 0
      ? Math.round((foundTechCount / techConsistency.length) * 10)
      : totalWordCount > 200
        ? 6
        : 2;

  const categories: QualityCategoryScore[] = [
    {
      key: 'completeness',
      label: 'Section Completeness',
      score: Math.min(30, Math.max(0, completenessScore)),
      maxScore: 30,
      status: statusFromRatio(completenessScore, 30),
      summary: `${completedSectionCount}/${totalSectionCount} sections drafted${thinSections.length > 0 ? `, ${thinSections.length} brief (<45 words)` : ''}.`,
    },
    {
      key: 'readability',
      label: 'Readability & Grammar',
      score: Math.min(20, Math.max(0, readabilityScore)),
      maxScore: 20,
      status: statusFromRatio(readabilityScore, 20),
      summary:
        sentenceCount > 0
          ? `Avg ${avgSentenceLength} words/sentence · Flesch ${fleschReadingEase} · ${passiveVoiceRatio}% passive.`
          : 'No body sentences available to evaluate readability.',
    },
    {
      key: 'repetition',
      label: 'Content Originality',
      score: Math.min(15, Math.max(0, originalityScore)),
      maxScore: 15,
      status: statusFromRatio(originalityScore, 15),
      summary:
        duplicateSentences.length === 0 && repeatedPhrases.length === 0
          ? 'No duplicated sentences or heavily repeated 5-word phrases detected.'
          : `${duplicateSentences.length} duplicate sentence(s), ${repeatedPhrases.length} repeated phrase(s).`,
    },
    {
      key: 'projectInfo',
      label: 'Project Input Coverage',
      score: Math.min(15, Math.max(0, projectInfoScore)),
      maxScore: 15,
      status: statusFromRatio(projectInfoScore, 15),
      summary: `${filledFields}/${PROJECT_INPUT_FIELD_LABELS.length} structured project brief fields populated.`,
    },
    {
      key: 'structure',
      label: 'Heading Structure',
      score: Math.min(10, Math.max(0, headingScore)),
      maxScore: 10,
      status: statusFromRatio(headingScore, 10),
      summary:
        headingJumpIssues === 0
          ? 'Clean Markdown hierarchy with no stray top-level headings inside sections.'
          : `${headingJumpIssues} section(s) contain extra H1 headings inside body text.`,
    },
    {
      key: 'consistency',
      label: 'Technical Consistency',
      score: Math.min(10, Math.max(0, techScore)),
      maxScore: 10,
      status: statusFromRatio(techScore, 10),
      summary:
        techConsistency.length > 0
          ? `${foundTechCount}/${techConsistency.length} declared technologies/algorithms referenced in the report.`
          : 'Add technologies, languages, and algorithms in Project Brief to check consistency.',
    },
  ];

  const overallScore = categories.reduce((sum, cat) => sum + cat.score, 0);
  const grade =
    overallScore >= 88
      ? 'A (Submission Ready)'
      : overallScore >= 75
        ? 'B (Strong Draft)'
        : overallScore >= 58
          ? 'C (Needs Expansion)'
          : overallScore >= 38
            ? 'D (Early Draft)'
            : 'F (Incomplete)';

  // Actionable issues
  const issues: QualityIssue[] = [];
  if (missingSections.length > 0) {
    const firstMissing = sections.find((s) => s.title === missingSections[0]);
    issues.push({
      id: 'missing-sections',
      severity: 'high',
      category: 'Section Completeness',
      sectionId: firstMissing?.id,
      sectionTitle: firstMissing?.title,
      message: `${missingSections.length} section(s) have no content yet: ${missingSections.slice(0, 4).join(', ')}${missingSections.length > 4 ? ` and ${missingSections.length - 4} more` : ''}.`,
      recommendation: 'Open the AI Generator to generate missing sections or add content in the Document Editor.',
    });
  }

  for (const title of thinSections.slice(0, 4)) {
    const sec = sections.find((s) => s.title === title);
    issues.push({
      id: `thin-${sec?.id || title}`,
      severity: 'medium',
      category: 'Section Depth',
      sectionId: sec?.id,
      sectionTitle: title,
      message: `"${title}" is under 45 words and may look underdeveloped in a formal submission.`,
      recommendation: 'Use "Expand short paragraphs" in the Document Editor or regenerate with extra detail.',
    });
  }

  if (duplicateSentences.length > 0) {
    issues.push({
      id: 'dup-sentences',
      severity: 'high',
      category: 'Repeated Content',
      message: `${duplicateSentences.length} sentence(s) appear identically multiple times across sections.`,
      recommendation: 'Rewrite repeated passages so each chapter contributes distinct value.',
    });
  }

  if (repeatedPhrases.length > 0) {
    issues.push({
      id: 'rep-phrases',
      severity: 'low',
      category: 'Repeated Content',
      message: `Frequently repeated 5-word phrase detected: "${repeatedPhrases[0].phrase}" (${repeatedPhrases[0].count}x).`,
      recommendation: 'Vary phrasing for more natural academic flow.',
    });
  }

  if (avgSentenceLength > 28) {
    issues.push({
      id: 'long-sentences',
      severity: 'medium',
      category: 'Readability',
      message: `Average sentence length is ${avgSentenceLength} words, which can hinder clarity.`,
      recommendation: 'Use "Simplify technical explanations" or break compound sentences into shorter statements.',
    });
  }

  if (missingProjectFields.length > 0) {
    issues.push({
      id: 'missing-inputs',
      severity: missingProjectFields.length >= 4 ? 'high' : 'medium',
      category: 'Project Brief',
      message: `${missingProjectFields.length} brief field(s) are empty: ${missingProjectFields.slice(0, 5).join(', ')}.`,
      recommendation: 'Complete these fields so Gemini produces more specific, accurate documentation.',
    });
  }

  const unmentionedTech = techConsistency.filter((t) => !t.found).map((t) => t.term);
  if (unmentionedTech.length > 0) {
    issues.push({
      id: 'unmentioned-tech',
      severity: 'medium',
      category: 'Technical Consistency',
      message: `Listed technologies not yet referenced in body text: ${unmentionedTech.slice(0, 5).join(', ')}.`,
      recommendation: 'Ensure Implementation Details, Technologies Used, and Algorithm Description reflect every listed tool.',
    });
  }

  if (placeholderMatches > 0) {
    issues.push({
      id: 'placeholder-notes',
      severity: 'low',
      category: 'Author Verification',
      message: `${placeholderMatches} bracketed author-verification note(s) remain in the draft.`,
      recommendation: 'Replace placeholders with verified metrics, test results, or citations before final export.',
    });
  }

  if (headingJumpIssues > 0) {
    issues.push({
      id: 'heading-level',
      severity: 'low',
      category: 'Heading Structure',
      message: `${headingJumpIssues} section(s) include an inline H1 (#) heading inside body prose.`,
      recommendation: 'Use H3 (###) subheadings inside individual sections to preserve clean document hierarchy.',
    });
  }

  return {
    overallScore,
    grade,
    evaluatedAt: new Date().toISOString(),
    wordCount: totalWordCount,
    readingTimeMinutes: estimateReadingTime(totalWordCount),
    sentenceCount,
    avgSentenceLength,
    fleschReadingEase,
    passiveVoiceRatio,
    completedSectionCount,
    totalSectionCount,
    missingSections,
    thinSections,
    missingProjectFields,
    repeatedPhrases,
    duplicateSentences,
    techConsistency,
    categories,
    issues,
    disclaimer:
      'These checks are automated NLP heuristics (completeness, readability, repetition, structure, and keyword presence). They do NOT verify factual truth, citation accuracy, code correctness, or experimental validity. Always perform manual review before submission.',
  };
}
