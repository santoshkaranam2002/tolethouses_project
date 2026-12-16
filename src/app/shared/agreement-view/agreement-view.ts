import { Component, OnInit, computed, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../core/services/api.service';
import { ToastService } from '../../core/services/toast.service';
import { ConfirmService } from '../../core/ui/confirm/confirm';
import { Agreement } from '../../core/models';
import { Icon } from '../../core/ui/icon/icon';
import { niceWhen, rupees, statusTone, waLink } from '../../core/format';
import { HistoryList } from '../history-list/history-list';

/** One agreement, in a side drawer. Admin: approve / reject. Agent: fix, cancel, send to the customer. */
@Component({
  selector: 'ec-agreement-view', standalone: true, imports: [FormsModule, Icon, HistoryList],
  templateUrl: './agreement-view.html', styleUrl: './agreement-view.scss'
})
export class AgreementView implements OnInit {
  agreement = input.required<Agreement>();
  role = input.required<'admin' | 'agent'>();
  close = output<void>();
  changed = output<Agreement>();     // any update, so the list behind can refresh
  edit = output<Agreement>();        // agent wants to fix & resubmit
  private api = inject(ApiService);
  private toast = inject(ToastService);
  private confirm = inject(ConfirmService);
  money = rupees; when = niceWhen; tone = statusTone;

  a = signal<Agreement>(null as unknown as Agreement);
  busy = signal('');
  error = signal('');
  rejecting = signal(false);
  reason = '';
  link = signal('');       // shown once, right after it is generated
  copied = signal(false);
  emailed = signal(false);
  history = computed(() => this.a().history.map(h => ({ date: h.date, byId: 0, byName: h.byName, action: h.action, from: '', to: '', note: h.note })));
  waText = computed(() => `Hello ${this.a().customerName}, your rental agreement (${this.a().reference}) for ${this.a().propertyTitle} is ready. Open it here: ${this.link()}\nTo view it, enter the last 4 digits of your phone number when asked.`);
  wa = computed(() => this.link() ? waLink(this.a().customerPhone, this.waText()) : '');

  ngOnInit() { this.a.set(this.agreement()); }
  private set(r: Agreement) { this.a.set(r); this.changed.emit(r); }

  open(which: 'original' | 'final') {
    this.busy.set('file-' + which);
    this.api.agreementFile(this.a().id, which).subscribe({
      next: blob => { this.busy.set(''); window.open(URL.createObjectURL(new Blob([blob], { type: 'application/pdf' })), '_blank', 'noopener'); },
      error: e => { this.busy.set(''); this.toast.error(e.message); }
    });
  }
  save(which: 'original' | 'final') {
    this.busy.set('save-' + which);
    this.api.agreementFile(this.a().id, which).subscribe({
      next: blob => {
        this.busy.set('');
        const url = URL.createObjectURL(blob), el = document.createElement('a');
        el.href = url; el.download = `${this.a().reference}-${which === 'final' ? 'approved' : 'submitted'}.pdf`; el.click();
        setTimeout(() => URL.revokeObjectURL(url), 4000);
      },
      error: e => { this.busy.set(''); this.toast.error(e.message); }
    });
  }

  decide(decision: 'approve' | 'reject') {
    if (this.busy()) return;
    this.busy.set(decision); this.error.set('');
    this.api.reviewAgreement(this.a().id, decision, this.reason.trim()).subscribe({
      next: r => { this.busy.set(''); this.rejecting.set(false); this.reason = ''; this.set(r); this.toast.success(decision === 'approve' ? 'Approved — the agent can now send it to the customer' : 'Sent back to the agent with your reason'); },
      error: e => { this.busy.set(''); this.error.set(e.message); }
    });
  }

  async cancel() {
    if (!await this.confirm.open('Cancel this agreement?', 'The customer’s link stops working. You can prepare a new agreement for the booking afterwards.', 'Cancel agreement', true)) return;
    this.busy.set('cancel');
    this.api.cancelAgreement(this.a().id).subscribe({
      next: r => { this.busy.set(''); this.set(r); this.toast.success('Agreement cancelled'); },
      error: e => { this.busy.set(''); this.toast.error(e.message); }
    });
  }

  async share(email = false) {
    if (this.busy()) return;
    if (this.a().linkActive && !this.link()) {
      if (!await this.confirm.open('Create a new link?', 'The earlier link stops working as soon as a new one is created.', 'Create new link')) return;
    }
    this.busy.set('share');
    this.api.shareAgreement(this.a().id, email).subscribe({
      next: r => {
        this.busy.set('');
        this.link.set(`${location.origin}/agreement/${r.token}`);
        this.emailed.set(r.emailSent);
        this.set(r.agreement);
        this.toast.success(r.emailSent ? 'Link created and e-mailed to the customer' : 'Link created — send it to the customer');
      },
      error: e => { this.busy.set(''); this.toast.error(e.message); }
    });
  }
  async copy() {
    try { await navigator.clipboard.writeText(this.link()); this.copied.set(true); setTimeout(() => this.copied.set(false), 2500); }
    catch { this.toast.error('Could not copy — select the link and copy it manually.'); }
  }
  size(n: number) { return n > 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB'; }
}
