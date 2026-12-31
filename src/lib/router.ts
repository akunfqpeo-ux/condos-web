import { useEffect, useState } from 'react';

export const ROUTES = ['home', 'games', 'chat', 'messages', 'more', 'account'] as const;
export type Route = (typeof ROUTES)[number];

function readRoute(): Route {
  const raw = window.location.hash.replace(/^#\/?/, '').split('?')[0] ?? '';
  const candidate = raw.trim().toLowerCase();
  return (ROUTES as readonly string[]).includes(candidate) ? (candidate as Route) : 'home';
}

export function hrefFor(route: Route): string {
  return `#/${route}`;
}

export function useRoute(): Route {
  const [route, setRoute] = useState<Route>(() => readRoute());

  useEffect(() => {
    const onChange = () => setRoute(readRoute());
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);

  return route;
}

export function useNavigate(): (route: Route) => void {
  return (route: Route) => {
    const next = hrefFor(route);
    if (window.location.hash !== next) window.location.hash = next;
  };
}
