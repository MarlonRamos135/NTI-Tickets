import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ApiService } from './api.service';
import { Ticket } from './models';
import { errorMessage, formatDate, statusOptions } from './utils';

@Component({
  standalone: true,
  imports: [FormsModule, RouterLink],
  templateUrl: './tickets-page.html',
})
export class TicketsPage implements OnInit {
  private readonly api = inject(ApiService);
  protected readonly tickets = signal<Ticket[]>([]);
  protected readonly error = signal('');
  protected readonly loading = signal(true);
  protected readonly statusOptions = statusOptions;
  protected readonly formatDate = formatDate;
  protected query = '';
  protected status = '';

  ngOnInit(): void {
    this.load();
  }

  protected search(): void {
    this.load();
  }

  private load(): void {
    this.loading.set(true);
    this.error.set('');
    this.api.tickets(this.query, this.status).subscribe({
      next: (tickets) => {
        this.tickets.set(tickets);
        this.loading.set(false);
      },
      error: (error: unknown) => {
        this.error.set(errorMessage(error));
        this.loading.set(false);
      },
    });
  }
}
