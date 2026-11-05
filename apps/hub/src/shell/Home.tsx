import { Link } from 'react-router';
import { modules } from './modules';

export function Home() {
  if (modules.length === 0) {
    return (
      <p className="mt-12 text-center text-sm text-neutral-500">
        Aucun module pour l'instant. Procédure : CLAUDE.md §10.
      </p>
    );
  }

  return (
    <ul className="grid grid-cols-2 gap-3">
      {modules.map((m) => (
        <li key={m.id}>
          <Link
            to={`/${m.path}`}
            className="flex aspect-square flex-col items-center justify-center rounded-2xl border border-neutral-200 bg-white active:scale-[0.98] dark:border-neutral-800 dark:bg-neutral-900"
          >
            <span className="text-3xl">{m.icon}</span>
            <span className="mt-2 text-sm font-medium">{m.label}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
