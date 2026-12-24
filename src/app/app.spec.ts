import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { MessageService } from 'primeng/api';
import { describe, expect, it } from 'vitest';
import { App } from './app';

describe('App', () => {
  it('renders the routes and the notifications', () => {
    TestBed.configureTestingModule({ providers: [provideRouter([]), MessageService] });
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    const elemento = fixture.nativeElement as HTMLElement;
    expect(elemento.querySelector('router-outlet')).toBeTruthy();
    expect(elemento.querySelector('p-toast')).toBeTruthy();
  });
});
