import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { forkJoin } from 'rxjs';
import { ApiService } from '../../core/services/api.service';
import { MetaService } from '../../core/services/meta.service';
import { ToastService } from '../../core/services/toast.service';
import { ConfirmService } from '../../core/ui/confirm/confirm';
import { Agreement, Booking, Enquiry, Visit } from '../../core/models';
import { AgreementForm } from '../../shared/agreement-form/agreement-form';
import { AgreementView } from '../../shared/agreement-view/agreement-view';
import { Icon } from '../../core/ui/icon/icon';
import { Img } from '../../core/ui/img/img';
import { niceWhen, rupees, statusTone, waLink } from '../../core/format';

const PIPELINE = ['New', 'Contacted', 'Visit Scheduled', 'Negotiating', 'Booked', 'Rented'];

@Component({
  selector: 'ec-agent-enquiry-detail', standalone: true, imports: [FormsModule, RouterLink, Icon, Img, AgreementForm, AgreementView],
  templateUrl: './enquiry-detail.html', styleUrl: './enquiry-detail.scss'
})
export class AgentEnquiryDetail implements OnInit {
  private api = inject(ApiService);
  private route = inject(ActivatedRoute);
  private toast = inject(ToastService);
  private confirm = inject(ConfirmService);
  private meta = inject(MetaService);
  money = rupees; tone = statusTone; when = niceWhen;
  pipeline = PIPELINE;

  e = signal<Enquiry | null>(null);
  visits = signal<Visit[]>([]);
  agreements = signal<Agreement[]>([]);
  preparing = signal<Booking | null>(null);
  viewing = signal<Agreement | null>(null);
  fixing = signal<Agreement | null>(null);
  /** The enquiry's live agreement (cancelled ones are history). */
  enqAgr = computed(() => this.agreements().find(a => a.status !== 'Cancelled') ?? null);
  activeBooking = computed(() => this.bookings().find(b => b.status === 'Confirmed') ?? null);
  /** Start an agreement straight from the enquiry — the booking is created for the agent. */
  startAgreement() {
    const e = this.e(); if (!e) return;
    this.fixing.set(null);
    this.preparing.set({ id: 0, enquiryId: e.id, name: e.name, phone: e.phone, propertyTitle: e.propertyTitle, rent: e.agreedRent ?? e.offeredRent ?? e.propertyPrice, advance: null, moveInDate: '' } as unknown as Booking);
  }
  agr(b: Booking) { return this.agreements().find(a => a.bookingId === b.id && a.status !== 'Cancelled') ?? null; }
  agrDone(b: Booking) { const a = this.agr(b); return !!a && (a.status === 'Approved' || a.status === 'Accepted'); }
  loadAgreements() { this.api.agreements({ _t: Date.now() }).subscribe({ next: r => this.agreements.set(r.items.filter(a => a.enquiryId === this.e()?.id)), error: () => {} }); }
  saved(a: Agreement) { this.preparing.set(null); this.fixing.set(null); this.load(); this.viewing.set(a); }
  startFix(a: Agreement) { const b = this.bookings().find(x => x.id === a.bookingId); this.viewing.set(null); if (b) { this.fixing.set(a); this.preparing.set(b); } }
  markRented(b: Booking) { if (this.agrDone(b)) this.setBooking(b, 'Completed'); else if (this.agr(b)) this.viewing.set(this.agr(b)); else this.preparing.set(b); }
  bookings = signal<Booking[]>([]);
  error = signal('');
  busy = signal('');

  visitAt = ''; visitNote = '';
  offered: number | null = null; agreed: number | null = null;
  note = '';
  bk: { rent: number | null; advance: number | null; moveIn: string; note: string } = { rent: null, advance: null, moveIn: '', note: '' };
  showBooking = signal(false);
  reschedId = signal(0); reschedAt = '';

  step = computed(() => PIPELINE.indexOf(this.e()?.status ?? 'New'));
  waText = computed(() => `Hi ${this.e()?.name ?? ''}, this is regarding your enquiry for “${this.e()?.propertyTitle ?? ''}” on EstateCraft.`);
  wa = (phone: string) => waLink(phone, this.waText());
  visitStatuses = computed(() => this.meta.meta()?.visitStatuses ?? ['Scheduled', 'Completed', 'Cancelled', 'No Show']);
  openBooking = computed(() => this.bookings().find(b => b.status === 'Requested' || b.status === 'Confirmed'));

