import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const MODEL_NAME = 'gemini-4-hydrogen';
const FALLBACK_MODEL_NAME = 'gemini-3.1-flash-lite';

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error('GEMINI_API_KEY is not configured in environment secrets.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function extractJsonObject(raw: string): unknown {
  const trimmed = (raw || '').trim();
  if (!trimmed) {
    throw new Error('Empty response received from Gemini.');
  }
  const fencedMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
  const candidate = fencedMatch ? fencedMatch[1].trim() : trimmed;
  try {
    return JSON.parse(candidate);
  } catch {
    const firstBrace = candidate.indexOf('{');
    const lastBrace = candidate.lastIndexOf('}');
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      return JSON.parse(candidate.slice(firstBrace, lastBrace + 1));
    }
    throw new Error('Could not parse structured JSON from Gemini response.');
  }
}

async function withRetry<T>(fn: (modelName: string) => Promise<T>, retries = 3): Promise<T> {
  let lastError: unknown;
  const models = [MODEL_NAME, MODEL_NAME, FALLBACK_MODEL_NAME, MODEL_NAME];
  for (let attempt = 0; attempt <= retries; attempt++) {
    const targetModel = models[attempt] || MODEL_NAME;
    try {
      return await fn(targetModel);
    } catch (err) {
      lastError = err;
      const message = err instanceof Error ? err.message : String(err);
      console.error(`[Gemini attempt ${attempt + 1} (${targetModel}) error]:`, message);
      if (message.includes('API_KEY_INVALID') || message.includes('PERMISSION_DENIED') || message.includes('not configured')) {
        throw err;
      }
      if (attempt < retries) {
        await new Promise((r) => setTimeout(r, 800 * (attempt + 1)));
      }
    }
  }
  throw lastError;
}

function unwrapUpstreamMessage(raw: string): string {
  try {
    const parsed = JSON.parse(raw) as { error?: { message?: string } };
    if (parsed?.error?.message) {
      return parsed.error.message;
    }
  } catch {
    // not JSON
  }
  return raw;
}

