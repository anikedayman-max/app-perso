import { useQuery } from '@tanstack/react-query';
import type {
  CertIndex,
  CertSummary,
  DeckCard,
  GlossaryEntry,
  Lesson,
  PlayableQuestion,
} from '@perso/certs-content';

/**
 * Contenu des certifs : JSON généré au build depuis packages/certs-content
 * (`pnpm content`), découpé en fichiers chargés à la demande. Vite en fait
 * des chunks JS que le service worker précache : tout le contenu est lisible
 * hors ligne dès la première visite, sans appel réseau ni base.
 */
type Loader<T> = () => Promise<{ default: T }>;

const certList = import.meta.glob<CertSummary[]>('./generated/certs.json', { import: 'default', eager: true });
const indexes = import.meta.glob<{ default: CertIndex }>('./generated/*/index.json');
const decks = import.meta.glob<{ default: DeckCard[] }>('./generated/*/deck.json');
const questionBanks = import.meta.glob<{ default: PlayableQuestion[] }>('./generated/*/questions.json');
const lessons = import.meta.glob<{ default: Lesson }>('./generated/*/lessons/*.json');
const glossary = import.meta.glob<{ default: GlossaryEntry[] }>('./generated/glossary.json');

export const CERTS: CertSummary[] = Object.values(certList)[0] ?? [];

async function load<T>(loaders: Record<string, Loader<T>>, path: string): Promise<T> {
  const loader = loaders[`./generated/${path}`];
  if (!loader) throw new Error(`Contenu introuvable : ${path}`);
  return (await loader()).default;
}

// Contenu figé dans le bundle : jamais périmé, et chargé même hors ligne
// (networkMode 'always' : ce n'est pas une requête réseau).
const local = { staleTime: Infinity, gcTime: Infinity, networkMode: 'always', retry: false } as const;

export function useCertIndex(certId: string | undefined) {
  return useQuery({
    queryKey: ['certs', 'content', certId, 'index'],
    queryFn: () => load(indexes, `${certId}/index.json`),
    enabled: !!certId,
    ...local,
  });
}

export function useDeck(certId: string | undefined) {
  return useQuery({
    queryKey: ['certs', 'content', certId, 'deck'],
    queryFn: () => load(decks, `${certId}/deck.json`),
    enabled: !!certId,
    ...local,
  });
}

export function useQuestions(certId: string | undefined) {
  return useQuery({
    queryKey: ['certs', 'content', certId, 'questions'],
    queryFn: () => load(questionBanks, `${certId}/questions.json`),
    enabled: !!certId,
    ...local,
  });
}

export function useLesson(certId: string | undefined, lessonId: string | undefined) {
  return useQuery({
    queryKey: ['certs', 'content', certId, 'lesson', lessonId],
    queryFn: () => load(lessons, `${certId}/lessons/${lessonId}.json`),
    enabled: !!certId && !!lessonId,
    ...local,
  });
}

export function useGlossary() {
  return useQuery({
    queryKey: ['certs', 'content', 'glossary'],
    queryFn: () => load(glossary, 'glossary.json'),
    ...local,
  });
}

export function hasLesson(certId: string, lessonId: string) {
  return `./generated/${certId}/lessons/${lessonId}.json` in lessons;
}
