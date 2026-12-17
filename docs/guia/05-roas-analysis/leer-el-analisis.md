---
id: roas-leer-analisis
orden: 2
titulo: ROAS Analysis · Leer el análisis
seccion: roas-analysis
video: /guia/05-roas-analisis.mp4
duracion: ~2 min
actualizado: 2026-12-17
---

# Leer el análisis

## Para qué sirve
Saber si el cliente va en objetivo de ROAS en el periodo elegido, dónde falla (tipo, mercado, campaña) y por qué (tasa de conversión, valor por conversión o CPC). Son las pestañas **Resumen**, **Tipos y mercados**, **Campañas** y **Desperdicio**.

## Qué ves en pantalla
- **Resumen**: tarjetas de **Total**, **Marca**, **Genéricas** y **Demand Gen**, y debajo **España**, **Europa** y **América**. Cada tarjeta tiene el ROAS, el objetivo (**obj.**), el % del objetivo, el estado (**Cumple**, **En riesgo**, **No cumple**, **Datos insuficientes** o **Sin objetivo**), la variación **vs anterior** y **vs año ant.**, la inversión y el valor. Después, **Acumulado** del año y **ROAS semanal total vs objetivo (12 semanas)**.
- **N aviso(s) del análisis** (desplegable, arriba): avisos sobre los datos, por ejemplo campañas excluidas o cuentas sin acceso.
- **Tipos y mercados**: **ROAS por tipo × mercado** y **Qué explica el ROAS: tasa de conversión × valor por conversión ÷ CPC**.
- **Campañas**: tabla de todas las campañas con su estado y métricas.
- **Desperdicio**: términos de búsqueda y palabras clave de una cuenta, con su ROAS en la última columna.

## Tarea: ver si el cliente va en objetivo
1. Elige el cliente, el canal y el periodo (**30 d** es lo habitual para una revisión).
2. En **Resumen**, la tarjeta **Total** dice si el cliente cumple. El objetivo del periodo es el del Excel prorrateado por días; el de los mercados es el anual.
3. Mira qué tipo o mercado tira hacia abajo: la tarjeta en rojo con más inversión es la prioridad.
4. En **Acumulado**, la columna **Necesario resto del año** dice qué ROAS hace falta de aquí a diciembre, con la inversión del plan, para cerrar en el objetivo anual (*ya alcanzado* si ya se ha conseguido).

**Errores frecuentes:**
- **Sin objetivo** en un mercado o tipo: el Excel no tiene objetivo para ese grupo. En Bing y Meta pasa con tipos y campañas, porque solo hay objetivo de canal.
- **Datos insuficientes**: la campaña tiene pocas conversiones y poco peso; no se juzga.

## Tarea: entender por qué un tipo o mercado no cumple
1. Abre **Tipos y mercados**.
2. En **ROAS por tipo × mercado** localizas la combinación que falla (por ejemplo, Genéricas en Europa).
3. En **Qué explica el ROAS…**, cada fila descompone el ROAS en **Tasa de conv.**, **Valor / conv.** y **CPC** frente a su **Referencia**, y la columna **Diagnóstico** dice qué factor resta más (en rojo). Los tipos y el total se comparan con el plan del Excel; los mercados, con el periodo anterior.

## Tarea: encontrar las campañas que no cumplen
1. Abre **Campañas**.
2. Filtra con **Filtrar por nombre…** y los selectores de tipo, mercado, estado y cuenta. Por ejemplo, estado **No cumple**.
3. Ordena por **Inversión** para ver primero las que más pesan. Columnas útiles:
   - **% obj.**: ROAS frente a su objetivo.
   - **Peso tipo**: peso en la inversión de su tipo.
   - **Cuota impr.**, **Perd. presup.** y **Perd. ranking**: si pierde impresiones y por qué.
   - **tROAS Google**: el ROAS objetivo puesto en la puja de Google Ads, para compararlo con el del Excel.

