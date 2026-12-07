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

// Track per-model quota cooldowns so an exhausted free-tier daily model is skipped immediately
const modelCooldownUntil = new Map<string, number>();

function hasGeminiKey(): boolean {
  const apiKey = process.env.GEMINI_API_KEY;
  return Boolean(apiKey && apiKey !== 'MY_GEMINI_API_KEY');
}

function isAllowedPublicOrigin(origin: string): boolean {
  try {
    const parsed = new URL(origin);
    const host = parsed.hostname.toLowerCase();
    if (
      host === 'fun-sum.in' ||
      host === 'www.fun-sum.in' ||
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host.endsWith('.run.app') ||
      host.endsWith('.web.app') ||
      host.endsWith('.firebaseapp.com')
    ) {
      return true;
    }
    const appUrl = process.env.APP_URL;
    if (appUrl && appUrl !== 'MY_APP_URL') {
      try {
        if (new URL(appUrl).hostname.toLowerCase() === host) {
          return true;
        }
      } catch {
        // ignore invalid APP_URL
      }
    }
    return false;
  } catch {
    return false;
  }
}

let cachedGeminiClient: GoogleGenAI | null = null;
let cachedGeminiApiKey = '';

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error('GEMINI_API_KEY is not configured in Settings > Secrets.');
  }
  if (cachedGeminiClient && cachedGeminiApiKey === apiKey) {
    return cachedGeminiClient;
  }
  cachedGeminiApiKey = apiKey;
  cachedGeminiClient = new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
  return cachedGeminiClient;
}

