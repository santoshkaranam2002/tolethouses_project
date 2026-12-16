import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { ApiService } from '../../core/services/api.service';
import { ToastService } from '../../core/services/toast.service';
import { ConfirmService } from '../../core/ui/confirm/confirm';
import { Enquiry, Property } from '../../core/models';
import { Icon } from '../../core/ui/icon/icon';
import { Img } from '../../core/ui/img/img';
import { rupees, statusTone } from '../../core/format';
import { PropertyForm } from '../../shared/property-form/property-form';
import { AvailabilityDialog } from '../../shared/availability-dialog/availability-dialog';
import { HistoryList } from '../../shared/history-list/history-list';

@Component({
  selector: 'ec-agent-property-detail', standalone: true,
  imports: [RouterLink, Icon, Img, PropertyForm, AvailabilityDialog, HistoryList],
  templateUrl: './property-detail.html', styleUrl: './property-detail.scss'
})
export class AgentPropertyDetail implements OnInit {
  private api = inject(ApiService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private toast = inject(ToastService);
  private confirm = inject(ConfirmService);
  money = rupees;
  tone = statusTone;

  p = signal<Property | null>(null);
  enquiries = signal<Enquiry[]>([]);
  error = signal('');
  photo = signal(0);
  editing = signal(false);
  availOpen = signal(false);
  shown = computed(() => { const p = this.p(); return !p ? '' : p.approvalStatus !== 'Approved' ? p.approvalStatus : (p.expired ? 'Expired' : p.status); });
  canDelete = computed(() => { const p = this.p(); return !!p && p.approvalStatus !== 'Approved' && p.status !== 'Rented' && p.status !== 'Booked'; });

  ngOnInit() { this.route.paramMap.subscribe(() => this.load()); }
  load() {
    const id = Number(this.route.snapshot.paramMap.get('id'));
    this.error.set('');
    this.api.staffProperty(id).subscribe({
      next: p => { this.p.set(p); this.photo.set(0); },
      error: e => this.error.set(e.status === 404 ? 'This property was not found, or it belongs to another agent.' : e.message)
    });
    this.api.enquiries({ propertyId: id }).subscribe({ next: r => this.enquiries.set(r), error: () => this.enquiries.set([]) });
  }
  onSaved() { this.editing.set(false); this.load(); }
  onAvail() { this.availOpen.set(false); this.load(); }

  async remove() {
    const p = this.p(); if (!p) return;
    if (!await this.confirm.open('Delete this property?', `“${p.title}” will be removed permanently.`, 'Delete', true)) return;
    this.api.deleteProperty(p.id).subscribe({
      next: () => { this.toast.success('Property deleted'); this.router.navigate(['/agent/properties']); },
      error: e => this.toast.error(e.message)
    });
  }
}
