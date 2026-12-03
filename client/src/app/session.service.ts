import { Injectable, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, map, Observable, of, tap } from 'rxjs';
import { ApiService } from './api.service';
import { User } from './models';

@Injectable({ providedIn: 'root' })
export class SessionService {
  private readonly api = inject(ApiService);
  private readonly router = inject(Router);
  readonly user = signal<User | null>(null);

  restore(): Observable<boolean> {
    if (this.user()) return of(true);
    return this.api.currentUser().pipe(
      tap(({ user }) => this.user.set(user)),
      map(() => true),
      catchError(() => {
        this.user.set(null);
        return of(false);
      }),
    );
  }

  login(email: string, password: string): Observable<User> {
    return this.api.login(email, password).pipe(
      tap(({ user }) => this.user.set(user)),
      map(({ user }) => user),
    );
  }

  logout(): void {
    const user = this.user();
    if (user) sessionStorage.removeItem(`lastRoute:${user.id}`);
    this.api.logout().subscribe({
      next: () => {
        this.user.set(null);
        void this.router.navigate(['/login']);
      },
      error: () => {
        this.user.set(null);
        void this.router.navigate(['/login']);
      },
    });
  }
}
