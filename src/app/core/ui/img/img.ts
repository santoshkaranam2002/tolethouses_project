import { Component, computed, input, signal } from '@angular/core';
import { placeholderArt } from '../../format';

/** Lazy image that fades in when loaded and swaps to a generated placeholder if it fails. */
@Component({
  selector: 'ec-img', standalone: true,
  templateUrl: './img.html', styleUrl: './img.scss'
})
export class Img {
  src = input<string | null | undefined>('');
  alt = input('');
  seed = input<string | number>('x');
  label = input('');
  eager = input(false);
  private failed = signal(false);
  ready = signal(false);
  shown = computed(() => (!this.src() || this.failed()) ? placeholderArt(this.seed(), this.label()) : this.src()!);
  onErr() { if (!this.failed()) { this.failed.set(true); } }
}
