# OSU · Programación de compras

Calendario para programar las compras de insumos según lo acordado con cada proveedor.

| Capa | Dónde | Qué hace |
|---|---|---|
| Base de datos | Google Sheet | `Compras insumos` (AppSheet, solo lectura) y `CP_Programacion` (la programación) |
| Cerebro | Apps Script, proyecto independiente | Lee, aplica las reglas, valida y guarda |
| Visualización | Este repositorio, con GitHub Pages | Pendientes a la izquierda, calendario a la derecha y tablero de control |

Este repositorio es público: no guardes aquí datos de compras. La página se conecta sola con la URL de `CEREBRO` (en `app.js`) y no hay clave: quien abra la página puede ver y programar compras.

## Reglas
- **Entregada**: tiene *Firma entregado*. No aparece por programar.
- **Por programar**: no tiene firma, no está anulada y le falta cantidad por programar.
- **Programada**: tiene día en `CP_Programacion` o, si no, *Fecha de entrega compras* en AppSheet.
- **Atrasada**: su día ya pasó y no se ha marcado que llegó.
- **Llegó, sin firma**: se marcó *Ya llegó* o tiene *Cantidad que llega* en AppSheet.

## Poner en marcha
1. Settings › Pages › Deploy from a branch › `main` / `(root)`.
2. Poner la URL `/exec` del Apps Script en `CEREBRO`, al inicio de `app.js`.
3. Opcional: en ⚙ cada persona escribe su nombre, que queda en los cambios que haga.

Al cambiar `app.js` o `styles.css`, actualiza el `?v=` en `index.html`.
