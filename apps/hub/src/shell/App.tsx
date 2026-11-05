import { Suspense } from 'react';
import { Navigate, Route, Routes } from 'react-router';
import { useSession } from '../lib/auth';
import { Layout } from './Layout';
import { Home } from './Home';
import { Login } from './Login';
import { modules } from './modules';

function Spinner() {
  return <div className="mt-12 text-center text-sm text-neutral-400">Chargement…</div>;
}

export function App() {
  const session = useSession();

  // Lecture de la session locale : quasi instantanée, on évite juste le
  // flash de l'écran de connexion.
  if (session === undefined) return null;
  if (session === null) return <Login />;

  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Home />} />
        {modules.map(({ id, path, Component }) => (
          <Route
            key={id}
            path={`${path}/*`}
            element={
              <Suspense fallback={<Spinner />}>
                <Component />
              </Suspense>
            }
          />
        ))}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}
