import { useEffect } from 'react';
import { useNavigate, useParams } from 'react-router';
import { viewParts, wealthView } from '@perso/shared';
import { BASE, useScope } from './ui';

/** Les liens existants et les retours d'import ouvrent la synthèse filtrée. */
export function ViewPage() {
  const { view } = useParams();
  const { setScope } = useScope();
  const navigate = useNavigate();
  useEffect(() => {
    const parsed = wealthView.safeParse(view);
    if (parsed.success) setScope(viewParts(parsed.data));
    navigate(BASE, { replace: true });
  }, [view, setScope, navigate]);
  return null;
}
