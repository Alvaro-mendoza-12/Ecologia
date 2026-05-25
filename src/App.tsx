import { useCallback, useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  BarChart3,
  BookOpen,
  Brain,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  FileText,
  Flame,
  Gamepad2,
  GraduationCap,
  HeartPulse,
  Headphones,
  Eye,
  Layers3,
  Lock,
  LucideIcon,
  Map,
  Pause,
  Play,
  Puzzle,
  Search,
  ShieldCheck,
  Sparkles,
  Star,
  Square,
  Timer,
  Trophy,
  Volume2,
  Zap
} from "lucide-react";
import type {
  CourseData,
  Exam,
  Lesson,
  MatchPair,
  PracticeDay,
  Question,
  StudyProgress
} from "./types";
import {
  bestScoreText,
  completionPercent,
  defaultProgress,
  findLesson,
  formatTime,
  getLessonModule,
  getLessons,
  gradeQuestion,
  isLessonUnlocked,
  levelFromXp,
  readProgress,
  saveProgress,
  shuffle,
  sourcePagesLabel,
  touchProgress,
  xpForNextLevel
} from "./utils";

type View = "ruta" | "leccion" | "practica" | "juegos" | "examenes" | "stats" | "fuentes";
type GameMode = "timed" | "memory" | "drag" | "puzzle" | "order" | "survival";

const DATA_URL = `${import.meta.env.BASE_URL}data/ecologia-course.json`;

function App() {
  const [course, setCourse] = useState<CourseData | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch(DATA_URL, { cache: "no-store" })
      .then((response) => {
        if (!response.ok) {
          throw new Error(`No se pudo cargar ${DATA_URL}`);
        }
        return response.json() as Promise<CourseData>;
      })
      .then((data) => {
        if (!cancelled) {
          setCourse(data);
        }
      })
      .catch((loadError: Error) => {
        if (!cancelled) {
          setError(loadError.message);
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  if (error) {
    return (
      <ShellMessage
        icon={FileText}
        title="No se cargó el curso"
        text={error}
        hint="Ejecuta npm run ingest y vuelve a iniciar la app."
      />
    );
  }

  if (!course) {
    return (
      <ShellMessage
        icon={Sparkles}
        title="Preparando tu academia"
        text="Cargando módulos, ejercicios, minijuegos y exámenes generados desde los PDFs."
      />
    );
  }

  return <Academy course={course} />;
}

function Academy({ course }: { course: CourseData }) {
  const lessons = useMemo(() => getLessons(course), [course]);
  const [view, setView] = useState<View>("ruta");
  const [selectedLessonId, setSelectedLessonId] = useState(lessons[0]?.id ?? "");
  const [selectedExamId, setSelectedExamId] = useState(course.exams[0]?.id ?? "");
  const [gameMode, setGameMode] = useState<GameMode>("timed");
  const [progress, setProgress] = useState<StudyProgress>(() => {
    if (typeof localStorage === "undefined") {
      return defaultProgress();
    }
    return readProgress();
  });

  useEffect(() => {
    saveProgress(progress);
  }, [progress]);

  useEffect(() => {
    const interval = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        setProgress((current) => ({
          ...touchProgress(current, 0),
          studySeconds: current.studySeconds + 60
        }));
      }
    }, 60000);

    return () => window.clearInterval(interval);
  }, []);

  const completedSet = useMemo(
    () => new Set(progress.completedLessonIds),
    [progress.completedLessonIds]
  );
  const selectedLesson = findLesson(course, selectedLessonId) ?? lessons[0];
  const selectedExam = course.exams.find((exam) => exam.id === selectedExamId) ?? course.exams[0];
  const percent = completionPercent(course, progress);
  const firstIncomplete =
    lessons.find((lesson) => !completedSet.has(lesson.id) && isLessonUnlocked(course, progress, lesson.id)) ??
    lessons[0];

  const openLesson = useCallback(
    (lessonId: string) => {
      if (isLessonUnlocked(course, progress, lessonId)) {
        setSelectedLessonId(lessonId);
        setView("leccion");
      }
    },
    [course, progress]
  );

  const completeLesson = useCallback((lessonId: string) => {
    setProgress((current) => {
      if (current.completedLessonIds.includes(lessonId)) {
        return touchProgress(current, 4);
      }
      return touchProgress(
        {
          ...current,
          completedLessonIds: [...current.completedLessonIds, lessonId]
        },
        35
      );
    });
  }, []);

  const recordQuiz = useCallback((key: string, score: number, total: number) => {
    setProgress((current) => {
      const previous = current.quizScores[key];
      const improvement = Math.max(0, score - (previous?.score ?? 0));
      const bonus = score === total ? 12 : 0;
      return touchProgress(
        {
          ...current,
          quizScores: {
            ...current.quizScores,
            [key]: {
              score: Math.max(score, previous?.score ?? 0),
              total,
              date: new Date().toISOString()
            }
          }
        },
        improvement * 6 + bonus + 4
      );
    });
  }, []);

  const recordExam = useCallback((examId: string, score: number, total: number) => {
    setProgress((current) => {
      const previous = current.examScores[examId];
      const improvement = Math.max(0, score - (previous?.score ?? 0));
      return touchProgress(
        {
          ...current,
          examScores: {
            ...current.examScores,
            [examId]: {
              score: Math.max(score, previous?.score ?? 0),
              total,
              date: new Date().toISOString()
            }
          }
        },
        improvement * 8 + 10
      );
    });
  }, []);

  const recordGame = useCallback((xp: number) => {
    setProgress((current) => touchProgress(current, xp));
  }, []);

  return (
    <div className="app-shell min-h-screen overflow-hidden text-emerald-50">
      <EcoBackdrop />
      <aside className="side-nav">
        <div className="brand-mark">
          <div className="brand-icon">
            <Layers3 size={22} />
          </div>
          <div>
            <p className="brand-title">EcoAcademia</p>
            <p className="brand-subtitle">4 días intensivos</p>
          </div>
        </div>

        <nav className="nav-stack">
          <NavButton icon={Map} label="Ruta" active={view === "ruta"} onClick={() => setView("ruta")} />
          <NavButton icon={BookOpen} label="Lección" active={view === "leccion"} onClick={() => setView("leccion")} />
          <NavButton icon={Brain} label="Práctica" active={view === "practica"} onClick={() => setView("practica")} />
          <NavButton icon={Gamepad2} label="Juegos" active={view === "juegos"} onClick={() => setView("juegos")} />
          <NavButton icon={GraduationCap} label="Exámenes" active={view === "examenes"} onClick={() => setView("examenes")} />
          <NavButton icon={BarChart3} label="Progreso" active={view === "stats"} onClick={() => setView("stats")} />
          <NavButton icon={FileText} label="Fuentes" active={view === "fuentes"} onClick={() => setView("fuentes")} />
        </nav>

        <div className="side-progress">
          <div className="flex items-center justify-between text-xs text-emerald-100/80">
            <span>Dominio</span>
            <span>{percent}%</span>
          </div>
          <ProgressBar value={percent} />
          <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
            <MetricPill icon={Zap} label={`${progress.xp} experiencia`} />
            <MetricPill icon={Flame} label={`${progress.streak} racha`} />
          </div>
        </div>
      </aside>

      <main className="main-panel">
        <TopBar
          course={course}
          progress={progress}
          onContinue={() => {
            setSelectedLessonId(firstIncomplete.id);
            setView("leccion");
          }}
        />

        <AnimatePresence mode="wait">
          {view === "ruta" && (
            <RouteView
              key="ruta"
              course={course}
              progress={progress}
              selectedLessonId={selectedLesson.id}
              onOpenLesson={openLesson}
              onOpenPractice={() => setView("practica")}
            />
          )}
          {view === "leccion" && (
            <LessonView
              key="leccion"
              course={course}
              lesson={selectedLesson}
              progress={progress}
              onSelectLesson={openLesson}
              onComplete={completeLesson}
              onQuizComplete={recordQuiz}
            />
          )}
          {view === "practica" && (
            <PracticeView
              key="practica"
              course={course}
              progress={progress}
              onOpenLesson={openLesson}
              onOpenExam={(examId) => {
                setSelectedExamId(examId);
                setView("examenes");
              }}
            />
          )}
          {view === "juegos" && (
            <GamesView
              key="juegos"
              course={course}
              lesson={selectedLesson}
              mode={gameMode}
              onModeChange={setGameMode}
              onGameComplete={recordGame}
            />
          )}
          {view === "examenes" && (
            <ExamsView
              key="examenes"
              course={course}
              selectedExam={selectedExam}
              progress={progress}
              onSelectExam={setSelectedExamId}
              onExamComplete={recordExam}
            />
          )}
          {view === "stats" && <StatsView key="stats" course={course} progress={progress} />}
          {view === "fuentes" && <SourcesView key="fuentes" course={course} />}
        </AnimatePresence>
      </main>
    </div>
  );
}

