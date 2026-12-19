import { Component } from '@angular/core';

@Component({
  selector: 'app-beneficios-loja',
  templateUrl: './beneficios-loja.component.html',
  styleUrls: ['./beneficios-loja.component.scss'],
})
export class BeneficiosLojaComponent {
  protected readonly beneficios = [
    {
      icone: 'pi pi-shopping-bag',
      titulo: 'Pedido simples',
      descricao: 'Escolha seus produtos com praticidade',
    },
    {
      icone: 'pi pi-whatsapp',
      titulo: 'Atendimento próximo',
      descricao: 'Fale diretamente com a nossa loja',
    },
    {
      icone: 'pi pi-truck',
      titulo: 'Opções de entrega',
      descricao: 'Confira a disponibilidade no checkout',
    },
    {
      icone: 'pi pi-star',
      titulo: 'Avaliações de clientes',
      descricao: 'Veja opiniões sobre os produtos',
    },
    {
      icone: 'pi pi-sparkles',
      titulo: 'Novidades da loja',
      descricao: 'Descubra produtos em destaque',
    },
  ];
}
