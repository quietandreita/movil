import type { Servicio } from "@/tipos/catalogos";
import type { RenglonFormulario } from "@/tipos/cotizaciones";


// Define los datos calculados de cada servicio
export interface RenglonCalculado {
  id_servicio: number;
  nombre: string;
  cantidad: number;
  precio_unitario: number;
  subtotal: number;
}


// Redondea un valor a dos decimales
const redondear = (valor: number) => Math.round(valor * 100) / 100;


/**
 * Vista previa de importes mientras se captura la cotización (ALG-06).
 * Es solo informativa: al guardar, el servidor recalcula todo con los precios del catálogo.
 */

// Calcula los subtotales y el total de la cotización
export function calcularCotizacion(
  renglones: RenglonFormulario[],
  servicios: Servicio[],
): { renglones: RenglonCalculado[]; total: number } {
  const calculados = renglones.map((renglon) => {
    const servicio = servicios.find((item) => item.id_servicio === renglon.id_servicio);
    const precio = servicio ? Number(servicio.precio_base) : 0;
    return {
      id_servicio: renglon.id_servicio,
      nombre: servicio?.nombre ?? "Servicio",
      cantidad: renglon.cantidad,
      precio_unitario: precio,
      subtotal: redondear(precio * renglon.cantidad),
    };
  });

  // Suma los subtotales para obtener el total
  const total = redondear(calculados.reduce((suma, renglon) => suma + renglon.subtotal, 0));
  return { renglones: calculados, total };
}