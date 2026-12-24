import { DOCUMENT, isPlatformBrowser } from '@angular/common';
import { DestroyRef, Injectable, PLATFORM_ID, inject, signal } from '@angular/core';

const CHAVE_SOM = 'admin-som-pedidos';
/** Frequência em Hz e início em segundos de cada nota: um "ding-dong" tocado duas vezes. */
const NOTAS = [
  [880, 0],
  [660, 0.25],
  [880, 0.8],
  [660, 1.05],
] as const;
const DURACAO_NOTA = 0.5;

/**
 * Som de pedido novo, gerado pelo navegador. Os navegadores só liberam áudio depois que a pessoa
 * interage com a página, então após recarregar o painel ele fica bloqueado até o primeiro clique.
 */
@Injectable()
export class SomAvisoService {
  private readonly documento = inject(DOCUMENT);
  private readonly noNavegador = isPlatformBrowser(inject(PLATFORM_ID));
  private contexto: AudioContext | null = null;
  private tocando = false;

  readonly ligado = signal(true);
  readonly bloqueado = signal(false);

  constructor() {
    if (!this.noNavegador) return;
    try {
      this.ligado.set(localStorage.getItem(CHAVE_SOM) !== 'desligado');
    } catch (erro) {
      console.error('Não foi possível ler a preferência de som.', erro);
    }

    this.bloqueado.set(true);
    // Quem acabou de entrar pelo login já interagiu com a página.
    if (navigator.userActivation?.hasBeenActive) this.liberar();
    const liberar = () => this.liberar();
    this.documento.addEventListener('click', liberar, true);
    this.documento.addEventListener('keydown', liberar, true);
    inject(DestroyRef).onDestroy(() => {
      this.documento.removeEventListener('click', liberar, true);
      this.documento.removeEventListener('keydown', liberar, true);
      if (this.contexto) {
        this.contexto.onstatechange = null;
        void this.contexto.close();
      }
    });
  }

  /** Ao ligar, toca uma vez para a pessoa conferir o volume. */
  alternar(): void {
    const ligado = !this.ligado();
    this.ligado.set(ligado);
    try {
      localStorage.setItem(CHAVE_SOM, ligado ? 'ligado' : 'desligado');
    } catch (erro) {
      console.error('Não foi possível salvar a preferência de som.', erro);
    }
    this.tocar();
  }

  tocar(): void {
    const contexto = this.contexto;
    if (!contexto || !this.ligado() || this.tocando) return;
    this.tocando = true;
    contexto
      .resume()
      .then(() => this.tocarNotas(contexto))
      .catch((erro: unknown) => console.error('Não foi possível tocar o aviso de pedido.', erro))
      .finally(() => (this.tocando = false));
  }

  private liberar(): void {
    if (this.contexto?.state === 'running') return;
    try {
      if (!this.contexto) {
        const contexto = new AudioContext();
        contexto.onstatechange = () => this.bloqueado.set(contexto.state !== 'running');
        this.contexto = contexto;
      }
      this.contexto
        .resume()
        .catch((erro: unknown) => console.error('O navegador não liberou o som.', erro));
    } catch (erro) {
      console.error('Este navegador não permite tocar o aviso de pedido.', erro);
    }
  }

  private tocarNotas(contexto: AudioContext): void {
    if (!this.ligado()) return;
    for (const [frequencia, atraso] of NOTAS) {
      const inicio = contexto.currentTime + atraso;
      const nota = contexto.createOscillator();
      const volume = contexto.createGain();
      nota.frequency.value = frequencia;
      // Sobe rápido e some aos poucos, sem estalos.
      volume.gain.setValueAtTime(0.0001, inicio);
      volume.gain.exponentialRampToValueAtTime(0.5, inicio + 0.02);
      volume.gain.exponentialRampToValueAtTime(0.0001, inicio + DURACAO_NOTA);
      nota.connect(volume).connect(contexto.destination);
      nota.start(inicio);
      nota.stop(inicio + DURACAO_NOTA);
    }
  }
}
