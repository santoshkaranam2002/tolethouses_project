import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../core/services/api.service';
import { Agreement, Booking } from '../../core/models';
import { Icon } from '../../core/ui/icon/icon';
import { niceWhen, rupees, statusTone } from '../../core/format';
import { AgreementView } from '../agreement-view/agreement-view';
import { AgreementForm } from '../agreement-form/agreement-form';

const TABS = ['Pending Review', 'Rejected', 'Approved', 'Accepted', 'Cancelled'];

/** Rental agreements list. The same page serves the admin (review queue) and the agent (their own). */
@Component({
  selector: 'ec-agreements', standalone: true, imports: [FormsModule, RouterLink, Icon, AgreementView, AgreementForm],
  templateUrl: './agreements.html', styleUrl: './agreements.scss'
})
export class Agreements implements OnInit {
  private api = inject(ApiService);
  private route = inject(ActivatedRoute);
  role: 'admin' | 'agent' = this.route.snapshot.data['role'] ?? 'agent';
  tone = statusTone; money = rupees; when = niceWhen;
  tabs = TABS;

  items = signal<Agreement[] | null>(null);
  counts = signal<Record<string, number>>({});
  error = signal('');
  tab = signal(this.role === 'admin' ? 'Pending Review' : '');
  q = signal('');
  open = signal<Agreement | null>(null);
  fixing = signal<{ a: Agreement; b: Booking } | null>(null);

  shown = computed(() => {
    const q = this.q().trim().toLowerCase();
    return (this.items() ?? []).filter(a => (!this.tab() || a.status === this.tab()) &&
      (!q || `${a.reference} ${a.customerName} ${a.customerPhone} ${a.propertyTitle} ${a.agentName}`.toLowerCase().includes(q)));
  });
  n(s: string) { return this.counts()[s] ?? 0; }

  ngOnInit() {
    this.load();
    const id = Number(this.route.snapshot.queryParamMap.get('open'));
    if (id) this.api.agreement(id).subscribe({ next: a => this.open.set(a), error: () => {} });
  }
  load() {
    this.error.set('');
    this.api.agreements({ _t: Date.now() }).subscribe({ next: r => { this.items.set(r.items); this.counts.set(r.counts); }, error: e => this.error.set(e.message) });
  }
  refresh(a: Agreement) {
    this.items.update(l => l?.map(x => x.id === a.id ? a : x) ?? null);
    this.api.agreements({ _t: Date.now() }).subscribe({ next: r => { this.items.set(r.items); this.counts.set(r.counts); } });
  }
  /** The agent fixes a rejected agreement: the form only needs the booking's name/property for its header. */
  startFix(a: Agreement) {
    const b = { id: a.bookingId, name: a.customerName, phone: a.customerPhone, propertyTitle: a.propertyTitle, rent: a.rent, advance: a.advance, moveInDate: a.startDate } as Booking;
    this.open.set(null); this.fixing.set({ a, b });
  }
  fixed(a: Agreement) { this.fixing.set(null); this.refresh(a); this.open.set(a); }
}
