import { Component, inject } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { of, switchMap } from 'rxjs';
import { TenantService } from '../../../core/tenant/tenant.service';
import { CarrinhoService } from '../../carrinho/carrinho.service';
import { ProdutoService } from '../produto.service';
import { CarouselProdutoComponent } from '../../../shared/carousel-produto/carousel-produto.component';

@Component({
  selector: 'app-lista-produtos',
    templateUrl: './lista-produtos.html',
  styleUrls: ['./lista-produtos.scss'],
  standalone: true,
  imports: [CarouselProdutoComponent],
})

export class ListaProdutos {
  protected readonly tenant = inject(TenantService);
  protected readonly carrinho = inject(CarrinhoService);
  private readonly produtoService = inject(ProdutoService);

  protected readonly produtos = toSignal(
    toObservable(this.tenant.loja).pipe(
      switchMap((loja) => (loja ? this.produtoService.listar(loja.id) : of([]))),
    ),
    { initialValue: [] },
  );
}