function extractJsonObject(raw: string): unknown {
  const trimmed = (raw || '').trim();
  if (!trimmed) {
    throw new Error('Empty response received from Gemini AI.');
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

function isQuotaOrRateError(message: string): boolean {
  return (
    message.includes('RESOURCE_EXHAUSTED') ||
    message.includes('429') ||
    message.includes('quota')
  );
}

function recordModelCooldown(modelName: string, message: string): void {
  const isDailyQuota =
    message.includes('GenerateRequestsPerDay') ||
    message.includes('PerDay') ||
    message.includes('FreeTier');
  if (isDailyQuota) {
    modelCooldownUntil.set(modelName, Date.now() + 60 * 60 * 1000);
  } else if (isQuotaOrRateError(message)) {
    modelCooldownUntil.set(modelName, Date.now() + 20 * 1000);
  }
}

async function withRetry<T>(
  fn: (modelName: string, signal: AbortSignal) => Promise<T>
): Promise<T> {
  const now = Date.now();
  const candidates = [MODEL_NAME, FALLBACK_MODEL_NAME].filter(
    (m) => (modelCooldownUntil.get(m) ?? 0) <= now
  );
  const attemptModels =
    candidates.length > 0
      ? [...candidates, ...(candidates.includes(FALLBACK_MODEL_NAME) ? [] : [FALLBACK_MODEL_NAME])]
      : [FALLBACK_MODEL_NAME];

  let lastError: unknown;
  for (let attempt = 0; attempt < attemptModels.length; attempt++) {
    const targetModel = attemptModels[attempt];
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 35000);
    try {
      const result = await fn(targetModel, controller.signal);
      clearTimeout(timeoutId);
      return result;
    } catch (err) {
      clearTimeout(timeoutId);
      lastError = err;
      const message = err instanceof Error ? err.message : String(err);
      if (
        message.includes('API_KEY_INVALID') ||
        message.includes('PERMISSION_DENIED') ||
        message.includes('not configured')
      ) {
        throw err;
      }
      recordModelCooldown(targetModel, message);
      if (attempt < attemptModels.length - 1) {
        console.warn(
          `[Gemini fallback] ${targetModel} unavailable (${message.slice(0, 120)}), switching to ${attemptModels[attempt + 1]}.`
        );
        await new Promise((r) => setTimeout(r, 350));
      } else {
        console.error(`[Gemini failed on ${targetModel}]:`, message);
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
  const combined = `${rawMessage}\n${cleanMessage}`;
  if (combined.includes('PERMISSION_DENIED') || combined.includes('API_KEY_INVALID')) {
    return { status: 403, message: 'Invalid or unauthorized Gemini API key. Check Settings > Secrets.' };
  }
  if (
    combined.includes('RESOURCE_EXHAUSTED') ||
    combined.includes('429') ||
    combined.includes('exceeded your current quota')
  ) {
    if (
      combined.includes('PerDay') ||
      combined.includes('FreeTier') ||
      combined.includes('exceeded your current quota')
    ) {
      return {
        status: 429,
        message:
          'Daily free-tier Gemini API quota reached. Please try again later or select a billing-enabled API key in Settings > Secrets.',
      };
    }
    return {
      status: 429,
      message: 'Gemini AI generator is temporarily busy (rate limit). Please retry in a few seconds.',
    };
  }
  if (combined.includes('UNAVAILABLE') || combined.includes('503') || combined.includes('high demand')) {
    return {
      status: 503,
      message: 'Gemini AI service is experiencing temporary high demand. Please retry in a moment.',
    };
  }
  return { status: 500, message: cleanMessage };
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '2mb' }));

  // Allow public custom domain (fun-sum.in) and preview/shared hosts to call stateless /api/* routes cleanly
  app.use('/api', (req, res, next) => {
    const origin = req.headers.origin;
    if (origin && isAllowedPublicOrigin(origin)) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
    }
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Accept');
    res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
    if (req.method === 'OPTIONS') {
      res.sendStatus(204);
      return;
    }
    next();
  });

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      service: 'sumcraft',
      chatgptConfigured: false,
      geminiConfigured: hasGeminiKey(),
    });
  });

  app.get('/api/curriculum/providers', (_req, res) => {
    res.json({
      defaultProvider: 'gemini',
      chatgptConfigured: false,
      geminiConfigured: hasGeminiKey(),
    });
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
      variationSeed: string;
    },
    startPage: number,
    endPage: number
  ) {
    const count = endPage - startPage + 1;
    const pageSpec = PAGE_OUTLINE.slice(startPage - 1, endPage).join('\n   - ');

    const prompt = `Create Pages ${startPage}–${endPage} (EXACTLY ${count} pages) of a 10-page NCERT mathematics study sheet for ${params.className} on "${params.topicTitle}" (Seed: ${params.variationSeed}).
Overview: ${params.topicSubtitle}
Core subtopics: ${params.coreSubtopics.join(', ')}
Student capability: ${params.thinkingCapability}
Thinking focus: ${params.thinkingFocus}
Framing style: ${params.questionFramingStyle}
Textbook alignment: ${params.bookUpdateNote}

Pages to generate right now:
   - ${pageSpec}

Keep each page crisp, accurate, and clear for ${params.className}:
- "explanation": 65–95 words of clear teaching prose.
- "keyFormulasOrRules": 2–3 concise rules or formulas.
- "exampleProblem": 1 concrete worked problem.
- "exampleSteps": 2–3 step-by-step solution lines.
- "exampleAnswer": exact final answer.
- "speedTip": 1 practical shortcut.
- "quickCheckNote": 1 key fact tested in the 10-marker quiz.`;

    const response = await withRetry((model, signal) =>
      ai.models.generateContent({
        model,
        contents: prompt,
        config: {
          abortSignal: signal,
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
      throw new Error(`Gemini failed to generate pages ${startPage}–${endPage} of study sheet.`);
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

  // 1a. Stream 10-page Core Topic Study Sheet progressively via Gemini AI
  app.post('/api/curriculum/sheet-stream', async (req, res) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    let clientClosed = false;
    res.on('close', () => {
      if (!res.writableEnded) {
        clientClosed = true;
      }
    });

    const keepaliveTimer = setInterval(() => {
      if (!clientClosed && !res.writableEnded) {
        res.write(': keepalive\n\n');
      }
    }, 4000);

    const sendEvent = (event: string, data: unknown) => {
      if (!clientClosed && !res.writableEnded) {
        res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
      }
    };

    try {
      const {
        classNumber,
        className,
        thinkingCapability = '',
        questionFramingStyle = '',
        topicId = '',
        topicTitle,
        topicSubtitle = '',
        thinkingFocus = '',
        bookUpdateNote = 'Standard NCERT syllabus',
        coreSubtopics = [],
        variationSeed = Date.now().toString(36),
      } = req.body ?? {};
      const board = 'NCERT';

      if (!className || !topicTitle) {
        sendEvent('error', { error: 'className and topicTitle are required.' });
        clearInterval(keepaliveTimer);
        res.end();
        return;
      }

      const ai = getGeminiClient();
      sendEvent('status', { message: 'Writing Pages 1–3 with Gemini AI...' });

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
        variationSeed: String(variationSeed),
      };

      const batch1 = await generateSheetBatch(ai, sharedParams, 1, 3);
      if (clientClosed) return;

      sendEvent('batch1', {
        classNumber,
        className,
        board,
        topicId,
        topicTitle,
        generatedDate: todayDate,
        summaryOverview: batch1.summaryOverview,
        pages: batch1.pages,
        variationSeed: sharedParams.variationSeed,
        provider: 'gemini',
      });

      const batch2 = await generateSheetBatch(ai, sharedParams, 4, 10);
      if (clientClosed) return;

      sendEvent('batch2', { pages: batch2.pages });
      sendEvent('complete', { ok: true, provider: 'gemini' });
      res.end();
    } catch (err) {
      const { message } = formatErrorStatus(err);
      sendEvent('error', { error: message });
      if (!res.writableEnded) {
        res.end();
      }
    } finally {
      clearInterval(keepaliveTimer);
    }
  });

  // 1b. Non-streaming 10-page Core Topic Study Sheet endpoint (Gemini)
  app.post('/api/curriculum/sheet', async (req, res) => {
    try {
      const {
        classNumber,
        className,
        thinkingCapability = '',
        questionFramingStyle = '',
        topicId = '',
        topicTitle,
        topicSubtitle = '',
        thinkingFocus = '',
        bookUpdateNote = 'Standard NCERT syllabus',
        coreSubtopics = [],
        variationSeed = Date.now().toString(36),
      } = req.body ?? {};
      const board = 'NCERT';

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
        variationSeed: sharedParams.variationSeed,
        provider: 'gemini',
      });
    } catch (err) {
      const { status, message } = formatErrorStatus(err);
      res.status(status).json({ error: message });
    }
  });

  // 2. Generate sheet-grounded 10-marker 4-option MCQ test via Gemini
  app.post('/api/curriculum/questions', async (req, res) => {
    try {
      const {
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

      const sheetDigest = pages
        .map(
          (p: {
            pageNumber: number;
            title: string;
            explanation: string;
            keyFormulasOrRules?: string[];
            quickCheckNote?: string;
          }) =>
            `[Page ${p.pageNumber}: ${p.title}]\nSummary: ${(p.explanation || '').slice(0, 260)}\nRules: ${(p.keyFormulasOrRules || []).join(' | ')}\nKey Fact: ${p.quickCheckNote || ''}`
        )
        .join('\n\n');

      const prompt = `Generate EXACTLY ${limit} multiple-choice questions for ${className} (NCERT) on "${topicTitle}".
Student thinking capability: ${thinkingCapability}
Question framing style: ${questionFramingStyle}

CRITICAL RULES:
1. Base every question on the concepts, rules, and methods taught in the Study Sheet below.
2. Frame questions specifically for ${className}'s thinking level across distinct pages (1 to ${pages.length}).
3. Solve each problem accurately first. Put the exact verified answer at "correctIndex" (0, 1, 2, or 3) inside "options" (4 distinct strings), and make the other 3 options plausible distractors. Vary correctIndex across 0–3.
4. Do NOT prefix options with "A)", "B)", "C)", or "D)".
5. Provide concise "explanation", 2–3 "solutionSteps", 1 "hint", and 1 "speedTip".

STUDY SHEET CONTENT:
${sheetDigest}`;

      const ai = getGeminiClient();
      const parsed = await withRetry(async (model, signal) => {
        const response = await ai.models.generateContent({
          model,
          contents: prompt,
          config: {
            abortSignal: signal,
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
        });
        const json = extractJsonObject(response.text ?? '') as {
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
        if (!Array.isArray(json.questions) || json.questions.length === 0) {
          throw new Error('Gemini failed to generate quiz questions.');
        }
        return json;
      });

      const normalized = (parsed.questions ?? []).slice(0, limit).map((q, idx) => {
        const opts = Array.isArray(q.options)
          ? q.options.slice(0, 4).map((o) => String(o).replace(/^[A-D]\)\s*/i, '').trim())
          : [];
        while (opts.length < 4) {
          opts.push(`Option ${opts.length + 1}`);
        }
        const safeCorrectIndex =
          typeof q.correctIndex === 'number' && q.correctIndex >= 0 && q.correctIndex <= 3
            ? Math.floor(q.correctIndex)
            : 0;
        const safePage =
          typeof q.sheetPageRef === 'number' && q.sheetPageRef >= 1 && q.sheetPageRef <= pages.length
            ? Math.floor(q.sheetPageRef)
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
          solutionSteps:
            Array.isArray(q.solutionSteps) && q.solutionSteps.length > 0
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

  // 3. Analyze completed quiz performance via Gemini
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

      const prompt = `Analyze this ${className} student's completed NCERT quiz on "${topicTitle}".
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

      const ai = getGeminiClient();
      const parsed = await withRetry(async (model, signal) => {
        const response = await ai.models.generateContent({
          model,
          contents: prompt,
          config: {
            abortSignal: signal,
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
        });
        return extractJsonObject(response.text ?? '') as Record<string, unknown>;
      });

      res.json(parsed);
    } catch (err) {
      const { status, message } = formatErrorStatus(err);
      res.status(status).json({ error: message });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false },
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