function formatErrorStatus(err: unknown): { status: number; message: string } {
  const rawMessage = err instanceof Error ? err.message : 'Unexpected server error';
  const cleanMessage = unwrapUpstreamMessage(rawMessage);
  if (cleanMessage.includes('not configured')) {
    return { status: 503, message: cleanMessage };
  }
  if (cleanMessage.includes('PERMISSION_DENIED') || cleanMessage.includes('API_KEY_INVALID')) {
    return { status: 403, message: 'Invalid or unauthorized Gemini API key. Check Settings > Secrets.' };
  }
  if (cleanMessage.includes('RESOURCE_EXHAUSTED') || cleanMessage.includes('429')) {
    return {
      status: 429,
      message: 'AI study generator is temporarily busy (rate limit). Please click again in a few seconds.',
    };
  }
  if (cleanMessage.includes('UNAVAILABLE') || cleanMessage.includes('503') || cleanMessage.includes('high demand')) {
    return {
      status: 503,
      message: 'AI tutor service is experiencing temporary high demand. Please retry in a moment.',
    };
  }
  return { status: 500, message: cleanMessage };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  // 1. Sync daily topics for a selected class using Google Search Grounding
  app.post('/api/curriculum/topics', async (req, res) => {
    try {
      const {
        classNumber,
        className,
        thinkingCapability,
        questionFramingStyle,
        board,
        todayDate,
        baselineTopics,
      } = req.body ?? {};

      if (!classNumber || !className || !board) {
        res.status(400).json({ error: 'classNumber, className, and board are required.' });
        return;
      }

      const ai = getGeminiClient();
      const dateStr = typeof todayDate === 'string' && todayDate ? todayDate : new Date().toISOString().slice(0, 10);

      const prompt = `You are a mathematics curriculum specialist. Today's date is ${dateStr}.
Target audience: ${className} (${board} curriculum).
Student thinking capability profile: ${thinkingCapability}
Question framing style: ${questionFramingStyle}

Use Google Search to check for recent or upcoming 2025/2026/2027 textbook and syllabus updates, rationalized chapters, competency-based changes, or new book editions (such as NCERT/CBSE new edition textbooks, Common Core revisions, UK DfE math updates, or ICSE/Cambridge updates) relevant to ${className} Mathematics under ${board}.

Baseline topics for reference: ${JSON.stringify(baselineTopics || [])}

Return ONLY valid JSON (no commentary outside JSON) with this exact structure:
{
  "updateSummary": "1-2 concise sentences summarizing today's syllabus status and any upcoming textbook/chapter adjustments for this class.",
  "topics": [
    {
      "id": "slug-id",
      "title": "Topic Title",
      "subtitle": "Concise 1-line description of what this covers",
      "thinkingFocus": "How this topic develops ${className}'s specific thinking capability",
      "coreSubtopics": ["Subtopic 1", "Subtopic 2", "Subtopic 3", "Subtopic 4"],
      "bookUpdateNote": "Specific note on how this reflects current or upcoming textbook changes/emphasis",
      "isUpdatedToday": true,
      "difficultyBand": "Foundational | Preparatory | Middle Stage | Secondary | Senior Secondary",
      "recommendedQuestionLimit": 10
    }
  ]
}
Provide 4 to 6 comprehensive core topics tailored precisely to ${className}'s thinking capability.`;

      const result = await withRetry(async (model) => {
        const response = await ai.models.generateContent({
          model,
          contents: prompt,
          config: {
            tools: [{ googleSearch: {} }],
          },
        });
        return response;
      });

      const parsed = extractJsonObject(result.text ?? '') as {
        updateSummary?: string;
        topics?: unknown[];
      };

      const rawChunks = result.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
      const sources: { title: string; uri: string }[] = [];
      const seenUris = new Set<string>();
      for (const chunk of rawChunks) {
        const web = (chunk as { web?: { uri?: string; title?: string } }).web;
        if (web?.uri && !seenUris.has(web.uri)) {
          seenUris.add(web.uri);
          sources.push({
            title: web.title || web.uri,
            uri: web.uri,
          });
        }
      }

      if (!Array.isArray(parsed.topics) || parsed.topics.length === 0) {
        throw new Error('Model returned no topics for this class.');
      }

      res.json({
        classNumber,
        board,
        syncedDate: dateStr,
        updateSummary: parsed.updateSummary || `Topics synchronized with ${board} updates for ${dateStr}.`,
        topics: parsed.topics,
        sources: sources.slice(0, 6),
      });
    } catch (err) {
      const { status, message } = formatErrorStatus(err);
      res.status(status).json({ error: message });
    }
  });

  const SHEET_PAGE_SCHEMA = {
    type: Type.OBJECT,
    properties: {
      summaryOverview: { type: Type.STRING },
      pages: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            pageNumber: { type: Type.INTEGER },
            title: { type: Type.STRING },
            sectionTag: { type: Type.STRING },
            learningObjective: { type: Type.STRING },
            explanation: { type: Type.STRING },
            keyFormulasOrRules: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
            exampleProblem: { type: Type.STRING },
            exampleSteps: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
            exampleAnswer: { type: Type.STRING },
            speedTip: { type: Type.STRING },
            quickCheckNote: { type: Type.STRING },
          },
          required: [
            'pageNumber',
            'title',
            'sectionTag',
            'learningObjective',
            'explanation',
            'keyFormulasOrRules',
            'exampleProblem',
            'exampleSteps',
            'exampleAnswer',
            'speedTip',
            'quickCheckNote',
          ],
        },
      },
    },
    required: ['summaryOverview', 'pages'],
  };

  const PAGE_OUTLINE = [
    'Page 1: Core Concept Foundations & Big Picture Intuition',
    'Page 2: Key Definitions, Symbols & Vocabulary',
    'Page 3: Fundamental Rules, Formulas & Properties',
    'Page 4: Visual / Mental Models & Conceptual Breakdown',
    'Page 5: Guided Worked Examples (Part 1 - Core Technique)',
    'Page 6: Guided Worked Examples (Part 2 - Multi-Step Thinking)',
    'Page 7: Mental Math Shortcuts & Speed-Solving Techniques',
    'Page 8: Common Mistakes, Traps & Misconceptions',
    'Page 9: Real-World & Competency Applications',
    'Page 10: Complete Quick-Revision Formula & Rule Sheet',
  ];

  async function generateSheetBatch(
    ai: GoogleGenAI,
    params: {
      className: string;
      thinkingCapability: string;
      questionFramingStyle: string;
      board: string;
      topicTitle: string;
      topicSubtitle: string;
      thinkingFocus: string;
      bookUpdateNote: string;
      coreSubtopics: string[];
      refreshNumber: number;
      variationSeed: string;
    },
    startPage: number,
    endPage: number
  ) {
    const count = endPage - startPage + 1;
    const pageSpec = PAGE_OUTLINE.slice(startPage - 1, endPage).join('\n   - ');

    const refreshInstruction =
      params.refreshNumber > 0
        ? `FRESH EDITION NOTICE (Refresh #${params.refreshNumber}, Seed: ${params.variationSeed}):
This student has requested fresh study material! Invent brand-new numbers, fresh real-world scenarios, different worked examples, and new mental-math analogies than standard defaults so this study sheet feels completely new.`
        : `Create an authoritative, fresh study edition (Seed: ${params.variationSeed}).`;

    const prompt = `Create Pages ${startPage}–${endPage} (EXACTLY ${count} pages) of a 10-page mathematics study sheet for ${params.className} (${params.board}) on "${params.topicTitle}".
Topic overview: ${params.topicSubtitle}
Core subtopics: ${params.coreSubtopics.join(', ')}
Student cognitive capability: ${params.thinkingCapability}
Thinking focus: ${params.thinkingFocus}
Question framing style: ${params.questionFramingStyle}
Textbook alignment: ${params.bookUpdateNote}

${refreshInstruction}

Pages to generate right now:
   - ${pageSpec}

    Keep each page crisp, engaging, and crystal clear for ${params.className}:
- "explanation": 85–125 words of clear teaching prose.
- "keyFormulasOrRules": 2–4 concise rules or formulas.
- "exampleProblem": a concrete example problem.
- "exampleSteps": 2–4 clear step-by-step solution lines.
- "exampleAnswer": the exact final answer.
- "speedTip": 1 practical shortcut for solving faster.
- "quickCheckNote": 1 key fact that will be tested in the quiz.`;

    const response = await withRetry((model) =>
      ai.models.generateContent({
        model,
        contents: prompt,
        config: {
          thinkingConfig: {
            thinkingLevel: model === FALLBACK_MODEL_NAME ? ThinkingLevel.MINIMAL : ThinkingLevel.LOW,
          },
          responseMimeType: 'application/json',
          responseSchema: SHEET_PAGE_SCHEMA,
        },
      })
    );

    const parsed = extractJsonObject(response.text ?? '') as {
      summaryOverview?: string;
      pages?: Array<Record<string, unknown>>;
    };

    if (!Array.isArray(parsed.pages) || parsed.pages.length === 0) {
      throw new Error(`Failed to generate pages ${startPage}–${endPage} of study sheet.`);
    }

    const normalizedPages = parsed.pages.slice(0, count).map((p, idx) => ({
      pageNumber: startPage + idx,
      title: String(p.title || `Page ${startPage + idx}`),
      sectionTag: String(p.sectionTag || 'Core Concept'),
      learningObjective: String(p.learningObjective || ''),
      explanation: String(p.explanation || ''),
      keyFormulasOrRules: Array.isArray(p.keyFormulasOrRules) ? p.keyFormulasOrRules : [],
      workedExample: {
        problem: String(p.exampleProblem || ''),
        steps: Array.isArray(p.exampleSteps) ? p.exampleSteps : [],
        finalAnswer: String(p.exampleAnswer || ''),
      },
      speedTip: String(p.speedTip || ''),
      quickCheckNote: String(p.quickCheckNote || ''),
    }));

    return {
      summaryOverview: parsed.summaryOverview || '',
      pages: normalizedPages,
    };
  }

  // 2a. Stream 10-page Core Topic Study Sheet progressively (1-2 immediately, then 3-6, then 7-10)
  app.post('/api/curriculum/sheet-stream', async (req, res) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    const sendEvent = (event: string, data: unknown) => {
      res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
    };

    try {
      const {
        classNumber,
        className,
        thinkingCapability = '',
        questionFramingStyle = '',
        board = 'NCERT / CBSE',
        topicId = '',
        topicTitle,
        topicSubtitle = '',
        thinkingFocus = '',
        bookUpdateNote = 'Standard syllabus',
        coreSubtopics = [],
        refreshNumber = 0,
        variationSeed = Date.now().toString(36),
      } = req.body ?? {};

      if (!className || !topicTitle) {
        sendEvent('error', { error: 'className and topicTitle are required.' });
        res.end();
        return;
      }

      sendEvent('status', { message: 'Writing Pages 1–2 with AI...' });

      const ai = getGeminiClient();
      const todayDate = new Date().toISOString().slice(0, 10);
      const sharedParams = {
        className,
        thinkingCapability,
        questionFramingStyle,
        board,
        topicTitle,
        topicSubtitle,
        thinkingFocus,
        bookUpdateNote,
        coreSubtopics: Array.isArray(coreSubtopics) ? coreSubtopics : [],
        refreshNumber: Number(refreshNumber) || 0,
        variationSeed: String(variationSeed),
      };

      const batch1 = await generateSheetBatch(ai, sharedParams, 1, 2);
      sendEvent('batch1', {
        classNumber,
        className,
        board,
        topicId,
        topicTitle,
        generatedDate: todayDate,
        summaryOverview: batch1.summaryOverview,
        pages: batch1.pages,
        refreshCount: sharedParams.refreshNumber,
        variationSeed: sharedParams.variationSeed,
      });

      const batch2 = await generateSheetBatch(ai, sharedParams, 3, 6);
      sendEvent('batch2', { pages: batch2.pages });

      const batch3 = await generateSheetBatch(ai, sharedParams, 7, 10);
      sendEvent('batch2', { pages: batch3.pages });

      sendEvent('complete', { ok: true });
      res.end();
    } catch (err) {
      const { message } = formatErrorStatus(err);
      sendEvent('error', { error: message });
      res.end();
    }
  });

  // 2b. Non-streaming 10-page Core Topic Study Sheet endpoint
  app.post('/api/curriculum/sheet', async (req, res) => {
    try {
      const {
        classNumber,
        className,
        thinkingCapability = '',
        questionFramingStyle = '',
        board = 'NCERT / CBSE',
        topicId = '',
        topicTitle,
        topicSubtitle = '',
        thinkingFocus = '',
        bookUpdateNote = 'Standard syllabus',
        coreSubtopics = [],
        refreshNumber = 0,
        variationSeed = Date.now().toString(36),
      } = req.body ?? {};

      if (!className || !topicTitle) {
        res.status(400).json({ error: 'className and topicTitle are required.' });
        return;
      }

      const ai = getGeminiClient();
      const todayDate = new Date().toISOString().slice(0, 10);
      const sharedParams = {
        className,
        thinkingCapability,
        questionFramingStyle,
        board,
        topicTitle,
        topicSubtitle,
        thinkingFocus,
        bookUpdateNote,
        coreSubtopics: Array.isArray(coreSubtopics) ? coreSubtopics : [],
        refreshNumber: Number(refreshNumber) || 0,
        variationSeed: String(variationSeed),
      };

      const batch1 = await generateSheetBatch(ai, sharedParams, 1, 5);
      const batch2 = await generateSheetBatch(ai, sharedParams, 6, 10);

      res.json({
        classNumber,
        className,
        board,
        topicId,
        topicTitle,
        generatedDate: todayDate,
        summaryOverview: batch1.summaryOverview,
        pages: [...batch1.pages, ...batch2.pages],
        refreshCount: sharedParams.refreshNumber,
        variationSeed: sharedParams.variationSeed,
      });
    } catch (err) {
      const { status, message } = formatErrorStatus(err);
      res.status(status).json({ error: message });
    }
  });

  // 3. Generate sheet-grounded 4-option MCQ questions up to the student's question limit
  app.post('/api/curriculum/questions', async (req, res) => {
    try {
      const {
        classNumber,
        className,
        thinkingCapability,
        questionFramingStyle,
        topicTitle,
        questionLimit,
        pages,
      } = req.body ?? {};

      const limit = Math.max(3, Math.min(30, Number(questionLimit) || 10));
      if (!className || !topicTitle || !Array.isArray(pages) || pages.length === 0) {
        res.status(400).json({ error: 'className, topicTitle, and study sheet pages are required.' });
        return;
      }

      const ai = getGeminiClient();

      const sheetDigest = pages
        .map(
          (p: {
            pageNumber: number;
            title: string;
            explanation: string;
            keyFormulasOrRules?: string[];
            quickCheckNote?: string;
          }) =>
            `[Page ${p.pageNumber}: ${p.title}]\nExplanation: ${p.explanation}\nRules: ${(p.keyFormulasOrRules || []).join(' | ')}\nKey Takeaway: ${p.quickCheckNote || ''}`
        )
        .join('\n\n');

      const prompt = `Generate EXACTLY ${limit} multiple-choice questions for ${className} on "${topicTitle}".
Student thinking capability: ${thinkingCapability}
Question framing style: ${questionFramingStyle}

CRITICAL RULES:
1. Every question MUST be strictly based on the concepts, rules, examples, and methods taught in the 10-page Study Sheet below.
2. Frame every question specifically for ${className}'s thinking capability (not trivially mechanical if higher class, not overly abstract if early class).
3. Spread questions across different pages (1 to ${pages.length}) and distinct subtopics from the sheet.
4. Each question MUST have EXACTLY 4 options in the "options" array, with ONLY 1 mathematically verified correct option at "correctIndex" (0, 1, 2, or 3). Vary correctIndex evenly across 0, 1, 2, 3.
5. Do NOT include "A)", "B)", "C)", "D)" prefixes inside option strings—provide clean option text only.
6. Double-check all arithmetic and algebra so the correctIndex option is 100% mathematically accurate.
7. Include clear step-by-step "solutionSteps" and "explanation" so if a student makes a mistake, they immediately learn the exact answer and how to solve it, plus a "speedTip" for solving faster.

STUDY SHEET CONTENT:
${sheetDigest}`;

      const response = await withRetry((model) =>
        ai.models.generateContent({
          model,
          contents: prompt,
          config: {
            thinkingConfig: {
              thinkingLevel: model === FALLBACK_MODEL_NAME ? ThinkingLevel.MINIMAL : ThinkingLevel.LOW,
            },
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                questions: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      questionNumber: { type: Type.INTEGER },
                      subtopic: { type: Type.STRING },
                      sheetPageRef: { type: Type.INTEGER },
                      thinkingSkill: { type: Type.STRING },
                      prompt: { type: Type.STRING },
                      options: {
                        type: Type.ARRAY,
                        items: { type: Type.STRING },
                      },
                      correctIndex: { type: Type.INTEGER },
                      explanation: { type: Type.STRING },
                      solutionSteps: {
                        type: Type.ARRAY,
                        items: { type: Type.STRING },
                      },
                      hint: { type: Type.STRING },
                      speedTip: { type: Type.STRING },
                    },
                    required: [
                      'questionNumber',
                      'subtopic',
                      'sheetPageRef',
                      'thinkingSkill',
                      'prompt',
                      'options',
                      'correctIndex',
                      'explanation',
                      'solutionSteps',
                      'hint',
                      'speedTip',
                    ],
                  },
                },
              },
              required: ['questions'],
            },
          },
        })
      );

      const parsed = extractJsonObject(response.text ?? '') as {
        questions?: Array<{
          questionNumber?: number;
          subtopic?: string;
          sheetPageRef?: number;
          thinkingSkill?: string;
          prompt?: string;
          options?: string[];
          correctIndex?: number;
          explanation?: string;
          solutionSteps?: string[];
          hint?: string;
          speedTip?: string;
        }>;
      };

      if (!Array.isArray(parsed.questions) || parsed.questions.length === 0) {
        throw new Error('Failed to generate quiz questions.');
      }

      const normalized = parsed.questions.slice(0, limit).map((q, idx) => {
        const opts = Array.isArray(q.options) ? q.options.slice(0, 4) : [];
        while (opts.length < 4) {
          opts.push(`Option ${opts.length + 1}`);
        }
        const safeCorrectIndex =
          typeof q.correctIndex === 'number' && q.correctIndex >= 0 && q.correctIndex <= 3
            ? q.correctIndex
            : 0;
        const safePage =
          typeof q.sheetPageRef === 'number' && q.sheetPageRef >= 1 && q.sheetPageRef <= pages.length
            ? q.sheetPageRef
            : 1;

        return {
          id: `q-${Date.now().toString(36)}-${idx + 1}`,
          questionNumber: idx + 1,
          subtopic: q.subtopic || topicTitle,
          sheetPageRef: safePage,
          thinkingSkill: q.thinkingSkill || 'Concept Application',
          prompt: q.prompt || 'Solve this question.',
          options: opts as [string, string, string, string],
          correctIndex: safeCorrectIndex,
          explanation: q.explanation || '',
          solutionSteps: Array.isArray(q.solutionSteps) && q.solutionSteps.length > 0
            ? q.solutionSteps
            : [q.explanation || 'Apply the rule from the study sheet.'],
          hint: q.hint || 'Review the corresponding formula in the study sheet.',
          speedTip: q.speedTip || 'Eliminate clearly out-of-range options first.',
        };
      });

      res.json({ questions: normalized });
    } catch (err) {
      const { status, message } = formatErrorStatus(err);
      res.status(status).json({ error: message });
    }
  });

  // 4. Analyze completed quiz performance: hints, speed tips, and what topic to work on to go faster
  app.post('/api/curriculum/analyze', async (req, res) => {
    try {
      const {
        className,
        topicTitle,
        totalAttempted,
        correctCount,
        precisionPercent,
        avgTimeSeconds,
        attempts,
      } = req.body ?? {};

      if (!className || !topicTitle || !Array.isArray(attempts)) {
        res.status(400).json({ error: 'className, topicTitle, and attempts are required.' });
        return;
      }

      const ai = getGeminiClient();

      const attemptDigest = attempts
        .map(
          (a: {
            questionNumber: number;
            subtopic: string;
            sheetPageRef: number;
            isCorrect: boolean;
            timeMs: number;
            prompt: string;
          }) =>
            `Q${a.questionNumber} [Subtopic: ${a.subtopic}, Sheet Page ${a.sheetPageRef}] — ${a.isCorrect ? 'CORRECT' : 'WRONG'} in ${(a.timeMs / 1000).toFixed(1)}s — "${a.prompt}"`
        )
        .join('\n');

      const prompt = `Analyze this ${className} student's completed quiz on "${topicTitle}".
Results:
- Score: ${correctCount} out of ${totalAttempted} attempted
- Precision: ${precisionPercent}%
- Average Time Taken: ${avgTimeSeconds}s per question

Per-question telemetry:
${attemptDigest}

Provide targeted, encouraging, and mathematically actionable coaching:
1. "overallFeedback": 2 concise sentences summarizing their precision and pace.
2. "hints": 3 specific conceptual hints tailored to the mistakes or slower questions above.
3. "speedTips": 3 concrete mental-math or test-taking tips to solve similar questions faster next time.
4. "focusSubtopic": The single most impactful subtopic name from the attempts above that they should practice to get faster and more accurate.
5. "focusReason": 1-2 sentences explaining why focusing on that subtopic will directly improve their solving speed and precision.
6. "recommendedSheetPage": The exact study sheet page number (integer 1-10) most relevant to that focus subtopic.`;

      const response = await withRetry((model) =>
        ai.models.generateContent({
          model,
          contents: prompt,
          config: {
            thinkingConfig: {
              thinkingLevel: model === FALLBACK_MODEL_NAME ? ThinkingLevel.MINIMAL : ThinkingLevel.LOW,
            },
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                overallFeedback: { type: Type.STRING },
                hints: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
                speedTips: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
                focusSubtopic: { type: Type.STRING },
                focusReason: { type: Type.STRING },
                recommendedSheetPage: { type: Type.INTEGER },
              },
              required: [
                'overallFeedback',
                'hints',
                'speedTips',
                'focusSubtopic',
                'focusReason',
                'recommendedSheetPage',
              ],
            },
          },
        })
      );

      const parsed = extractJsonObject(response.text ?? '') as Record<string, unknown>;
      res.json(parsed);
    } catch (err) {
      const { status, message } = formatErrorStatus(err);
      res.status(status).json({ error: message });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`SumCraft server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start SumCraft server:', err);
  process.exit(1);
});
