import { CommonModule } from '@angular/common';
import { Component, inject, OnInit, signal } from '@angular/core';
import { FacturasService } from '../../services/facturas';
import { jsPDF } from 'jspdf';

@Component({
  selector: 'app-facturas',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './facturas.html',
  styleUrl: './facturas.css',
})
export class Facturas implements OnInit {
  private facturasService = inject(FacturasService);
  listaFacturas = signal<any[]>([]);
  facturaSeleccionada = signal<any | null>(null);

  ngOnInit() {
    this.facturasService.listarFacturas().subscribe({
      next: (datos) => {
        this.listaFacturas.set(datos);
        // Carga automáticamente el detalle de la primera factura debajo de la tabla
        if (datos.length > 0) {
          this.verDetalle(datos[0].id);
        }
      },
      error: () => alert('No se pudieron cargar las facturas'),
    });
  }

  verDetalle(idFactura: number) {
    this.facturasService.obtenerFacturaCompleta(idFactura).subscribe({
      next: (factura) => this.facturaSeleccionada.set(factura),
      error: () => alert('Error al cargar el detalle de la factura'),
    });
  }

  generarReportePdf(idFactura: number) {
    this.facturasService.obtenerFacturaCompleta(idFactura).subscribe({
      next: (factura) => {
        if (factura) {
          this.facturaSeleccionada.set(factura);
          this.crearPdf(factura);
        } else {
          alert('Factura no encontrada');
        }
      },
      error: () => alert('Error al conectar con la API'),
    });
  }

  private crearPdf(factura: any) {
    const doc = new jsPDF();
    const { empresa = {}, cliente = {}, detalles = [], pagos = [] } = factura;

    const texto = (
      txt: string,
      x: number,
      y: number,
      size = 10,
      negrita = false,
      align: any = 'left'
    ) => {
      doc.setFont('helvetica', negrita ? 'bold' : 'normal');
      doc.setFontSize(size);
      doc.text(txt, x, y, { align });
    };
    const dinero = (valor: any) => `$${Number(valor || 0).toFixed(2)}`;

    let y = 20;

    // Encabezado Empresa
    doc.setTextColor(33, 37, 41);
    texto(empresa.razon_social || 'EMPRESA S.A.', 15, y, 15, true);
    texto(`RUC: ${empresa.ruc || ''}`, 15, y + 6, 9);
    texto(`Dirección: ${empresa.direccion || ''}`, 15, y + 11, 9);
    texto(`Tel: ${empresa.telefono || ''} | ${empresa.correo || ''}`, 15, y + 16, 9);

    // Recuadro Factura
    doc.setDrawColor(41, 128, 185);
    doc.setFillColor(240, 248, 255);
    doc.roundedRect(132, y - 5, 63, 24, 3, 3, 'FD');

    const numFactura = `${factura.establecimiento || '001'}-${factura.punto_emision || '001'}-${factura.secuencial || '000000001'}`;
    doc.setTextColor(41, 128, 185);
    texto('FACTURA', 163.5, y + 2, 12, true, 'center');
    doc.setTextColor(33, 37, 41);
    texto(`N°: ${numFactura}`, 163.5, y + 9, 10, true, 'center');
    texto(`Fecha: ${factura.fecha_emision || ''}`, 163.5, y + 15, 9, false, 'center');

    // Datos Cliente
    y += 28;
    doc.line(15, y, 195, y);
    y += 7;

    doc.setTextColor(41, 128, 185);
    texto('DATOS DEL CLIENTE', 15, y, 10, true);
    y += 6;

    doc.setTextColor(33, 37, 41);
    texto(`Cliente: ${cliente.nombres || ''}`, 15, y);
    texto(`RUC / CI: ${cliente.identificacion || ''}`, 132, y);
    y += 6;
    texto(`Dirección: ${cliente.direccion || ''}`, 15, y);
    texto(`Correo: ${cliente.correo || ''}`, 132, y);

    // Tabla de Productos
    y += 12;
    doc.setFillColor(41, 128, 185);
    doc.rect(15, y, 180, 8, 'F');

    doc.setTextColor(255, 255, 255);
    texto('CANT.', 18, y + 5.5, 9, true);
    texto('DESCRIPCIÓN', 37, y + 5.5, 9, true);
    texto('P. UNIT.', 155, y + 5.5, 9, true, 'right');
    texto('SUBTOTAL', 192, y + 5.5, 9, true, 'right');

    y += 8;
    doc.setTextColor(33, 37, 41);

    for (const [i, item] of detalles.entries()) {
      if (i % 2 === 1) {
        doc.setFillColor(248, 249, 250);
        doc.rect(15, y, 180, 7, 'F');
      }

      const desc = String(item.descripcion || item.producto_nombre || '').slice(0, 50);
      const sub = item.subtotal ?? item.cantidad * item.precio_unitario;

      texto(String(item.cantidad || 0), 20, y + 5, 9);
      texto(desc, 37, y + 5, 9);
      texto(dinero(item.precio_unitario), 155, y + 5, 9, false, 'right');
      texto(dinero(sub), 192, y + 5, 9, false, 'right');
      y += 7;
    }

    doc.line(15, y, 195, y);
    y += 8;

    // Forma de Pago y Totales
    if (pagos.length > 0) {
      texto('FORMA DE PAGO:', 15, y, 9.5, true);
      pagos.forEach((p: any, i: number) => {
        texto(`• ${p.forma_pago}: ${dinero(p.valor)}`, 15, y + 5 + i * 5, 9);
      });
    }

    texto('Subtotal:', 160, y, 10, false, 'right');
    texto(dinero(factura.subtotal), 192, y, 10, false, 'right');

    texto('IVA (15%):', 160, y + 6, 10, false, 'right');
    texto(dinero(factura.iva), 192, y + 6, 10, false, 'right');

    doc.setFillColor(240, 248, 255);
    doc.rect(135, y + 9, 60, 8, 'F');
    doc.setTextColor(41, 128, 185);
    texto('TOTAL:', 160, y + 14.5, 11, true, 'right');
    texto(dinero(factura.total), 192, y + 14.5, 11, true, 'right');

    // Pie de página
    doc.setTextColor(130);
    texto('Gracias por su preferencia - Comprobante generado con jsPDF', 105, 280, 8.5, false, 'center');

    doc.save(`Factura_${numFactura}.pdf`);
  }
}