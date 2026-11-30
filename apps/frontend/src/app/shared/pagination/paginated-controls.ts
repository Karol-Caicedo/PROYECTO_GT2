import {
  Component,
  computed,
  effect,
  input,
  OnDestroy,
  output,
  signal,
} from '@angular/core';

@Component({
  selector: 'up-paginated-controls',
  templateUrl: './paginated-controls.html',
  styleUrl: './paginated-controls.scss',
})
export class PaginatedControls implements OnDestroy {
  readonly page = input(1);
  readonly pageSize = input(20);
  readonly total = input(0);
  readonly query = input('');
  readonly placeholder = input('Buscar...');
  readonly loading = input(false);

  readonly queryChange = output<string>();
  readonly pageChange = output<number>();
  readonly pageSizeChange = output<number>();

  readonly localQuery = signal('');
  private debounceTimer: ReturnType<typeof setTimeout> | null = null;

  readonly totalPages = computed(() =>
    Math.max(1, Math.ceil(this.total() / Math.max(1, this.pageSize()))),
  );

  readonly rangeLabel = computed(() => {
    const total = this.total();
    if (total === 0) {
      return '0 resultados';
    }
    const start = (this.page() - 1) * this.pageSize() + 1;
    const end = Math.min(total, this.page() * this.pageSize());
    return `Mostrando ${start}–${end} de ${total}`;
  });

  constructor() {
    effect(() => {
      this.localQuery.set(this.query());
    });
  }

  ngOnDestroy(): void {
    if (this.debounceTimer) {
      clearTimeout(this.debounceTimer);
    }
  }

  onSearchInput(value: string): void {
    this.localQuery.set(value);
    if (this.debounceTimer) {
      clearTimeout(this.debounceTimer);
    }
    this.debounceTimer = setTimeout(() => {
      this.queryChange.emit(value.trim());
    }, 300);
  }

  onPageSizeSelect(value: string): void {
    const size = Number.parseInt(value, 10);
    if (!Number.isNaN(size) && size > 0) {
      this.pageSizeChange.emit(size);
    }
  }

  goToPrevious(): void {
    if (this.page() > 1) {
      this.pageChange.emit(this.page() - 1);
    }
  }

  goToNext(): void {
    if (this.page() < this.totalPages()) {
      this.pageChange.emit(this.page() + 1);
    }
  }
}
