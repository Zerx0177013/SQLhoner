/** Hooks React partagés : progression, contenu, thème, route. */
import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import { browserContentSource } from '../engine/browser.ts';
import type { ContentError, Exercise, Lesson } from '../engine/index.ts';
import { loadExercises, loadLessons } from '../engine/index.ts';
import type { ProgressState } from './progress.ts';
import { sortExercises } from './order.ts';
import { createProgressStore } from './progress.ts';

// ---------------------------------------------------------------------------
// Progression
// ---------------------------------------------------------------------------

export const progressStore = createProgressStore();

export function useProgress(): ProgressState {
  return useSyncExternalStore(progressStore.subscribe, progressStore.get, progressStore.get);
}

// ---------------------------------------------------------------------------
// Contenu (exercices + leçons, embarqués dans le bundle)
// ---------------------------------------------------------------------------

export interface Content {
  /** Triés par `sortExercises` (notion, difficulté, id) : ordre utilisé partout dans l'interface. */
  exercises: Exercise[];
  lessons: Lesson[];
  errors: ContentError[];
}

let contentPromise: Promise<Content> | null = null;

function loadContent(): Promise<Content> {
  contentPromise ??= Promise.all([loadExercises(browserContentSource), loadLessons(browserContentSource)]).then(
    ([ex, lessons]) => ({ exercises: sortExercises(ex.exercises), errors: ex.errors, lessons }),
  );
  return contentPromise;
}

export type Loadable<T> = { status: 'loading' } | { status: 'ready'; value: T } | { status: 'error'; error: string };

export function useContent(): Loadable<Content> {
  const [state, setState] = useState<Loadable<Content>>({ status: 'loading' });
  useEffect(() => {
    let alive = true;
    loadContent().then(
      (value) => alive && setState({ status: 'ready', value }),
      (err: unknown) => alive && setState({ status: 'error', error: err instanceof Error ? err.message : String(err) }),
    );
    return () => {
      alive = false;
    };
  }, []);
  return state;
}

// ---------------------------------------------------------------------------
// Thème clair / sombre
// ---------------------------------------------------------------------------

export type Theme = 'light' | 'dark';
const THEME_KEY = 'sqlhoner.theme';

function systemTheme(): Theme {
  try {
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  } catch {
    return 'light';
  }
}

function storedTheme(): Theme | null {
  try {
    const t = localStorage.getItem(THEME_KEY);
    return t === 'light' || t === 'dark' ? t : null;
  } catch {
    return null;
  }
}

export function useTheme(): [Theme, () => void] {
  const [theme, setTheme] = useState<Theme>(() => storedTheme() ?? systemTheme());
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);
  const toggle = useCallback(() => {
    setTheme((t) => {
      const next = t === 'dark' ? 'light' : 'dark';
      try {
        localStorage.setItem(THEME_KEY, next);
      } catch {
        // stockage indisponible : le choix ne durera que la session
      }
      return next;
    });
  }, []);
  return [theme, toggle];
}

// ---------------------------------------------------------------------------
// Route (hash : #/, #/notion/<id>, #/exercice/<id>)
// ---------------------------------------------------------------------------

export type Route = { page: 'home' } | { page: 'notion'; id: string } | { page: 'exercise'; id: string } | { page: 'notfound' };

export function parseRoute(hash: string): Route {
  const path = hash.replace(/^#/, '') || '/';
  if (path === '/') return { page: 'home' };
  const m = /^\/(notion|exercice)\/([a-z0-9-]+)\/?$/.exec(path);
  if (m?.[2]) return m[1] === 'notion' ? { page: 'notion', id: m[2] } : { page: 'exercise', id: m[2] };
  return { page: 'notfound' };
}

const subscribeHash = (cb: () => void) => {
  window.addEventListener('hashchange', cb);
  return () => window.removeEventListener('hashchange', cb);
};

export function useRoute(): Route {
  const hash = useSyncExternalStore(subscribeHash, () => window.location.hash, () => '');
  return parseRoute(hash);
}

export const href = {
  home: () => '#/',
  notion: (id: string) => `#/notion/${id}`,
  exercise: (id: string) => `#/exercice/${id}`,
};
