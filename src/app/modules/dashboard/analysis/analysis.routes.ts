import {Routes} from '@angular/router';
import {AnalysisScopeService} from './analysis-utils';

export const routes: Routes = [
  {
    path: '',
    providers: [AnalysisScopeService],
    loadComponent: () => import('./pages/analysis-shell.component').then(m => m.AnalysisShellComponent),
    children: [
      {path: '', loadComponent: () => import('./pages/analysis-overview.component').then(m => m.AnalysisOverviewComponent)},
      {path: 'positions', loadComponent: () => import('./pages/analysis-positions.component').then(m => m.AnalysisPositionsComponent)},
      {path: 'risk', loadComponent: () => import('./pages/analysis-risk.component').then(m => m.AnalysisRiskComponent)},
      {path: 'signals', loadComponent: () => import('./pages/analysis-signals.component').then(m => m.AnalysisSignalsComponent)},
      {path: 'rebalance', loadComponent: () => import('./pages/analysis-rebalance.component').then(m => m.AnalysisRebalanceComponent)},
      {path: 'settings', loadComponent: () => import('./pages/analysis-settings.component').then(m => m.AnalysisSettingsComponent)},
    ],
  },
];
