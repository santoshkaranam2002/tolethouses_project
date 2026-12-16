import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../core/services/api.service';
import { ToastService } from '../../core/services/toast.service';
import { ConfirmService } from '../../core/ui/confirm/confirm';
import { AgentPerformance } from '../../core/models';
import { Icon } from '../../core/ui/icon/icon';
import { AgentForm } from '../agent-form/agent-form';

/** Admin → Agents: create logins, activate / deactivate, and see how each agent is performing. */
@Component({
  selector: 'ec-admin-agents', standalone: true, imports: [FormsModule, RouterLink, Icon, AgentForm],
  templateUrl: './agents.html', styleUrl: './agents.scss'
})
export class AdminAgents implements OnInit {
  private api = inject(ApiService);
  private toast = inject(ToastService);
  private confirm = inject(ConfirmService);

  items = signal<AgentPerformance[] | null>(null);
  error = signal('');
  q = signal('');
  busyId = signal(0);
  form = signal<AgentPerformance | null | undefined>(undefined);   // undefined = closed, null = add, row = edit
  shown = computed(() => {
    const q = this.q().trim().toLowerCase();
    return (this.items() ?? []).filter(a => !q || a.name.toLowerCase().includes(q) || a.email.toLowerCase().includes(q) || a.phone.includes(q));
  });
  totals = computed(() => {
    const l = this.items() ?? [];
    return { agents: l.length, active: l.filter(a => a.active).length, live: l.reduce((n, a) => n + a.live, 0), pending: l.reduce((n, a) => n + a.pending, 0) };
  });

  ngOnInit() { this.load(); }
  load() { this.error.set(''); this.api.agentPerformance().subscribe({ next: r => this.items.set(r), error: e => this.error.set(e.message) }); }

  async toggle(a: AgentPerformance) {
    if (a.active && !await this.confirm.open('Deactivate this agent?', `${a.name} will be signed out and can’t log in until you activate the account again. Their listings stay as they are.`, 'Deactivate', true)) return;
    this.busyId.set(a.id);
    this.api.updateUser(a.id, { active: !a.active }).subscribe({
      next: () => { this.busyId.set(0); this.toast.success(a.active ? 'Agent deactivated' : 'Agent activated'); this.load(); },
      error: e => { this.busyId.set(0); this.toast.error(e.message); }
    });
  }
  async remove(a: AgentPerformance) {
    if (!await this.confirm.open('Delete this agent?', `${a.name}’s account will be removed permanently. (Agents who still have properties can’t be deleted — deactivate them instead.)`, 'Delete', true)) return;
    this.busyId.set(a.id);
    this.api.deleteUser(a.id).subscribe({
      next: () => { this.busyId.set(0); this.toast.success('Agent deleted'); this.load(); },
      error: e => { this.busyId.set(0); this.toast.error(e.message); }
    });
  }
}
