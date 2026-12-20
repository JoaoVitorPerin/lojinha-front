import { ApplicationConfig, LOCALE_ID, provideBrowserGlobalErrorListeners } from '@angular/core';
import { MessageService } from 'primeng/api';
import { provideRouter, TitleStrategy } from '@angular/router';
import { routes } from './app.routes';
import { provideClientHydration } from '@angular/platform-browser';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { TenantTitleStrategy } from './core/tenant/tenant-title.strategy';
import { authInterceptor } from './core/auth/auth.interceptor';
import { providePrimeNG } from 'primeng/config';
import Aura from '@primeuix/themes/aura';
import { registerLocaleData } from '@angular/common';
import localePt from '@angular/common/locales/pt';

registerLocaleData(localePt);

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideHttpClient(withInterceptors([authInterceptor])),
    provideRouter(routes), provideClientHydration(),
    { provide: TitleStrategy, useClass: TenantTitleStrategy },
    MessageService,
    providePrimeNG({
      license: 'eyJpZCI6ImViNDMzNjExLTIxNTgtNDMxZS05MjlmLWYwMDExYjI0NTEzYSIsInByb2R1Y3QiOiJwcmltZXVpIiwidGllciI6ImNvbW11bml0eSIsInR5cGUiOiJkZXYiLCJpYXQiOjE3ODg0ODYzOTMsImV4cCI6MTgyMDAyMjM5M30.DVXZYSoRXeRGvCoFs9bjmFUAX4rv1vDZJyX40P9ICYuIpnX2rxEHEiKTJf-Tjomlgey5WjO485bt2HiNgJRJDQ',
      theme: {
        preset: Aura,
        options: {
          darkModeSelector: false, // desliga o modo escuro automático do sistema
        },
      },
    }),
    { provide: LOCALE_ID, useValue: 'pt-BR' },
  ]
};
