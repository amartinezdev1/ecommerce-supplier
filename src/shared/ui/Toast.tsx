'use client';
import { useStore } from '../lib/store';
import { toastStore } from '../model/toast';

export function Toast() {
  const t = useStore(toastStore);
  return <div id="r5-toast" className="r5-toast" role="status" aria-live="polite" hidden={!t}>{t?.text}</div>;
}
