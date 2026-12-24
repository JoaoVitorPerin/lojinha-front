import { Type } from '@angular/core';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NotificacaoService } from '../../../shared/notificacao.service';
import { EditarLojaComponent } from './editar-loja.component';
import { NovaLojaComponent } from './nova-loja.component';

describe('Lojas no painel master', () => {
  const API = 'http://localhost:5002/api/master/tenants';
  const tema = { primaria: '#112233', fundo: '#ffffff', texto: '#000000' };
  const notificacoes = { erro: vi.fn(), sucesso: vi.fn() };
  let http: HttpTestingController;
  let fixture: ComponentFixture<unknown>;
  let pagina: HTMLElement;

  beforeEach(() => {
    notificacoes.erro.mockReset();
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:previa');
    vi.spyOn(URL, 'revokeObjectURL').mockReturnValue(undefined);
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: NotificacaoService, useValue: notificacoes },
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { paramMap: convertToParamMap({ id: 'l1' }) } },
        },
      ],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
    vi.restoreAllMocks();
  });

  async function abrir(componente: Type<unknown>): Promise<void> {
    fixture = TestBed.createComponent(componente);
    fixture.detectChanges();
    await fixture.whenStable();
    pagina = fixture.nativeElement;
  }

  const campo = (id: string) => pagina.querySelector<HTMLInputElement>(`#${id}`)!;
  function preencher(id: string, valor: string): void {
    campo(id).value = valor;
    campo(id).dispatchEvent(new Event('input', { bubbles: true }));
    fixture.detectChanges();
  }
  function submeter(indice = 0): void {
    pagina.querySelectorAll('form')[indice].dispatchEvent(new Event('submit'));
    fixture.detectChanges();
  }

  it('suggests the address from the name until it is edited', async () => {
    await abrir(NovaLojaComponent);
    preencher('nome', 'Pão & Cia. do João');
    expect(campo('slug').value).toBe('pao-cia-do-joao');
    preencher('slug', 'paocia');
    preencher('nome', 'Outro nome');
    expect(campo('slug').value).toBe('paocia');
  });

  it('creates the store and shows the generated password once', async () => {
    await abrir(NovaLojaComponent);
    submeter();
    expect(pagina.querySelectorAll('small.erro').length).toBe(5);

    preencher('nome', ' Loja Nova ');
    preencher('whatsapp', '(41) 98888-7777');
    preencher('dono-nome', 'Ana');
    preencher('dono-email', 'ana@x.com');
    submeter();
    const requisicao = http.expectOne(API);
    expect(requisicao.request.body).toMatchObject({
      nome: 'Loja Nova',
      slug: 'loja-nova',
      whatsapp: '5541988887777',
      logoUrl: null,
      donoNome: 'Ana',
      donoEmail: 'ana@x.com',
    });
    requisicao.flush({
      id: 'l1',
      slug: 'loja-nova',
      acesso: { email: 'ana@x.com', senha: 'Gerada234', contaNova: true },
    });
    fixture.detectChanges();
    expect(pagina.querySelector('pre')?.textContent).toMatch(
      /\/loja-nova\/admin\/login\nE-mail: ana@x\.com\nSenha: Gerada234$/,
    );
  });

  it('still shows the password when the logo upload fails', async () => {
    await abrir(NovaLojaComponent);
    preencher('nome', 'Loja');
    preencher('whatsapp', '41988887777');
    preencher('dono-nome', 'Ana');
    preencher('dono-email', 'ana@x.com');
    const logo = new File(['x'], 'logo.png', { type: 'image/png' });
    Object.defineProperty(campo('logo'), 'files', { value: [logo] });
    campo('logo').dispatchEvent(new Event('change'));
    submeter();
    const criacao = http.expectOne(API);
    expect(criacao.request.body).toMatchObject({ logoUrl: null, logoImagemId: null });
    criacao.flush({
      id: 'l9',
      slug: 'loja',
      acesso: { email: 'ana@x.com', senha: 'Gerada234', contaNova: true },
    });
    http.expectOne(`${API}/l9/images`).flush(null, { status: 502, statusText: 'x' });
    fixture.detectChanges();
    expect(pagina.querySelector('pre')?.textContent).toContain('Gerada234');
    expect(pagina.querySelector('[role="alert"] a')?.getAttribute('href')).toBe('/master/lojas/l9');
  });

  it('keeps the form when the address is already taken', async () => {
    await abrir(NovaLojaComponent);
    preencher('nome', 'Loja');
    preencher('whatsapp', '41988887777');
    preencher('dono-nome', 'Ana');
    preencher('dono-email', 'ana@x.com');
    submeter();
    http
      .expectOne(API)
      .flush({ title: 'Já existe uma loja com este endereço.' }, { status: 409, statusText: 'x' });
    fixture.detectChanges();
    expect(notificacoes.erro).toHaveBeenCalledWith('Já existe uma loja com este endereço.', 'Lojas');
    expect(campo('nome').value).toBe('Loja');
  });

  it('edits the store and generates a new password after confirmation', async () => {
    await abrir(EditarLojaComponent);
    const loja = { id: 'l1', slug: 'loja', nome: 'Loja', whatsapp: '5541988887777', tema };
    http
      .expectOne(`${API}/l1`)
      .flush({ loja, administradores: [{ nome: 'Ana', email: 'ana@x.com' }] });
    fixture.detectChanges();

    preencher('nome', 'Loja Editada');
    submeter();
    const edicao = http.expectOne({ url: `${API}/l1`, method: 'PUT' });
    expect(edicao.request.body).toMatchObject({ nome: 'Loja Editada', tema });
    edicao.flush({ ...loja, nome: 'Loja Editada' });
    fixture.detectChanges();
    expect(pagina.querySelector('h1')?.textContent).toBe('Loja Editada');

    const botao = pagina.querySelector<HTMLButtonElement>('.administradores button')!;
    const confirmar = vi.spyOn(window, 'confirm').mockReturnValue(false);
    botao.click();
    http.expectNone(`${API}/l1/admins`);
    confirmar.mockReturnValue(true);
    botao.click();
    http
      .expectOne(`${API}/l1/admins`)
      .flush({ email: 'ana@x.com', senha: 'Nova234', contaNova: false });
    fixture.detectChanges();
    expect(pagina.querySelector('pre')?.textContent).toContain('Senha: Nova234');
    expect(pagina.querySelectorAll('.administradores li').length).toBe(1);
  });
});
