import { Component, computed, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ApiService } from '../../core/services/api.service';
import { ToastService } from '../../core/services/toast.service';
import { Property } from '../../core/models';
import { Icon } from '../../core/ui/icon/icon';
import { Img } from '../../core/ui/img/img';
import { rupees, statusTone } from '../../core/format';
import { HistoryList } from '../../shared/history-list/history-list';

/** The admin opens a property here to review every detail, then approves or rejects it (with a reason). */
@Component({
  selector: 'ec-property-review', standalone: true, imports: [FormsModule, RouterLink, Icon, Img, HistoryList],
  templateUrl: './property-review.html', styleUrl: './property-review.scss'
})
export class PropertyReview {
  property = input.required<Property>();
  close = output<void>();
  done = output<Property>();
  private api = inject(ApiService);
  private toast = inject(ToastService);
  money = rupees; tone = statusTone;

  photo = signal(0);
  rejecting = signal(false);
  reason = '';
  busy = signal('');
  error = signal('');
  reopen = computed(() => (this.property().history[0]?.action ?? '').startsWith('Reopen requested'));

  decide(decision: 'approve' | 'reject') {
    if (this.busy()) return;
    this.busy.set(decision); this.error.set('');
    this.api.reviewProperty(this.property().id, decision, this.reason.trim()).subscribe({
      next: r => { this.busy.set(''); this.toast.success(decision === 'approve' ? 'Approved — it is now visible to customers' : 'Rejected — the agent can see your reason'); this.done.emit(r); },
      error: e => { this.busy.set(''); this.error.set(e.message); }
    });
  }
}
