import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Logo } from '../../shared/logo/logo';

@Component({
  selector: 'ec-not-found', standalone: true, imports: [RouterLink, Logo],
  templateUrl: './not-found.html', styleUrl: './not-found.scss'
})
export class NotFound {}
