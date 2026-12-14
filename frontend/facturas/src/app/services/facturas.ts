import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';

@Injectable({
  providedIn: 'root'
})
export class FacturasService {
  private http = inject(HttpClient);
  private url = 'http://localhost/TareaSemana7/backend/api.php';

  listarFacturas() {
    return this.http.get<any[]>(`${this.url}?accion=facturas`);
  }

  obtenerFacturaCompleta(id: number) {
    return this.http.get<any>(`${this.url}?accion=factura_completa&id=${id}`);
  }
}