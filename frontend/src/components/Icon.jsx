const paths = {
  box: <><path d="M3 7l9-4 9 4-9 4-9-4zm0 0v10l9 4 9-4V7M12 11v10"/></>,
  search: <><circle cx="10.5" cy="10.5" r="6.5"/><path d="M16 16l5 5"/></>,
  users: <><circle cx="9" cy="8" r="3"/><path d="M3 21v-3a6 6 0 0112 0v3M16 5a3 3 0 010 6m1 4a6 6 0 014 6"/></>,
  chart: <><path d="M3 3v18h18M7 16v-5m5 5V7m5 9v-8"/></>,
  receipt: <><path d="M5 3l3 2 4-2 4 2 3-2v18l-3-2-4 2-4-2-3 2V3zm4 6h6m-6 4h6"/></>,
  store: <><path d="M3 9l2-6h14l2 6M3 9h18M5 9v12h14V9M9 21v-7h6v7"/></>,
  shield: <><path d="M12 3l8 3v6c0 5-8 9-8 9s-8-4-8-9V6l8-3zM8 12l3 3 5-6"/></>,
  calendar: <><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 2v6m10-6v6M3 11h18"/></>,
  plus: <><path d="M12 5v14M5 12h14"/></>,
  clock: <><circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/></>,
  edit: <><path d="M14 5l5 5M4 20l5-1L21 7l-4-4L5 15l-1 5z"/></>,
  download: <><path d="M12 3v12m-5-5l5 5 5-5M4 17v4h16v-4"/></>,
  warning: <><path d="M12 3L2 21h20L12 3zm0 6v5m0 3v1"/></>,
  arrow: <><path d="M4 12h16m-6-6l6 6-6 6"/></>,
  grid: <><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></>,
};

export function Icon({ name }) {
  return <svg className="ui-icon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name] || paths.box}</svg>;
}
