import { useSyncExternalStore } from 'react';
import { Router } from 'react-router-dom';
import { createPath } from 'react-router-dom';

const readHash = () => window.location.hash;
function subscribe(update) {
  window.addEventListener('hashchange', update);
  window.addEventListener('orbit:navigate', update);
  return () => {
    window.removeEventListener('hashchange', update);
    window.removeEventListener('orbit:navigate', update);
  };
}
const href = target => '#' + (typeof target === 'string' ? target : createPath(target)).replace(/^\//, '');
const navigator = {
  createHref: href,
  go: delta => window.history.go(delta),
  push: target => { window.location.hash = href(target); },
  replace: target => {
    window.history.replaceState(null, '', href(target));
    window.dispatchEvent(new Event('orbit:navigate'));
  }
};

export default function OrbitRouter({ children }) {
  const hash = useSyncExternalStore(subscribe, readHash);
  return <Router location={'/' + hash.replace(/^#\/?/, '')} navigator={navigator}>{children}</Router>;
}
