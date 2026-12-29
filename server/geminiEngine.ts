import { GoogleGenAI } from '@google/genai';
import type {
  DiagramSuggestion,
  DocumentSection,
  ImproveAction,
  ProjectInput,
} from '../src/shared/types.ts';

const GEMINI_MODEL = 'gemini-helium';

function getClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    const err = new Error(
      'Gemini API key is not configured on the server. Please configure GEMINI_API_KEY in the Settings > Secrets panel.'
    );
    (err as Error & { statusCode?: number }).statusCode = 503;
    throw err;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function formatApiError(error: unknown): { statusCode: number; message: string } {
  const raw = error instanceof Error ? error.message : String(error);
  const statusMatch = (error as { status?: number; statusCode?: number })?.statusCode ||
    (error as { status?: number })?.status;

  if (statusMatch === 503 && raw.includes('GEMINI_API_KEY')) {
    return { statusCode: 503, message: raw };
  }
  if (/API_KEY_INVALID|PERMISSION_DENIED|401|403/i.test(raw)) {
    return {
      statusCode: 403,
      message:
        'The Gemini API rejected the configured key. Please verify GEMINI_API_KEY in Settings > Secrets.',
    };
  }
  if (/RESOURCE_EXHAUSTED|quota|429|rate limit/i.test(raw)) {
    return {
      statusCode: 429,
      message:
        'Gemini API rate limit or quota reached. Wait a moment and retry, or check your billing tier in Settings > Secrets.',
    };
  }
  if (/NOT_FOUND|404/i.test(raw)) {
    return {
      statusCode: 404,
      message: `Requested Gemini model (${GEMINI_MODEL}) was not found. Please check model configuration.`,
    };
  }
  return {
    statusCode: typeof statusMatch === 'number' && statusMatch >= 400 ? statusMatch : 500,
    message: raw || 'An unexpected error occurred while contacting Gemini.',
  };
}

async function withRetry<T>(fn: () => Promise<T>, attempts = 2): Promise<T> {
  let lastError: unknown;
  for (let i = 0; i < attempts; i += 1) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      const msg = err instanceof Error ? err.message : String(err);
      const isTransient = /429|500|502|503|504|temporar|overloaded|ECONNRESET/i.test(msg);
      if (!isTransient || i === attempts - 1) break;
      await new Promise((resolve) => setTimeout(resolve, 900 * (i + 1)));
    }
  }
  throw lastError;
}

function buildProjectContextBlock(input: ProjectInput): string {
  const fields: Array<[string, string]> = [
    ['Project Title', input.title],
    ['Project Domain', input.domain],
    ['Project Overview', input.overview],
    ['Problem Statement', input.problemStatement],
    ['Existing System', input.existingSystem],
    ['Proposed System', input.proposedSystem],
    ['Objectives', input.objectives],
    ['Technologies Used', input.technologiesUsed],
    ['Programming Languages', input.programmingLanguages],
    ['Dataset Information', input.datasetInfo],
    ['Algorithms Used', input.algorithmsUsed],
    ['Modules', input.modules],
    ['Expected Results', input.expectedResults],
    ['Target Audience', input.targetAudience],
    ['Additional Information', input.additionalInfo],
    ['Author Name', input.authorName],
    ['Author Code', input.authorCode],
    ['Organization', input.organization],
    ['Internship Program', input.internshipName],
    ['Task ID', input.taskId],
  ];

  return fields
    .map(([label, value]) => `- ${label}: ${value?.trim() ? value.trim() : '[NOT PROVIDED]'}`)
    .join('\n');
}

function getToneGuidance(tone: string): string {
  switch (tone) {
    case 'concise_technical':
      return 'Write in direct, unambiguous engineering prose with short paragraphs and structured subsections where helpful.';
    case 'accessible_student':
      return 'Write in clear, natural, easy-to-follow English appropriate for undergraduate students and faculty reviewers.';
    default:
      return 'Write in polished, natural academic prose suitable for university and corporate internship reports. Avoid unnecessary jargon.';
  }
}

