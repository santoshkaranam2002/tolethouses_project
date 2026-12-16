import { Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { Subject, debounceTime, distinctUntilChanged, switchMap, tap, catchError, of, map } from 'rxjs';
import { ApiService } from '../../core/services/api.service';
import { MetaService } from '../../core/services/meta.service';
import { Paged, Property, SearchFilters } from '../../core/models';
import { Icon, CATEGORY_ICON } from '../../core/ui/icon/icon';
import { BUDGETS, SORTS, budgetOf } from '../../core/filters';
import { RecentSearchesService } from '../../core/services/recent-searches.service';
import { LocationService } from '../../core/services/location.service';
import { ToastService } from '../../core/services/toast.service';
import { Card } from '../../shared/property-card/property-card';
import { CardSkeleton } from '../../shared/card-skeleton/card-skeleton';

const PAGE_SIZE = 12;

@Component({
  selector: 'ec-search', standalone: true,
  imports: [FormsModule, Icon, Card, CardSkeleton],
  templateUrl: './search.html', styleUrl: './search.scss'
})
export class Search implements OnInit {
  private api = inject(ApiService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private destroyRef = inject(DestroyRef);
  meta = inject(MetaService);
  recent = inject(RecentSearchesService);
  private where = inject(LocationService);
  private toast = inject(ToastService);
  locating = signal(false);
  radii = [{ v: '3', l: '3 km' }, { v: '5', l: '5 km' }, { v: '10', l: '10 km' }, { v: '25', l: '25 km' }, { v: '1000', l: 'Any distance' }];
  icons = CATEGORY_ICON;
  budgets = BUDGETS; sorts = SORTS;
  bedOpts = [{ v: '', l: 'Any' }, { v: '1', l: '1' }, { v: '2', l: '2' }, { v: '3', l: '3' }, { v: '4', l: '4+' }];
  skels = [1, 2, 3, 4, 5, 6];
  min = Math.min;

  f = signal<SearchFilters>({});
  data = signal<Paged<Property> | null>(null);
  busy = signal(false);
  error = signal('');
  sheet = signal(false);
  qText = signal('');
  private q$ = new Subject<string>();

  budget = computed(() => budgetOf(this.f().minPrice, this.f().maxPrice));
  areaOptions = computed(() => {
    const city = this.f().city;
    if (city) return this.meta.areasOf(city);
    return this.meta.cities().flatMap(c => c.areas);
  });
  heading = computed(() => {
    const f = this.f();
    const cat = f.category ? this.meta.categoryLabel(f.category) : 'Homes';
    const place = f.area ? `${f.area}, ${f.city || this.meta.cities()[0]?.name || ''}` : (f.city || this.meta.cities()[0]?.name || '');
    if (this.isNear()) return `${cat} for rent near you`;
    return `${cat} for rent${place ? ' in ' + place : ''}`;
  });
  activeCount = computed(() => this.chips().length);
  isNear = computed(() => !!(this.f().lat && this.f().lng));
  chips = computed(() => {
    const f = this.f(); const out: { key: string; label: string; clear: () => void }[] = [];
    if (this.isNear()) out.push({ key: 'near', label: 'Near me', clear: () => this.set({ lat: null, lng: null, radius: null }) });
    if (f.q) out.push({ key: 'q', label: `“${f.q}”`, clear: () => { this.qText.set(''); this.set({ q: null }); } });
    if (f.city) out.push({ key: 'city', label: f.city, clear: () => this.set({ city: null, area: null }) });
    if (f.area) out.push({ key: 'area', label: f.area, clear: () => this.set({ area: null }) });
    const b = BUDGETS.find(x => x.id === this.budget());
    if (b && b.id) out.push({ key: 'b', label: b.label, clear: () => this.setBudget('') });
    else if (f.minPrice || f.maxPrice) out.push({ key: 'b', label: `₹${f.minPrice || 0} – ${f.maxPrice ? '₹' + f.maxPrice : 'any'}`, clear: () => this.set({ minPrice: null, maxPrice: null }) });
    if (f.beds) out.push({ key: 'beds', label: f.beds === '4' ? '4+ bedrooms' : `${f.beds} bedroom${f.beds === '1' ? '' : 's'}`, clear: () => this.set({ beds: null }) });
    if (f.furnishing) out.push({ key: 'fu', label: f.furnishing, clear: () => this.set({ furnishing: null }) });
    return out;
  });
  pageList = computed(() => {
    const d = this.data(); if (!d) return [];
    const { page, pages } = d; const out: number[] = [];
    for (let i = 1; i <= pages; i++) {
      if (i === 1 || i === pages || Math.abs(i - page) <= 1) out.push(i);
      else if (out[out.length - 1] !== 0) out.push(0);
    }
    return out;
  });

  constructor() {
    this.meta.load();
    // The URL is the single source of truth; every change in it triggers exactly one request,
    // and a newer request cancels any older one still in flight (no duplicate/stale responses).
    this.route.queryParams.pipe(
      map(p => p as SearchFilters),
      tap(p => { this.f.set(p); this.qText.set(p.q ?? ''); this.busy.set(!!this.data()); this.error.set(''); }),
      switchMap(p => this.api.properties(p as any, PAGE_SIZE).pipe(catchError(e => { this.error.set(e.message); return of(null); }))),
      takeUntilDestroyed(this.destroyRef)
    ).subscribe(r => { this.busy.set(false); if (r) { this.data.set(r); this.remember(); } });

    this.q$.pipe(debounceTime(380), distinctUntilChanged(), takeUntilDestroyed(this.destroyRef))
      .subscribe(v => this.set({ q: v.trim() || null }));
  }
  ngOnInit() { /* data flows from queryParams in the constructor */ }

  /** Keep meaningful searches (not just a category tab or "near me") in the visitor's recent list. */
  private remember() {
    const f = this.f();
    const params: Record<string, string> = {};
    for (const k of ['q', 'city', 'area', 'minPrice', 'maxPrice', 'beds', 'furnishing'] as const) if (f[k]) params[k] = f[k] as string;
    if (!Object.keys(params).length) return;
    if (f.category) params['category'] = f.category;
    const b = BUDGETS.find(x => x.id === this.budget());
    const label = [f.category ? this.meta.categoryLabel(f.category) : '', f.q ? `“${f.q}”` : '', f.area || f.city, b?.id ? b.label : '', f.beds ? `${f.beds === '4' ? '4+' : f.beds} bed` : '', f.furnishing].filter(Boolean).join(' · ');
    this.recent.add(label, params);
  }

  nearby() {
    if (this.isNear()) { this.set({ lat: null, lng: null, radius: null }); return; }
    this.locating.set(true);
    this.where.locate().then(p => this.set({ lat: p.lat, lng: p.lng })).catch(e => this.toast.error(e.message)).finally(() => this.locating.set(false));
  }
  openRecent(r: { params: Record<string, string> }) {
    this.qText.set(r.params['q'] ?? '');
    this.router.navigate([], { relativeTo: this.route, queryParams: { category: null, q: null, city: null, area: null, minPrice: null, maxPrice: null, beds: null, furnishing: null, sort: null, lat: null, lng: null, radius: null, page: null, ...r.params } });
  }

  onQ(v: string) { this.qText.set(v); this.q$.next(v); }

  set(patch: Record<string, string | null>) {
    this.router.navigate([], { relativeTo: this.route, queryParams: { ...patch, page: null }, queryParamsHandling: 'merge' });
  }
  setBudget(id: string) {
    const b = BUDGETS.find(x => x.id === id);
    this.set({ minPrice: b?.min ?? null, maxPrice: b?.max ?? null });
  }
  clearAll() {
    this.qText.set('');
    this.router.navigate([], { relativeTo: this.route, queryParams: { category: this.f().category || null, q: null, city: null, area: null, minPrice: null, maxPrice: null, beds: null, furnishing: null, sort: null, lat: null, lng: null, radius: null, page: null }, queryParamsHandling: 'merge' });
  }
  goPage(n: number) {
    this.router.navigate([], { relativeTo: this.route, queryParams: { page: n > 1 ? n : null }, queryParamsHandling: 'merge' });
    window.scrollTo({ top: 220, behavior: 'smooth' });
  }
  refetch() {
    this.error.set(''); this.data.set(null);
    this.api.properties(this.f() as any, PAGE_SIZE).subscribe({ next: r => this.data.set(r), error: e => this.error.set(e.message) });
  }
}
