import { useEffect, useState } from 'react';
import { initialState, readState, STORAGE_KEY, type XtackState } from '@/lib/xtack-state';

export function useXtack() {
  const [state, setState] = useState<XtackState>(initialState);
  const [ready, setReady] = useState(false);
  const [storageError, setStorageError] = useState(false);
  useEffect(() => { try { setState(readState(localStorage.getItem(STORAGE_KEY))); } catch { setStorageError(true); } setReady(true); }, []);
  useEffect(() => { if (!ready) return; try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch { setStorageError(true); } }, [state, ready]);
  return { state, setState, ready, storageError };
}
