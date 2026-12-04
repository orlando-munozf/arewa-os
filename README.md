# Arewá OS

Sistema interno de ventas y finanzas de Arewá México: leads, pipeline con calificación AOS, propuestas en PDF, facturación (XML/PDF del SAT), cobranza, liquidez, resultados y alertas.

- **Dirección:** https://os.arewamx.com (privado: sesión + verificación en dos pasos).
- **Datos:** Supabase con reglas de acceso por fila. Este repositorio es público y **no contiene cifras del negocio**: tarifario, sueldos, presupuesto y precios viven en la base privada y se editan en Ajustes. Los valores del código son DEMO ficticios.
- **Construir:** `npm install` y luego `npm run build` (genera `index.html`). `npm test` corre las pruebas de cálculo.
- **Prueba de la versión web:** servir la raíz en `127.0.0.1:8766` y `python3 tests/e2e_web.py` (usa un Supabase simulado, no toca la base).
