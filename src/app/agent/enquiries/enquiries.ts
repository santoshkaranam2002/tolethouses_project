import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../core/services/api.service';
import { MetaService } from '../../core/services/meta.service';
import { ToastService } from '../../core/services/toast.service';
import { ConfirmService } from '../../core/ui/confirm/confirm';
import { Enquiry } from '../../core/models';
import { Icon } from '../../core/ui/icon/icon';
import { niceWhen, rupees, statusTone } from '../../core/format';

@Component({
  selector: 'ec-agent-enquiries', standalone: true, imports: [FormsModule, RouterLink, Icon],
  templateUrl: './enquiries.html', styleUrl: './enquiries.scss'
})
export class AgentEnquiries implements OnInit {
  private api = inject(ApiService);
  private toast = inject(ToastService);
  private confirm = inject(ConfirmService);
  private meta = inject(MetaService);
  tone = statusTone; money = rupees; when = niceWhen;

  items = signal<Enquiry[] | null>(null);
  error = signal('');
  filter = signal('');
  q = signal('');
  busyId = signal(0);
  statuses = computed(() => this.meta.meta()?.enquiryStatuses ?? ['New', 'Contacted', 'Visit Scheduled', 'Negotiating', 'Booked', 'Rented', 'Closed']);
  shown = computed(() => {
    const q = this.q().trim().toLowerCase();
    return (this.items() ?? []).filter(e => (!this.filter() || e.status === this.filter())
      && (!q || e.name.toLowerCase().includes(q) || e.phone.includes(q) || e.propertyTitle.toLowerCase().includes(q)));
  });
  count(s: string) { return (this.items() ?? []).filter(e => e.status === s).length; }

  ngOnInit() { this.meta.load(); this.load(); }
  load() { this.error.set(''); this.api.enquiries({ _t: Date.now() }).subscribe({ next: r => this.items.set(r), error: e => this.error.set(e.message) }); }

  setStatus(e: Enquiry, status: string) {
    if (status === e.status) return;
    this.busyId.set(e.id);
    this.api.updateEnquiry(e.id, { status }).subscribe({
      next: r => { this.busyId.set(0); this.items.update(l => l?.map(x => x.id === r.id ? r : x) ?? null); this.toast.success(`Marked as ${status}`); },
      error: er => { this.busyId.set(0); this.toast.error(er.message); this.items.update(l => l ? [...l] : l); }
    });
  }
  async remove(e: Enquiry) {
    if (!await this.confirm.open('Delete this enquiry?', `The enquiry from ${e.name} will be removed permanently.`, 'Delete', true)) return;
    this.busyId.set(e.id);
    this.api.deleteEnquiry(e.id).subscribe({
      next: () => { this.busyId.set(0); this.items.update(l => l?.filter(x => x.id !== e.id) ?? null); this.toast.success('Enquiry deleted'); },
      error: er => { this.busyId.set(0); this.toast.error(er.message); }
    });
  }
}
