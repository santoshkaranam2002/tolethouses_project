import { Injectable, signal } from '@angular/core';

export interface RecentSearch { label: string; params: Record<string, string>; }

const KEY = 'ec.recent';
const MAX = 6;

/** The last few searches a visitor ran, kept in this browser only. */
@Injectable({ providedIn: 'root' })
export class RecentSearchesService {
  readonly list = signal<RecentSearch[]>(this.read());

  private read(): RecentSearch[] {
    try { const v = JSON.parse(localStorage.getItem(KEY) || '[]'); return Array.isArray(v) ? v.filter(x => x && x.label && x.params) : []; }
    catch { return []; }
  }
  private save(items: RecentSearch[]) {
    this.list.set(items);
    try { localStorage.setItem(KEY, JSON.stringify(items)); } catch { /* ignore */ }
  }
  add(label: string, params: Record<string, string>) {
    if (!label) return;
    const key = JSON.stringify(params);
    this.save([{ label, params }, ...this.list().filter(x => JSON.stringify(x.params) !== key)].slice(0, MAX));
  }
  remove(i: number) { this.save(this.list().filter((_, n) => n !== i)); }
  clear() { this.save([]); }
}
