'use client';

import { DependencyList, useCallback, useEffect, useRef, useState } from 'react';
import { errorMessage } from '../api/http';

export interface Resource<T> {
  data: T | undefined;
  error: string | null;
  loading: boolean;
  reload(): Promise<void>;
  setData(update: T | undefined | ((current: T | undefined) => T | undefined)): void;
}

/** Chargement d'une donnée de l'API, avec erreur lisible et rechargement ; ignore les réponses arrivées trop tard. */
export function useResource<T>(load: () => Promise<T>, deps: DependencyList): Resource<T> {
  const [data, setData] = useState<T>();
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const generation = useRef(0);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const loader = useCallback(load, deps);

  const reload = useCallback(async () => {
    const mine = ++generation.current;
    setLoading(true);
    try {
      const value = await loader();
      if (mine === generation.current) { setData(value); setError(null); }
    } catch (e) {
      if (mine === generation.current) setError(errorMessage(e));
    } finally {
      if (mine === generation.current) setLoading(false);
    }
  }, [loader]);

  useEffect(() => { void reload(); }, [reload]);

  return { data, error, loading, reload, setData: setData as Resource<T>['setData'] };
}