function ShellMessage({
  icon: Icon,
  title,
  text,
  hint
}: {
  icon: LucideIcon;
  title: string;
  text: string;
  hint?: string;
}) {
  return (
    <div className="app-shell grid min-h-screen place-items-center px-6 text-emerald-50">
      <EcoBackdrop />
      <div className="glass-panel max-w-xl p-8 text-center">
        <div className="mx-auto mb-5 grid h-14 w-14 place-items-center border border-emerald-300/40 bg-emerald-300/10">
          <Icon />
        </div>
        <h1 className="text-2xl font-semibold">{title}</h1>
        <p className="mt-3 text-emerald-100/75">{text}</p>
        {hint && <p className="mt-4 text-sm text-amber-200">{hint}</p>}
      </div>
    </div>
  );
}

function EcoBackdrop() {
  return (
    <div aria-hidden="true" className="eco-backdrop">
      <div className="eco-grid" />
      <div className="leaf leaf-a" />
      <div className="leaf leaf-b" />
      <div className="leaf leaf-c" />
      <div className="waterline" />
    </div>
  );
}

function NavButton({
  icon: Icon,
  label,
  active,
  onClick
}: {
  icon: LucideIcon;
  label: string;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button className={`nav-button ${active ? "active" : ""}`} onClick={onClick} title={label}>
      <Icon size={18} />
      <span>{label}</span>
    </button>
  );
}

function MetricPill({ icon: Icon, label }: { icon: LucideIcon; label: string }) {
  return (
    <div className="metric-pill">
      <Icon size={14} />
      <span>{label}</span>
    </div>
  );
}

function ProgressBar({ value }: { value: number }) {
  return (
    <div className="progress-track">
      <motion.div
        className="progress-fill"
        initial={{ width: 0 }}
        animate={{ width: `${Math.max(0, Math.min(100, value))}%` }}
      />
    </div>
  );
}

function TopBar({
  course,
  progress,
  onContinue
}: {
  course: CourseData;
  progress: StudyProgress;
  onContinue: () => void;
}) {
  const percent = completionPercent(course, progress);
  const level = levelFromXp(progress.xp);

  return (
    <header className="top-bar">
      <div>
        <p className="eyebrow">Academia interactiva generada desde {course.stats.pdfCount} PDFs</p>
        <h1 className="page-title">Ecología intensiva</h1>
      </div>
      <div className="top-actions">
        <div className="stat-chip">
          <Trophy size={16} />
          Nivel {level}
        </div>
        <div className="stat-chip">
          <Clock size={16} />
          {formatTime(progress.studySeconds)}
        </div>
        <div className="stat-chip">
          <ShieldCheck size={16} />
          {percent}%
        </div>
        <button className="primary-button" onClick={onContinue}>
          <Zap size={18} />
          Continuar
        </button>
      </div>
    </header>
  );
}

