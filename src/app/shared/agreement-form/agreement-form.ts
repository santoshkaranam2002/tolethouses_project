import { Component, OnInit, computed, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../core/services/api.service';
import { ToastService } from '../../core/services/toast.service';
import { Agreement, Booking } from '../../core/models';
import { Icon } from '../../core/ui/icon/icon';

const MAX_MB = 10;

/** The agent records the agreed terms and uploads the signed rental agreement (PDF) for the admin to approve. */
@Component({
  selector: 'ec-agreement-form', standalone: true, imports: [FormsModule, Icon],
  templateUrl: './agreement-form.html', styleUrl: './agreement-form.scss'
})
export class AgreementForm implements OnInit {
  booking = input.required<Booking>();
  agreement = input<Agreement | null>(null);       // set when fixing a rejected agreement
  close = output<void>();
  saved = output<Agreement>();
  private api = inject(ApiService);
  private toast = inject(ToastService);

  resubmit = computed(() => !!this.agreement());
  saving = signal(false);
  error = signal('');
  file = signal<File | null>(null);
  dragging = signal(false);
  mb = MAX_MB;
  f = { rent: 0, advance: 0, durationMonths: 11, startDate: '', maintenance: 0, noticeDays: 30, customerEmail: '', termsNote: '' };

  ngOnInit() {
    const a = this.agreement(), b = this.booking();
    if (a) this.f = { rent: a.rent, advance: a.advance, durationMonths: a.durationMonths, startDate: a.startDate, maintenance: a.maintenance, noticeDays: a.noticeDays, customerEmail: a.customerEmail, termsNote: a.termsNote };
    else this.f = { ...this.f, rent: b.rent, advance: b.advance ?? 0, startDate: /^\d{4}-\d{2}-\d{2}$/.test(b.moveInDate) ? b.moveInDate : new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10) };
  }

  photos = signal<{ file: File; url: string }[]>([]);
  hasFile = computed(() => !!this.file() || this.photos().length > 0);
  maxPhotos = 20;

  /** One PDF, or phone photos — never both. */
  pickPdf(files: FileList | null) {
    const f = files?.[0];
    if (!f) return;
    this.error.set('');
    if (f.type !== 'application/pdf' && !f.name.toLowerCase().endsWith('.pdf')) { this.error.set('Only PDF files are accepted here. For photos use “Take photo” or “Choose photos”.'); return; }
    if (f.size > MAX_MB * 1024 * 1024) { this.error.set(`The file must be smaller than ${MAX_MB} MB.`); return; }
    this.clearPhotos(); this.file.set(f);
  }
  async pickPhotos(files: FileList | null, input?: HTMLInputElement) {
    const list = Array.from(files ?? []);
    if (input) input.value = '';                     // lets the same photo be chosen again
    if (!list.length) return;
    this.error.set('');
    if (this.photos().length + list.length > this.maxPhotos) { this.error.set(`You can add up to ${this.maxPhotos} photos.`); return; }
    this.compressing.set(true);
    try {
      const added: { file: File; url: string }[] = [];
      for (const f of list) {
        if (!f.type.startsWith('image/')) { this.error.set('Photos must be JPG or PNG images.'); continue; }
        const small = await this.shrink(f);
        added.push({ file: small, url: URL.createObjectURL(small) });
      }
      if (added.length) { this.file.set(null); this.photos.update(p => [...p, ...added]); }
    } catch { this.error.set('That photo could not be read. Please take it again.'); }
    this.compressing.set(false);
  }
  compressing = signal(false);
  /** Phone photos are 5–10 MB: resize to a readable 2000px JPEG so the upload is quick and under the limit. */
  private async shrink(f: File): Promise<File> {
    const bmp = await createImageBitmap(f);          // applies the phone's rotation automatically
    const scale = Math.min(1, 2000 / Math.max(bmp.width, bmp.height));
    const c = document.createElement('canvas');
    c.width = Math.round(bmp.width * scale); c.height = Math.round(bmp.height * scale);
    const g = c.getContext('2d')!; g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(bmp, 0, 0, c.width, c.height);
    bmp.close();
    const blob: Blob = await new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no(), 'image/jpeg', 0.85));
    return new File([blob], (f.name.replace(/\.[^.]+$/, '') || 'photo') + '.jpg', { type: 'image/jpeg' });
  }
  removePhoto(i: number) { const p = this.photos()[i]; URL.revokeObjectURL(p.url); this.photos.update(l => l.filter((_, k) => k !== i)); }
  private clearPhotos() { this.photos().forEach(p => URL.revokeObjectURL(p.url)); this.photos.set([]); }
  drop(e: DragEvent) {
    e.preventDefault(); this.dragging.set(false);
    const fl = e.dataTransfer?.files; if (!fl?.length) return;
    fl[0].type.startsWith('image/') ? this.pickPhotos(fl) : this.pickPdf(fl);
  }
  size(f: File) { return f.size > 1048576 ? (f.size / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(f.size / 1024)) + ' KB'; }

  save() {
    if (this.saving() || this.compressing()) return;
    const fd = new FormData();
    if (!this.resubmit()) fd.append(this.booking().id ? 'bookingId' : 'enquiryId', String(this.booking().id || this.booking().enquiryId));
    for (const [k, v] of Object.entries(this.f)) fd.append(k, v === null || v === undefined ? '' : String(v));
    if (this.file()) fd.append('file', this.file()!, this.file()!.name);
    for (const p of this.photos()) fd.append('images', p.file, p.file.name);
    this.saving.set(true); this.error.set('');
    const a = this.agreement();
    (a ? this.api.resubmitAgreement(a.id, fd) : this.api.createAgreement(fd)).subscribe({
      next: r => { this.saving.set(false); this.toast.success(a ? 'Resubmitted — waiting for the admin' : 'Sent to the admin for approval'); this.saved.emit(r); },
      error: e => { this.saving.set(false); this.error.set(e.message); }
    });
  }
}
