import { Component, input } from '@angular/core';
import { HistoryEntry } from '../../core/models';
import { statusTone } from '../../core/format';

/** The property's status history: every important change with date, time and who made it. */
@Component({
  selector: 'ec-history-list', standalone: true,
  templateUrl: './history-list.html', styleUrl: './history-list.scss'
})
export class HistoryList {
  entries = input<HistoryEntry[]>([]);
  tone = statusTone;
}