function RouteView({
  course,
  progress,
  selectedLessonId,
  onOpenLesson,
  onOpenPractice
}: {
  course: CourseData;
  progress: StudyProgress;
  selectedLessonId: string;
  onOpenLesson: (lessonId: string) => void;
  onOpenPractice: () => void;
}) {
  const completedSet = new Set(progress.completedLessonIds);
  const allLessons = getLessons(course);

  return (
    <motion.section className="screen-grid" {...screenMotion}>
      <div className="content-column">
        <div className="glass-panel p-5">
          <div className="section-heading">
            <div>
              <p className="eyebrow">Camino tipo mapa</p>
              <h2 className="section-title">Ruta de progreso</h2>
            </div>
            <button className="ghost-button" onClick={onOpenPractice}>
              <Brain size={17} />
              Modo 4 días
            </button>
          </div>

          <div className="mt-5 grid gap-5">
            {course.modules.map((moduleItem) => (
              <div className="module-band" key={moduleItem.id}>
                <div className="module-head">
                  <div>
                    <p className="module-kicker">Módulo {moduleItem.order}</p>
                    <h3>{moduleItem.title}</h3>
                  </div>
                  <span>{moduleItem.lessons.length} temas</span>
                </div>
                <div className="lesson-path map-path">
                  {moduleItem.lessons.map((lesson) => {
                    const index = allLessons.findIndex((item) => item.id === lesson.id);
                    const unlocked = isLessonUnlocked(course, progress, lesson.id);
                    const completed = completedSet.has(lesson.id);
                    const selected = selectedLessonId === lesson.id;
                    return (
                      <button
                        key={lesson.id}
                        className={`path-node ${completed ? "done" : ""} ${selected ? "selected" : ""}`}
                        disabled={!unlocked}
                        onClick={() => onOpenLesson(lesson.id)}
                        title={unlocked ? lesson.title : "Completa temas anteriores para desbloquear"}
                      >
                        <span className="node-icon">
                          {completed ? <Check size={18} /> : unlocked ? index + 1 : <Lock size={16} />}
                        </span>
                        <span className="node-text">
                          <strong>{lesson.theme}</strong>
                          <small>{sourcePagesLabel(lesson.sourcePages)}</small>
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <aside className="right-column">
        <StatCard icon={FileText} label="Páginas extraídas" value={course.stats.pageCount.toString()} />
        <StatCard icon={BookOpen} label="Temas generados" value={course.stats.lessonCount.toString()} />
        <StatCard icon={Brain} label="Preguntas base" value={course.stats.questionBankSize.toString()} />
        <StatCard icon={GraduationCap} label="Exámenes" value="20 x 20" />

        <div className="glass-panel p-5">
          <p className="eyebrow">Siguiente desbloqueo</p>
          <h3 className="mt-2 text-lg font-semibold">{progress.completedLessonIds.length + 1} / {allLessons.length}</h3>
          <p className="mt-2 text-sm text-emerald-100/70">
            Completa una lección, su prueba y un juego para acelerar la experiencia y reforzar memoria.
          </p>
          <ProgressBar value={completionPercent(course, progress)} />
        </div>

        <div className="glass-panel guide-card">
          <div className="guide-orbit">
            <span />
            <span />
            <span />
          </div>
          <p className="eyebrow">Guía visual</p>
          <h3>Avanza por estaciones cortas</h3>
          <p>Escucha, mira, arma y responde antes de saltar al siguiente tema.</p>
        </div>
      </aside>
    </motion.section>
  );
}

function StatCard({ icon: Icon, label, value }: { icon: LucideIcon; label: string; value: string }) {
  return (
    <div className="glass-panel stat-card">
      <Icon size={20} />
      <div>
        <p>{label}</p>
        <strong>{value}</strong>
      </div>
    </div>
  );
}

function LessonView({
  course,
  lesson,
  progress,
  onSelectLesson,
  onComplete,
  onQuizComplete
}: {
  course: CourseData;
  lesson: Lesson;
  progress: StudyProgress;
  onSelectLesson: (lessonId: string) => void;
  onComplete: (lessonId: string) => void;
  onQuizComplete: (key: string, score: number, total: number) => void;
}) {
  const moduleItem = getLessonModule(course, lesson);
  const lessons = getLessons(course);
  const currentIndex = lessons.findIndex((item) => item.id === lesson.id);
  const previousLesson = lessons[currentIndex - 1];
  const nextLesson = lessons[currentIndex + 1];
  const completed = progress.completedLessonIds.includes(lesson.id);

  return (
    <motion.section className="lesson-layout" {...screenMotion}>
      <aside className="lesson-list glass-panel">
        <p className="eyebrow">Temario desbloqueable</p>
        <h2 className="section-title mb-4">Lecciones</h2>
        <div className="lesson-list-scroll">
          {lessons.map((item, index) => {
            const unlocked = isLessonUnlocked(course, progress, item.id);
            const done = progress.completedLessonIds.includes(item.id);
            return (
              <button
                className={`lesson-row ${item.id === lesson.id ? "active" : ""}`}
                key={item.id}
                disabled={!unlocked}
                onClick={() => onSelectLesson(item.id)}
              >
                <span>{done ? <Check size={15} /> : unlocked ? index + 1 : <Lock size={14} />}</span>
                <strong>{item.theme}</strong>
              </button>
            );
          })}
        </div>
      </aside>

      <div className="lesson-content">
        <div className="glass-panel p-6">
          <div className="section-heading">
            <div>
              <p className="eyebrow">{moduleItem?.title ?? "Módulo"} · {sourcePagesLabel(lesson.sourcePages)}</p>
              <h2 className="lesson-title">{lesson.title}</h2>
            </div>
            <div className={`completion-badge ${completed ? "done" : ""}`}>
              {completed ? <Check size={17} /> : <Star size={17} />}
              {completed ? "Completado" : "En progreso"}
            </div>
          </div>

          <LessonQuest
            key={lesson.id}
            lesson={lesson}
            onComplete={() => onComplete(lesson.id)}
            onQuizComplete={(score, total) => onQuizComplete(`quiz-${lesson.id}`, score, total)}
            onMatchComplete={(score, total) => onQuizComplete(`match-${lesson.id}`, score, total)}
          />
        </div>
        <SourceReveal lesson={lesson} />

        <div className="lesson-actions glass-panel p-4">
          <button className="ghost-button" disabled={!previousLesson} onClick={() => previousLesson && onSelectLesson(previousLesson.id)}>
            <ChevronLeft size={17} />
            Anterior
          </button>
          <button className="primary-button" onClick={() => onComplete(lesson.id)}>
            <Check size={18} />
            {completed ? "Reforzar experiencia" : "Marcar como completada"}
          </button>
          <button className="ghost-button" disabled={!nextLesson || !isLessonUnlocked(course, progress, nextLesson.id)} onClick={() => nextLesson && onSelectLesson(nextLesson.id)}>
            Siguiente
            <ChevronRight size={17} />
          </button>
        </div>
      </div>
    </motion.section>
  );
}

function LessonQuest({
  lesson,
  onComplete,
  onQuizComplete,
  onMatchComplete
}: {
  lesson: Lesson;
  onComplete: () => void;
  onQuizComplete: (score: number, total: number) => void;
  onMatchComplete: (score: number, total: number) => void;
}) {
  const [step, setStep] = useState(0);
  const audioText = [...lesson.summary, ...lesson.explanation, ...lesson.keyPoints]
    .filter(Boolean)
    .join(". ");
  const steps = [
    { label: "Escucha", icon: Headphones },
    { label: "Mira", icon: Eye },
    { label: "Tarjetas", icon: Sparkles },
    { label: "Rompecabezas", icon: Puzzle },
    { label: "Reto", icon: ShieldCheck }
  ];
  const activeStep = steps[step];

  return (
    <div className="quest-shell">
      <div className="quest-track">
        {steps.map((item, index) => {
          const Icon = item.icon;
          return (
            <button
              className={`${index === step ? "active" : ""} ${index < step ? "done" : ""}`}
              key={item.label}
              onClick={() => setStep(index)}
            >
              <span>{index < step ? <Check size={16} /> : <Icon size={16} />}</span>
              {item.label}
            </button>
          );
        })}
      </div>

      <AnimatePresence mode="wait">
        <motion.div
          className="quest-stage"
          key={activeStep.label}
          initial={{ opacity: 0, x: 18 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -18 }}
          transition={{ duration: 0.22 }}
        >
          {step === 0 && (
            <div className="quest-grid">
              <AudioCoach title={lesson.theme} text={audioText} />
              <ContentSection title="Resumen inteligente" icon={Sparkles} items={lesson.summary} />
            </div>
          )}

          {step === 1 && (
            <div className="quest-grid visual-step">
              <MiniVideoScene lesson={lesson} />
              <ContentSection title="Puntos importantes" icon={Zap} items={lesson.keyPoints.slice(0, 4)} />
            </div>
          )}

          {step === 2 && (
            <div className="quest-grid">
              <FlashcardDeck cards={lesson.flashcards} embedded />
              <div className="concept-zone">
                {lesson.subtopics.map((subtopic, index) => (
                  <span className="concept-chip" key={`${subtopic}-${index}`}>{subtopic}</span>
                ))}
              </div>
            </div>
          )}

          {step === 3 && <TextPuzzleGame lesson={lesson} onComplete={(score) => onMatchComplete(score, 1)} />}

          {step === 4 && (
            <div className="quest-grid">
              <InlineQuiz lesson={lesson} onComplete={onQuizComplete} embedded />
              <MatchingExercise pairs={lesson.matching.slice(0, 5)} onComplete={onMatchComplete} embedded />
            </div>
          )}
        </motion.div>
      </AnimatePresence>

      <div className="quest-actions">
        <button className="ghost-button" disabled={step === 0} onClick={() => setStep((current) => current - 1)}>
          <ChevronLeft size={17} />
          Atrás
        </button>
        {step < steps.length - 1 ? (
          <button className="primary-button" onClick={() => setStep((current) => current + 1)}>
            Siguiente estación
            <ChevronRight size={17} />
          </button>
        ) : (
          <button className="primary-button" onClick={onComplete}>
            <Check size={18} />
            Finalizar misión
          </button>
        )}
      </div>
    </div>
  );
}

function AudioCoach({ title, text }: { title: string; text: string }) {
  const [speaking, setSpeaking] = useState(false);
  const [paused, setPaused] = useState(false);
  const supported = typeof window !== "undefined" && "speechSynthesis" in window;

  useEffect(() => {
    return () => {
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, [text]);

  const speak = () => {
    if (!supported || !text) {
      return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = "es-PE";
    utterance.rate = 0.94;
    utterance.pitch = 1;
    utterance.onend = () => {
      setSpeaking(false);
      setPaused(false);
    };
    utterance.onerror = () => {
      setSpeaking(false);
      setPaused(false);
    };
    window.speechSynthesis.speak(utterance);
    setSpeaking(true);
    setPaused(false);
  };

  const pause = () => {
    if (!supported) {
      return;
    }
    if (paused) {
      window.speechSynthesis.resume();
      setPaused(false);
    } else {
      window.speechSynthesis.pause();
      setPaused(true);
    }
  };

  const stop = () => {
    if (!supported) {
      return;
    }
    window.speechSynthesis.cancel();
    setSpeaking(false);
    setPaused(false);
  };

  return (
    <section className="audio-card">
      <div>
        <p className="eyebrow">Audio lección</p>
        <h3>{title}</h3>
      </div>
      <div className="audio-wave" aria-hidden="true">
        <span />
        <span />
        <span />
        <span />
        <span />
      </div>
      <div className="audio-actions">
        <button className="primary-button" onClick={speak} disabled={!supported}>
          {speaking ? <Volume2 size={18} /> : <Play size={18} />}
          Leer
        </button>
        <button className="ghost-button" onClick={pause} disabled={!speaking}>
          {paused ? <Play size={17} /> : <Pause size={17} />}
          Pausa
        </button>
        <button className="ghost-button" onClick={stop} disabled={!speaking}>
          <Square size={15} />
          Detener
        </button>
      </div>
      {!supported && <p className="audio-note">Tu navegador no habilitó lectura por voz.</p>}
    </section>
  );
}

function MiniVideoScene({ lesson }: { lesson: Lesson }) {
  const concepts = lesson.concepts.slice(0, 5);
  return (
    <section className="mini-video">
      <div className="scene-sky">
        <div className="scene-sun" />
        <div className="scene-cloud cloud-a" />
        <div className="scene-cloud cloud-b" />
      </div>
      <div className="scene-ground">
        <div className="scene-tree tree-a" />
        <div className="scene-tree tree-b" />
        <div className="scene-river" />
      </div>
      <div className="scene-labels">
        {concepts.map((concept, index) => (
          <span className={`scene-label label-${index + 1}`} key={concept.id}>{concept.label}</span>
        ))}
      </div>
    </section>
  );
}

function TextPuzzleGame({
  lesson,
  onComplete
}: {
  lesson: Lesson;
  onComplete: (score: number) => void;
}) {
  const sentence =
    lesson.keyPoints.find((item) => item.split(/\s+/).length >= 8 && item.length < 190) ??
    lesson.summary[0] ??
    lesson.explanation[0] ??
    "";
  const pieces = useMemo(
    () =>
      sentence
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 14)
        .map((word, index) => ({ id: `${index}-${word}`, word })),
    [sentence]
  );
  const shuffledPieces = useMemo(() => shuffle(pieces, `${lesson.id}-text-puzzle`), [lesson.id, pieces]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [checked, setChecked] = useState(false);
  const selectedPieces = selectedIds
    .map((id) => pieces.find((piece) => piece.id === id))
    .filter(Boolean) as typeof pieces;
  const correct = selectedIds.length === pieces.length && selectedIds.every((id, index) => id === pieces[index].id);

  const addPiece = (pieceId: string) => {
    setChecked(false);
    setSelectedIds((current) => current.includes(pieceId) ? current : [...current, pieceId]);
  };

  const removePiece = (pieceId: string) => {
    setChecked(false);
    setSelectedIds((current) => current.filter((id) => id !== pieceId));
  };

  return (
    <section className="text-puzzle">
      <div className="section-heading">
        <div>
          <p className="eyebrow">{sourcePagesLabel(lesson.sourcePages)}</p>
          <h2 className="section-title">Rompecabezas de texto</h2>
        </div>
        {checked && <span className="score-badge">{correct ? "Correcto" : "Reintenta"}</span>}
      </div>

      <div
        className="puzzle-answer"
        onDragOver={(event) => event.preventDefault()}
        onDrop={(event) => addPiece(event.dataTransfer.getData("text/plain"))}
      >
        {selectedPieces.length === 0 && <span className="puzzle-placeholder">Arma la frase del PDF</span>}
        {selectedPieces.map((piece) => (
          <button key={piece.id} onClick={() => removePiece(piece.id)}>{piece.word}</button>
        ))}
      </div>

      <div className="puzzle-bank">
        {shuffledPieces.map((piece) => (
          <button
            draggable
            disabled={selectedIds.includes(piece.id)}
            key={piece.id}
            onClick={() => addPiece(piece.id)}
            onDragStart={(event) => event.dataTransfer.setData("text/plain", piece.id)}
          >
            {piece.word}
          </button>
        ))}
      </div>

      <div className="row-actions">
        <button className="ghost-button" onClick={() => { setSelectedIds([]); setChecked(false); }}>
          Reiniciar
        </button>
        <button
          className="primary-button"
          onClick={() => {
            setChecked(true);
            onComplete(correct ? 1 : 0);
          }}
        >
          <Check size={18} />
          Revisar frase
        </button>
      </div>
    </section>
  );
}

function ContentSection({ title, icon: Icon, items }: { title: string; icon: LucideIcon; items: string[] }) {
  return (
    <section className="content-section">
      <h3>
        <Icon size={18} />
        {title}
      </h3>
      <ul>
        {items.slice(0, 6).map((item, index) => (
          <li key={`${item}-${index}`}>{item}</li>
        ))}
      </ul>
    </section>
  );
}

function FlashcardDeck({ cards, embedded = false }: { cards: Lesson["flashcards"]; embedded?: boolean }) {
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const card = cards[index];

  if (!card) {
    return null;
  }

  return (
    <div className={embedded ? "embedded-panel" : "glass-panel p-5"}>
      <div className="section-heading">
        <div>
          <p className="eyebrow">Memorización activa</p>
          <h2 className="section-title">Tarjetas de memoria</h2>
        </div>
        <span className="small-counter">{index + 1}/{cards.length}</span>
      </div>
      <button className="flashcard" onClick={() => setFlipped((current) => !current)}>
        <AnimatePresence mode="wait">
          <motion.div
            key={flipped ? "back" : "front"}
            initial={{ rotateX: -12, opacity: 0 }}
            animate={{ rotateX: 0, opacity: 1 }}
            exit={{ rotateX: 12, opacity: 0 }}
            transition={{ duration: 0.2 }}
          >
            <p className="eyebrow">{flipped ? sourcePagesLabel(card.sourcePages) : "Concepto clave"}</p>
            <strong>{flipped ? card.back : card.front}</strong>
          </motion.div>
        </AnimatePresence>
      </button>
      <div className="row-actions">
        <button className="ghost-button" onClick={() => { setIndex((current) => Math.max(0, current - 1)); setFlipped(false); }}>
          <ChevronLeft size={17} />
          Atrás
        </button>
        <button className="ghost-button" onClick={() => { setIndex((current) => (current + 1) % cards.length); setFlipped(false); }}>
          Siguiente
          <ChevronRight size={17} />
        </button>
      </div>
    </div>
  );
}

function InlineQuiz({
  lesson,
  onComplete,
  embedded = false
}: {
  lesson: Lesson;
  onComplete: (score: number, total: number) => void;
  embedded?: boolean;
}) {
  const questions = lesson.quiz.slice(0, 8);
  const [answers, setAnswers] = useState<Record<string, unknown>>({});
  const [result, setResult] = useState<{ score: number; total: number } | null>(null);

  const check = () => {
    const score = questions.filter((question) => gradeQuestion(question, answers[question.id])).length;
    const outcome = { score, total: questions.length };
    setResult(outcome);
    onComplete(score, questions.length);
  };

  return (
    <div className={embedded ? "embedded-panel" : "glass-panel p-5"}>
      <div className="section-heading">
        <div>
          <p className="eyebrow">Práctica constante</p>
          <h2 className="section-title">Prueba interactiva</h2>
        </div>
        {result && <span className="score-badge">{result.score}/{result.total}</span>}
      </div>
      <div className="quiz-stack">
        {questions.map((question) => (
          <QuestionInput
            key={question.id}
            question={question}
            answer={answers[question.id]}
            onAnswer={(answer) => setAnswers((current) => ({ ...current, [question.id]: answer }))}
            compact
          />
        ))}
      </div>
      <button className="primary-button mt-4" onClick={check}>
        <ShieldCheck size={18} />
        Revisar prueba
      </button>
    </div>
  );
}

function MatchingExercise({
  pairs,
  onComplete,
  embedded = false
}: {
  pairs: MatchPair[];
  onComplete: (score: number, total: number) => void;
  embedded?: boolean;
}) {
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [checked, setChecked] = useState(false);
  const options = useMemo(() => shuffle(pairs.map((pair) => pair.right), "lesson-match"), [pairs]);
  const score = pairs.filter((pair) => answers[pair.id] === pair.right).length;

  if (pairs.length === 0) {
    return null;
  }

  return (
    <div className={embedded ? "embedded-panel" : "glass-panel p-5"}>
      <div className="section-heading">
        <div>
          <p className="eyebrow">Relacionar conceptos</p>
          <h2 className="section-title">Mapa de asociaciones</h2>
        </div>
        {checked && <span className="score-badge">{score}/{pairs.length}</span>}
      </div>
      <div className="match-grid">
        {pairs.map((pair) => (
          <label className="match-row" key={pair.id}>
            <span>{pair.left}</span>
            <select
              value={answers[pair.id] ?? ""}
              onChange={(event) => setAnswers((current) => ({ ...current, [pair.id]: event.target.value }))}
            >
              <option value="">Selecciona evidencia</option>
                {options.map((option, index) => (
                <option key={`${option}-${index}`} value={option}>{option}</option>
              ))}
            </select>
          </label>
        ))}
      </div>
      <button
        className="primary-button mt-4"
        onClick={() => {
          setChecked(true);
          onComplete(score, pairs.length);
        }}
      >
        <Check size={18} />
        Comprobar relaciones
      </button>
    </div>
  );
}

function SourceReveal({ lesson }: { lesson: Lesson }) {
  return (
    <details className="glass-panel source-reveal">
      <summary>
        <FileText size={18} />
        Ver evidencia textual extraída del PDF
      </summary>
      <p>{lesson.sourceText}</p>
    </details>
  );
}

function PracticeView({
  course,
  progress,
  onOpenLesson,
  onOpenExam
}: {
  course: CourseData;
  progress: StudyProgress;
  onOpenLesson: (lessonId: string) => void;
  onOpenExam: (examId: string) => void;
}) {
  const [day, setDay] = useState(1);
  const selectedDay = course.practicePlan.days.find((item) => item.day === day) ?? course.practicePlan.days[0];
  const completedSet = new Set(progress.completedLessonIds);

  return (
    <motion.section className="screen-grid" {...screenMotion}>
      <div className="content-column">
        <div className="glass-panel p-5">
          <div className="section-heading">
            <div>
              <p className="eyebrow">Modo práctica intensiva</p>
              <h2 className="section-title">Plan para 4 días</h2>
            </div>
            <div className="day-tabs">
              {course.practicePlan.days.map((item) => (
                <button key={item.day} className={item.day === day ? "active" : ""} onClick={() => setDay(item.day)}>
                  Día {item.day}
                </button>
              ))}
            </div>
          </div>

          <PracticeDayPanel day={selectedDay} course={course} completedSet={completedSet} onOpenLesson={onOpenLesson} onOpenExam={onOpenExam} />
        </div>

        <div className="glass-panel p-5">
          <div className="section-heading">
            <div>
              <p className="eyebrow">Preguntas frecuentes generadas</p>
              <h2 className="section-title">Repaso rápido</h2>
            </div>
          </div>
          <QuestionCarousel questions={course.practicePlan.frequentQuestions.slice(0, 12)} />
        </div>
      </div>

      <aside className="right-column">
        <div className="glass-panel p-5">
          <p className="eyebrow">Conceptos de alta frecuencia</p>
          <div className="concept-cloud">
            {course.practicePlan.topConcepts.slice(0, 28).map((concept, index) => (
              <span key={`${concept}-${index}`}>{concept}</span>
            ))}
          </div>
        </div>
        <div className="glass-panel p-5">
          <p className="eyebrow">Repetición espaciada</p>
          <div className="spaced-list">
            {course.practicePlan.spacedReview.slice(0, 10).map((item) => {
              const lesson = findLesson(course, item.lessonId);
              return (
                <div key={item.lessonId}>
                  <strong>{lesson?.theme ?? "Tema"}</strong>
                  <span>{item.checkpoints.join(" · ")}</span>
                </div>
              );
            })}
          </div>
        </div>
      </aside>
    </motion.section>
  );
}

function PracticeDayPanel({
  day,
  course,
  completedSet,
  onOpenLesson,
  onOpenExam
}: {
  day: PracticeDay;
  course: CourseData;
  completedSet: Set<string>;
  onOpenLesson: (lessonId: string) => void;
  onOpenExam: (examId: string) => void;
}) {
  const lessons = day.lessonIds.map((lessonId) => findLesson(course, lessonId)).filter(Boolean) as Lesson[];

  return (
    <div className="practice-day">
      <div className="routine-strip">
        {day.routine.map((step, index) => (
          <span key={`${step}-${index}`}><strong>{index + 1}</strong>{step}</span>
        ))}
      </div>

      <div className="concept-grid">
        {day.focusConcepts.map((concept, index) => (
          <span className="concept-chip" key={`${concept}-${index}`}>{concept}</span>
        ))}
      </div>

      <div className="practice-lessons">
        {lessons.map((lesson) => (
          <button key={lesson.id} onClick={() => onOpenLesson(lesson.id)}>
            <span>{completedSet.has(lesson.id) ? <Check size={16} /> : <BookOpen size={16} />}</span>
            <strong>{lesson.theme}</strong>
            <small>{sourcePagesLabel(lesson.sourcePages)}</small>
          </button>
        ))}
      </div>

      <div className="exam-strip">
        {day.suggestedExamIds.map((examId) => (
          <button key={examId} className="ghost-button" onClick={() => onOpenExam(examId)}>
            <GraduationCap size={17} />
            {examId.replace("examen-", "Examen ")}
          </button>
        ))}
      </div>
    </div>
  );
}

function QuestionCarousel({ questions }: { questions: Question[] }) {
  const [index, setIndex] = useState(0);
  const question = questions[index];

  if (!question) {
    return null;
  }

  return (
    <div className="question-carousel">
      <QuestionInput question={question} compact />
      <div className="row-actions">
        <button className="ghost-button" onClick={() => setIndex((current) => Math.max(0, current - 1))}>
          <ChevronLeft size={17} />
          Atrás
        </button>
        <span className="small-counter">{index + 1}/{questions.length}</span>
        <button className="ghost-button" onClick={() => setIndex((current) => (current + 1) % questions.length)}>
          Siguiente
          <ChevronRight size={17} />
        </button>
      </div>
    </div>
  );
}

function GamesView({
  course,
  lesson,
  mode,
  onModeChange,
  onGameComplete
}: {
  course: CourseData;
  lesson: Lesson;
  mode: GameMode;
  onModeChange: (mode: GameMode) => void;
  onGameComplete: (xp: number) => void;
}) {
  return (
    <motion.section className="game-layout" {...screenMotion}>
      <div className="glass-panel p-5">
        <div className="section-heading">
          <div>
            <p className="eyebrow">Minijuegos educativos</p>
            <h2 className="section-title">Entrenamiento gamificado</h2>
          </div>
        </div>
        <div className="game-tabs">
          <GameTab icon={Timer} label="Contrarreloj" active={mode === "timed"} onClick={() => onModeChange("timed")} />
          <GameTab icon={Brain} label="Memoria" active={mode === "memory"} onClick={() => onModeChange("memory")} />
          <GameTab icon={Layers3} label="Arrastrar" active={mode === "drag"} onClick={() => onModeChange("drag")} />
          <GameTab icon={Puzzle} label="Rompecabezas" active={mode === "puzzle"} onClick={() => onModeChange("puzzle")} />
          <GameTab icon={Map} label="Ordenar" active={mode === "order"} onClick={() => onModeChange("order")} />
          <GameTab icon={HeartPulse} label="Supervivencia" active={mode === "survival"} onClick={() => onModeChange("survival")} />
        </div>
      </div>

      {mode === "timed" && <TimedChallenge questions={course.questionBank} onComplete={onGameComplete} />}
      {mode === "memory" && <MemoryGame lesson={lesson} onComplete={onGameComplete} />}
      {mode === "drag" && <DragDropGame lesson={lesson} onComplete={onGameComplete} />}
      {mode === "puzzle" && <TextPuzzleGame lesson={lesson} onComplete={(score) => onGameComplete(score ? 35 : 8)} />}
      {mode === "order" && <OrderGame lesson={lesson} onComplete={onGameComplete} />}
      {mode === "survival" && <SurvivalGame questions={course.questionBank} onComplete={onGameComplete} />}
    </motion.section>
  );
}

function GameTab({
  icon: Icon,
  label,
  active,
  onClick
}: {
  icon: LucideIcon;
  label: string;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button className={active ? "active" : ""} onClick={onClick}>
      <Icon size={18} />
      {label}
    </button>
  );
}

function TimedChallenge({ questions, onComplete }: { questions: Question[]; onComplete: (xp: number) => void }) {
  const playable = useMemo(
    () =>
      shuffle(
        questions.filter(
          (question) => question.type === "multiple-choice" || question.type === "true-false"
        ),
        "timed"
      ).slice(0, 20),
    [questions]
  );
  const [index, setIndex] = useState(0);
  const [score, setScore] = useState(0);
  const [timeLeft, setTimeLeft] = useState(60);
  const [finished, setFinished] = useState(false);

  useEffect(() => {
    if (finished) {
      return undefined;
    }
    const interval = window.setInterval(() => {
      setTimeLeft((current) => {
        if (current <= 1) {
          setFinished(true);
          onComplete(Math.max(8, score * 3));
          return 0;
        }
        return current - 1;
      });
    }, 1000);
    return () => window.clearInterval(interval);
  }, [finished, onComplete, score]);

  const answer = (value: unknown) => {
    if (gradeQuestion(playable[index], value)) {
      setScore((current) => current + 1);
    }
    if (index + 1 >= playable.length) {
      setFinished(true);
      onComplete(Math.max(10, (score + 1) * 3));
    } else {
      setIndex((current) => current + 1);
    }
  };

  return (
    <div className="glass-panel game-card">
      <div className="game-status">
        <span><Timer size={17} /> {timeLeft}s</span>
        <span><Zap size={17} /> {score} aciertos</span>
      </div>
      {finished ? (
        <GameFinished score={score} total={playable.length} />
      ) : (
        <QuestionInput question={playable[index]} onAnswer={answer} instant compact />
      )}
    </div>
  );
}

function MemoryGame({ lesson, onComplete }: { lesson: Lesson; onComplete: (xp: number) => void }) {
  const pairs = lesson.matching.slice(0, 6);
  const cards = useMemo(
    () =>
      shuffle(
        pairs.flatMap((pair) => [
          { id: `${pair.id}-left`, pairId: pair.id, text: pair.left },
          { id: `${pair.id}-right`, pairId: pair.id, text: pair.right }
        ]),
        lesson.id
      ),
    [lesson.id, pairs]
  );
  const [open, setOpen] = useState<string[]>([]);
  const [matched, setMatched] = useState<string[]>([]);

  const flip = (cardId: string) => {
    if (open.includes(cardId) || matched.includes(cardId) || open.length >= 2) {
      return;
    }
    const nextOpen = [...open, cardId];
    setOpen(nextOpen);
    if (nextOpen.length === 2) {
      const [first, second] = nextOpen.map((id) => cards.find((card) => card.id === id));
      window.setTimeout(() => {
        if (first && second && first.pairId === second.pairId) {
          const nextMatched = [...matched, first.id, second.id];
          setMatched(nextMatched);
          if (nextMatched.length === cards.length) {
            onComplete(30);
          }
        }
        setOpen([]);
      }, 650);
    }
  };

  return (
    <div className="glass-panel game-card">
      <div className="section-heading">
        <h2 className="section-title">Memoria visual</h2>
        <span className="score-badge">{matched.length / 2}/{pairs.length}</span>
      </div>
      <div className="memory-grid">
        {cards.map((card) => {
          const visible = open.includes(card.id) || matched.includes(card.id);
          return (
            <button className={`memory-card ${visible ? "visible" : ""}`} key={card.id} onClick={() => flip(card.id)}>
              {visible ? card.text : <Sparkles size={20} />}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function DragDropGame({ lesson, onComplete }: { lesson: Lesson; onComplete: (xp: number) => void }) {
  const pairs = lesson.matching.slice(0, 5);
  const [assignments, setAssignments] = useState<Record<string, string>>({});
  const [checked, setChecked] = useState(false);
  const score = pairs.filter((pair) => assignments[pair.id] === pair.left).length;

  return (
    <div className="glass-panel game-card">
      <div className="section-heading">
        <h2 className="section-title">Arrastrar y soltar</h2>
        {checked && <span className="score-badge">{score}/{pairs.length}</span>}
      </div>
      <div className="drag-layout">
        <div className="drag-bank">
          {pairs.map((pair) => (
            <div draggable className="drag-chip" key={pair.id} onDragStart={(event) => event.dataTransfer.setData("text/plain", pair.left)}>
              {pair.left}
            </div>
          ))}
        </div>
        <div className="drop-list">
          {pairs.map((pair) => (
            <div
              className="drop-zone"
              key={pair.id}
              onDragOver={(event) => event.preventDefault()}
              onDrop={(event) => {
                const value = event.dataTransfer.getData("text/plain");
                setAssignments((current) => ({ ...current, [pair.id]: value }));
              }}
            >
              <p>{pair.right}</p>
              <strong>{assignments[pair.id] ?? "Suelta el concepto aquí"}</strong>
            </div>
          ))}
        </div>
      </div>
      <button
        className="primary-button mt-4"
        onClick={() => {
          setChecked(true);
          onComplete(score * 5 + 5);
        }}
      >
        <Check size={18} />
        Validar
      </button>
    </div>
  );
}

function OrderGame({ lesson, onComplete }: { lesson: Lesson; onComplete: (xp: number) => void }) {
  const original = lesson.keyPoints.slice(0, 5);
  const [items, setItems] = useState(() => shuffle(original, lesson.id));
  const [checked, setChecked] = useState(false);
  const correct = items.every((item, index) => item === original[index]);

  const move = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= items.length) {
      return;
    }
    setItems((current) => {
      const copy = [...current];
      [copy[index], copy[target]] = [copy[target], copy[index]];
      return copy;
    });
  };

  return (
    <div className="glass-panel game-card">
      <div className="section-heading">
        <h2 className="section-title">Ordenar ideas del PDF</h2>
        {checked && <span className="score-badge">{correct ? "Correcto" : "Reintenta"}</span>}
      </div>
      <div className="order-list">
        {items.map((item, index) => (
          <div key={`${item}-${index}`} className="order-item">
            <span>{index + 1}</span>
            <p>{item}</p>
            <div>
              <button onClick={() => move(index, -1)} title="Subir"><ChevronLeft size={16} /></button>
              <button onClick={() => move(index, 1)} title="Bajar"><ChevronRight size={16} /></button>
            </div>
          </div>
        ))}
      </div>
      <button
        className="primary-button mt-4"
        onClick={() => {
          setChecked(true);
          onComplete(correct ? 35 : 8);
        }}
      >
        <Check size={18} />
        Revisar orden
      </button>
    </div>
  );
}

function SurvivalGame({ questions, onComplete }: { questions: Question[]; onComplete: (xp: number) => void }) {
  const playable = useMemo(
    () => shuffle(questions.filter((question) => question.type === "multiple-choice"), "survival").slice(0, 12),
    [questions]
  );
  const [index, setIndex] = useState(0);
  const [energy, setEnergy] = useState(70);
  const [score, setScore] = useState(0);
  const finished = energy <= 0 || index >= playable.length;

  const answer = (value: unknown) => {
    const correct = gradeQuestion(playable[index], value);
    setScore((current) => current + (correct ? 1 : 0));
    setEnergy((current) => Math.max(0, Math.min(100, current + (correct ? 10 : -22))));
    setIndex((current) => current + 1);
    if (index + 1 >= playable.length || energy <= 22) {
      onComplete(Math.max(10, score * 4));
    }
  };

  return (
    <div className="glass-panel game-card">
      <div className="survival-meter">
        <span><HeartPulse size={18} /> Estabilidad del ecosistema</span>
        <ProgressBar value={energy} />
      </div>
      {finished ? (
        <GameFinished score={score} total={playable.length} />
      ) : (
        <QuestionInput question={playable[index]} onAnswer={answer} instant compact />
      )}
    </div>
  );
}

function GameFinished({ score, total }: { score: number; total: number }) {
  return (
    <div className="finished-box">
      <Trophy size={42} />
      <h3>Reto terminado</h3>
      <p>Resultado: {score}/{total}</p>
    </div>
  );
}

function ExamsView({
  course,
  selectedExam,
  progress,
  onSelectExam,
  onExamComplete
}: {
  course: CourseData;
  selectedExam: Exam;
  progress: StudyProgress;
  onSelectExam: (examId: string) => void;
  onExamComplete: (examId: string, score: number, total: number) => void;
}) {
  return (
    <motion.section className="exam-layout" {...screenMotion}>
      <aside className="exam-list glass-panel">
        <p className="eyebrow">EXÁMENES</p>
        <h2 className="section-title mb-4">20 simulacros</h2>
        {course.exams.map((exam) => (
          <button className={exam.id === selectedExam.id ? "active" : ""} key={exam.id} onClick={() => onSelectExam(exam.id)}>
            <GraduationCap size={17} />
            <span>{exam.title}</span>
            <small>{bestScoreText(progress.examScores[exam.id])}</small>
          </button>
        ))}
      </aside>
      <ExamPlayer key={selectedExam.id} exam={selectedExam} onComplete={onExamComplete} />
    </motion.section>
  );
}

function ExamPlayer({
  exam,
  onComplete
}: {
  exam: Exam;
  onComplete: (examId: string, score: number, total: number) => void;
}) {
  const [answers, setAnswers] = useState<Record<string, unknown>>({});
  const [submitted, setSubmitted] = useState(false);
  const score = exam.questions.filter((question) => gradeQuestion(question, answers[question.id])).length;

  return (
    <div className="exam-player glass-panel">
      <div className="section-heading">
        <div>
          <p className="eyebrow">20 preguntas · 1 punto cada una · nota 0 a 20</p>
          <h2 className="section-title">{exam.title}</h2>
        </div>
        {submitted && <span className="score-badge big">{score}/20</span>}
      </div>

      <div className="exam-questions">
        {exam.questions.map((question, index) => (
          <div className={`exam-question ${submitted && gradeQuestion(question, answers[question.id]) ? "correct" : ""}`} key={question.id}>
            <span className="question-number">{index + 1}</span>
            <QuestionInput
              question={question}
              answer={answers[question.id]}
              onAnswer={(answer) => setAnswers((current) => ({ ...current, [question.id]: answer }))}
              showEvidence={submitted}
            />
          </div>
        ))}
      </div>

      <button
        className="primary-button sticky-submit"
        onClick={() => {
          setSubmitted(true);
          onComplete(exam.id, score, 20);
        }}
      >
        <GraduationCap size={18} />
        Calificar examen
      </button>
    </div>
  );
}

function QuestionInput({
  question,
  answer,
  onAnswer,
  instant = false,
  compact = false,
  showEvidence = false
}: {
  question: Question;
  answer?: unknown;
  onAnswer?: (answer: unknown) => void;
  instant?: boolean;
  compact?: boolean;
  showEvidence?: boolean;
}) {
  const [localValue, setLocalValue] = useState("");
  const options = question.options ?? [];

  if (question.type === "multiple-choice") {
    return (
      <div className={`question-box ${compact ? "compact" : ""}`}>
        <p>{question.prompt}</p>
        <div className="option-grid">
          {options.map((option, index) => (
            <button
              key={`${option}-${index}`}
              className={answer === option ? "selected" : ""}
              onClick={() => onAnswer?.(option)}
            >
              {option}
              {instant && <span><ChevronRight size={15} /></span>}
            </button>
          ))}
        </div>
        {showEvidence && <Evidence question={question} />}
      </div>
    );
  }

  if (question.type === "true-false") {
    return (
      <div className={`question-box ${compact ? "compact" : ""}`}>
        <p>{question.prompt}</p>
        <div className="binary-grid">
          <button className={answer === true ? "selected" : ""} onClick={() => onAnswer?.(true)}>Verdadero</button>
          <button className={answer === false ? "selected" : ""} onClick={() => onAnswer?.(false)}>Falso</button>
        </div>
        {showEvidence && <Evidence question={question} />}
      </div>
    );
  }

  if (question.type === "cloze") {
    return (
      <div className={`question-box ${compact ? "compact" : ""}`}>
        <p>{question.prompt}</p>
        <div className="input-row">
          <input
            value={String(answer ?? localValue)}
            onChange={(event) => {
              setLocalValue(event.target.value);
              onAnswer?.(event.target.value);
            }}
            placeholder="Completa el espacio"
          />
          {instant && (
            <button className="ghost-button" onClick={() => onAnswer?.(localValue)}>
              <Check size={16} />
            </button>
          )}
        </div>
        {showEvidence && <Evidence question={question} />}
      </div>
    );
  }

  if (question.type === "match") {
    const matchAnswer = (answer ?? {}) as Record<string, string>;
    const rights = shuffle(question.pairs?.map((pair) => pair.right) ?? [], question.id);
    return (
      <div className={`question-box ${compact ? "compact" : ""}`}>
        <p>{question.prompt}</p>
        <div className="match-grid">
          {(question.pairs ?? []).map((pair) => (
            <label className="match-row" key={pair.id}>
              <span>{pair.left}</span>
              <select
                value={matchAnswer[pair.id] ?? ""}
                onChange={(event) =>
                  onAnswer?.({
                    ...matchAnswer,
                    [pair.id]: event.target.value
                  })
                }
              >
                <option value="">Selecciona</option>
                {rights.map((right, index) => (
                  <option key={`${right}-${index}`} value={right}>{right}</option>
                ))}
              </select>
            </label>
          ))}
        </div>
        {showEvidence && <Evidence question={question} />}
      </div>
    );
  }

  return (
    <div className={`question-box ${compact ? "compact" : ""}`}>
      <p>{question.prompt}</p>
      <textarea
        value={String(answer ?? "")}
        onChange={(event) => onAnswer?.(event.target.value)}
        placeholder="Responde usando conceptos y evidencia del PDF"
      />
      {showEvidence && <Evidence question={question} />}
    </div>
  );
}

function Evidence({ question }: { question: Question }) {
  const evidence = question.evidence ?? (question.sourceText ? [question.sourceText] : []);
  return (
    <details className="evidence">
      <summary>{sourcePagesLabel(question.sourcePages)} · evidencia</summary>
      {evidence.map((item, index) => (
        <p key={`${item}-${index}`}>{item}</p>
      ))}
    </details>
  );
}

function StatsView({ course, progress }: { course: CourseData; progress: StudyProgress }) {
  const lessons = getLessons(course);
  const completedSet = new Set(progress.completedLessonIds);
  const percent = completionPercent(course, progress);
  const level = levelFromXp(progress.xp);
  const achievements = [
    { label: "Primer tema", earned: progress.completedLessonIds.length >= 1 },
    { label: "10 temas", earned: progress.completedLessonIds.length >= 10 },
    { label: "50 temas", earned: progress.completedLessonIds.length >= 50 },
    { label: "Primer 20/20", earned: Object.values(progress.examScores).some((score) => score.score === 20) },
    { label: "Racha 4 días", earned: progress.streak >= 4 },
    { label: "Nivel 5", earned: level >= 5 }
  ];

  return (
    <motion.section className="screen-grid" {...screenMotion}>
      <div className="content-column">
        <div className="glass-panel p-5">
          <div className="section-heading">
            <div>
              <p className="eyebrow">Seguimiento y progreso</p>
              <h2 className="section-title">Panel de dominio</h2>
            </div>
            <span className="score-badge big">{percent}%</span>
          </div>
          <div className="stats-grid">
            <StatCard icon={Zap} label="Experiencia total" value={progress.xp.toString()} />
            <StatCard icon={Trophy} label="Nivel" value={level.toString()} />
            <StatCard icon={Flame} label="Racha" value={`${progress.streak} días`} />
            <StatCard icon={Clock} label="Tiempo" value={formatTime(progress.studySeconds)} />
          </div>
          <div className="mt-5">
            <ProgressBar value={percent} />
            <p className="mt-2 text-sm text-emerald-100/70">Faltan {xpForNextLevel(progress.xp)} puntos de experiencia para el siguiente nivel.</p>
          </div>
        </div>

        <div className="glass-panel p-5">
          <p className="eyebrow">Progreso por PDF</p>
          <div className="module-progress-list">
            {course.modules.map((moduleItem) => {
              const completed = moduleItem.lessons.filter((lesson) => completedSet.has(lesson.id)).length;
              const modulePercent = Math.round((completed / moduleItem.lessons.length) * 100);
              return (
                <div key={moduleItem.id}>
                  <div>
                    <strong>{moduleItem.title}</strong>
                    <span>{completed}/{moduleItem.lessons.length}</span>
                  </div>
                  <ProgressBar value={modulePercent} />
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <aside className="right-column">
        <div className="glass-panel p-5">
          <p className="eyebrow">Logros</p>
          <div className="achievement-grid">
            {achievements.map((achievement) => (
              <div className={achievement.earned ? "earned" : ""} key={achievement.label}>
                {achievement.earned ? <Trophy size={18} /> : <Lock size={18} />}
                <span>{achievement.label}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="glass-panel p-5">
          <p className="eyebrow">Exámenes</p>
          <div className="score-list">
            {course.exams.slice(0, 10).map((exam) => (
              <div key={exam.id}>
                <span>{exam.title}</span>
                <strong>{bestScoreText(progress.examScores[exam.id])}</strong>
              </div>
            ))}
          </div>
        </div>

        <div className="glass-panel p-5">
          <p className="eyebrow">Temas pendientes</p>
          <div className="pending-list">
            {lessons.filter((lesson) => !completedSet.has(lesson.id)).slice(0, 8).map((lesson) => (
              <span key={lesson.id}>{lesson.theme}</span>
            ))}
          </div>
        </div>
      </aside>
    </motion.section>
  );
}

function SourcesView({ course }: { course: CourseData }) {
  const [query, setQuery] = useState("");
  const normalizedQuery = query.trim().toLowerCase();

  return (
    <motion.section className="sources-view glass-panel" {...screenMotion}>
      <div className="section-heading">
        <div>
          <p className="eyebrow">Trazabilidad</p>
          <h2 className="section-title">Fuentes PDF usadas</h2>
        </div>
        <div className="search-box">
          <Search size={17} />
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Buscar en texto extraído" />
        </div>
      </div>

      <p className="source-rule">{course.sourceRule}</p>

      <div className="source-docs">
        {course.documents.map((document) => {
          const pages = normalizedQuery
            ? document.pages.filter((page) => page.text.toLowerCase().includes(normalizedQuery))
            : document.pages.slice(0, 4);
          return (
            <details key={document.id} open={!normalizedQuery}>
              <summary>
                <FileText size={18} />
                <span>{document.title}</span>
                <small>{document.pageCount} páginas · {document.wordCount} términos extraídos</small>
              </summary>
              <div className="page-snippets">
                {pages.map((page) => (
                  <article key={page.number}>
                    <strong>Página {page.number}</strong>
                    <p>{page.text}</p>
                  </article>
                ))}
              </div>
            </details>
          );
        })}
      </div>
    </motion.section>
  );
}

const screenMotion = {
  initial: { opacity: 0, y: 12 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: -12 },
  transition: { duration: 0.25 }
};

export default App;
