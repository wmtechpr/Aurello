# Demo · Aurello · Guía de trabajo

## Calidad del cambio

- **Alcance.** Revisa contraste y legibilidad de la portada con y sin las imágenes principales. Esta demo se revisa por separado del sitio y de mobiCRM.
- **Pruebas.** `npm run build`. Revisa la salida de la demo en móvil y escritorio.
- **Trabajo.** Define el caso de aceptación y el riesgo. Identifica los datos y los sistemas afectados. Respeta el diseño aprobado y divide la implementación en cambios pequeños. Si corriges un fallo, añade una prueba de regresión cuando sea viable. En UI revisa el recorrido y la accesibilidad en los tamaños admitidos. Para documentación verifica rutas, enlaces y diferencias.
- **Revisión.** Con código usa `/ponytail-review` antes del commit. En cambios de riesgo revisa también el último commit en sesión nueva. Para acceso, sesiones o credenciales aplica `/security-review`. En hitos, `/ponytail-audit` y `/ponytail-debt` en contexto nuevo, con revisión de seguridad si hay riesgo.
- **Entrega.** Corrige fallos graves y repite los controles. Distingue pruebas ejecutadas, revisión manual y pendientes. Conserva las aprobaciones locales. Si falta una herramienta, registra qué pudiste comprobar. No publiques ni uses subagentes sin petición expresa. Si trabajas en la carpeta común `Projects/`, consulta `CALIDAD.md` en su raíz para el detalle y los hitos de revisión.
