import { Component, computed, inject, input, output, signal, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../core/services/api.service';
import { ToastService } from '../../core/services/toast.service';
import { AppUser } from '../../core/models';
import { Icon } from '../../core/ui/icon/icon';
import { waLink } from '../../core/format';

/** Admin creates an agent (or edits / resets the password). After saving, the login details are shown to hand over. */
@Component({
  selector: 'ec-agent-form', standalone: true, imports: [FormsModule, Icon],
  templateUrl: './agent-form.html', styleUrl: './agent-form.scss'
})
export class AgentForm implements OnInit {
  agent = input<{ id: number; name: string; email: string; phone: string } | null>(null);
  close = output<void>();
  saved = output<AppUser>();
  private api = inject(ApiService);
  private toast = inject(ToastService);

  edit = computed(() => !!this.agent());
  f = { name: '', email: '', phone: '', password: '' };
  show = signal(true);
  saving = signal(false);
  error = signal('');
  /** Set after a successful save that included a password — the details to give to the agent. */
  creds = signal<{ name: string; email: string; password: string; phone: string } | null>(null);
  copied = signal(false);

  loginUrl = location.origin + '/login';
  text = computed(() => {
    const c = this.creds();
    return c ? `EstateCraft — Agent login\nWebsite: ${this.loginUrl}\nLogin as: Agent\nEmail: ${c.email}\nPassword: ${c.password}` : '';
  });
  wa = computed(() => this.creds()?.phone ? waLink(this.creds()!.phone, this.text()) : '');

  ngOnInit() {
    const a = this.agent();
    if (a) this.f = { name: a.name, email: a.email, phone: a.phone, password: '' };
  }

  generate() {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
    const buf = new Uint32Array(10); crypto.getRandomValues(buf);
    this.f.password = Array.from(buf, n => chars[n % chars.length]).join('');
    this.show.set(true);
  }

  save() {
    if (this.saving()) return;
    this.saving.set(true); this.error.set('');
    const a = this.agent();
    const body: Record<string, unknown> = { name: this.f.name.trim(), email: this.f.email.trim().toLowerCase(), phone: this.f.phone.trim() };
    if (this.f.password) body['password'] = this.f.password;
    const req = a ? this.api.updateUser(a.id, body) : this.api.addAgent({ name: body['name'] as string, email: body['email'] as string, phone: body['phone'] as string, password: this.f.password });
    req.subscribe({
      next: u => {
        this.saving.set(false);
        this.toast.success(a ? 'Agent updated' : 'Agent account created');
        if (this.f.password) { this.creds.set({ name: u.name, email: u.email, password: this.f.password, phone: u.phone }); this.saved.emit(u); }
        else { this.saved.emit(u); this.close.emit(); }
      },
      error: e => { this.saving.set(false); this.error.set(e.message); }
    });
  }

  async copy() {
    try { await navigator.clipboard.writeText(this.text()); this.copied.set(true); setTimeout(() => this.copied.set(false), 2500); }
    catch { this.toast.error('Could not copy — select the text and copy it manually.'); }
  }
}
