import { Component, inject } from '@angular/core';
import { Router } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';

@Component({
  selector: 'up-home',
  templateUrl: './home.html',
  styleUrl: './home.scss',
})
export class Home {
  protected readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  protected readonly user = this.auth.currentUser;

  protected logout(): void {
    this.auth.logout().subscribe({
      complete: () => void this.router.navigate(['/login'], { replaceUrl: true }),
      error: () => void this.router.navigate(['/login'], { replaceUrl: true }),
    });
  }
}
