import { Component, computed, effect, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { MetaService } from '../../core/services/meta.service';
import { Icon, CATEGORY_ICON } from '../../core/ui/icon/icon';
import { BUDGETS } from '../../core/filters';
import { RecentSearchesService } from '../../core/services/recent-searches.service';
import { LocationService } from '../../core/services/location.service';
import { ToastService } from '../../core/services/toast.service';

/** The big hero search. Cities, areas and categories all come from the API. */
@Component({
  selector: 'ec-search-bar', standalone: true, imports: [FormsModule, Icon],
  templateUrl: './search-bar.html', styleUrl: './search-bar.scss'
})
export class SearchBar {
  meta = inject(MetaService);
  private router = inject(Router);
  recent = inject(RecentSearchesService);
  private where = inject(LocationService);
  private toast = inject(ToastService);
  locating = signal(false);
  icons = CATEGORY_ICON;
  budgets = BUDGETS;
  cat = signal('');
  city = signal('');
  area = signal('');
  budget = signal('');
  areas = computed(() => this.city() ? this.meta.areasOf(this.city()) : []);

  constructor() {
    // With a single live city (Vizag today) pre-select it so its localities are one click away.
    effect(() => { const c = this.meta.cities(); if (c.length === 1 && !this.city()) this.city.set(c[0].name); });
  }

  go() {
    const b = BUDGETS.find(x => x.id === this.budget());
    const params: Record<string, string> = {};
    if (this.cat()) params['category'] = this.cat();
    if (this.city()) params['city'] = this.city();
    if (this.area()) params['area'] = this.area();
    if (b?.min) params['minPrice'] = b.min;
    if (b?.max) params['maxPrice'] = b.max;
    const label = [this.cat() ? this.meta.categoryLabel(this.cat()) : '', this.area() || this.city(), b?.id ? b.label : ''].filter(Boolean).join(' · ');
    if (label) this.recent.add(label, params);
    this.router.navigate(['/homes'], { queryParams: params });
  }

  openRecent(r: { params: Record<string, string> }) { this.router.navigate(['/homes'], { queryParams: r.params }); }

  nearby() {
    this.locating.set(true);
    this.where.locate().then(p => this.router.navigate(['/homes'], { queryParams: { lat: p.lat, lng: p.lng } }))
      .catch(e => this.toast.error(e.message))
      .finally(() => this.locating.set(false));
  }
}
