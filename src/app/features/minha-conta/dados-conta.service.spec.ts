import { TestBed } from '@angular/core/testing';
import { AuthService, UsuarioAutenticado } from '../../core/auth/auth.service';
import { DadosConta, DadosContaService } from './dados-conta.service';

describe('DadosContaService', () => {
  let service: DadosContaService;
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
  });

  afterEach(() => localStorage.removeItem(chaveAntiga));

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
});
