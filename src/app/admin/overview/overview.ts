import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';
import { ApiService } from '../../core/services/api.service';
import { MetaService } from '../../core/services/meta.service';
import { AuthService } from '../../core/services/auth.service';
import { Enquiry } from '../../core/models';
import { CATEGORY_ICON, Icon } from '../../core/ui/icon/icon';
import { CountDirective } from '../../core/directives/motion';

@Component({
  selector: 'ec-overview', standalone: true, imports: [RouterLink, Icon, CountDirective],
  templateUrl: './overview.html', styleUrl: './overview.scss'
})
export class Overview implements OnInit {
  private api = inject(ApiService);
  meta = inject(MetaService);
  auth = inject(AuthService);
  icons = CATEGORY_ICON;
  stats = signal<Record<string, any> | null>(null);
  recent = signal<Enquiry[] | null>(null);
  error = signal('');
  first = computed(() => (this.auth.user()?.name || 'there').split(' ')[0]);
  cards = computed(() => {
    const s = this.stats() ?? {};
    return [
      { l: 'Total properties', v: s['properties'] ?? 0, i: 'home', c: 'a', to: '/admin/properties' },
      { l: 'Pending approval', v: s['pending'] ?? 0, i: 'clipboard', c: 'd', to: '/admin/approvals' },
      { l: 'Available now', v: s['available'] ?? 0, i: 'check', c: 'b', to: '/admin/properties' },
      { l: 'Rented', v: s['rented'] ?? 0, i: 'key', c: 'c', to: '/admin/properties' },
      { l: 'Agreements to review', v: s['agreementsPending'] ?? 0, i: 'file', c: 'd', to: '/admin/agreements' },
      { l: 'New enquiries', v: s['newEnquiries'] ?? 0, i: 'inbox', c: 'a', to: '/admin/enquiries' },
      { l: 'Agents', v: s['agents'] ?? 0, i: 'users', c: 'e', to: '/admin/agents' },
    ];
  });
  ngOnInit() { this.meta.load(); this.load(); }
  load() {
    this.error.set('');
    forkJoin({ s: this.api.stats(), e: this.api.enquiries() }).subscribe({
      next: ({ s, e }) => { this.stats.set(s); this.recent.set(e.slice(0, 5)); },
      error: e => this.error.set(e.message)
    });
  }
  by(k: string): number { return this.stats()?.['byCategory']?.[k] ?? 0; }
  pct(k: string) { const t = Math.max(1, ...Object.values<number>(this.stats()?.['byCategory'] ?? { x: 1 })); return (this.by(k) / t) * 100; }
}
