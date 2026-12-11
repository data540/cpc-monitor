---
id: overview
titulo: Overview
seccion: overview
video: /guia/01-overview.mp4
duracion: ~2 min
actualizado: 2026-12-11
---

# Overview

## Para qué sirve
Ver todas las campañas de las cuentas marcadas con su CPC frente al techo, su cuota de impresiones y su ROAS, y cambiar el techo de CPC sin entrar en Google Ads.

## Qué ves en pantalla
- Tarjetas **Campaigns** (con el número de alertas), **Total Clicks**, **Total Cost** y **Avg IS**.
- Periodo: **7 días**, **30 días**, **90 días** o **Personalizado** (con fechas de inicio y fin).
- **☰ LIST** y **⊞ GRID**: tabla o tarjetas por campaña.
- Tabla **Top Campaigns** con buscador **Buscar campaña...**, botones de nivel (**ALERTA**, **AVISO**, **INFO**, **ACTIVE**) y **Filtros** numéricos.
- Columnas: **Campaña**, **CPC Techo**, **CPC Actual**, **Uso %**, **Clics**, **Impresiones**, **CTR**, **Coste**, **IS**, **Top IS**, **Abs Top IS**, **ROAS Obj**, **ROAS Real**, **Presup. diario**, **Coste estimado**, **% Gasto/Est.** y **Estado**. Se ordenan con clic en la cabecera y se ensanchan arrastrando el borde.

Los datos se vuelven a leer solos cada 6 horas; para forzarlo, **↻ Actualizar** en la barra lateral.

## Tarea: encontrar las campañas con problemas
**Cuándo usarlo:** revisión diaria o semanal de las cuentas.

1. Marca las cuentas en la barra lateral y elige el periodo.
2. Pulsa **ALERTA** (y si quieres **AVISO**) para ver solo esas campañas. Los botones se combinan; vuelve a pulsar para quitarlos.
3. Ordena por **Uso %**: las que están en rojo (95 % o más) van pegadas al techo.
4. Para filtros más finos, pulsa **Filtros**, elige columna, operador (**>** o **<**) y **Valor**, y pulsa **Añadir**. Por ejemplo, *Coste > 500*. Puedes añadir varios.

**Cómo leer las columnas de presupuesto:** **Coste estimado** es el presupuesto diario por los días del periodo, y **% Gasto/Est.** compara lo gastado con ese estimado (rojo por encima del 100 %).

**Errores frecuentes:**
- **«No hay campañas que coincidan con los filtros aplicados»**: quita filtros o botones de nivel.
- **«SIN CAMPAÑAS TARGET_ROAS»**: las cuentas marcadas no tienen campañas con estrategia de ROAS objetivo; Overview solo muestra esas.

## Tarea: cambiar el techo de CPC de varias campañas
**Cuándo usarlo:** quieres poner el mismo techo a varias campañas (por ejemplo, subirlo en todas las de una cuenta que van al límite).

1. En la tabla, marca la casilla de las campañas. Pueden ser de cuentas distintas: cada cambio se envía a la cuenta de su campaña.
2. En la barra que aparece arriba, escribe el valor en **Nuevo CPC techo (€)** (por ejemplo, 0,85).
3. Pulsa **Enviar a Google Ads**. Verás «✓ N campañas actualizadas» y la tabla se recarga. Si alguna cuenta falla, el mensaje sale en rojo con el error de esa cuenta y las demás se actualizan igual.

**Errores frecuentes:**
- **«Introduce un CPC techo válido (ej: 0.85)»**: el valor está vacío o no es un número mayor que cero.
- **«Error: …»**: Google Ads ha rechazado el cambio; el mensaje dice por qué (por ejemplo, la estrategia está en la MCC y no se puede editar desde la cuenta).

## Tarea: ver el detalle de una campaña
1. Pulsa el nombre de la campaña en la tabla (o la tarjeta en **⊞ GRID**).
2. Verás:
   - **Métricas actuales**: techo, CPC, **Uso del Techo**, clics, impresiones, CTR, coste, IS y ROAS frente al objetivo.
   - **Evolución histórica** y **Evolución Impression Share**, con la línea del mínimo de IS.
   - **Distribución de CPC**: cómo se reparten los CPC (**Distribución**) y cómo varían por hora o semana (**Análisis Horario** / **Análisis Semanal**).
   - **✦ Recomendación Experto** (ver la tarea siguiente).
3. **← Volver** te devuelve a la tabla.

## Tarea: aplicar la recomendación de techo de una campaña
**Cuándo usarlo:** no tienes claro cuánto subir o bajar el techo de una campaña.

1. Abre el detalle de la campaña.
2. En **✦ Recomendación Experto** verás el **Techo CPC recomendado**, el tipo de propuesta (por ejemplo, *Subir — tráfico rentable perdido* o *Mantener — cuello de botella es el presupuesto*), la confianza (**Confianza alta**, **Confianza media** o **Datos limitados**) y el **Razonamiento**.
3. Si estás de acuerdo, pulsa **Aplicar recomendación**. Revisa en **Confirmar cambio de techo CPC** la campaña, el **Techo actual**, el **Nuevo techo** y la **Variación**, y pulsa **Confirmar**.
4. **Recalcular** vuelve a pedir la recomendación; **Reintentar** aparece si ha fallado.

**Errores frecuentes:** si la recomendación es *Mantener — cuello de botella es el presupuesto*, subir el techo no sirve: la campaña está limitada por presupuesto (míralo en [IS Monitor](../02-is-monitor/is-monitor.md)).

## Guion del vídeo
Vídeo: `/guia/01-overview.mp4` · 2 min · demo: Viajes Aurora, cuenta «01. Viajes Aurora ES».

### Escena 1 — Tarjetas y periodo
**Voz:** «Overview te enseña todas las campañas de las cuentas que has marcado. Arriba, el resumen: campañas, clics, coste y cuota de impresiones media. Puedes cambiar el periodo a siete, treinta o noventa días.»
**Pantalla:** Overview con la cuenta ES → resaltar las cuatro tarjetas → pulsar «7 días» y volver a «30 días».

### Escena 2 — Encontrar problemas
**Voz:** «Para ir a lo urgente, filtra por Alerta y ordena por uso del techo. En rojo están las campañas pegadas a su techo de CPC.»
**Pantalla:** pulsar «ALERTA» → ordenar por «Uso %» → resaltar una fila en rojo.

### Escena 3 — Cambiar techos
**Voz:** «Para cambiar el techo de varias campañas, márcalas, escribe el nuevo techo y pulsa Enviar a Google Ads.»
**Pantalla:** marcar dos campañas → escribir 0,85 en «Nuevo CPC techo (€)» → resaltar «Enviar a Google Ads».

### Escena 4 — Detalle y recomendación
**Voz:** «Si pulsas una campaña ves su evolución, la distribución del CPC y la recomendación experta, con el techo propuesto y el razonamiento. Con Aplicar recomendación lo cambias en Google Ads tras confirmar.»
**Pantalla:** quitar el filtro → pulsar una campaña → bajar hasta «✦ Recomendación Experto» → resaltar «Techo CPC recomendado» y «Aplicar recomendación».
