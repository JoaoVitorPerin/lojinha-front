import { TestBed } from '@angular/core/testing';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideHttpClient } from '@angular/common/http';
import { API_BASE_URL, AuthService, UsuarioAutenticado } from '../../core/auth/auth.service';
import { DadosConta, DadosContaService } from './dados-conta.service';

describe('DadosContaService', () => {
  let service: DadosContaService;
  let http: HttpTestingController;
  let usuario: UsuarioAutenticado | null;
  const chaveAntiga = 'dados-conta:loja-teste';
  const dados: DadosConta = {
    nomeCompleto: 'Pessoa de teste',
    telefone: '(41) 99999-0000',
    receberOfertas: true,
    cpfCnpj: '52998224725',
    email: 'pessoa@example.invalid',
    codigoIndicacao: 'INDICA10',
  };

  beforeEach(() => {
    usuario = null;
    localStorage.setItem(chaveAntiga, JSON.stringify({ nomeCompleto: 'Perfil antigo' }));
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: API_BASE_URL, useValue: 'http://localhost:5002/api' },
        {
          provide: AuthService,
          useValue: {
            usuarioDoTenant: () => usuario,
            atualizarUsuario: (_slug: string, atualizado: UsuarioAutenticado) => {
              usuario = atualizado;
            },
          },
        },
      ],
    });
    service = TestBed.inject(DadosContaService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
    localStorage.removeItem(chaveAntiga);
  });

  it('loads account details from the user object in the tenant session', () => {
    usuario = {
      id: 'user-1',
      name: dados.nomeCompleto,
      phone: dados.telefone,
      cpf: dados.cpfCnpj,
      email: dados.email!,
      receberOfertas: dados.receberOfertas,
      codigoIndicacao: dados.codigoIndicacao,
    };

    expect(service.carregar('loja-teste')).toEqual(dados);
    expect(service.perfilAtual()).toEqual({ lojaSlug: 'loja-teste', dados });
  });

  it('updates the account data inside the session user without writing localStorage', () => {
    usuario = { id: 'user-1', email: 'anterior@example.invalid' };
    service.salvar('loja-teste', dados);

    expect(usuario).toEqual({
      id: 'user-1',
      name: dados.nomeCompleto,
      phone: dados.telefone,
      cpf: dados.cpfCnpj,
      cpfCnpj: dados.cpfCnpj,
      email: dados.email,
      receberOfertas: dados.receberOfertas,
      codigoIndicacao: dados.codigoIndicacao,
    });
    expect(localStorage.getItem(chaveAntiga)).toContain('Perfil antigo');
    expect(service.perfilAtual()).toEqual({ lojaSlug: 'loja-teste', dados });
  });

  it('returns null when the tenant session has no user', () => {
    expect(service.carregar('loja-teste')).toBeNull();
    expect(service.perfilAtual()).toEqual({ lojaSlug: 'loja-teste', dados: null });
  });

  it('does not save account details when no authenticated session exists', () => {
    expect(() => service.salvar('loja-teste', dados)).toThrowError(
      'Entre na sua conta para atualizar seus dados.',
    );
  });

  it('updates profile data through the tenant API and refreshes the session user', () => {
    usuario = {
      id: 'user-1',
      email: 'pessoa@example.invalid',
      cpfCnpj: '11111111111',
    };
    let resposta: DadosConta | undefined;
    service.atualizarNoServidor('loja-teste', dados).subscribe((perfil) => (resposta = perfil));

    const request = http.expectOne('http://localhost:5002/api/tenants/loja-teste/me');
    expect(request.request.method).toBe('PUT');
    expect(request.request.body).toEqual({
      name: dados.nomeCompleto,
      phone: '41999990000',
      cpfCnpj: dados.cpfCnpj,
      receberOfertas: dados.receberOfertas,
      codigoIndicacao: dados.codigoIndicacao,
    });
    expect(request.request.body).not.toHaveProperty('email');
    expect(request.request.body).not.toHaveProperty('userId');
    expect(request.request.body).not.toHaveProperty('tenantId');

    request.flush({
      id: 'user-1',
      email: 'pessoa@example.invalid',
      name: dados.nomeCompleto,
      phone: dados.telefone,
      cpf: dados.cpfCnpj,
      receberOfertas: dados.receberOfertas,
      codigoIndicacao: dados.codigoIndicacao,
    });

    expect(resposta).toEqual(dados);
    expect(usuario).toMatchObject({
      id: 'user-1',
      name: dados.nomeCompleto,
      phone: dados.telefone,
      cpf: dados.cpfCnpj,
      cpfCnpj: dados.cpfCnpj,
      receberOfertas: true,
      codigoIndicacao: dados.codigoIndicacao,
    });
  });

  it('sends empty optional fields as empty strings and preserves tenant isolation', () => {
    usuario = { id: 'user-1', email: 'pessoa@example.invalid' };
    service.atualizarNoServidor('outra-loja', {
      nomeCompleto: 'Pessoa de teste',
      telefone: '41 99999-0000',
      receberOfertas: false,
      cpfCnpj: '',
      email: 'nao-enviar@example.invalid',
      codigoIndicacao: '',
    }).subscribe();

    const request = http.expectOne('http://localhost:5002/api/tenants/outra-loja/me');
    expect(request.request.body).toEqual({
      name: 'Pessoa de teste',
      phone: '41999990000',
      cpfCnpj: '',
      receberOfertas: false,
      codigoIndicacao: '',
    });
    request.flush({
      id: 'user-1',
      email: 'pessoa@example.invalid',
      name: 'Pessoa de teste',
      phone: '4199990000',
      cpf: null,
      receberOfertas: false,
      codigoIndicacao: '',
    });
  });

  it('does not update the session user when the API rejects a CPF conflict', () => {
    usuario = { id: 'user-1', email: 'pessoa@example.invalid', name: 'Nome anterior' };
    let erroRecebido: unknown;
    service.atualizarNoServidor('loja-teste', dados).subscribe({
      error: (erro) => (erroRecebido = erro),
    });

    http.expectOne('http://localhost:5002/api/tenants/loja-teste/me').flush(
      { title: 'Conflict', detail: 'CPF/CNPJ já cadastrado.' },
      { status: 409, statusText: 'Conflict' },
    );

    expect(erroRecebido).toBeTruthy();
    expect(usuario?.name).toBe('Nome anterior');
  });
});