## Tarea: encontrar palabras clave con ROAS bajo
1. Abre **Desperdicio** y elige la cuenta y, si quieres, las campañas. Solo salen las campañas que entran en el análisis del cliente.
2. Elige **Términos de búsqueda** o **Palabras clave** y ordena por **ROAS**. En ámbar salen los que están por debajo del objetivo de su campaña; al pasar el ratón ves el valor de conversión y el objetivo.
3. En rojo salen los que han gastado al menos 2 veces el CPA de referencia sin conversiones. Puedes copiarlos como negativas o exportarlos; el **CSV** añade el valor de conversión, el ROAS y el ROAS objetivo.

Paso a paso y vídeo: [Desperdicio](../03-cpc-analysis/desperdicio.md).

## Tarea: cambiar de canal (Google Ads, Bing y Meta)
1. Arriba a la derecha, pulsa **Bing** o **Meta** (solo salen si el cliente los tiene configurados; ver [Configurar un cliente](configurar-cliente.md#tarea-conectar-bing-y-meta)).
2. **Resumen**, **Tipos y mercados** y **Campañas** funcionan igual, con estas diferencias:
   - **Bing** se lee de la hoja de Google del cliente. Solo tiene objetivo anual de canal: los mercados se comparan con él y los tipos y campañas salen **Sin objetivo**.
   - **Meta** se lee de BigQuery y solo cuenta las campañas de la categoría Venta (no los boosts orgánicos). La cuenta factura en USD y se pasa a EUR con el tipo medio del BCE. No tiene tipos de campaña; mercados y campañas se comparan con el objetivo del canal.
3. **Desperdicio**, **Camino al objetivo**, **Alertas** y **Análisis IA** de momento solo funcionan con Google Ads.

**Errores frecuentes:**
- **«La hoja de Bing llega hasta el…»** o **«La tabla de Meta llega hasta el…»** en los avisos: los últimos días todavía no están cargados en la fuente; cuentan como sin datos.
- Un error al leer Bing o Meta suele indicar que la hoja o la tabla ya no están compartidas con la cuenta de servicio; el mensaje dice con qué correo compartirlas.

## Guion del vídeo
Vídeo: `/guia/05-roas-analisis.mp4` · 2 min · demo: cliente Viajes Aurora con objetivos y Bing configurados.

### Escena 1 — Resumen
**Voz:** «En el resumen ves de un vistazo si el cliente cumple su objetivo de ROAS: en total, por tipo de campaña y por mercado. Cada tarjeta compara con el periodo anterior y con el mismo periodo del año pasado.»
**Pantalla:** ROAS Analysis → cliente Viajes Aurora → «30 d» → resaltar la tarjeta Total → resaltar la fila de mercados.

### Escena 2 — Acumulado del año
**Voz:** «Debajo, el acumulado del año te dice qué ROAS necesitas el resto del año para cerrar en objetivo.»
**Pantalla:** bajar a «Acumulado» → resaltar la columna «Necesario resto del año».

### Escena 3 — Por qué no cumple
**Voz:** «En Tipos y mercados ves dónde falla y por qué: si es la tasa de conversión, el valor por conversión o el CPC.»
**Pantalla:** pestaña «Tipos y mercados» → resaltar la matriz → resaltar la columna «Diagnóstico».

### Escena 4 — Campañas
**Voz:** «En Campañas filtras las que no cumplen y las ordenas por inversión para empezar por las que más pesan.»
**Pantalla:** pestaña «Campañas» → filtrar estado «No cumple» → ordenar por «Inversión».

### Escena 5 — Otros canales
**Voz:** «Si el cliente tiene Bing o Meta configurados, cambias de canal aquí arriba y lees el análisis igual, frente al objetivo de cada canal.»
**Pantalla:** pulsar «Bing» → resaltar la tarjeta Total → volver a «Google Ads».
