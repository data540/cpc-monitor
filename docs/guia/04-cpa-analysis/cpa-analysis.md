---
id: cpa-analysis
titulo: CPA Analysis
seccion: cpa-analysis
video: /guia/04-cpa-analysis.mp4
duracion: ~3 min
actualizado: 2026-12-11
---

# CPA Analysis

## Para qué sirve
Analizar las campañas que pujan por CPA objetivo o Maximizar conversiones: cuánto se desvían de su CPA de referencia, dónde se va el gasto sin conversiones, qué pasaría si cambias el objetivo y qué recomienda la IA.

## Qué ves en pantalla
- Cabecera con el periodo y el periodo con el que se compara (el anterior de igual duración).
- Periodo: **7 d**, **14 d**, **30 d**, **90 d**, **180 d** o **365 d**.
- **Conv. principales** o **Todas las conv.**: qué conversiones se cuentan.
- **Solo CPA** o **Todas**: solo campañas que pujan por CPA, o todas.
- Buscador **Buscar campaña…**.
- Pestañas **Resumen**, **Campañas**, **Segmentos**, **Desperdicio**, **Simulador**, **Alertas** (con el número de alertas) y **Análisis IA**.
- En las pestañas de detalle, un selector de cuenta (si has marcado varias) y otro de campañas (**Todas las campañas CPA**).

Todas las tablas se ordenan con clic en la cabecera.

## Tarea: revisar las campañas que pujan por CPA
**Cuándo usarlo:** revisión periódica de una cuenta de captación (leads, altas, ventas con CPA).

1. Marca las cuentas en la barra lateral y elige el periodo.
2. En **Resumen**, mira los KPIs (**Coste**, **Conversiones**, **CPA real**, **CPA referencia**, **Desviación**…) frente al periodo anterior, y la **Evolución del CPA** (barras de conversiones diarias, línea del CPA medio de 7 días y línea discontinua de referencia). Los últimos días pueden estar incompletos por el retraso de las conversiones.
3. El **Semáforo de campañas** cuenta cuántas están **En objetivo (≤ +20 %)**, **Por encima (+20 % a +50 %)** y **Muy por encima o sin conversiones**.
4. En **Campañas**:
   - El gráfico **Gasto frente a desviación del CPA** sitúa cada campaña: abajo a la derecha (mucho gasto y CPA bajo la referencia) → escalar; arriba a la derecha (mucho gasto y CPA alto) → prioridad para optimizar.
   - En la tabla, filtra con **Filtrar por nombre…** y el selector de estados: **Activas**, **Pausadas**, **En aprendizaje**, **Limitadas**, **Mal configuradas**, **CPA > referencia +20 %** o **Gasto sin conversiones**.
   - **Cambios recientes (últimos 30 días)** lista los cambios hechos en las campañas, útil para explicar saltos de CPA.

## Tarea: ver en qué segmentos se encarece el CPA
1. Abre **Segmentos** y elige cuenta y campañas.
2. **CPA por hora y día de la semana**: mapa de calor; cambia entre **CPA**, **Conversiones** y **Coste**. Verde es mejor que la referencia y rojo, más del 150 % o gasto sin conversiones.
3. Debajo, el CPA por **dispositivo**, **red**, **ubicación (región)**, **edad**, **sexo** y **audiencias**.
4. **Conversiones por acción** muestra qué acciones de conversión suman; filtra con **Filtrar por nombre de acción…**.

## Tarea: encontrar gasto sin conversiones y exportarlo
**Cuándo usarlo:** limpieza de términos de búsqueda o palabras clave que gastan sin convertir.

1. Abre **Desperdicio** y elige **Términos de búsqueda** o **Palabras clave**.
2. Arriba ves **Gasto analizado**, **Gasto sin conversiones**, **% sin conversiones** y cuántos tienen **Con gasto ≥ 2 × ref. sin conv.**, y el gráfico **Dónde se concentra el gasto sin conversiones**.
3. Filtra la tabla por texto, por estado y con **Solo sin conversiones**. **Limpiar filtros** lo quita todo.
4. Para llevártelo:
   - **Copiar N negativas [exacta]** copia al portapapeles los términos marcados, en concordancia exacta, listos para pegar en Google Ads.
   - **CSV**: todas las columnas, para Excel en español (separador `;`).
   - **TXT**: un término por línea, sin duplicados.

Las exportaciones respetan los filtros y el orden de la tabla, sin el límite de filas de la pantalla.

La misma pestaña está en CPC Analysis y ROAS Analysis, con su métrica en la última columna: [Desperdicio](../03-cpc-analysis/desperdicio.md).

