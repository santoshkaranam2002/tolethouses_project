import { Component, OnInit, inject, signal } from '@angular/core';
import { ApiService } from '../../core/services/api.service';
import { Property } from '../../core/models';
import { Icon } from '../../core/ui/icon/icon';
import { Img } from '../../core/ui/img/img';
import { rupees } from '../../core/format';
import { PropertyReview } from '../property-review/property-review';

/** Every property waiting for the admin: new submissions, resubmissions and reopen requests. */
@Component({
  selector: 'ec-admin-approvals', standalone: true, imports: [Icon, Img, PropertyReview],
  templateUrl: './approvals.html', styleUrl: './approvals.scss'
})
export class AdminApprovals implements OnInit {
  private api = inject(ApiService);
  money = rupees;
  items = signal<Property[] | null>(null);
  error = signal('');
  review = signal<Property | null>(null);

  ngOnInit() { this.load(); }
  load() {
    this.error.set('');
    this.api.staffProperties({ all: 1, view: 'pending', _t: Date.now(), page: '1' }, 60).subscribe({ next: r => this.items.set(r.items), error: e => this.error.set(e.message) });
  }
  kind(p: Property): string {
    const a = p.history[0]?.action ?? '';
    return a.startsWith('Reopen requested') ? 'Reopen request' : /resubmitted|sent back/i.test(a) ? 'Edited — review again' : 'New listing';
  }
  submitted(p: Property): string { return (p.history[0]?.date ?? p.createdDate ?? '').slice(0, 16); }
  onDone() { this.review.set(null); this.load(); }
}
