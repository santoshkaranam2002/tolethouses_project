import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';
import { ApiService } from '../../core/services/api.service';
import { AuthService } from '../../core/services/auth.service';
import { Agreement, Enquiry, Property, Visit } from '../../core/models';
import { Icon } from '../../core/ui/icon/icon';
import { CountDirective } from '../../core/directives/motion';
import { niceWhen, statusTone } from '../../core/format';

@Component({
  selector: 'ec-agent-dashboard', standalone: true, imports: [RouterLink, Icon, CountDirective],
  templateUrl: './dashboard.html', styleUrl: './dashboard.scss'
})
export class AgentDashboard implements OnInit {
  private api = inject(ApiService);
  auth = inject(AuthService);
  tone = statusTone;
  when = niceWhen;

  stats = signal<Record<string, any> | null>(null);
  enquiries = signal<Enquiry[] | null>(null);
  visits = signal<Visit[] | null>(null);
  rejected = signal<Property[] | null>(null);
  rejectedAgr = signal<Agreement[]>([]);
  error = signal('');
  first = computed(() => (this.auth.user()?.name || 'there').split(' ')[0]);

  /** All nine dashboard numbers come straight from the API (stats_get). */
  cards = computed(() => {
    const s = this.stats() ?? {};
    return [
      { l: 'Total properties', v: s['properties'] ?? 0, i: 'home', c: 'a', to: '/agent/properties', q: {} },
      { l: 'Pending approval', v: s['pending'] ?? 0, i: 'clock', c: 'a', to: '/agent/properties', q: { view: 'pending' } },
      { l: 'Approved', v: s['approved'] ?? 0, i: 'check', c: 'b', to: '/agent/properties', q: {} },
      { l: 'Rejected', v: s['rejected'] ?? 0, i: 'alert', c: 'd', to: '/agent/properties', q: { view: 'rejected' } },
      { l: 'Available now', v: s['available'] ?? 0, i: 'globe', c: 'b', to: '/agent/properties', q: { view: 'live' } },
      { l: 'Rented', v: s['rented'] ?? 0, i: 'key', c: 'e', to: '/agent/properties', q: { view: 'rented' } },
      { l: 'Customer enquiries', v: s['enquiries'] ?? 0, i: 'inbox', c: 'c', to: '/agent/enquiries', q: {} },
      { l: 'Scheduled visits', v: s['scheduledVisits'] ?? 0, i: 'calendar', c: 'c', to: '/agent/visits', q: {} },
      { l: 'Bookings', v: s['bookings'] ?? 0, i: 'layers', c: 'e', to: '/agent/bookings', q: {} },
    ];
  });

  ngOnInit() { this.load(); }
  load() {
    this.error.set('');
    forkJoin({
      s: this.api.stats(), e: this.api.enquiries(), v: this.api.visits({ status: 'Scheduled' }),
      r: this.api.staffProperties({ mine: 1, view: 'rejected', _t: Date.now() }, 5),
      g: this.api.agreements({ status: 'Rejected', _t: Date.now() })
    }).subscribe({
      next: ({ s, e, v, r, g }) => {
        this.stats.set(s); this.enquiries.set(e.slice(0, 5));
        this.visits.set([...v].sort((a, b) => a.scheduledFor.localeCompare(b.scheduledFor)).slice(0, 5));
        this.rejected.set(r.items); this.rejectedAgr.set(g.items.slice(0, 5));
      },
      error: e => this.error.set(e.message)
    });
  }
}
