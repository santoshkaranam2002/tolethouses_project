import { Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { ApiService, ApiError } from '../../core/services/api.service';
import { PublicAgreement } from '../../core/models';
import { Icon } from '../../core/ui/icon/icon';
import { Logo } from '../../shared/logo/logo';
import { niceWhen, rupees } from '../../core/format';

/** What the customer opens from the private link: enter the last 4 phone digits, then view, download and accept. */
@Component({
  selector: 'ec-agreement-page', standalone: true, imports: [FormsModule, RouterLink, Icon, Logo],
  templateUrl: './agreement.html', styleUrl: './agreement.scss'
})
export class AgreementPage {
  private api = inject(ApiService);
  private token = inject(ActivatedRoute).snapshot.paramMap.get('token') ?? '';
  money = rupees; when = niceWhen;

  code = '';
  name = '';
  data = signal<PublicAgreement | null>(null);
  busy = signal('');
  error = signal('');
  dead = signal('');          // link is expired / cancelled / locked — nothing more can be done here
  confirming = signal(false);
  accepted = computed(() => this.data()?.status === 'Accepted');

  private fail(e: ApiError) {
    this.busy.set('');
    if (e.status === 404 || e.status === 410 || e.status === 423 || e.status === 429) { if (e.status !== 429) this.dead.set(e.message); }
    this.error.set(e.message);
  }

  unlock() {
    const c = this.code.replace(/\D/g, '');
    if (c.length !== 4 || this.busy()) { this.error.set('Enter exactly 4 digits.'); return; }
    this.code = c; this.busy.set('unlock'); this.error.set('');
    this.api.publicAgreement(this.token, c).subscribe({ next: r => { this.busy.set(''); this.data.set(r); }, error: e => this.fail(e) });
  }

  private pdf(then: (b: Blob) => void, key: string) {
    this.busy.set(key); this.error.set('');
    this.api.publicAgreementFile(this.token, this.code).subscribe({ next: b => { this.busy.set(''); then(b); }, error: e => this.fail(e) });
  }
  view() {
    const w = window.open('', '_blank');                      // open first so the pop-up isn't blocked
    this.pdf(b => { const u = URL.createObjectURL(new Blob([b], { type: 'application/pdf' })); if (w) w.location.href = u; else location.href = u; }, 'view');
  }
  download() {
    this.pdf(b => {
      const u = URL.createObjectURL(b), a = document.createElement('a');
      a.href = u; a.download = `${this.data()!.reference}-rental-agreement.pdf`; a.click(); setTimeout(() => URL.revokeObjectURL(u), 4000);
    }, 'download');
  }

  accept() {
    const n = this.name.trim();
    if (n.length < 3) { this.error.set('Type your full name to accept.'); return; }
    this.busy.set('accept'); this.error.set('');
    this.api.acceptAgreement(this.token, this.code, n).subscribe({
      next: () => { this.busy.set(''); this.confirming.set(false); this.api.publicAgreement(this.token, this.code).subscribe({ next: r => this.data.set(r) }); },
      error: e => this.fail(e)
    });
  }
}
