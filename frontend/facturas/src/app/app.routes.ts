import { Routes } from '@angular/router';
import { Facturas } from './pages/facturas/facturas';

export const routes: Routes = [
    {path: 'facturas', component: Facturas},
    {path: '', redirectTo: 'facturas', pathMatch: 'full'}
];
