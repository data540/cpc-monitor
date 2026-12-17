---
id: cpc-analysis
titulo: CPC Analysis
seccion: cpc-analysis
video: no
actualizado: 2026-12-17
---

# CPC Analysis

## Para qué sirve
Ver qué campañas están usando casi todo su techo de CPC y cómo ha evolucionado el CPC en los últimos 30 días. También qué términos de búsqueda y palabras clave gastan sin convertir o pagan un CPC alto.

## Qué ves en pantalla
Hay dos pestañas: **Techo de CPC** y **Desperdicio**.

En **Techo de CPC**:
- Tarjetas **CPC Medio Ponderado** (ponderado por clics), **Al Techo (>90%)** (campañas que usan más del 90 % del techo), **Coste Total** y **Total Clics** de los últimos 30 días.
- **Uso del CPC Techo por Campaña (%)**: barras con dos líneas de referencia, 70 % (ámbar) y 90 % (rojo).
- **Detalle CPC por Campaña**: **CPC Actual**, **CPC Techo** y **Margen** que queda hasta el techo.
- **Evolución CPC — últimos 30 días**.

## Tarea: detectar campañas limitadas por el techo
1. Marca las cuentas en la barra lateral.
2. En **Uso del CPC Techo por Campaña (%)**, las barras que pasan la línea roja del 90 % van al límite.
3. En **Detalle CPC por Campaña**, mira el **Margen**: si es casi cero y la campaña pierde cuota por ranking ([IS Monitor](../02-is-monitor/is-monitor.md)), es candidata a subir el techo.
4. Para cambiar el techo, ve a [Overview](../01-overview/overview.md#tarea-cambiar-el-techo-de-cpc-de-varias-campañas).

## Tarea: encontrar palabras clave con CPC alto o gasto sin conversiones
1. Abre **Desperdicio**. Elige la cuenta (si has marcado varias), las campañas y el periodo (**7 d** a **90 d**).
2. Elige **Términos de búsqueda** o **Palabras clave**.
3. Ordena por la última columna, **CPC**. En ámbar salen los que superan en más de un 50 % el **CPC medio analizado**.
4. En rojo salen los que han gastado al menos 2 veces el CPA de referencia sin conversiones. Puedes copiarlos como negativas o exportarlos.

Paso a paso y vídeo: [Desperdicio](desperdicio.md).

**Errores frecuentes:**
- **«Introduce un Customer ID y pulsa Cargar»**: no hay ninguna cuenta marcada en la barra lateral.
- Una campaña sin **CPC Techo**: su estrategia está en la MCC y la app no puede leer el límite. Apúntalo en [Config](../10-config/config.md).