## Tarea: simular un cambio de CPA objetivo o presupuesto
1. Abre **Simulador** y elige en **Simulación de Google** la campaña y el tipo (**CPA objetivo** o **Presupuesto**).
2. En **Escenarios**, cada fila es un valor posible con su **Coste**, **Conversiones**, **CPA resultante**, **Δ conv.**, **Δ coste** y **CPA marginal**. La fila marcada *actual* es la de hoy.
3. Fíjate en el **CPA marginal**: lo que cuesta cada conversión adicional al subir el objetivo. Si es mucho mayor que lo que vale una conversión para el negocio, no compensa.

**Errores frecuentes:** **«Google no ofrece simulaciones para estas campañas…»**: necesitan historial suficiente pujando por CPA o con ese presupuesto.

## Tarea: revisar las alertas
**Alertas** lista los avisos automáticos (**CRÍTICO**, **AVISO**, **INFO**) con su cuenta y campaña. Filtra con **Todas**, **Críticas**, **Avisos** o **Info**. Las mismas alertas salen en la sección [Alerts](../07-alerts/alerts.md).

## Tarea: pedir el diagnóstico a la IA y descargar el informe
1. Abre **Análisis IA**. En **Modelo de IA** elige el modelo.
2. Pulsa **✦ Analizar con IA**. Tarda uno o dos minutos: descarga segmentos, desperdicio y simulaciones y los analiza.
3. Verás **Salud CPA**, **Avisos del experto**, **Diagnóstico por campaña**, **CPA objetivo sugerido** (**Actual**, **Sugerido** y **Motivo**), **Recomendaciones**, **Qué no tocar por ahora** y **Coste del análisis**.
4. **Abrir informe** lo abre en otra pestaña; **⬇ Descargar HTML** lo guarda para enviarlo. **↻ Volver a analizar** repite el análisis.

**Errores frecuentes:**
- **«Selecciona una o varias cuentas en el panel izquierdo»**: marca alguna cuenta.
- **«No hay campañas con CPA objetivo o Maximizar conversiones. Cambia el filtro a "Todas".»**: la cuenta no puja por CPA; pulsa **Todas** para verla igualmente.

## Guion del vídeo
Vídeo: `/guia/04-cpa-analysis.mp4` · 3 min · demo: Viajes Aurora, cuenta «04. Viajes Aurora Leads».

### Escena 1 — Resumen
**Voz:** «CPA Analysis es para las campañas que pujan por CPA. En el resumen comparas el periodo con el anterior y ves cuántas campañas van en objetivo, por encima o muy por encima.»
**Pantalla:** CPA Analysis con la cuenta de leads → «30 d» → resaltar KPIs → resaltar «Semáforo de campañas».

### Escena 2 — Campañas
**Voz:** «En Campañas, el gráfico cruza gasto y desviación: lo de arriba a la derecha es lo primero que hay que optimizar. La tabla se filtra por estado, por ejemplo las que superan la referencia en más de un veinte por ciento.»
**Pantalla:** pestaña «Campañas» → resaltar el gráfico → abrir el selector de estados → elegir «CPA > referencia +20 %».

### Escena 3 — Segmentos
**Voz:** «En Segmentos ves a qué horas y en qué días se encarece el CPA, y cómo cambia por dispositivo, región, edad o audiencia.»
**Pantalla:** pestaña «Segmentos» → resaltar el mapa de calor → bajar a «CPA por dispositivo».

### Escena 4 — Desperdicio
**Voz:** «En Desperdicio tienes los términos de búsqueda que gastan sin convertir. Puedes copiar las negativas en exacta o exportar la lista a CSV o TXT.»
**Pantalla:** pestaña «Desperdicio» → marcar «Solo sin conversiones» → resaltar «Copiar N negativas [exacta]» → resaltar «CSV» y «TXT».

### Escena 5 — Simulador
**Voz:** «El simulador usa las simulaciones de Google: para cada CPA objetivo ves conversiones, coste y el CPA marginal, lo que cuesta cada conversión extra.»
**Pantalla:** pestaña «Simulador» → resaltar la fila «actual» → resaltar la columna «CPA marginal».

### Escena 6 — Análisis IA
**Voz:** «Y en Análisis IA la herramienta te da un diagnóstico por campaña, el CPA objetivo que sugiere y las recomendaciones, con un informe que puedes descargar.»
**Pantalla:** pestaña «Análisis IA» → mostrar un resultado ya calculado → resaltar «CPA objetivo sugerido» → resaltar «⬇ Descargar HTML».
