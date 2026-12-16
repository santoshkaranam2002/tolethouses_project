import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ApiService } from '../../core/services/api.service';
import { MetaService } from '../../core/services/meta.service';
import { ToastService } from '../../core/services/toast.service';
import { ConfirmService } from '../../core/ui/confirm/confirm';
import { Agreement, Booking } from '../../core/models';
import { AgreementForm } from '../../shared/agreement-form/agreement-form';
import { AgreementView } from '../../shared/agreement-view/agreement-view';
import { Icon } from '../../core/ui/icon/icon';
import { niceWhen, rupees, statusTone } from '../../core/format';

@Component({
  selector: 'ec-agent-bookings', standalone: true, imports: [RouterLink, Icon, AgreementForm, AgreementView],
  templateUrl: './bookings.html', styleUrl: './bookings.scss'
})
export class AgentBookings implements OnInit {
  private api = inject(ApiService);
  private toast = inject(ToastService);
  private confirm = inject(ConfirmService);
  private meta = inject(MetaService);
  tone = statusTone; money = rupees; when = niceWhen;

  items = signal<Booking[] | null>(null);
  agreements = signal<Agreement[]>([]);
  preparing = signal<Booking | null>(null);
  viewing = signal<Agreement | null>(null);
  fixing = signal<Agreement | null>(null);
  /** The latest agreement that is still alive for a booking (cancelled ones are history). */
  agr(b: Booking) { return this.agreements().find(a => a.bookingId === b.id && a.status !== 'Cancelled') ?? null; }
  agrDone(b: Booking) { const a = this.agr(b); return !!a && (a.status === 'Approved' || a.status === 'Accepted'); }
  error = signal('');
  filter = signal('');
  busyId = signal(0);
  statuses = computed(() => this.meta.meta()?.bookingStatuses ?? ['Requested', 'Confirmed', 'Completed', 'Cancelled']);
  shown = computed(() => (this.items() ?? []).filter(b => !this.filter() || b.status === this.filter()));
  count(s: string) { return (this.items() ?? []).filter(b => b.status === s).length; }

  ngOnInit() { this.meta.load(); this.load(); }
  load() {
    this.error.set('');
    this.api.bookings({ _t: Date.now() }).subscribe({ next: r => this.items.set(r), error: e => this.error.set(e.message) });
    this.loadAgreements();
  }
  loadAgreements() { this.api.agreements({ _t: Date.now() }).subscribe({ next: r => this.agreements.set(r.items), error: () => {} }); }
  saved(a: Agreement) { this.preparing.set(null); this.fixing.set(null); this.loadAgreements(); this.viewing.set(a); }
  startFix(a: Agreement) {
    const b = this.items()?.find(x => x.id === a.bookingId) ?? null;
    this.viewing.set(null); if (b) { this.preparing.set(b); this.fixing.set(a); }
  }

  async setStatus(b: Booking, status: string) {
    const text: Record<string, [string, string]> = {
      Confirmed: ['Confirm this booking?', 'The property will be marked Booked and hidden from the public website.'],
      Completed: ['Mark as rented?', 'The tenant has moved in and the agreement is approved. The property becomes Rented — the record is kept for good.'],
      Cancelled: ['Cancel this booking?', 'If the property was reserved for it, it becomes available again.'],
    };
    const [t, body] = text[status];
    if (!await this.confirm.open(t, body, status === 'Cancelled' ? 'Cancel booking' : 'Yes, continue', status === 'Cancelled')) return;
    this.busyId.set(b.id);
    this.api.updateBooking(b.id, { status }).subscribe({
      next: r => { this.busyId.set(0); this.items.update(l => l?.map(x => x.id === r.id ? r : x) ?? null); this.toast.success(`Booking ${status.toLowerCase()}`); },
      error: e => { this.busyId.set(0); this.toast.error(e.message); }
    });
  }
  async remove(b: Booking) {
    if (!await this.confirm.open('Delete this booking?', `The cancelled booking for ${b.name} will be removed.`, 'Delete', true)) return;
    this.busyId.set(b.id);
    this.api.deleteBooking(b.id).subscribe({
      next: () => { this.busyId.set(0); this.items.update(l => l?.filter(x => x.id !== b.id) ?? null); this.toast.success('Booking deleted'); },
      error: e => { this.busyId.set(0); this.toast.error(e.message); }
    });
  }
}
