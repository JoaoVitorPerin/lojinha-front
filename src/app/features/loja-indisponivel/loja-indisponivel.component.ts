import { Component, inject } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';

@Component({
  selector: 'app-loja-indisponivel',
  template: `
    <main class="content-container">
      <i class="pi pi-shop" aria-hidden="true"></i>
      <h1>Loja temporariamente indisponível</h1>
      <p>Esta loja está fora do ar no momento. Tente novamente mais tarde.</p>
      <p>Se você é responsável pela loja, fale com o suporte da plataforma.</p>
      @if (loja) {
        <a [routerLink]="['/', loja]">Tentar novamente</a>
      }
    </main>
  `,
  styles: `
    main {
      display: grid;
      min-height: 100vh;
      align-content: center;
      justify-items: center;
      gap: 0.75rem;
      text-align: center;
    }
    i {
      color: #64748b;
      font-size: 2.5rem;
    }
    h1,
    p {
      margin: 0;
    }
    h1 {
      font-size: 1.5rem;
    }
    a {
      color: var(--cor-primaria, #0a58ca);
    }
  `,
  imports: [RouterLink],
})
export class LojaIndisponivelComponent {
  protected readonly loja = inject(ActivatedRoute).snapshot.queryParamMap.get('loja');
}
