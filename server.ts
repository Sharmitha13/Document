import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { createServer as createViteServer } from 'vite';
import { z } from 'zod';
import {
  buildDocxBuffer,
  buildMarkdownExport,
  buildPdfBuffer,
  buildTxtExport,
  getExportFilename,
} from './server/exporters.ts';
import {
  formatApiError,
  generateSectionWithGemini,
  improveContentWithGemini,
  suggestDiagramsWithGemini,
} from './server/geminiEngine.ts';
import { evaluateDocumentationQuality } from './server/qualityChecker.ts';
import {
  appendHistory,
  buildInitialSections,
  countWords,
  deleteDocument,
  generateId,
  getDocumentById,
  getDocuments,
  getHistory,
  getSettings,
  getTemplates,
  recalcDocumentMetrics,
  saveDocuments,
  saveSettings,
  saveTemplates,
  upsertDocument,
} from './server/storage.ts';
import { DEFAULT_TEMPLATES, SECTION_ORDER_SLUG } from './src/shared/constants.ts';
import type {
  AppSettings,
  DocumentSection,
  DocumentationRecord,
  DocumentationTemplate,
  ImproveAction,
  ProjectInput,
} from './src/shared/types.ts';

const PORT = Number(process.env.PORT || 3000);
const isProd = process.env.NODE_ENV === 'production';

const projectInputSchema = z.object({
  title: z.string().trim().min(1, 'Project Title is required').max(200),
  domain: z.string().trim().max(200).default(''),
  overview: z.string().trim().max(4000).default(''),
  problemStatement: z.string().trim().max(4000).default(''),
  existingSystem: z.string().trim().max(4000).default(''),
  proposedSystem: z.string().trim().max(4000).default(''),
  objectives: z.string().trim().max(4000).default(''),
  technologiesUsed: z.string().trim().max(2000).default(''),
  programmingLanguages: z.string().trim().max(1000).default(''),
  datasetInfo: z.string().trim().max(3000).default(''),
  algorithmsUsed: z.string().trim().max(2000).default(''),
  modules: z.string().trim().max(4000).default(''),
  expectedResults: z.string().trim().max(3000).default(''),
  targetAudience: z.string().trim().max(1500).default(''),
  additionalInfo: z.string().trim().max(4000).default(''),
  authorName: z.string().trim().max(200).default(''),
  authorCode: z.string().trim().max(100).default(''),
  organization: z.string().trim().max(200).default(''),
  taskId: z.string().trim().max(100).default(''),
  internshipName: z.string().trim().max(200).default(''),
});

const improveSchema = z.object({
  text: z.string().trim().min(1, 'Provide text to improve').max(20000),
  action: z.enum([
    'improve_grammar',
    'rewrite_professional',
    'simplify_technical',
    'expand_content',
    'summarize_content',
    'bullets_to_paragraphs',
    'paragraphs_to_bullets',
  ]),
  sectionTitle: z.string().trim().default('Document Section'),
  projectTitle: z.string().trim().default('Project Documentation'),
});

const templateCreateSchema = z.object({
  name: z.string().trim().min(2).max(120),
  shortDescription: z.string().trim().min(4).max(300),
  audience: z.string().trim().max(160).default('Project teams and researchers'),
  recommendedPages: z.string().trim().max(60).default('15–25 pages'),
  tone: z.string().trim().max(160).default('Clear academic and technical prose'),
  sectionTitles: z.array(z.string().trim().min(1).max(120)).min(2).max(40),
});

