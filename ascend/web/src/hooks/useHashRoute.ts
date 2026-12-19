import { useEffect, useState } from 'react';

export type Route = 'home' | 'members';

function read(): Route {
  return window.location.hash === '#/members' ? 'members' : 'home';
}

export function useHashRoute(): [Route, (r: Route) => void] {
  const [route, setRoute] = useState<Route>(read);
  useEffect(() => {
    const onChange = () => setRoute(read());
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);
  return [route, (r) => (window.location.hash = `#/${r}`)];
}
