import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../core/services/api.service';
import { MetaService } from '../../core/services/meta.service';
import { ToastService } from '../../core/services/toast.service';
import { ConfirmService } from '../../core/ui/confirm/confirm';
import { Visit } from '../../core/models';
import { Icon } from '../../core/ui/icon/icon';
import { niceWhen, statusTone } from '../../core/format';

@Component({
  selector: 'ec-agent-visits', standalone: true, imports: [FormsModule, RouterLink, Icon],
  templateUrl: './visits.html', styleUrl: './visits.scss'
})
export class AgentVisits implements OnInit {
  private api = inject(ApiService);
  private toast = inject(ToastService);
  private confirm = inject(ConfirmService);
  private meta = inject(MetaService);
  tone = statusTone; when = niceWhen;

  items = signal<Visit[] | null>(null);
  error = signal('');
  filter = signal('Scheduled');
  busyId = signal(0);
  reschedId = signal(0); reschedAt = '';
  statuses = computed(() => this.meta.meta()?.visitStatuses ?? ['Scheduled', 'Completed', 'Cancelled', 'No Show']);
  shown = computed(() => {
    const rows = (this.items() ?? []).filter(v => !this.filter() || v.status === this.filter());
    return [...rows].sort((a, b) => this.filter() === 'Scheduled' ? a.scheduledFor.localeCompare(b.scheduledFor) : b.scheduledFor.localeCompare(a.scheduledFor));
  });
  count(s: string) { return (this.items() ?? []).filter(v => v.status === s).length; }

  ngOnInit() { this.meta.load(); this.load(); }
  load() { this.error.set(''); this.api.visits({ _t: Date.now() }).subscribe({ next: r => this.items.set(r), error: e => this.error.set(e.message) }); }

  private change(v: Visit, body: Record<string, unknown>, msg: string, after?: () => void) {
    this.busyId.set(v.id);
    this.api.updateVisit(v.id, body).subscribe({
      next: r => { this.busyId.set(0); this.items.update(l => l?.map(x => x.id === r.id ? r : x) ?? null); this.toast.success(msg); after?.(); },
      error: e => { this.busyId.set(0); this.toast.error(e.message); this.items.update(l => l ? [...l] : l); }
    });
  }
  setStatus(v: Visit, status: string) { if (status !== v.status) this.change(v, { status }, `Visit marked ${status.toLowerCase()}`); }
  startResched(v: Visit) { this.reschedId.set(v.id); this.reschedAt = v.scheduledFor.replace(' ', 'T'); }
  saveResched(v: Visit) { this.change(v, { scheduledFor: this.reschedAt }, 'Visit moved', () => this.reschedId.set(0)); }

  async remove(v: Visit) {
    if (!await this.confirm.open('Delete this visit?', `The visit with ${v.name} will be removed.`, 'Delete', true)) return;
    this.busyId.set(v.id);
    this.api.deleteVisit(v.id).subscribe({
      next: () => { this.busyId.set(0); this.items.update(l => l?.filter(x => x.id !== v.id) ?? null); this.toast.success('Visit deleted'); },
      error: e => { this.busyId.set(0); this.toast.error(e.message); }
    });
  }
}
