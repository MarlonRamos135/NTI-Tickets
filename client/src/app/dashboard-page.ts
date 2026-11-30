import { Component, OnInit, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ApiService } from './api.service';
import { DashboardData, Ticket, isManager } from './models';
import { SessionService } from './session.service';
import { errorMessage, formatDate } from './utils';

@Component({
  standalone: true,
  imports: [RouterLink],
  templateUrl: './dashboard-page.html',
})
export class DashboardPage implements OnInit {
  private readonly api = inject(ApiService);
  protected readonly session = inject(SessionService);
  protected readonly data = signal<DashboardData | null>(null);
  protected readonly error = signal('');
  protected readonly loading = signal(true);
  protected readonly formatDate = formatDate;

  ngOnInit(): void {
    this.api.dashboard().subscribe({
      next: (data) => {
        this.data.set(data);
        this.loading.set(false);
      },
      error: (error: unknown) => {
        this.error.set(errorMessage(error));
        this.loading.set(false);
      },
    });
  }

  protected isManager(): boolean {
    const role = this.session.user()?.role;
    return role ? isManager(role) : false;
  }

  protected trackTicket(_index: number, ticket: Ticket): number {
    return ticket.id;
  }
}
