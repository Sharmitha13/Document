# AI Project Documentation Assistant

Internship project developed under **Data Alcott Systems** (**Task ID:** `AI-PR-003`).

- **Student Name:** Sharmitha S
- **Student Code:** DAS017657
- **Domain:** Project & Research Assistance
- **Internship:** Free Online AI & Data Science Internship

## Overview

AI Project Documentation Assistant is a full-stack web application that transforms structured project information into complete, editable, quality-checked, and exportable academic or technical documentation.

This live deployment runs as a **React + TypeScript + Vite + Express** full-stack web application with server-side **Google Gemini API** integration (`@google/genai` Interactions API), deterministic **NLP quality checking**, atomic **JSON file persistence** (`data/`), and real **PDF / DOCX / Markdown / TXT** binary exporters.

## Key Features

1. **Modern SaaS Dashboard** — Welcome summary, total documents, drafted words, template count, average quality score, recent projects, and generation history.
2. **Structured Project Input (14+ Fields)** — Title, Domain, Overview, Problem Statement, Existing System, Proposed System, Objectives, Technologies Used, Programming Languages, Dataset Information, Algorithms Used, Modules, Expected Results, Target Audience, Additional Notes, and Cover Metadata (with one-click **Load Sample Input**).
3. **26 Canonical Sections & 6 Templates** — Built-in templates for Academic Project Report, Mini Project Report, Final Year Project Report, Research Paper, Internship Project Report, and Technical Documentation, plus a custom template builder saved to `data/templates.json`.
4. **Live AI Documentation Generator** — Generates complete reports sequentially or single sections independently via the Google Gemini API (`gemini-helium`), maintaining cross-section context and explicitly flagging missing author details instead of inventing fake results or citations.
5. **Document Editor & 7 AI Rewrite Modes** — Markdown editor, live formatted preview, automatic Table of Contents, Reference Manager, Figure & Diagram Suggestions (with Mermaid snippets), auto-save (JSON + `localStorage`), and AI rewriting (Improve grammar, Rewrite professionally, Simplify technical explanations, Expand short paragraphs, Summarize lengthy content, Bullets to paragraphs, Paragraphs to bullets).
6. **NLP Documentation Quality Checker** — Deterministic heuristic evaluation scoring out of 100 across completeness, Flesch readability & sentence length, duplicate sentence & 5-gram repetition detection, project brief coverage, heading structure, and technical term consistency. Includes a clear distinction between automated checks and factual verification.
7. **Print-Ready Multi-Format Export** — Server-side generation for **PDF** (`pdfkit`), **DOCX** (`docx`), **Markdown**, and **TXT** with title pages, Table of Contents, margins, running headers, and page numbers.

## Project Structure

```text
├── server.ts                  # Express server, API routes, Vite middleware
├── server/
│   ├── geminiEngine.ts        # Server-side @google/genai Interactions API engine
│   ├── qualityChecker.ts      # Deterministic NLP quality evaluation module
│   ├── exporters.ts           # PDF, DOCX, Markdown, and TXT exporters
│   └── storage.ts             # Atomic JSON file storage (data/)
├── src/
│   ├── shared/
│   │   ├── types.ts           # Shared TypeScript interfaces
│   │   └── constants.ts       # 26 sections, 6 templates, sample project brief
│   ├── services/
│   │   └── api.ts             # Typed REST API client
│   ├── components/            # Dashboard, New Doc, Generator, Editor, Templates, Documents, Quality Checker, About, Settings
│   ├── App.tsx                # Application shell & navigation
│   └── index.css              # Tailwind CSS v4 + typography & preview styles
├── data/                      # Auto-created JSON files (documents, templates, history, settings)
├── .env.example
└── package.json
```

## Setup & Running Locally (VS Code)

1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy `.env.example` to `.env` and add your Gemini API key:
   ```env
   GEMINI_API_KEY="YOUR_ACTUAL_GEMINI_API_KEY"
   ```
3. Start the full-stack server in development mode:
   ```bash
   npm run dev
   ```
4. Open `http://localhost:3000` in your browser.
5. Build for production:
   ```bash
   npm run build
   npm start
   ```

## Testing Checklist

1. Open **New Documentation**, click **Load Sample Input**, choose **Internship Project Report**, and click **Create & Open AI Generator**.
2. Generate one section (e.g., *Abstract*) and verify real Gemini content appears and word counts update.
3. Open **Document Editor**, switch to **Preview**, **References**, and **Diagrams**, then test one of the 7 **AI Rewrite** actions.
4. Open **Quality Checker** and verify readability metrics, missing section flags, and technical consistency scores update.
5. Click **Export** in the editor and test downloading `.pdf`, `.docx`, `.md`, and `.txt` files.
6. Test creating and deleting a custom template on the **Templates** page.
7. Test downloading a workspace backup JSON on the **Settings** page.