  ngOnInit() { this.meta.load(); this.route.paramMap.subscribe(() => this.load()); }

  load() {
    const id = Number(this.route.snapshot.paramMap.get('id'));
    this.error.set('');
    forkJoin({ e: this.api.enquiry(id), v: this.api.visits({ enquiryId: id }), b: this.api.bookings({ enquiryId: id }) }).subscribe({
      next: ({ e, v, b }) => {
        this.e.set(e); this.visits.set(v); this.bookings.set(b); this.loadAgreements();
        this.offered = e.offeredRent; this.agreed = e.agreedRent;
        if (!this.bk.rent) this.bk.rent = e.agreedRent ?? e.offeredRent ?? e.propertyPrice;
      },
      error: er => this.error.set(er.status === 404 ? 'This enquiry was not found, or it belongs to another agent.' : er.message)
    });
  }

  private run(key: string, req: import('rxjs').Observable<unknown>, msg: string, after?: () => void) {
    this.busy.set(key);
    req.subscribe({ next: () => { this.busy.set(''); this.toast.success(msg); after?.(); this.load(); }, error: er => { this.busy.set(''); this.toast.error(er.message); } });
  }

  async setStatus(status: string) {
    const e = this.e(); if (!e || status === e.status) return;
    if ((status === 'Rented' || status === 'Closed') && !await this.confirm.open(
      status === 'Rented' ? 'Mark as rented?' : 'Close this enquiry?',
      status === 'Rented' ? 'The property will be marked Rented and removed from the public website. You can ask the admin to reopen it later.' : 'Use this when the customer is no longer interested.',
      'Yes, continue', status === 'Closed')) return;
    this.run('status', this.api.updateEnquiry(e.id, { status }), `Marked as ${status}`);
  }
  saveRent() {
    const e = this.e(); if (!e) return;
    this.run('rent', this.api.updateEnquiry(e.id, { offeredRent: this.offered ?? '', agreedRent: this.agreed ?? '', note: 'Rent negotiation updated' }), 'Rent saved');
  }
  addNote() {
    const e = this.e(); if (!e || !this.note.trim()) return;
    this.run('note', this.api.updateEnquiry(e.id, { note: this.note.trim() }), 'Follow-up saved', () => this.note = '');
  }

  scheduleVisit() {
    const e = this.e(); if (!e) return;
    this.run('visit', this.api.addVisit({ enquiryId: e.id, scheduledFor: this.visitAt, note: this.visitNote }), 'Visit scheduled', () => { this.visitAt = ''; this.visitNote = ''; });
  }
  setVisit(v: Visit, status: string) { this.run('v' + v.id, this.api.updateVisit(v.id, { status }), `Visit marked ${status.toLowerCase()}`); }
  startResched(v: Visit) { this.reschedId.set(v.id); this.reschedAt = v.scheduledFor.replace(' ', 'T'); }
  saveResched(v: Visit) { this.run('v' + v.id, this.api.updateVisit(v.id, { scheduledFor: this.reschedAt }), 'Visit moved', () => this.reschedId.set(0)); }

  createBooking() {
    const e = this.e(); if (!e) return;
    this.run('book', this.api.addBooking({ enquiryId: e.id, rent: this.bk.rent ?? '', advance: this.bk.advance ?? '', moveInDate: this.bk.moveIn, note: this.bk.note }),
      'Booking request created', () => { this.showBooking.set(false); this.bk = { rent: null, advance: null, moveIn: '', note: '' }; });
  }
  async setBooking(b: Booking, status: string) {
    const text: Record<string, [string, string]> = {
      Confirmed: ['Confirm this booking?', 'The property will be marked Booked and hidden from the public website.'],
      Completed: ['Mark as rented?', 'The tenant has moved in. The property becomes Rented (the record is kept) and the enquiry is closed as rented.'],
      Cancelled: ['Cancel this booking?', 'If the property was reserved for it, it becomes available again.'],
    };
    const [t, body] = text[status];
    if (!await this.confirm.open(t, body, status === 'Cancelled' ? 'Cancel booking' : 'Yes, continue', status === 'Cancelled')) return;
    this.run('b' + b.id, this.api.updateBooking(b.id, { status }), `Booking ${status.toLowerCase()}`);
  }
}
