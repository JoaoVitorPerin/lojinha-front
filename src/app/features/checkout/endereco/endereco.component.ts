import { CurrencyPipe } from '@angular/common';
import { Component, computed, effect, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { TenantService } from '../../../core/tenant/tenant.service';
import { HeaderComponent } from '../../../shared/header/header.component';
import { NotificacaoService } from '../../../shared/notificacao.service';
import { CarrinhoService } from '../carrinho/carrinho.service';
import { EnderecoEditorComponent } from './endereco-editor.component';
import { EnderecoService } from './endereco.service';

@Component({
  selector: 'app-endereco-checkout',
  templateUrl: './endereco.component.html',
  styleUrls: ['./endereco.component.scss'],
  imports: [CurrencyPipe, EnderecoEditorComponent, HeaderComponent, RouterLink],
})
export class EnderecoComponent {
  protected readonly tenant = inject(TenantService);
  protected readonly carrinho = inject(CarrinhoService);
  protected readonly enderecoService = inject(EnderecoService);
  private readonly router = inject(Router);
  private readonly notificacoes = inject(NotificacaoService);

  protected readonly enderecos = this.enderecoService.enderecos;
  protected readonly selecionadoId = this.enderecoService.selecionadoId;
  protected readonly erroPersistencia = this.enderecoService.erro;
  protected readonly carregado = this.enderecoService.carregado;
  protected readonly cupom = signal('');
  protected readonly selecionandoId = signal<string | null>(null);

  protected readonly etapas = [
    { nome: 'Carrinho', icone: 'pi pi-shopping-cart' },
    { nome: 'Endereço', icone: 'pi pi-map-marker' },
    { nome: 'Revisão', icone: 'pi pi-eye' },
    { nome: 'Concluir', icone: 'pi pi-check-circle' },
  ];

  protected readonly subtotal = computed(() => this.carrinho.totalExibicaoCentavos());

  constructor() {
    effect(() => {
      const erro = this.erroPersistencia();
      if (erro) this.notificacoes.erro(erro, 'Endereço');
      if (erro && this.enderecoService.erroStatus() === 401) {
        const slug = this.tenant.slug();
        if (slug) {
          const urlAtual = this.router.url;
          void this.router.navigate(['/', slug, 'login'], {
            queryParams: {
              returnUrl: urlAtual.startsWith(`/${slug}/`)
                ? urlAtual
                : `/${slug}/checkout/endereco`,
            },
          });
        }
      }
    });
  }

  selecionarEndereco(id: string): void {
    if (this.selecionadoId() === id || this.selecionandoId()) return;
    this.selecionandoId.set(id);
    this.enderecoService
      .selecionar(id)
      .pipe(finalize(() => this.selecionandoId.set(null)))
      .subscribe({
        error: (erro: unknown) =>
          console.error('Falha ao definir o endereço preferencial.', erro),
      });
  }

  atualizarCupom(evento: Event): void {
    this.cupom.set((evento.target as HTMLInputElement).value);
  }

  aplicarCupom(): void {
    if (this.cupom().trim()) {
      this.notificacoes.informacao('A validação de cupons ainda não está disponível.', 'Cupom');
    } else {
      this.notificacoes.aviso('Informe um cupom para aplicar.', 'Cupom');
    }
  }

  continuar(): void {
    const slug = this.tenant.slug();
    if (!slug || !this.selecionadoId() || this.erroPersistencia()) return;

    void this.router.navigate(['/', slug, 'checkout', 'revisao']);
  }
}
