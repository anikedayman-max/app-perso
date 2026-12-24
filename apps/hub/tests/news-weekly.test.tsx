import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { WeeklyPage } from '../src/modules/news/WeeklyPage';
import { keys } from '../src/modules/news/api';

vi.mock('../src/lib/supabase', () => ({ supabase: {} }));

const digest = {
  id: '00000000-0000-4000-8000-000000000001', week_start: '2026-12-14', week_end: '2026-12-20',
  summary: '• Une nouvelle annonce', model: 'test:weekly', article_count: 7, source_count: 3,
  completed_at: '2026-12-21T07:00:00Z', stories: [{
    title: 'Une nouvelle annonce', summary: 'Le modèle accepte les images.', impact: 'Lire des documents illustrés.',
    category: 'Modèles', availability: 'Disponible', sources: [{
      title: 'Annonce officielle', url: 'https://source.example.org/launch', source: 'Source officielle', published_at: '2026-12-17T10:00:00Z',
    }],
  }],
};
const clients: QueryClient[] = [];
function render(data = [digest], route = '/veille', failed = false) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  clients.push(client);
  client.setQueryData(keys.weekly, data);
  client.setQueryData(['news', 'sources-status'], [{ source: 'Source officielle', status: 'error', checked_at: '2026-12-22T07:00:00Z', last_success_at: '2026-12-21T07:00:00Z', item_count: 0 }]);
  client.setQueryData(['news', 'weekly-state', '2026-12-14'], { run_id: null, last_error: failed ? 'Collecte indisponible' : null });
  return renderToStaticMarkup(<QueryClientProvider client={client}><MemoryRouter initialEntries={[route]}><WeeklyPage /></MemoryRouter></QueryClientProvider>);
}
beforeEach(() => {
  vi.useFakeTimers({ now: new Date('2026-12-21T08:00:00Z'), toFake: ['Date'] });
  vi.stubEnv('VITE_SUPABASE_URL', 'https://example.supabase.co');
  vi.stubEnv('VITE_SUPABASE_PUBLISHABLE_KEY', 'sb_publishable_test');
});
afterEach(() => { clients.splice(0).forEach((client) => client.clear()); vi.useRealTimers(); vi.unstubAllEnvs(); });

describe('weekly reader', () => {
  it('renders the sourced summary, impact, availability and article links', () => {
    const html = render();
    expect(html).toContain('Le modèle accepte les images.');
    expect(html).toContain('Lire des documents illustrés.');
    expect(html).toContain('Disponible');
    expect(html).toContain('https://source.example.org/launch');
    expect(html).toContain('extrait consulté');
    expect(html).toContain('Collecte en échec');
    expect(html).toContain('Dernier succès');
    expect(html).toContain('Les articles complets ne sont pas analysés');
  });
  it('labels the original-excerpt fallback instead of claiming a French AI synthesis', () => {
    const html = render([{ ...digest, model: 'rss:extractive:weekly' }]);
    expect(html).toContain('Synthèse IA indisponible');
    expect(html).toContain('langue d’origine');
  });
  it('keeps daily editions reachable when there are no weekly articles', () => {
    const html = render([], '/veille', true);
    expect(html).toContain('Le premier récap arrive ici');
    expect(html).toContain('Collecte indisponible');
    expect(html).toContain('/veille/quotidien');
  });
  it('does not silently replace a missing archived week with the latest week', () => {
    const html = render([digest], '/veille?semaine=2026-01-05');
    expect(html).toContain('Ce bulletin n’est plus disponible');
    expect(html).not.toContain('Le modèle accepte les images.');
  });
});
