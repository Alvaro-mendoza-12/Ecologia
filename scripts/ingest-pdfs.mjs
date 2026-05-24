import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const dataDir = path.join(rootDir, "public", "data");
const outputFile = path.join(dataDir, "ecologia-course.json");

const STOPWORDS = new Set(
  [
    "a",
    "ademas",
    "al",
    "algo",
    "ante",
    "antes",
    "aquel",
    "aquella",
    "aquello",
    "aqui",
    "asi",
    "cada",
    "casi",
    "como",
    "con",
    "contra",
    "cual",
    "cuando",
    "de",
    "del",
    "desde",
    "donde",
    "dos",
    "durante",
    "e",
    "el",
    "ella",
    "ellas",
    "ellos",
    "en",
    "entre",
    "era",
    "eran",
    "es",
    "esa",
    "esas",
    "ese",
    "eso",
    "esos",
    "esta",
    "estan",
    "estar",
    "estas",
    "este",
    "estos",
    "fue",
    "fueron",
    "ha",
    "han",
    "hasta",
    "hay",
    "la",
    "las",
    "le",
    "les",
    "lo",
    "los",
    "mas",
    "me",
    "mediante",
    "muy",
    "ni",
    "no",
    "o",
    "para",
    "pero",
    "por",
    "que",
    "se",
    "segun",
    "ser",
    "si",
    "sin",
    "sobre",
    "son",
    "su",
    "sus",
    "tambien",
    "tanto",
    "te",
    "tener",
    "tiene",
    "tienen",
    "todo",
    "todos",
    "tras",
    "un",
    "una",
    "unas",
    "uno",
    "unos",
    "y",
    "ya"
  ].map(normalizeToken)
);

const QUESTION_TYPES = [
  "multiple-choice",
  "true-false",
  "cloze",
  "match",
  "analysis"
];

function normalizeSpaces(value) {
  return value
    .replaceAll("\u0000", "")
    .replace(/\s+/g, " ")
    .replace(/\s+([,.;:!?])/g, "$1")
    .trim();
}

function normalizeToken(value) {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .replace(/[^a-z0-9ñ]/g, "");
}

function toSlug(value) {
  return normalizeToken(value)
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 64);
}

