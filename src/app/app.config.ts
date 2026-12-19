import { ApplicationConfig, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideRouter } from '@angular/router';
import { routes } from './app.routes';
import { provideClientHydration } from '@angular/platform-browser';
import { providePrimeNG } from 'primeng/config';
import Aura from '@primeuix/themes/aura';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes), provideClientHydration(),
    providePrimeNG({
      license: 'eyJpZCI6ImViNDMzNjExLTIxNTgtNDMxZS05MjlmLWYwMDExYjI0NTEzYSIsInByb2R1Y3QiOiJwcmltZXVpIiwidGllciI6ImNvbW11bml0eSIsInR5cGUiOiJkZXYiLCJpYXQiOjE3ODg0ODYzOTMsImV4cCI6MTgyMDAyMjM5M30.DVXZYSoRXeRGvCoFs9bjmFUAX4rv1vDZJyX40P9ICYuIpnX2rxEHEiKTJf-Tjomlgey5WjO485bt2HiNgJRJDQ',
      theme: {
        preset: Aura,
        options: {
          darkModeSelector: false, // desliga o modo escuro automático do sistema
        },
      },
    }),
  ]
};
