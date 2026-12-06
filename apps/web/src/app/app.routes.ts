import type { Routes } from '@angular/router';

import { guardaAutenticado, guardaVisitante } from './nucleo/guardas';

/**
 * Rotas carregadas sob demanda. O painel de viabilidade é a rota padrão de um
 * projeto porque é onde mora o veredito — nunca atrás de um clique.
 */
export const routes: Routes = [
  {
    path: 'entrar',
    canActivate: [guardaVisitante],
    title: 'Entrar — Vale Construir?',
    loadComponent: () => import('./paginas/entrar/entrar').then((m) => m.Entrar),
  },
  {
    path: 'projetos',
    canActivate: [guardaAutenticado],
    title: 'Meus projetos — Vale Construir?',
    loadComponent: () => import('./paginas/projetos/projetos').then((m) => m.Projetos),
  },
  {
    path: 'novo',
    canActivate: [guardaAutenticado],
    title: 'Novo projeto — Vale Construir?',
    loadComponent: () => import('./paginas/assistente/assistente').then((m) => m.Assistente),
  },
  {
    path: 'referencias',
    canActivate: [guardaAutenticado],
    title: 'Referências de mercado — Vale Construir?',
    loadComponent: () => import('./paginas/referencias/referencias').then((m) => m.ReferenciasPagina),
  },
  {
    path: 'projeto/:id',
    canActivate: [guardaAutenticado],
    loadComponent: () => import('./paginas/projeto/projeto').then((m) => m.Projeto),
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'painel' },
      {
        path: 'painel',
        title: 'Vale a pena? — Vale Construir?',
        loadComponent: () => import('./paginas/projeto/painel/painel').then((m) => m.Painel),
      },
      {
        path: 'terreno',
        title: 'Terreno — Vale Construir?',
        loadComponent: () => import('./paginas/projeto/terreno/terreno').then((m) => m.TerrenoPagina),
      },
      {
        path: 'obra',
        title: 'Orçamento da obra — Vale Construir?',
        loadComponent: () => import('./paginas/projeto/obra/obra').then((m) => m.Obra),
      },
      {
        path: 'custos',
        title: 'Outros custos — Vale Construir?',
        loadComponent: () => import('./paginas/projeto/custos/custos').then((m) => m.Custos),
      },
      {
        path: 'venda',
        title: 'Venda e impostos — Vale Construir?',
        loadComponent: () => import('./paginas/projeto/venda/venda').then((m) => m.VendaPagina),
      },
      {
        path: 'cenarios',
        title: 'Cenários — Vale Construir?',
        loadComponent: () => import('./paginas/projeto/cenarios/cenarios').then((m) => m.Cenarios),
      },
      {
        path: 'caixa',
        title: 'Fluxo de caixa — Vale Construir?',
        loadComponent: () => import('./paginas/projeto/caixa/caixa').then((m) => m.Caixa),
      },
      {
        path: 'compras',
        title: 'Compras e cotações — Vale Construir?',
        loadComponent: () => import('./paginas/projeto/compras/compras').then((m) => m.Compras),
      },
      {
        path: 'diario',
        title: 'Diário de obra — Vale Construir?',
        loadComponent: () => import('./paginas/projeto/diario/diario').then((m) => m.Diario),
      },
      {
        path: 'guia',
        title: 'Guia — Vale Construir?',
        loadComponent: () => import('./paginas/projeto/guia/guia').then((m) => m.Guia),
      },
      {
        path: 'ajustes',
        title: 'Ajustes do projeto — Vale Construir?',
        loadComponent: () => import('./paginas/projeto/ajustes/ajustes').then((m) => m.Ajustes),
      },
    ],
  },
  { path: '', pathMatch: 'full', redirectTo: 'projetos' },
  { path: '**', redirectTo: 'projetos' },
];