async function createApp() {
  const app = express();
  app.use(express.json({ limit: '5mb' }));

  // Health check
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'ai-project-documentation-assistant' });
  });

  // Dashboard summary
  app.get('/api/dashboard', async (_req, res) => {
    try {
      const [documents, templates, history, settings] = await Promise.all([
        getDocuments(),
        getTemplates(),
        getHistory(),
        getSettings(),
      ]);
      const totalWords = documents.reduce((sum, d) => sum + d.wordCount, 0);
      const scored = documents.filter((d) => typeof d.qualityScore === 'number');
      const avgQualityScore =
        scored.length > 0
          ? Math.round(scored.reduce((sum, d) => sum + (d.qualityScore || 0), 0) / scored.length)
          : null;
      const completedDocs = documents.filter((d) => d.status === 'completed').length;

      res.json({
        stats: {
          totalDocuments: documents.length,
          completedDocuments: completedDocs,
          totalWords,
          avgQualityScore,
          templateCount: templates.length,
        },
        recentDocuments: documents.slice(0, 6),
        templates: templates.slice(0, 6),
        history: history.slice(0, 12),
        settings,
      });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load dashboard' });
    }
  });

  // Documents CRUD
  app.get('/api/documents', async (_req, res) => {
    try {
      const docs = await getDocuments();
      res.json(docs);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to read documents' });
    }
  });

  app.get('/api/documents/:id', async (req, res) => {
    try {
      const doc = await getDocumentById(req.params.id);
      if (!doc) {
        res.status(404).json({ error: 'Document not found' });
        return;
      }
      res.json(doc);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load document' });
    }
  });

  app.post('/api/documents', async (req, res) => {
    try {
      const parsedInput = projectInputSchema.safeParse(req.body?.projectInput);
      if (!parsedInput.success) {
        res.status(400).json({
          error: parsedInput.error.issues[0]?.message || 'Invalid project input',
        });
        return;
      }
      const templateId = String(req.body?.templateId || 'internship-project-report');
      const templates = await getTemplates();
      const template = templates.find((t) => t.id === templateId) || templates[0] || DEFAULT_TEMPLATES[0];

      const now = new Date().toISOString();
      const projectInput: ProjectInput = parsedInput.data;
      const sections = buildInitialSections(template.sectionTitles, projectInput);

      const newDoc: DocumentationRecord = recalcDocumentMetrics({
        id: generateId('doc'),
        title: projectInput.title,
        templateId: template.id,
        templateName: template.name,
        status: 'draft',
        projectInput,
        sections,
        references: [],
        diagramSuggestions: [],
        wordCount: 0,
        readingTimeMinutes: 0,
        qualityScore: null,
        createdAt: now,
        updatedAt: now,
        lastGeneratedAt: null,
      });

      const saved = await upsertDocument(newDoc);
      await appendHistory({
        documentId: saved.id,
        documentTitle: saved.title,
        templateName: saved.templateName,
        action: 'Created project draft',
        status: 'success',
        message: `Initialized ${saved.sections.length} sections from ${saved.templateName}.`,
      });
      res.status(201).json(saved);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to create document' });
    }
  });

  app.put('/api/documents/:id', async (req, res) => {
    try {
      const existing = await getDocumentById(req.params.id);
      if (!existing) {
        res.status(404).json({ error: 'Document not found' });
        return;
      }

      const payload = req.body as Partial<DocumentationRecord>;
      const mergedSections: DocumentSection[] = Array.isArray(payload.sections)
        ? payload.sections.map((s, idx) => ({
            id: s.id || SECTION_ORDER_SLUG(s.title || `Section ${idx + 1}`, idx),
            order: idx + 1,
            title: String(s.title || `Section ${idx + 1}`),
            content: String(s.content ?? ''),
            status: s.status || (String(s.content ?? '').trim() ? 'edited' : 'pending'),
            wordCount: countWords(String(s.content ?? '')),
            updatedAt: s.updatedAt || new Date().toISOString(),
            notes: s.notes,
          }))
        : existing.sections;

      const updated: DocumentationRecord = {
        ...existing,
        title: typeof payload.title === 'string' && payload.title.trim() ? payload.title.trim() : existing.title,
        projectInput: payload.projectInput ? { ...existing.projectInput, ...payload.projectInput } : existing.projectInput,
        sections: mergedSections,
        references: Array.isArray(payload.references) ? payload.references.map(String) : existing.references,
        diagramSuggestions: Array.isArray(payload.diagramSuggestions)
          ? payload.diagramSuggestions
          : existing.diagramSuggestions,
        templateId: typeof payload.templateId === 'string' ? payload.templateId : existing.templateId,
        templateName: typeof payload.templateName === 'string' ? payload.templateName : existing.templateName,
        qualityScore: typeof payload.qualityScore === 'number' || payload.qualityScore === null
          ? payload.qualityScore
          : existing.qualityScore,
      };

      const saved = await upsertDocument(updated);
      res.json(saved);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to update document' });
    }
  });

  app.post('/api/documents/:id/duplicate', async (req, res) => {
    try {
      const existing = await getDocumentById(req.params.id);
      if (!existing) {
        res.status(404).json({ error: 'Document not found' });
        return;
      }
      const now = new Date().toISOString();
      const copy: DocumentationRecord = {
        ...existing,
        id: generateId('doc'),
        title: `${existing.title} (Copy)`,
        projectInput: { ...existing.projectInput, title: `${existing.title} (Copy)` },
        sections: existing.sections.map((s) => ({ ...s })),
        references: [...existing.references],
        diagramSuggestions: existing.diagramSuggestions.map((d) => ({ ...d })),
        createdAt: now,
        updatedAt: now,
      };
      const saved = await upsertDocument(copy);
      res.status(201).json(saved);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to duplicate document' });
    }
  });

  app.delete('/api/documents/:id', async (req, res) => {
    try {
      const removed = await deleteDocument(req.params.id);
      if (!removed) {
        res.status(404).json({ error: 'Document not found' });
        return;
      }
      res.json({ ok: true });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to delete document' });
    }
  });

  // Real Gemini single-section generation
  app.post('/api/documents/:id/generate-section', async (req, res) => {
    const doc = await getDocumentById(req.params.id);
    if (!doc) {
      res.status(404).json({ error: 'Document not found' });
      return;
    }

    const sectionId = String(req.body?.sectionId || '');
    const customInstruction = typeof req.body?.customInstruction === 'string' ? req.body.customInstruction : undefined;
    const sectionIdx = doc.sections.findIndex((s) => s.id === sectionId);
    if (sectionIdx < 0) {
      res.status(404).json({ error: 'Section not found in document' });
      return;
    }

    const targetSection = doc.sections[sectionIdx];
    try {
      const settings = await getSettings();
      const { content, missingInfoDetected } = await generateSectionWithGemini({
        projectInput: doc.projectInput,
        templateName: doc.templateName,
        sectionTitle: targetSection.title,
        existingSections: doc.sections.map((s) => ({ title: s.title, content: s.content })),
        writingTone: settings.writingTone,
        customInstruction,
      });

      const now = new Date().toISOString();
      const nextSections = [...doc.sections];
      nextSections[sectionIdx] = {
        ...targetSection,
        content,
        wordCount: countWords(content),
        status: missingInfoDetected ? 'missing_info' : 'generated',
        updatedAt: now,
        notes: missingInfoDetected
          ? 'Review bracketed notes where additional factual details are needed.'
          : undefined,
      };

      const saved = await upsertDocument({
        ...doc,
        sections: nextSections,
        lastGeneratedAt: now,
      });

      await appendHistory({
        documentId: saved.id,
        documentTitle: saved.title,
        templateName: saved.templateName,
        action: 'Generated section',
        sectionTitle: targetSection.title,
        status: 'success',
        message: missingInfoDetected
          ? `Drafted ${targetSection.title} (${countWords(content)} words; flagged missing author details).`
          : `Drafted ${targetSection.title} (${countWords(content)} words).`,
      });

      res.json({ document: saved, section: saved.sections[sectionIdx] });
    } catch (err) {
      const formatted = formatApiError(err);
      await appendHistory({
        documentId: doc.id,
        documentTitle: doc.title,
        templateName: doc.templateName,
        action: 'Section generation failed',
        sectionTitle: targetSection.title,
        status: 'error',
        message: formatted.message,
      });
      res.status(formatted.statusCode).json({ error: formatted.message });
    }
  });

  // Real Gemini figure & diagram suggestions
  app.post('/api/documents/:id/suggest-diagrams', async (req, res) => {
    const doc = await getDocumentById(req.params.id);
    if (!doc) {
      res.status(404).json({ error: 'Document not found' });
      return;
    }
    try {
      const suggestions = await suggestDiagramsWithGemini(
        doc.projectInput,
        doc.sections.map((s) => s.title)
      );
      const saved = await upsertDocument({
        ...doc,
        diagramSuggestions: suggestions,
      });
      await appendHistory({
        documentId: saved.id,
        documentTitle: saved.title,
        templateName: saved.templateName,
        action: 'Suggested diagrams',
        status: 'success',
        message: `Generated ${suggestions.length} figure and diagram recommendations.`,
      });
      res.json({ document: saved, diagramSuggestions: suggestions });
    } catch (err) {
      const formatted = formatApiError(err);
      res.status(formatted.statusCode).json({ error: formatted.message });
    }
  });

  // Real Gemini AI content improvement (7 options)
  app.post('/api/ai/improve', async (req, res) => {
    const parsed = improveSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid improvement request' });
      return;
    }
    try {
      const revisedText = await improveContentWithGemini(
        parsed.data.text,
        parsed.data.action as ImproveAction,
        parsed.data.sectionTitle,
        parsed.data.projectTitle
      );
      res.json({ revisedText });
    } catch (err) {
      const formatted = formatApiError(err);
      res.status(formatted.statusCode).json({ error: formatted.message });
    }
  });

  // NLP Quality Checker
  app.get('/api/documents/:id/quality', async (req, res) => {
    try {
      const doc = await getDocumentById(req.params.id);
      if (!doc) {
        res.status(404).json({ error: 'Document not found' });
        return;
      }
      const report = evaluateDocumentationQuality(doc);
      if (doc.qualityScore !== report.overallScore) {
        await upsertDocument({ ...doc, qualityScore: report.overallScore });
      }
      res.json(report);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Quality analysis failed' });
    }
  });

  // Multi-format Document Exporters
  app.get('/api/documents/:id/export/:format', async (req, res) => {
    try {
      const doc = await getDocumentById(req.params.id);
      if (!doc) {
        res.status(404).json({ error: 'Document not found' });
        return;
      }
      const format = req.params.format.toLowerCase();
      const settings = await getSettings();

      if (format === 'md' || format === 'markdown') {
        const md = buildMarkdownExport(doc, settings);
        res.setHeader('Content-Type', 'text/markdown; charset=utf-8');
        res.setHeader('Content-Disposition', `attachment; filename="${getExportFilename(doc, 'md')}"`);
        res.send(md);
        return;
      }

      if (format === 'txt') {
        const txt = buildTxtExport(doc, settings);
        res.setHeader('Content-Type', 'text/plain; charset=utf-8');
        res.setHeader('Content-Disposition', `attachment; filename="${getExportFilename(doc, 'txt')}"`);
        res.send(txt);
        return;
      }

      if (format === 'pdf') {
        const buffer = await buildPdfBuffer(doc, settings);
        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Content-Disposition', `attachment; filename="${getExportFilename(doc, 'pdf')}"`);
        res.send(buffer);
        return;
      }

      if (format === 'docx') {
        const buffer = await buildDocxBuffer(doc, settings);
        res.setHeader(
          'Content-Type',
          'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
        );
        res.setHeader('Content-Disposition', `attachment; filename="${getExportFilename(doc, 'docx')}"`);
        res.send(buffer);
        return;
      }

      res.status(400).json({ error: `Unsupported export format: ${format}` });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Export failed' });
    }
  });

  // Templates CRUD
  app.get('/api/templates', async (_req, res) => {
    try {
      res.json(await getTemplates());
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load templates' });
    }
  });

  app.post('/api/templates', async (req, res) => {
    const parsed = templateCreateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid template data' });
      return;
    }
    try {
      const templates = await getTemplates();
      const newTemplate: DocumentationTemplate = {
        id: generateId('tpl'),
        name: parsed.data.name,
        shortDescription: parsed.data.shortDescription,
        audience: parsed.data.audience,
        recommendedPages: parsed.data.recommendedPages,
        tone: parsed.data.tone,
        sectionTitles: parsed.data.sectionTitles,
        isCustom: true,
      };
      templates.push(newTemplate);
      await saveTemplates(templates);
      res.status(201).json(newTemplate);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to create template' });
    }
  });

  app.delete('/api/templates/:id', async (req, res) => {
    try {
      const templates = await getTemplates();
      const target = templates.find((t) => t.id === req.params.id);
      if (!target) {
        res.status(404).json({ error: 'Template not found' });
        return;
      }
      if (!target.isCustom) {
        res.status(400).json({ error: 'Built-in templates cannot be deleted' });
        return;
      }
      await saveTemplates(templates.filter((t) => t.id !== req.params.id));
      res.json({ ok: true });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to delete template' });
    }
  });

  // Generation History
  app.get('/api/history', async (_req, res) => {
    try {
      res.json(await getHistory());
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load history' });
    }
  });

  // Settings
  app.get('/api/settings', async (_req, res) => {
    try {
      res.json(await getSettings());
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load settings' });
    }
  });

  app.put('/api/settings', async (req, res) => {
    try {
      const body = req.body as Partial<AppSettings>;
      const current = await getSettings();
      const saved = await saveSettings({ ...current, ...body });
      res.json(saved);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to save settings' });
    }
  });

  // JSON workspace backup & restore
  app.get('/api/workspace/backup', async (_req, res) => {
    try {
      const [documents, templates, history, settings] = await Promise.all([
        getDocuments(),
        getTemplates(),
        getHistory(),
        getSettings(),
      ]);
      res.setHeader('Content-Type', 'application/json');
      res.setHeader('Content-Disposition', 'attachment; filename="documentation-assistant-backup.json"');
      res.send(JSON.stringify({ exportedAt: new Date().toISOString(), documents, templates, history, settings }, null, 2));
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Backup failed' });
    }
  });

  app.post('/api/workspace/restore', async (req, res) => {
    try {
      const data = req.body as {
        documents?: DocumentationRecord[];
        templates?: DocumentationTemplate[];
        settings?: AppSettings;
      };
      if (!data || !Array.isArray(data.documents)) {
        res.status(400).json({ error: 'Invalid backup JSON: missing documents array.' });
        return;
      }
      await saveDocuments(data.documents.map((d) => recalcDocumentMetrics(d)));
      if (Array.isArray(data.templates) && data.templates.length > 0) {
        await saveTemplates(data.templates);
      }
      if (data.settings) {
        await saveSettings(data.settings);
      }
      res.json({ ok: true, restoredDocuments: data.documents.length });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Restore failed' });
    }
  });

  // Mount Vite middleware in dev or serve built SPA in production
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexHtml = path.join(distDir, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build not found. Run npm run build first.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`AI Project Documentation Assistant listening on http://localhost:${PORT}`);
  });
}

createApp().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
