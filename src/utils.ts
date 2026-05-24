import type { CourseData, Lesson, Question, StudyProgress } from "./types";

export const STORAGE_KEY = "eco-academia-progress-v1";

export function defaultProgress(): StudyProgress {
  return {
    xp: 0,
    streak: 0,
    lastStudyDate: null,
    studySeconds: 0,
    completedLessonIds: [],
    quizScores: {},
    examScores: {}
  };
}

export function readProgress(): StudyProgress {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (!stored) {
      return defaultProgress();
    }
    return { ...defaultProgress(), ...JSON.parse(stored) };
  } catch {
    return defaultProgress();
  }
}

export function saveProgress(progress: StudyProgress) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
}

export function todayKey(date = new Date()) {
  const year = date.getFullYear();
  const month = `${date.getMonth() + 1}`.padStart(2, "0");
  const day = `${date.getDate()}`.padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function touchProgress(progress: StudyProgress, xp = 0): StudyProgress {
  const today = todayKey();
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  const yesterdayKey = todayKey(yesterday);

  let streak = progress.streak;
  if (progress.lastStudyDate !== today) {
    streak = progress.lastStudyDate === yesterdayKey ? progress.streak + 1 : 1;
  }

  return {
    ...progress,
    xp: progress.xp + xp,
    streak,
    lastStudyDate: today
  };
}

export function normalizeAnswer(value: unknown) {
  return String(value ?? "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .replace(/[^a-z0-9ñ]+/g, " ")
    .trim();
}

export function shuffle<T>(values: T[], seed: string | number = Math.random()) {
  const copy = [...values];
  let state =
    typeof seed === "number"
      ? Math.floor(seed * 1000000) || 1
      : Array.from(String(seed)).reduce((total, char) => total + char.charCodeAt(0), 1);

  const random = () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };

  for (let index = copy.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(random() * (index + 1));
    [copy[index], copy[swapIndex]] = [copy[swapIndex], copy[index]];
  }
  return copy;
}

export function getLessons(course: CourseData): Lesson[] {
  return course.modules.flatMap((moduleItem) => moduleItem.lessons);
}

export function findLesson(course: CourseData, lessonId: string): Lesson | undefined {
  return getLessons(course).find((lesson) => lesson.id === lessonId);
}

export function getLessonModule(course: CourseData, lesson: Lesson) {
  return course.modules.find((moduleItem) => moduleItem.documentId === lesson.documentId);
}

export function formatTime(totalSeconds: number) {
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  if (hours === 0) {
    return `${minutes} min`;
  }
  return `${hours} h ${minutes} min`;
}

export function levelFromXp(xp: number) {
  return Math.floor(xp / 250) + 1;
}

export function xpForNextLevel(xp: number) {
  const currentLevelStart = Math.floor(xp / 250) * 250;
  return 250 - (xp - currentLevelStart);
}

export function gradeQuestion(question: Question, answer: unknown): boolean {
  if (question.type === "multiple-choice") {
    return normalizeAnswer(answer) === normalizeAnswer(question.answer);
  }

  if (question.type === "true-false") {
    return answer === question.answer || String(answer) === String(question.answer);
  }

  if (question.type === "cloze") {
    const normalizedAnswer = normalizeAnswer(answer);
    const expected = normalizeAnswer(question.answer);
    return normalizedAnswer.length > 0 && (expected.includes(normalizedAnswer) || normalizedAnswer.includes(expected));
  }

  if (question.type === "match") {
    const submitted = answer as Record<string, string> | undefined;
    if (!submitted || !question.pairs) {
      return false;
    }
    return question.pairs.every((pair) => normalizeAnswer(submitted[pair.id]) === normalizeAnswer(pair.right));
  }

  if (question.type === "analysis") {
    const normalized = normalizeAnswer(answer);
    const required = (question.expectedKeywords ?? [])
      .flatMap((keyword) => normalizeAnswer(keyword).split(" "))
      .filter((token) => token.length >= 4);
    const unique = [...new Set(required)];
    const hits = unique.filter((token) => normalized.includes(token)).length;
    return normalized.split(" ").length >= 12 && hits >= Math.min(2, unique.length || 2);
  }

  return false;
}

export function completionPercent(course: CourseData, progress: StudyProgress) {
  const total = getLessons(course).length;
  if (total === 0) {
    return 0;
  }
  return Math.round((progress.completedLessonIds.length / total) * 100);
}

export function lessonIndex(course: CourseData, lessonId: string) {
  return getLessons(course).findIndex((lesson) => lesson.id === lessonId);
}

export function isLessonUnlocked(course: CourseData, progress: StudyProgress, lessonId: string) {
  const index = lessonIndex(course, lessonId);
  if (index < 0) {
    return false;
  }
  return index <= progress.completedLessonIds.length + 2;
}

export function bestScoreText(score?: { score: number; total: number }) {
  if (!score) {
    return "Sin intento";
  }
  return `${score.score}/${score.total}`;
}

export function sourcePagesLabel(pages?: number[]) {
  if (!pages || pages.length === 0) {
    return "páginas del PDF";
  }
  if (pages.length === 1) {
    return `página ${pages[0]}`;
  }
  return `páginas ${pages[0]}-${pages[pages.length - 1]}`;
}
