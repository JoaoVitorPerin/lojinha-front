import { isPlatformBrowser } from '@angular/common';
import {
  afterNextRender,
  Component,
  DestroyRef,
  PLATFORM_ID,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { MotionModule } from 'primeng/motion';
import { CarrinhoService } from '../../features/checkout/carrinho/carrinho.service';
import { AuthService } from '../../core/auth/auth.service';
import { TenantService } from '../../core/tenant/tenant.service';
import { DadosContaService } from '../../features/minha-conta/dados-conta.service';
import { NotificacaoService } from '../notificacao.service';

@Component({
  selector: 'app-header',
  templateUrl: './header.component.html',
  styleUrls: ['./header.component.scss'],
  imports: [MotionModule, RouterLink],
})
export class HeaderComponent {
  protected readonly tenant = inject(TenantService);
  protected readonly carrinho = inject(CarrinhoService);
  protected readonly headerCompact = signal(false);
  private readonly auth = inject(AuthService);
  private readonly dadosContaService = inject(DadosContaService);
  private readonly notificacoes = inject(NotificacaoService);
  private readonly platformId = inject(PLATFORM_ID);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly termoBusca = signal('');
  protected readonly nomeCliente = computed(() => {
    const slug = this.tenant.loja()?.slug;
    const perfil = this.dadosContaService.perfilAtual();
    if (!slug) return null;

    if (perfil?.lojaSlug === slug && perfil.dados) {
      return perfil.dados.nomeCompleto.trim().split(/\s+/)[0] || null;
    }

    const usuario = this.auth.usuarioDoTenant(slug);
    return usuario?.name?.trim().split(/\s+/)[0] || usuario?.email.split('@')[0] || null;
  });
  mostrarBusca = input(true);
  mostrarCarrinho = input(true);
  readonly buscaChange = output<string>();

  constructor() {
    effect(() => {
      const slug = this.tenant.loja()?.slug;
      if (!slug || !isPlatformBrowser(this.platformId)) return;

      try {
        this.dadosContaService.carregar(slug);
      } catch (erro) {
        this.notificacoes.erro(
          erro instanceof Error ? erro.message : 'Não foi possível carregar os dados da conta.',
          'Minha conta',
        );
      }
    });

    afterNextRender(() => {
      if (!isPlatformBrowser(this.platformId) || typeof window.matchMedia !== 'function') return;

      const mobileQuery = window.matchMedia('(max-width: 767px)');
      let compacto = false;
      const atualizarCompactacao = () => {
        if (!mobileQuery.matches || !this.mostrarBusca() || !this.mostrarCarrinho()) {
          compacto = false;
        } else if (!compacto && window.scrollY > 64) {
          compacto = true;
        } else if (compacto && window.scrollY <= 8) {
          compacto = false;
        }

        if (this.headerCompact() !== compacto) this.headerCompact.set(compacto);
      };

      window.addEventListener('scroll', atualizarCompactacao, { passive: true });
      mobileQuery.addEventListener('change', atualizarCompactacao);
      atualizarCompactacao();

      this.destroyRef.onDestroy(() => {
        window.removeEventListener('scroll', atualizarCompactacao);
        mobileQuery.removeEventListener('change', atualizarCompactacao);
      });
    });
  }

  atualizarBusca(event: Event): void {
    const termo = (event.target as HTMLInputElement).value;
    this.termoBusca.set(termo);
    this.buscaChange.emit(termo);
  }

  enviarBusca(event: SubmitEvent): void {
    event.preventDefault();
    this.buscaChange.emit(this.termoBusca());
  }
}
