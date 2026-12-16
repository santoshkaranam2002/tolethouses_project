import { Component, computed, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../core/services/api.service';
import { AuthService } from '../../core/services/auth.service';
import { ToastService } from '../../core/services/toast.service';
import { Property } from '../../core/models';
import { Icon } from '../../core/ui/icon/icon';

interface Option { value: string; label: string; hint: string; }

const OPTIONS: Option[] = [
  { value: 'Available', label: 'Available', hint: 'Free to rent — shown on the public website.' },
  { value: 'On Hold', label: 'On hold', hint: 'A customer is thinking it over. Hidden from the website for now.' },
  { value: 'Booked', label: 'Booked', hint: 'Advance taken, move-in pending. Hidden from the website.' },
  { value: 'Rented', label: 'Rented', hint: 'Let out. Hidden from the website; the record is kept for good.' },
  { value: 'Unavailable', label: 'Unavailable', hint: 'Temporarily not available (repairs, owner away…). Hidden.' },
  { value: 'Withdrawn', label: 'Withdrawn', hint: 'The owner took it off the market. Hidden; the record is kept.' },
];

/** Change a property's availability (or renew an expired one) and record who did it. */
@Component({
  selector: 'ec-availability-dialog', standalone: true, imports: [FormsModule, Icon],
  templateUrl: './availability-dialog.html', styleUrl: './availability-dialog.scss'
})
export class AvailabilityDialog {
  property = input.required<Property>();
  close = output<void>();
  saved = output<Property>();
  private api = inject(ApiService);
  private auth = inject(AuthService);
  private toast = inject(ToastService);

  choice = signal('');
  note = '';
  saving = signal(false);
  error = signal('');

  options = computed(() => {
    const p = this.property();
    return OPTIONS.filter(o => o.value !== p.status);
  });
  /** An agent re-opening a rented / withdrawn home must wait for the admin to verify it. */
  needsApproval = computed(() => !this.auth.isAdmin() && this.choice() === 'Available' && ['Rented', 'Withdrawn'].includes(this.property().status));

  save() {
    if (!this.choice() || this.saving()) return;
    this.saving.set(true); this.error.set('');
    const p = this.property();
    const body = this.choice() === 'renew' ? { action: 'renew', note: this.note } : { status: this.choice(), note: this.note };
    this.api.setPropertyStatus(p.id, body).subscribe({
      next: r => {
        this.saving.set(false);
        this.toast.success(this.needsApproval() ? 'Reopen request sent to the admin' : this.choice() === 'renew' ? 'Listing renewed' : `Marked as ${r.status.toLowerCase()}`);
        this.saved.emit(r);
      },
      error: e => { this.saving.set(false); this.error.set(e.message); }
    });
  }
}
