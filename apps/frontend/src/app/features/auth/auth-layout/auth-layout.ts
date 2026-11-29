import { Component, input } from '@angular/core';

@Component({
  selector: 'up-auth-layout',
  templateUrl: './auth-layout.html',
  styleUrl: './auth-layout.scss',
})
export class AuthLayout {
  readonly title = input.required<string>();
  readonly subtitle = input<string>();
}
