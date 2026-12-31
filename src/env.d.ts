declare namespace App {
  /** Preenchido em src/middleware.ts, só nas rotas /admin. */
  interface Locals {
    admin?: import('./server/auth/service').Admin;
    cookies: ReturnType<typeof import('./server/auth/cookies').cofre>;
    /** Token para o campo oculto dos formulários. */
    csrf: string;
    /** Corpo do POST, já com o CSRF conferido. */
    form?: FormData;
    ip: string;
  }
}
