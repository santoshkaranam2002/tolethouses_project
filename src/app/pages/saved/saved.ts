import { Component, computed, effect, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ApiService } from '../../core/services/api.service';
import { FavoritesService } from '../../core/services/favorites.service';
import { Property } from '../../core/models';
import { Icon } from '../../core/ui/icon/icon';
import { Card } from '../../shared/property-card/property-card';
import { CardSkeleton } from '../../shared/card-skeleton/card-skeleton';

@Component({
  selector: 'ec-saved', standalone: true, imports: [RouterLink, Icon, Card, CardSkeleton],
  templateUrl: './saved.html', styleUrl: './saved.scss'
})
export class Saved {
  private api = inject(ApiService);
  favs = inject(FavoritesService);
  items = signal<Property[]>([]);
  loading = signal(true);
  error = signal('');
  private loadedFor = '';
  // un-saving a card removes it immediately without another request
  visible = computed(() => this.items().filter(p => this.favs.ids().includes(p.id)));

  constructor() {
    effect(() => {
      const key = [...this.favs.ids()].sort().join(',');
      const missing = this.favs.ids().some(id => !this.items().some(p => p.id === id));
      if (missing && key !== this.loadedFor) this.load();
      else if (!this.favs.ids().length) this.loading.set(false);
    });
  }
  load() {
    const ids = this.favs.ids();
    this.loadedFor = [...ids].sort().join(',');
    if (!ids.length) { this.items.set([]); this.loading.set(false); return; }
    this.loading.set(true); this.error.set('');
    this.api.propertiesByIds(ids).subscribe({
      next: r => { this.items.set(r); this.loading.set(false); },
      error: e => { this.error.set(e.message); this.loading.set(false); }
    });
  }
}