function hashString(value) {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function randomFromSeed(seed) {
  let state = hashString(seed) || 1;
  return () => {
    state = Math.imul(1664525, state) + 1013904223;
    return ((state >>> 0) / 4294967296);
  };
}

function shuffle(values, seed) {
  const copy = [...values];
  const random = randomFromSeed(seed);
  for (let index = copy.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(random() * (index + 1));
    [copy[index], copy[swapIndex]] = [copy[swapIndex], copy[index]];
  }
  return copy;
}

function dedupe(values, keyFactory = (value) => value) {
  const seen = new Set();
  const result = [];
  for (const value of values) {
    const key = keyFactory(value);
    if (!key || seen.has(key)) {
      continue;
    }
    seen.add(key);
    result.push(value);
  }
  return result;
}

function shorten(value, limit = 185) {
  const clean = normalizeSpaces(value);
  if (clean.length <= limit) {
    return clean;
  }
  return `${clean.slice(0, limit - 1).trim()}...`;
}

function titleFromFileName(fileName) {
  return path
    .basename(fileName, ".pdf")
    .replace(/\+/g, " ")
    .replace(/\s*\(\d+\)/g, "")
    .replace(/\s*-\s*I\b/i, "")
    .replace(/\s{2,}/g, " ")
    .trim();
}

function cleanLine(value) {
  return normalizeSpaces(
    value
      .replace(/^[•\-–—]+\s*/, "")
      .replace(/^\d+\s*$/, "")
      .replace(/^p[aá]g\.?\s*\d+$/i, "")
  );
}

function linesFromTextContent(items) {
  const positioned = items
    .map((item) => ({
      text: cleanLine(item.str ?? ""),
      x: Number(item.transform?.[4] ?? 0),
      y: Number(item.transform?.[5] ?? 0)
    }))
    .filter((item) => item.text.length > 0);

  positioned.sort((first, second) => {
    const yDelta = second.y - first.y;
    if (Math.abs(yDelta) > 3) {
      return yDelta;
    }
    return first.x - second.x;
  });

  const rows = [];
  for (const item of positioned) {
    const row = rows.find((candidate) => Math.abs(candidate.y - item.y) <= 3);
    if (row) {
      row.items.push(item);
      row.y = (row.y + item.y) / 2;
    } else {
      rows.push({ y: item.y, items: [item] });
    }
  }

  return rows
    .map((row) =>
      row.items
        .sort((first, second) => first.x - second.x)
        .map((item) => item.text)
        .join(" ")
    )
    .map(cleanLine)
    .filter((line) => line.length > 1);
}

function splitSentences(text) {
  const fragments = text
    .replace(/([a-záéíóúñ])-\s*\n\s*([a-záéíóúñ])/giu, "$1$2")
    .replace(/\r/g, "\n")
    .split(/(?<=[.!?])\s+|\n+|[;•]\s+/u)
    .map((fragment) => normalizeSpaces(fragment))
    .filter((fragment) => {
      const letterCount = (fragment.match(/\p{L}/gu) ?? []).length;
      return (
        fragment.length >= 32 &&
        fragment.length <= 320 &&
        letterCount >= 18 &&
        !/(https?:\/\/|www\.|youtube\.com|youtu\.be)/i.test(fragment) &&
        !/^(universidad|facultad|curso|docente|integrantes?)\b/i.test(fragment)
      );
    });

  return dedupe(fragments, (fragment) => normalizeToken(fragment).slice(0, 120));
}

function tokenObjects(sentence) {
  const matches = sentence.match(/[\p{L}\p{N}][\p{L}\p{N}'-]{2,}/gu) ?? [];
  return matches
    .map((raw) => ({ raw, key: normalizeToken(raw) }))
    .filter(
      ({ key }) =>
        key.length >= 4 &&
        !STOPWORDS.has(key) &&
        !/^\d+$/.test(key) &&
        !/^https?/.test(key)
    );
}

function sentenceFrequencies(sentences) {
  const frequencies = new Map();
  for (const sentence of sentences) {
    for (const { key } of tokenObjects(sentence)) {
      frequencies.set(key, (frequencies.get(key) ?? 0) + 1);
    }
  }
  return frequencies;
}

function scoreSentence(sentence, frequencies) {
  const tokens = tokenObjects(sentence);
  if (tokens.length === 0) {
    return 0;
  }
  const score = tokens.reduce(
    (total, token) => total + (frequencies.get(token.key) ?? 0),
    0
  );
  const compactness = sentence.length > 190 ? 0.82 : 1;
  return (score / Math.sqrt(tokens.length)) * compactness;
}

function pickImportantSentences(sentences, count) {
  const frequencies = sentenceFrequencies(sentences);
  const ranked = sentences
    .map((sentence, index) => ({
      sentence,
      index,
      score: scoreSentence(sentence, frequencies)
    }))
    .filter((item) => item.score > 0)
    .sort((first, second) => second.score - first.score);

  const selected = [];
  for (const item of ranked) {
    const tokenKey = normalizeToken(item.sentence).slice(0, 75);
    const tooSimilar = selected.some((candidate) =>
      normalizeToken(candidate.sentence).includes(tokenKey.slice(0, 38))
    );
    if (!tooSimilar) {
      selected.push(item);
    }
    if (selected.length >= count) {
      break;
    }
  }

  return selected
    .sort((first, second) => first.index - second.index)
    .map((item) => item.sentence);
}

function extractConcepts(sentences, count) {
  const candidates = new Map();
  for (const sentence of sentences) {
    const tokens = tokenObjects(sentence);
    for (let index = 0; index < tokens.length; index += 1) {
      const single = tokens[index];
      const next = tokens[index + 1];
      const labels = [single.raw];
      if (next && single.key !== next.key) {
        labels.push(`${single.raw} ${next.raw}`);
      }

      for (const label of labels) {
        const key = normalizeToken(label);
        if (key.length < 4 || STOPWORDS.has(key)) {
          continue;
        }
        const current = candidates.get(key) ?? {
          key,
          label: normalizeSpaces(label),
          sentence,
          count: 0
        };
        current.count += label.includes(" ") ? 3 : 1;
        if (sentence.length < current.sentence.length || current.count === 1) {
          current.sentence = sentence;
        }
        candidates.set(key, current);
      }
    }
  }

  return [...candidates.values()]
    .filter((candidate) => candidate.label.length >= 4)
    .sort((first, second) => {
      if (second.count !== first.count) {
        return second.count - first.count;
      }
      return first.label.localeCompare(second.label, "es");
    })
    .slice(0, count)
    .map((candidate, index) => ({
      id: `${candidate.key}-${index}`,
      label: candidate.label,
      source: candidate.sentence
    }));
}

function detectHeading(lines, fallback) {
  const candidates = lines
    .slice(0, 10)
    .map(cleanLine)
    .filter((line) => line.length >= 5 && line.length <= 90)
    .filter((line) => !/^\d+$/.test(line))
    .filter(
      (line) =>
        !/(issn|isbn|doi|http|www\.|revista|journal|vol\.|universidad|facultad|equipo docente|sesión|unidad|resultado de aprendizaje)/i.test(
          line
        )
    );

  const upper = candidates.find((line) => {
    const letters = line.replace(/[^\p{L}]/gu, "");
    if (letters.length < 5) {
      return false;
    }
    const uppercase = letters.replace(/[^\p{Lu}]/gu, "");
    return uppercase.length / letters.length > 0.58;
  });

  return upper ?? candidates[0] ?? fallback;
}

function segmentPages(document) {
  const segments = [];
  let current = {
    pageNumbers: [],
    lines: [],
    text: ""
  };

  for (const page of document.pages.filter((item) => item.text.length > 0)) {
    const wouldBeLong = current.text.length + page.text.length > 2800;
    const enoughPages = current.pageNumbers.length >= 3;
    if (current.pageNumbers.length > 0 && (wouldBeLong || enoughPages)) {
      segments.push(current);
      current = { pageNumbers: [], lines: [], text: "" };
    }
    current.pageNumbers.push(page.number);
    current.lines.push(...page.lines);
    current.text = normalizeSpaces(`${current.text}\n${page.text}`);
  }

  if (current.pageNumbers.length > 0) {
    segments.push(current);
  }

  return segments;
}

function buildOptions(correct, pool, seed, size = 4) {
  const normalizedCorrect = normalizeToken(correct);
  const distractors = shuffle(
    pool.filter((candidate) => {
      const normalized = normalizeToken(candidate);
      return (
        normalized &&
        normalized !== normalizedCorrect &&
        Math.abs(candidate.length - correct.length) < 180
      );
    }),
    seed
  );

  const options = dedupe(
    [correct, ...distractors].map((option) => shorten(option, 210)),
    normalizeToken
  ).slice(0, size);

  while (options.length < size) {
    const filler = distractors[options.length] ?? correct;
    options.push(shorten(filler, 210));
  }

  return shuffle(options, `${seed}-options`);
}

function makeCloze(sentence, concept) {
  const escaped = concept.label.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const expression = new RegExp(escaped, "i");
  if (expression.test(sentence)) {
    return {
      prompt: sentence.replace(expression, "_____"),
      answer: concept.label
    };
  }

  const token = tokenObjects(sentence)[0]?.raw ?? concept.label;
  return {
    prompt: sentence.replace(new RegExp(token, "i"), "_____"),
    answer: token
  };
}

async function extractPdf(fileName) {
  const filePath = path.join(rootDir, fileName);
  const bytes = new Uint8Array(await fs.readFile(filePath));
  const pdf = await getDocument({
    data: bytes,
    disableFontFace: true,
    isEvalSupported: false,
    useSystemFonts: true
  }).promise;

  const pages = [];
  for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
    const page = await pdf.getPage(pageNumber);
    const textContent = await page.getTextContent();
    const lines = linesFromTextContent(textContent.items);
    const text = lines.join("\n");
    pages.push({
      number: pageNumber,
      text,
      lines
    });
  }

  const allText = pages.map((page) => page.text).join("\n\n");
  const sentences = splitSentences(allText);
  const title = titleFromFileName(fileName);

  return {
    id: toSlug(title) || `pdf-${hashString(fileName)}`,
    title,
    fileName,
    pageCount: pdf.numPages,
    wordCount: tokenObjects(allText).length,
    pages,
    sentences
  };
}

function buildBaseLessons(document) {
  return segmentPages(document).map((segment, segmentIndex) => {
    const sentences = splitSentences(segment.text);
    const title = detectHeading(
      segment.lines,
      `Tema ${segmentIndex + 1}: ${document.title}`
    );
    const important = pickImportantSentences(sentences, 8);
    const concepts = extractConcepts(sentences, 12);

    return {
      id: `${document.id}-tema-${segmentIndex + 1}`,
      documentId: document.id,
      title,
      chapter: `Capítulo ${segmentIndex + 1}`,
      theme: concepts[0]?.label ?? title,
      subtopics: concepts.slice(0, 5).map((concept) => concept.label),
      sourcePages: segment.pageNumbers,
      sourceText: segment.text,
      sentences,
      summary: important.slice(0, 3),
      explanation: important.slice(0, 4),
      keyPoints: important.slice(0, 6),
      concepts,
      flashcards: [],
      quickQuestions: [],
      trueFalse: [],
      cloze: [],
      matching: [],
      quiz: []
    };
  });
}

function enrichLessons(modules) {
  const allLessons = modules.flatMap((module) => module.lessons);
  const allSentences = dedupe(
    allLessons.flatMap((lesson) => lesson.sentences),
    normalizeToken
  ).filter((sentence) => sentence.length >= 35);

  for (const lesson of allLessons) {
    const poolOutsideLesson = allSentences.filter(
      (sentence) => !lesson.sentences.includes(sentence)
    );
    const concepts =
      lesson.concepts.length > 0
        ? lesson.concepts
        : extractConcepts(lesson.sentences, 10);
    const important =
      lesson.keyPoints.length > 0
        ? lesson.keyPoints
        : pickImportantSentences(lesson.sentences, 8);

    lesson.flashcards = concepts.slice(0, 8).map((concept, index) => ({
      id: `${lesson.id}-flash-${index + 1}`,
      front: concept.label,
      back: concept.source,
      sourcePages: lesson.sourcePages
    }));

    lesson.quickQuestions = concepts.slice(0, 6).map((concept, index) => {
      const correct = concept.source;
      return {
        id: `${lesson.id}-mc-${index + 1}`,
        type: "multiple-choice",
        prompt: `¿Cuál afirmación tomada del PDF se asocia con "${concept.label}"?`,
        options: buildOptions(
          correct,
          poolOutsideLesson,
          `${lesson.id}-mc-${index + 1}`
        ),
        answer: shorten(correct, 210),
        sourcePages: lesson.sourcePages,
        sourceText: correct
      };
    });

    const trueItems = important.slice(0, 3).map((sentence, index) => ({
      id: `${lesson.id}-tf-true-${index + 1}`,
      type: "true-false",
      prompt: `Esta afirmación aparece en este tema: "${shorten(sentence, 210)}"`,
      answer: true,
      sourcePages: lesson.sourcePages,
      sourceText: sentence
    }));

    const falseItems = shuffle(poolOutsideLesson, `${lesson.id}-tf-false`)
      .slice(0, 3)
      .map((sentence, index) => ({
        id: `${lesson.id}-tf-false-${index + 1}`,
        type: "true-false",
        prompt: `Esta afirmación aparece en este tema: "${shorten(sentence, 210)}"`,
        answer: false,
        sourcePages: lesson.sourcePages,
        sourceText: sentence
      }));

    lesson.trueFalse = shuffle(
      [...trueItems, ...falseItems],
      `${lesson.id}-tf-mix`
    );

    lesson.cloze = concepts.slice(0, 5).map((concept, index) => {
      const cloze = makeCloze(concept.source, concept);
      return {
        id: `${lesson.id}-cloze-${index + 1}`,
        type: "cloze",
        prompt: cloze.prompt,
        answer: cloze.answer,
        sourcePages: lesson.sourcePages,
        sourceText: concept.source
      };
    });

    lesson.matching = concepts.slice(0, 6).map((concept, index) => ({
      id: `${lesson.id}-match-${index + 1}`,
      left: concept.label,
      right: shorten(concept.source, 160),
      sourcePages: lesson.sourcePages
    }));

    lesson.quiz = shuffle(
      [
        ...lesson.quickQuestions.slice(0, 4),
        ...lesson.trueFalse.slice(0, 4),
        ...lesson.cloze.slice(0, 3)
      ],
      `${lesson.id}-quiz`
    );
  }
}

function buildQuestionBank(modules) {
  const lessons = modules.flatMap((module) => module.lessons);
  const questions = [];

  for (const lesson of lessons) {
    questions.push(...lesson.quickQuestions);
    questions.push(...lesson.trueFalse);
    questions.push(...lesson.cloze);
    if (lesson.matching.length >= 4) {
      questions.push({
        id: `${lesson.id}-match-exam`,
        type: "match",
        prompt: `Relaciona conceptos con afirmaciones del tema "${lesson.title}".`,
        pairs: lesson.matching.slice(0, 4),
        answer: lesson.matching.slice(0, 4).map((pair) => pair.right),
        sourcePages: lesson.sourcePages
      });
    }

    const conceptA = lesson.concepts[0];
    const conceptB = lesson.concepts[1] ?? lesson.concepts[0];
    if (conceptA && conceptB && lesson.keyPoints.length > 0) {
      questions.push({
        id: `${lesson.id}-analysis`,
        type: "analysis",
        prompt: `Analiza con evidencia del PDF cómo se conectan "${conceptA.label}" y "${conceptB.label}" en el tema "${lesson.title}".`,
        expectedKeywords: [conceptA.label, conceptB.label],
        evidence: lesson.keyPoints.slice(0, 3),
        answer: lesson.keyPoints.slice(0, 3).join(" "),
        sourcePages: lesson.sourcePages
      });
    }
  }

  return questions;
}

function buildExams(questionBank) {
  const byType = new Map();
  for (const type of QUESTION_TYPES) {
    byType.set(
      type,
      questionBank.filter((question) => question.type === type)
    );
  }

  return Array.from({ length: 20 }, (_, examIndex) => {
    const questions = Array.from({ length: 20 }, (_, questionIndex) => {
      const type = QUESTION_TYPES[(questionIndex + examIndex) % QUESTION_TYPES.length];
      const typedQuestions = byType.get(type);
      const fallback = questionBank;
      const source = typedQuestions.length > 0 ? typedQuestions : fallback;
      const item =
        source[(examIndex * 11 + questionIndex * 7) % source.length];
      return {
        ...item,
        id: `examen-${examIndex + 1}-pregunta-${questionIndex + 1}`,
        originalQuestionId: item.id,
        points: 1
      };
    });

    return {
      id: `examen-${examIndex + 1}`,
      title: `Examen ${examIndex + 1}`,
      questionCount: 20,
      totalPoints: 20,
      questions
    };
  });
}

function buildPracticePlan(modules, questionBank) {
  const lessons = modules.flatMap((module) => module.lessons);
  const lessonsPerDay = Math.ceil(lessons.length / 4);
  const topConcepts = dedupe(
    lessons.flatMap((lesson) => lesson.concepts.map((concept) => concept.label)),
    normalizeToken
  ).slice(0, 40);

  const days = Array.from({ length: 4 }, (_, dayIndex) => {
    const assignedLessons = lessons.slice(
      dayIndex * lessonsPerDay,
      (dayIndex + 1) * lessonsPerDay
    );
    const assignedConcepts = dedupe(
      assignedLessons.flatMap((lesson) =>
        lesson.concepts.map((concept) => concept.label)
      ),
      normalizeToken
    ).slice(0, 12);

    return {
      day: dayIndex + 1,
      title: `Día ${dayIndex + 1}`,
      lessonIds: assignedLessons.map((lesson) => lesson.id),
      focusConcepts: assignedConcepts,
      routine: [
        "Repaso de tarjetas",
        "Quiz rápido",
        "Reto contrarreloj",
        "Simulacro de examen",
        "Corrección con evidencia del PDF"
      ],
      suggestedExamIds: [
        `examen-${dayIndex * 5 + 1}`,
        `examen-${dayIndex * 5 + 2}`,
        `examen-${dayIndex * 5 + 3}`,
        `examen-${dayIndex * 5 + 4}`,
        `examen-${dayIndex * 5 + 5}`
      ]
    };
  });

  return {
    days,
    topConcepts,
    frequentQuestions: questionBank
      .filter((question) => question.type === "multiple-choice")
      .slice(0, 24),
    spacedReview: lessons.map((lesson, index) => ({
      lessonId: lesson.id,
      checkpoints: [`Día ${Math.min(4, Math.floor(index / lessonsPerDay) + 1)}`, "24 h", "48 h", "Antes del examen"]
    }))
  };
}

async function main() {
  await fs.mkdir(dataDir, { recursive: true });
  const pdfFiles = (await fs.readdir(rootDir))
    .filter((fileName) => fileName.toLowerCase().endsWith(".pdf"))
    .sort((first, second) => first.localeCompare(second, "es"));

  if (pdfFiles.length === 0) {
    throw new Error("No se encontraron archivos PDF en la carpeta del proyecto.");
  }

  const documents = [];
  for (const pdfFile of pdfFiles) {
    console.log(`Extrayendo: ${pdfFile}`);
    documents.push(await extractPdf(pdfFile));
  }

  const modules = documents.map((document, index) => ({
    id: `modulo-${index + 1}-${document.id}`,
    documentId: document.id,
    title: document.title,
    fileName: document.fileName,
    order: index + 1,
    pageCount: document.pageCount,
    wordCount: document.wordCount,
    lessons: buildBaseLessons(document)
  }));

  enrichLessons(modules);
  const questionBank = buildQuestionBank(modules);
  const exams = buildExams(questionBank);
  const practicePlan = buildPracticePlan(modules, questionBank);
  const lessons = modules.flatMap((module) => module.lessons);

  const course = {
    generatedAt: new Date().toISOString(),
    sourceRule:
      "Contenido educativo generado de forma extractiva desde los PDFs ubicados en la carpeta del proyecto.",
    stats: {
      pdfCount: documents.length,
      moduleCount: modules.length,
      lessonCount: lessons.length,
      pageCount: documents.reduce((total, document) => total + document.pageCount, 0),
      extractedSentenceCount: documents.reduce(
        (total, document) => total + document.sentences.length,
        0
      ),
      questionBankSize: questionBank.length,
      examCount: exams.length,
      examQuestionCount: exams.reduce(
        (total, exam) => total + exam.questions.length,
        0
      )
    },
    documents: documents.map((document) => ({
      ...document,
      fullText: document.pages.map((page) => page.text).join("\n\n")
    })),
    modules,
    questionBank,
    exams,
    practicePlan
  };

  await fs.writeFile(outputFile, `${JSON.stringify(course, null, 2)}\n`, "utf8");
  console.log(
    `Curso generado: ${modules.length} módulos, ${lessons.length} temas, ${questionBank.length} preguntas base, ${exams.length} exámenes.`
  );
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
