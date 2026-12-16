import { Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { Subject, debounceTime, distinctUntilChanged } from 'rxjs';
import { ApiService } from '../../core/services/api.service';
import { MetaService } from '../../core/services/meta.service';
import { ToastService } from '../../core/services/toast.service';
import { ConfirmService } from '../../core/ui/confirm/confirm';
import { AppUser, Paged, Property } from '../../core/models';
import { Icon } from '../../core/ui/icon/icon';
import { Img } from '../../core/ui/img/img';
import { rupees, statusTone } from '../../core/format';
import { PropertyForm } from '../../shared/property-form/property-form';
import { AvailabilityDialog } from '../../shared/availability-dialog/availability-dialog';
import { PropertyReview } from '../property-review/property-review';

@Component({
  selector: 'ec-admin-properties', standalone: true,
  imports: [FormsModule, RouterLink, Icon, Img, PropertyForm, AvailabilityDialog, PropertyReview],
  templateUrl: './properties.html', styleUrl: './properties.scss'
})
export class AdminProperties implements OnInit {
  private api = inject(ApiService);
  private toast = inject(ToastService);
  private confirm = inject(ConfirmService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private destroyRef = inject(DestroyRef);
  meta = inject(MetaService);
  money = rupees;
  tone = statusTone;

  tabs = [
    { key: '', label: 'All' }, { key: 'pending', label: 'Pending approval' }, { key: 'live', label: 'Live' },
    { key: 'rejected', label: 'Rejected' }, { key: 'booked', label: 'Booked' }, { key: 'rented', label: 'Rented' },
    { key: 'hold', label: 'On hold' }, { key: 'unavailable', label: 'Unavailable' }, { key: 'withdrawn', label: 'Withdrawn' }, { key: 'expired', label: 'Expired' },
  ];
  data = signal<Paged<Property> | null>(null);
  counts = signal<Record<string, number>>({});
  agents = signal<AppUser[]>([]);
  error = signal('');
  q = signal(''); cat = signal(''); status = signal(''); view = signal(''); agent = signal('');
  q$ = new Subject<string>();
  form = signal<Property | null | undefined>(undefined);   // undefined = closed, null = add, Property = edit
  reviewing = signal<Property | null>(null);
  availFor = signal<Property | null>(null);
  busyId = signal(0);
  private page = 1;
  private req = 0;
  pages = computed(() => Array.from({ length: this.data()?.pages ?? 0 }, (_, i) => i + 1));

  constructor() {
    this.q$.pipe(debounceTime(350), distinctUntilChanged(), takeUntilDestroyed(this.destroyRef)).subscribe(() => this.reload(1));
  }
  ngOnInit() {
    this.meta.load();
    this.api.users('agent').subscribe({ next: r => this.agents.set(r), error: () => this.agents.set([]) });
    const qp = this.route.snapshot.queryParamMap;
    if (qp.get('agent')) this.agent.set(qp.get('agent')!);
    if (qp.get('view')) this.view.set(qp.get('view')!);
    this.reload(1);
    if (qp.get('add')) { this.form.set(null); this.router.navigate([], { queryParams: { add: null }, queryParamsHandling: 'merge', replaceUrl: true }); }
  }

  reload(page = this.page) {
    this.page = page; this.error.set('');
    const id = ++this.req;   // ignore out-of-order responses
    this.api.staffProperties({ all: 1, _t: Date.now(), q: this.q().trim(), category: this.cat(), status: this.status(), view: this.view(), agentId: this.agent(), page: String(page) }, 10).subscribe({
      next: r => { if (id === this.req) { this.data.set(r); this.counts.set(r.counts); } },
      error: e => { if (id === this.req) this.error.set(e.message); }
    });
  }
  n(key: string) { return this.counts()[key || 'all'] ?? 0; }
  pick(key: string) { this.view.set(key); this.reload(1); }
  openForm(p: Property | null) { this.form.set(p); }
  /** After a save, fetch the fresh list from the API so the change shows straight away. */
  onSaved() { this.form.set(undefined); this.reload(); this.meta.load(true); }
  onDone() { this.reviewing.set(null); this.availFor.set(null); this.reload(); this.meta.load(true); }

  /** What the status chip shows: the review state until approved, then the availability. */
  shown(p: Property) { return p.approvalStatus !== 'Approved' ? p.approvalStatus : (p.expired ? 'Expired' : p.status); }

  toggleFeatured(p: Property) {
    this.busyId.set(p.id);
    this.api.updateProperty(p.id, { featured: !p.featured }).subscribe({
      next: r => { this.busyId.set(0); this.data.update(d => d && ({ ...d, items: d.items.map(x => x.id === r.id ? r : x) })); this.toast.success(p.featured ? 'Removed from featured' : 'Now featured on the homepage'); this.meta.load(true); },
      error: e => { this.busyId.set(0); this.toast.error(e.message); }
    });
  }

  async remove(p: Property) {
    if (!await this.confirm.open('Delete this property?', `“${p.title}” will be removed permanently, along with its listing page. (Rented and booked properties are kept for the record.)`, 'Delete', true)) return;
    this.busyId.set(p.id);
    this.api.deleteProperty(p.id).subscribe({
      next: () => {
        this.busyId.set(0); this.toast.success('Property deleted');
        const last = (this.data()?.items.length ?? 0) <= 1 && this.page > 1;
        this.reload(last ? this.page - 1 : this.page); this.meta.load(true);
      },
      error: e => { this.busyId.set(0); this.toast.error(e.message); }
    });
  }
}
