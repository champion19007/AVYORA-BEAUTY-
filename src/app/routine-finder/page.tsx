'use client';

import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { ArrowRight, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { recordRoutineCompleted } from './actions';
import { QuizView } from './quiz-view';
import { activeQuestions, type Answers } from './quiz';
import { RoutineSession } from './routine-session';

// Only needed after the last answer (or for a saved routine), so neither is part of the first download.
const loadResults = () => import('./results-view');
const loadProfile = () => import('./to-profile');
const ResultsView = dynamic(() => loadResults().then((m) => m.ResultsView), {
  ssr: false,
  loading: () => (
    <div className="mx-auto max-w-3xl px-6 py-24 text-center">
      <p role="status" className="flex items-center justify-center gap-3 text-lg">
        <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" /> Building your routine
      </p>
    </div>
  ),
});

/** Face scanning is optional and not built yet; its entry point stays hidden unless this flag is set. */
const FACE_SCAN_ENABLED = process.env.NEXT_PUBLIC_FACE_SCAN === '1';

/** Spelled out from the real question list; one more appears only after a reported allergy. */
const COUNT_WORDS = [
  '',
  'One',
  'Two',
  'Three',
  'Four',
  'Five',
  'Six',
  'Seven',
  'Eight',
  'Nine',
  'Ten',
  'Eleven',
  'Twelve',
  'Thirteen',
  'Fourteen',
  'Fifteen',
  'Sixteen',
];
const QUESTION_COUNT = COUNT_WORDS[activeQuestions({}).length] ?? String(activeQuestions({}).length);

const INTRO_LISTS = [
  {
    id: 'asks-heading',
    title: 'What we ask',
    items: [
      'What you want help with, your skin type and how easily it reacts',
      'Allergies, prescribed treatments, pregnancy and breastfeeding, checked before anything is suggested',
      'How many steps you want and how regularly you will follow them',
      'Your budget and the products you already use',
    ],
  },
  {
    id: 'get-heading',
    title: 'What you get',
    items: [
      'Morning and evening steps for all seven days, in order',
      'Products you already own used first',
      'New products kept within your budget',
      'A reason for everything we leave out',
    ],
  },
];

type Stage = 'intro' | 'quiz' | 'results';
type SavedSummary = { id: string; createdAt: string; expiresAt: string; validity: 'current' | 'outdated' | 'revoked' };

const savedParam = () => new URLSearchParams(window.location.search).get('saved');
function setSavedParam(id: string | null) {
  const url = new URL(window.location.href);
  if (id) url.searchParams.set('saved', id);
  else url.searchParams.delete('saved');
  window.history.replaceState(null, '', url);
}

export default function RoutineFinderPage() {
  const [session] = useState(() => new RoutineSession());
  const state = useSyncExternalStore(session.subscribe, session.getState, session.getState);
  const [stage, setStage] = useState<Stage>('intro');
  const [answers, setAnswers] = useState<Answers>({});
  const [finishing, setFinishing] = useState<'idle' | 'busy' | 'failed'>('idle');

  const warm = useCallback(() => {
    // A failure here is retried, and reported, by finish().
    Promise.all([loadResults(), loadProfile()]).catch(() => {});
    session.warm();
  }, [session]);

  // Reload: a saved routine in the address bar is fetched again (owner only).
  useEffect(() => {
    const id = savedParam();
    if (id) void session.loadSaved(id);
    // A finished photo check hands over its id; the server reads its observations when saving.
    const scan = new URLSearchParams(window.location.search).get('scan');
    if (scan) session.useScan(scan);
  }, [session]);

  // Keep the address bar pointing at the saved routine, so a reload returns to it.
  const savedId = state.save.status === 'saved' ? state.save.id : null;
  useEffect(() => {
    if (stage === 'results' && savedId) setSavedParam(savedId);
  }, [stage, savedId]);

  useEffect(() => {
    if (state.savedUnavailable) setSavedParam(null);
  }, [state.savedUnavailable]);

  const finish = async (a: Answers) => {
    setFinishing('busy');
    const loaded = await Promise.all([loadProfile(), loadResults()]).catch(() => null);
    setFinishing(loaded ? 'idle' : 'failed');
    if (!loaded) return;
    const built = loaded[0].toProfile(a);
    if (!built.ok) return;
    setStage('results');
    setSavedParam(null);
    void session.compute(built.profile);
    void recordRoutineCompleted();
  };

  if (stage === 'quiz') {
    return (
      <QuizView
        answers={answers}
        onChange={setAnswers}
        onFinish={finish}
        onExit={() => setStage('intro')}
        onNearEnd={warm}
        finishing={finishing}
      />
    );
  }
  // Results also show while a saved routine from the address bar loads or is open.
  const showResults = (stage === 'results' || state.phase !== 'idle') && !state.savedUnavailable;
  if (showResults) {
    return (
      <ResultsView
        state={state}
        session={session}
        onEdit={() => {
          setSavedParam(null);
          setStage('quiz');
        }}
        onRestart={() => {
          session.reset();
          setSavedParam(null);
          setAnswers({});
          setStage('intro');
        }}
      />
    );
  }
  return (
    <Intro
      unavailable={state.savedUnavailable}
      onStart={() => setStage('quiz')}
      onOpen={(id) => {
        setStage('results');
        setSavedParam(id);
        void session.loadSaved(id);
      }}
    />
  );
}

function Intro({
  unavailable,
  onStart,
  onOpen,
}: {
  unavailable: boolean;
  onStart: () => void;
  onOpen: (id: string) => void;
}) {
  const [saved, setSaved] = useState<SavedSummary[] | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/routines', { signal: controller.signal, cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : { routines: [] }))
      .then((b: { routines: SavedSummary[] }) => setSaved(b.routines))
      .catch(() => setSaved([]));
    return () => controller.abort();
  }, []);

  return (
    <div className="mx-auto max-w-5xl px-5 py-10 sm:px-6 sm:py-20">
      <h1 className="max-w-3xl text-balance font-headline text-[34px] font-bold leading-[1.08] tracking-tight sm:text-6xl">
        A routine you can keep, at a price you choose
      </h1>
      <p className="mt-4 max-w-xl text-base leading-relaxed text-muted-foreground sm:mt-6 sm:text-lg">
        {QUESTION_COUNT} short questions. We build a real week of morning and evening steps, use what you already own,
        and explain everything we leave out.
      </p>

      {unavailable && (
        <div role="alert" className="mt-8 max-w-2xl rounded-2xl bg-primary/10 px-5 py-4 text-[15px]">
          That saved routine is no longer available. Saved routines expire (30 days without an account, 180 with one),
          and are removed if they are deleted or you withdraw permission to keep them. They can only be opened from the
          browser or account that saved them.
        </div>
      )}

      <div className="mt-8 flex flex-col gap-3 sm:mt-10 sm:flex-row sm:flex-wrap">
        <Button onClick={onStart} className="h-12 gap-2 rounded-full px-8 text-base">
          Start the questions <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Button>
        {FACE_SCAN_ENABLED && (
          <Button asChild variant="outline" className="h-12 rounded-full px-8 text-base">
            <Link href="/scan">Add an optional face scan</Link>
          </Button>
        )}
      </div>

      {/* What the questions cover and what comes back, taken from the quiz itself. */}
      <div className="mt-12 grid gap-x-12 border-t border-border sm:mt-16 sm:grid-cols-2">
        {INTRO_LISTS.map((list) => (
          <section key={list.title} aria-labelledby={list.id} className="pt-8">
            <h2 id={list.id} className="font-headline text-lg font-bold">
              {list.title}
            </h2>
            <ul className="mt-3 space-y-2 text-[15px] text-muted-foreground">
              {list.items.map((item) => (
                <li key={item} className="flex gap-3">
                  <span aria-hidden="true" className="mt-2.5 h-1 w-1 shrink-0 rounded-full bg-primary" />
                  {item}
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>

      {saved && saved.length > 0 && (
        <section className="mt-16 border-t border-border pt-10" aria-labelledby="saved-heading">
          <h2 id="saved-heading" className="font-headline text-2xl font-bold tracking-tight sm:text-3xl">
            Your saved routines
          </h2>
          <ul className="mt-6 divide-y divide-border rounded-2xl border border-border">
            {saved.map((r) => (
              <li key={r.id} className="flex items-center justify-between gap-4 px-6 py-4">
                <div>
                  <p className="font-medium">
                    Saved {new Date(r.createdAt).toLocaleDateString('en-IN', { dateStyle: 'long' })}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    {r.validity === 'current'
                      ? 'Up to date'
                      : r.validity === 'outdated'
                        ? 'Guidance updated since; can be recalculated'
                        : 'No longer valid; can be recalculated'}
                    {' · '}kept until {new Date(r.expiresAt).toLocaleDateString('en-IN', { dateStyle: 'medium' })}
                  </p>
                </div>
                <Button variant="outline" className="rounded-full" onClick={() => onOpen(r.id)}>
                  Open
                  <span className="sr-only"> routine saved {new Date(r.createdAt).toLocaleDateString('en-IN')}</span>
                </Button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
