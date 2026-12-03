# Diana Fiesta

Prototipo funcional para digitalizar la venta de entradas, reservas de mesas, operaciones de puerta, barra, inventario, relacionadores y control administrativo de Diana by Loft.

## Rutas

- `/` — página pública, eventos, entradas y mesas.
- `/administrador/` — caja, comprobantes, métricas, precios, inventario y usuarios.
- `/puerta/` — búsqueda de compras, entrega de manillas y venta directa.
- `/barra/` — punto de venta, consumo de mesas e inventario.
- `/relacionador/` — código, ventas atribuidas y puntos.

## Estado actual

Esta versión es una demo frontend completamente interactiva para revisión con los propietarios. No existe todavía autenticación, base de datos ni procesamiento real de pagos, pero los flujos pueden recorrerse de principio a fin con datos simulados.

La demo guarda los cambios en `localStorage`: una compra creada desde la página pública aparece en Administración, puede aprobarse y luego entregarse desde Puerta. Las ventas de Barra descuentan inventario y saldo de mesas. Desde `/administrador/#qr` puede restaurarse el estado inicial.

### Funciones disponibles en la demo

- Compra de entradas y reserva de mesas con carga de comprobante.
- Aprobación o rechazo manual de pagos.
- Eventos, precios, cupos y estados de mesas editables.
- Venta presencial y entrega de manillas en Puerta.
- Punto de venta de Barra, carrito, métodos de pago y consumo de mesa.
- Inventario, alertas de stock y ajustes de existencias.
- Usuarios, relacionadores, códigos, puntos y ventas atribuidas.
- Reportes por evento y exportación CSV.
- Configuración visual del QR de pago.
- Gestión de empresa: resumen por noche, compromisos, pagos pendientes y registro de operaciones.
- Presupuesto por evento y categoría, comparado con los gastos comprometidos y pagados.
- Empleados, cargos, salarios de referencia mensuales o por noche, turnos y pagos parciales.
- Sueldos mensuales únicos por empleado y período, registrados como gastos generales.
- Inventario general (bebidas, manillas, insumos, limpieza y equipos), ubicación, costo promedio y alertas.
- Compras con proveedor, gastos generales o por evento, cuentas por pagar y comprobantes locales.

### Nuevas vistas administrativas

En `/administrador/` están las secciones `#empresa`, `#presupuesto`, `#empleados`, `#gastos` y `#inventario`. El selector superior cambia la noche activa. Los gastos generales y sueldos mensuales no se duplican automáticamente en cada evento.

Los comprobantes admiten PNG, JPG, WebP o PDF de hasta 1 MB y permanecen en el navegador. Esta demo no debe utilizarse con datos laborales reales: no tiene autenticación ni almacenamiento privado. Las cifras son registros operativos; no se calculan impuestos ni beneficios sociales. La caja excluye el consumo ya cubierto por el saldo de una mesa; solo suma cobros adicionales.

Las compras incrementan stock y registran su obligación una sola vez. Pagar una compra pendiente no vuelve a incrementar existencias. El costo de inventario es un promedio ponderado; las ventas guardan el costo unitario del momento.

### Verificación

```bash
node --test tests/business.test.cjs
```

La implementación productiva propuesta usa Next.js y Supabase, con autenticación por rol, almacenamiento privado de comprobantes, políticas RLS y registros de auditoría.

## Desarrollo local

La aplicación es estática y se sirve desde `dist/`. Puede abrirse con cualquier servidor estático. Por ejemplo:

```bash
python3 -m http.server 3000 --directory dist
```

## Documentación

- [Especificación funcional](docs/ESPECIFICACION_FUNCIONAL.md)
- [Propuesta detallada en Word](docs/Propuesta_Sistema_Digital_Diana.docx)
- [Presentación para propietarios en PowerPoint](docs/Presentacion_Diana_Sistema_Digital.pptx)
- [Presentación para propietarios en PDF](docs/Presentacion_Diana_Sistema_Digital.pdf)

## Diseño del panel administrativo

La administración utiliza una escala tipográfica uniforme (Inter con cifras tabulares), fondos grafito y rojo en las acciones principales. La navegación se agrupa por operación, empresa y configuración. El resumen muestra comprobantes pendientes, presupuesto, pagos, ventas e inventario según el evento seleccionado; no simula actividad en tiempo real. Los estilos están en `dist/panel-admin.css` y solo se cargan en `/administrador/`.

El rediseño conserva los formularios y la persistencia local de la demo. Los paneles de puerta, barra y relacionadores conservan su diseño anterior.

## Landing pública

La portada utiliza una composición editorial con fotografía, negro grafito y rojo Diana, títulos contenidos y cifras uniformes. La agenda muestra únicamente fechas publicadas que no han pasado (zona horaria de Bolivia). Entradas y mesas tienen selectores de fecha independientes; sus precios no se mezclan. El total de entradas se actualiza al cambiar fecha o cantidad, y admite hasta doce entradas por solicitud.

El plano muestra disponibilidad por noche. “Tu selección” aparece debajo únicamente después de elegir una mesa y se limpia al cambiar la fecha del plano. La reserva conserva su mesa, importe y fecha aunque se explore el formulario de entradas antes de continuar.

Se conservan QR de demostración, carga de comprobante, código opcional de relacionador, archivo de eventos, mapa, redes e información legal. Las fotografías del club y del archivo son ilustrativas; deben sustituirse por material aprobado de Diana para producción. No se añadieron pagos reales ni backend.

Verificación del rediseño: vista de escritorio y móvil de 390 px; menú móvil; diez entradas VIP y total del pago; dos eventos de prueba con precios y mesas ocupadas diferentes; cambio entre entradas y reservas; cierre de formularios y privacidad. Las pruebas de gestión se ejecutan con `node --test tests/business.test.cjs`.
