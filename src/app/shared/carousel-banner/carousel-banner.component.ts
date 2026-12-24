import { Component, DestroyRef, afterNextRender, computed, inject, input, signal } from '@angular/core';
import { ButtonModule } from 'primeng/button';
import { CarouselModule } from 'primeng/carousel';
import { ChevronLeft } from '@primeicons/angular/chevron-left';
import { ChevronRight } from '@primeicons/angular/chevron-right';
import { Banner } from '../../models/pagina-inicial.model';

@Component({
  selector: 'app-carousel-banner',
  templateUrl: './carousel-banner.component.html',
  styleUrls: ['./carousel-banner.component.scss'],
  imports: [ButtonModule, CarouselModule, ChevronLeft, ChevronRight],
})
export class CarouselBannerComponent {
  private readonly destroyRef = inject(DestroyRef);
  private readonly mobileViewport = signal(false);

  banners = input.required<Banner[]>();
  protected readonly slidesVisiveis = computed(() =>
    // Com poucos banners, cada um cresce para não sobrar espaço vazio.
    Math.min(this.banners().length, this.mobileViewport() ? 1.1 : 2.25),
  );
  protected readonly espacamentoVisivel = computed(() => (this.mobileViewport() ? 10 : 18));

  constructor() {
    afterNextRender(() => {
      if (typeof window.matchMedia !== 'function') {
        return;
      }

      const mediaQuery = window.matchMedia('(max-width: 767px)');
      const atualizarViewport = (event?: MediaQueryListEvent) => {
        this.mobileViewport.set(event?.matches ?? mediaQuery.matches);
      };

      atualizarViewport();
      mediaQuery.addEventListener('change', atualizarViewport);
      this.destroyRef.onDestroy(() => mediaQuery.removeEventListener('change', atualizarViewport));
    });
  }
}