export interface GenerateSectionParams {
  projectInput: ProjectInput;
  templateName: string;
  sectionTitle: string;
  existingSections: Array<Pick<DocumentSection, 'title' | 'content'>>;
  writingTone: string;
  customInstruction?: string;
}

export async function generateSectionWithGemini(
  params: GenerateSectionParams
): Promise<{ content: string; missingInfoDetected: boolean }> {
  const ai = getClient();
  const { projectInput, templateName, sectionTitle, existingSections, writingTone, customInstruction } =
    params;

  const contextSummary = existingSections
    .filter((s) => s.title !== sectionTitle && s.content.trim().length > 0)
    .slice(0, 6)
    .map((s) => `### ${s.title}\n${s.content.trim().slice(0, 260)}${s.content.length > 260 ? '...' : ''}`)
    .join('\n\n');

  const systemInstruction = [
    'You are a Senior Technical Writer and Academic Documentation Specialist.',
    'Generate ONLY the body content for the single requested documentation section in clean Markdown.',
    'Do NOT repeat the top-level section title as an H1/H2 heading at the very start (you may use H3 subheadings like ### when appropriate).',
    getToneGuidance(writingTone),
    'Strict Integrity Rules:',
    '1. Ground every technical claim strictly in the provided Project Information.',
    '2. NEVER invent fake experimental metrics, benchmark numbers, accuracy scores, dataset sizes, user study results, or fabricated academic citations/DOIs.',
    '3. If the requested section needs information marked [NOT PROVIDED], write thoughtful structural framing for what belongs there and clearly mark missing facts using a short bracketed note like [Author Input Needed: add verified citation or measured result].',
    '4. Do not reuse identical sentences across sections.',
    '5. Keep language natural, human-readable, and concise—no filler hype or marketing clichés.',
    '6. If generating Title Page, produce a clean formatted cover summary with Markdown bold labels. If generating Table of Contents, list the sections in order cleanly. If generating References, provide a structured placeholder bibliography clearly noting where verified sources must be added (do NOT fabricate DOIs or fictional papers).',
  ].join('\n');

  const sectionHints: Record<string, string> = {
    'Title Page':
      'Format cleanly with project title, domain, document type, task ID, internship program, organization, author name/code, and date placeholders.',
    'Table of Contents':
      'Generate a numbered outline matching the active template sections listed below.',
    'Hardware Requirements':
      'Provide practical minimum and recommended development/runtime hardware specs in a clean Markdown table, clearly marked as baseline recommendations.',
    'Software Requirements':
      'List runtime environment, frameworks, libraries, and tools derived from the provided technologies and programming languages in a clean Markdown table.',
    'System Architecture':
      'Explain architectural layers, data flow, and component interactions based strictly on the provided modules and technologies.',
    'Testing and Validation':
      'Propose a concrete test plan table (Unit, Integration, Functional, Export/UI checks) with Test Case ID, Objective, Input, Expected Outcome, and mark Actual Result as [Pending execution] rather than inventing test outcomes.',
    'Results and Discussion':
      'Discuss expected outcomes and qualitative capabilities honestly. Explicitly note where empirical measurements or screenshots must be inserted by the author after running evaluations.',
    'References':
      'Format reference categories accurately (official documentation for the listed technologies, foundational standards, or textbooks). Do NOT fabricate authors, years, URLs, or DOIs; mark unverified citation details as [Add verified URL / publication year].',
  };

  const sectionList = existingSections.map((s, idx) => `${idx + 1}. ${s.title}`).join('\n');

  const prompt = [
    `Document Template: ${templateName}`,
    `Section to Generate: ${sectionTitle}`,
    sectionHints[sectionTitle] ? `Section Guidance: ${sectionHints[sectionTitle]}` : '',
    customInstruction?.trim() ? `Additional Author Instructions: ${customInstruction.trim()}` : '',
    '',
    'Project Information:',
    buildProjectContextBlock(projectInput),
    '',
    'Full Template Section Outline:',
    sectionList,
    contextSummary ? `\nExcerpts of Already-Drafted Sections (keep terminology consistent, do not repeat prose):\n${contextSummary}` : '',
  ]
    .filter(Boolean)
    .join('\n');

  const interaction = await withRetry(() =>
    ai.interactions.create({
      model: GEMINI_MODEL,
      system_instruction: systemInstruction,
      input: prompt,
      store: false,
      generation_config: {
        thinking_level: 'low',
      },
    })
  );

  const output = (interaction.output_text || '').trim();
  if (!output) {
    throw new Error(`Gemini returned empty text for section "${sectionTitle}". Please try again.`);
  }

  const missingInfoDetected = /\[author input needed|\[pending|\[add verified|\[not provided/i.test(output);
  return { content: output, missingInfoDetected };
}

const IMPROVE_INSTRUCTIONS: Record<ImproveAction, string> = {
  improve_grammar:
    'Fix grammar, spelling, punctuation, capitalization, and awkward phrasing while preserving meaning, facts, and Markdown formatting.',
  rewrite_professional:
    'Rewrite the text in clear, polished, objective academic/technical prose. Do not add invented facts, citations, or numbers.',
  simplify_technical:
    'Simplify overly dense or jargon-heavy phrasing into crisp, plain English while keeping technical accuracy intact.',
  expand_content:
    'Thoughtfully expand short sentences or paragraphs with helpful clarifying context and logical transitions. Do NOT fabricate statistics, results, or citations.',
  summarize_content:
    'Condense the text into a clear, concise summary preserving all essential points and terminology.',
  bullets_to_paragraphs:
    'Convert bullet points or numbered list items into smooth, well-connected narrative paragraphs.',
  paragraphs_to_bullets:
    'Convert narrative paragraphs into organized, concise, scannable Markdown bullet points.',
};

export async function improveContentWithGemini(
  text: string,
  action: ImproveAction,
  sectionTitle: string,
  projectTitle: string
): Promise<string> {
  const ai = getClient();
  const instruction = IMPROVE_INSTRUCTIONS[action];

  const interaction = await withRetry(() =>
    ai.interactions.create({
      model: GEMINI_MODEL,
      system_instruction: [
        'You are an expert academic and technical editor.',
        instruction,
        'Return ONLY the revised Markdown text with no preamble, commentary, or surrounding quotes.',
        'Never invent experimental metrics, citations, or unverified claims.',
      ].join('\n'),
      input: `Project: ${projectTitle}\nSection: ${sectionTitle}\n\nText to revise:\n${text}`,
      store: false,
      generation_config: {
        thinking_level: 'low',
      },
    })
  );

  const output = (interaction.output_text || '').trim();
  if (!output) {
    throw new Error('Gemini returned empty text during content improvement.');
  }
  return output;
}

export async function suggestDiagramsWithGemini(
  projectInput: ProjectInput,
  sectionTitles: string[]
): Promise<DiagramSuggestion[]> {
  const ai = getClient();

  const prompt = [
    'Suggest 4 to 6 high-value figures or diagrams specifically tailored to this project documentation.',
    'Each suggestion must map to one of the active template sections and include valid, simple Mermaid diagram syntax.',
    'Project Information:',
    buildProjectContextBlock(projectInput),
    '',
    `Available Sections: ${sectionTitles.join(', ')}`,
  ].join('\n');

  const interaction = await withRetry(() =>
    ai.interactions.create({
      model: GEMINI_MODEL,
      system_instruction:
        'You are a software architect creating clear diagram recommendations for academic and technical reports. Produce only valid JSON matching the requested schema.',
      input: prompt,
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              id: { type: 'string' },
              title: { type: 'string' },
              type: {
                type: 'string',
                enum: [
                  'Flowchart',
                  'Architecture Diagram',
                  'Sequence Diagram',
                  'ER Diagram',
                  'Block Diagram',
                  'Chart / Plot',
                ],
              },
              sectionTitle: { type: 'string' },
              description: { type: 'string' },
              mermaidSnippet: { type: 'string' },
            },
            required: ['id', 'title', 'type', 'sectionTitle', 'description', 'mermaidSnippet'],
          },
        },
      },
    })
  );

  const raw = (interaction.output_text || '[]').trim();
  const parsed = JSON.parse(raw) as DiagramSuggestion[];
  return Array.isArray(parsed) ? parsed : [];
}

export { formatApiError, GEMINI_MODEL };
