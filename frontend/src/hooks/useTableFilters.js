import { useState } from 'react';

export function useTableFilters() {
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const [first, setFirst] = useState('');
  const [second, setSecond] = useState('');
  const change = setter => event => { setter(event.target.value); setPage(1); };
  return { query, page, setPage, first, second, search: change(setQuery), firstChange: change(setFirst), secondChange: change(setSecond) };
}
