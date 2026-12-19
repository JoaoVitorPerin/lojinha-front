import { Component, DestroyRef, afterNextRender, computed, inject, input, signal } from '@angular/core';
import { ButtonModule } from 'primeng/button';
import { CarouselModule } from 'primeng/carousel';
import { ChevronLeft } from '@primeicons/angular/chevron-left';
import { ChevronRight } from '@primeicons/angular/chevron-right';
import { Produto } from '../../models/produto.model';
import { CardProdutoComponent } from '../card-produto/card-produto.component';

@Component({
  selector: 'app-carousel-produto',
  templateUrl: './carousel-produto.component.html',
  styleUrls: ['./carousel-produto.component.scss'],
  imports: [
    ButtonModule,
    CarouselModule,
    CardProdutoComponent,
    ChevronLeft,
    ChevronRight,
  ],
})
export class CarouselProdutoComponent {
  private readonly destroyRef = inject(DestroyRef);
  private readonly mobileViewport = signal(false);

  produtos = input.required<Produto[]>();
  titulo = input('Novos produtos');
  slidesPerPage = input(5.5);
  spacing = input(20);
  slidesVisiveis = computed(() => this.mobileViewport() ? 1.5 : this.slidesPerPage());
  espacamentoVisivel = computed(() => this.mobileViewport() ? 8 : this.spacing());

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
