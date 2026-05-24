export type QuestionType =
  | "multiple-choice"
  | "true-false"
  | "cloze"
  | "match"
  | "analysis";

export interface CourseData {
  generatedAt: string;
  sourceRule: string;
  stats: CourseStats;
  documents: SourceDocument[];
  modules: CourseModule[];
  questionBank: Question[];
  exams: Exam[];
  practicePlan: PracticePlan;
}

export interface CourseStats {
  pdfCount: number;
  moduleCount: number;
  lessonCount: number;
  pageCount: number;
  extractedSentenceCount: number;
  questionBankSize: number;
  examCount: number;
  examQuestionCount: number;
}

export interface SourceDocument {
  id: string;
  title: string;
  fileName: string;
  pageCount: number;
  wordCount: number;
  pages: SourcePage[];
  sentences: string[];
  fullText: string;
}

export interface SourcePage {
  number: number;
  text: string;
  lines: string[];
}

export interface CourseModule {
  id: string;
  documentId: string;
  title: string;
  fileName: string;
  order: number;
  pageCount: number;
  wordCount: number;
  lessons: Lesson[];
}

export interface Lesson {
  id: string;
  documentId: string;
  title: string;
  chapter: string;
  theme: string;
  subtopics: string[];
  sourcePages: number[];
  sourceText: string;
  sentences: string[];
  summary: string[];
  explanation: string[];
  keyPoints: string[];
  concepts: Concept[];
  flashcards: Flashcard[];
  quickQuestions: Question[];
  trueFalse: Question[];
  cloze: Question[];
  matching: MatchPair[];
  quiz: Question[];
}

export interface Concept {
  id: string;
  label: string;
  source: string;
}

export interface Flashcard {
  id: string;
  front: string;
  back: string;
  sourcePages: number[];
}

export interface MatchPair {
  id: string;
  left: string;
  right: string;
  sourcePages: number[];
}

export interface Question {
  id: string;
  originalQuestionId?: string;
  type: QuestionType;
  prompt: string;
  options?: string[];
  answer?: string | boolean | string[];
  pairs?: MatchPair[];
  expectedKeywords?: string[];
  evidence?: string[];
  sourcePages?: number[];
  sourceText?: string;
  points?: number;
}

export interface Exam {
  id: string;
  title: string;
  questionCount: number;
  totalPoints: number;
  questions: Question[];
}

export interface PracticePlan {
  days: PracticeDay[];
  topConcepts: string[];
  frequentQuestions: Question[];
  spacedReview: SpacedReview[];
}

export interface PracticeDay {
  day: number;
  title: string;
  lessonIds: string[];
  focusConcepts: string[];
  routine: string[];
  suggestedExamIds: string[];
}

export interface SpacedReview {
  lessonId: string;
  checkpoints: string[];
}

export interface StoredScore {
  score: number;
  total: number;
  date: string;
}

export interface StudyProgress {
  xp: number;
  streak: number;
  lastStudyDate: string | null;
  studySeconds: number;
  completedLessonIds: string[];
  quizScores: Record<string, StoredScore>;
  examScores: Record<string, StoredScore>;
}
