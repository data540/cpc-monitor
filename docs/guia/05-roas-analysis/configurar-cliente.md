---
id: roas-configurar-cliente
orden: 1
titulo: ROAS Analysis · Configurar un cliente
seccion: roas-analysis
video: /guia/05-roas-configurar.mp4
duracion: ~2 min
actualizado: 2026-12-11
---

# Configurar un cliente

## Para qué sirve
Dejar listo un cliente para analizar su ROAS: sus cuentas de Google Ads con país y mercado, su Excel de objetivos y, si los tiene, Bing y Meta. Todo está en la pestaña **Configuración**.

## Qué ves en pantalla
- **Cliente**: nombre con **Renombrar**, **Borrar cliente** y **+ Nuevo cliente**.
- **Cuentas (N)**: tabla **Cuenta**, **Moneda**, **País** y **Mercado**, con **Añadir cuentas…**, la **✕** para quitar y **Guardar cuentas**.
- **Importar Excel de objetivos**: selector de archivo, **Vista previa** y **Guardar como objetivos activos**.
- **Reglas y umbrales**: cómo se clasifican las campañas, el semáforo, Bing y Meta, con **Guardar reglas**.
- **Versiones de objetivos**: los Excel importados, con **Restaurar**.

## Tarea: crear un cliente
**Cuándo usarlo:** empiezas a seguir el ROAS de un cliente nuevo.

1. En **Configuración**, pulsa **+ Nuevo cliente** (si no hay ninguno, el formulario sale directamente).
2. En **Sugerencias por nombre de cuenta**, pulsa el prefijo del cliente: añade de golpe todas sus cuentas. También puedes añadirlas una a una con **Añadir cuentas…**.
3. Escribe el **Nombre del cliente**.
4. Revisa **País** y **Mercado** de cada cuenta. El país sale del final del nombre de la cuenta: ES es España, los países americanos son América y el resto, Europa.
5. Pulsa **Crear cliente con N cuentas**. La app abre la pestaña **Objetivos** del cliente nuevo, todavía vacía: vuelve a **Configuración** para importar el Excel.

**Errores frecuentes:**
- **«Ya existe un cliente llamado…»**: elige otro nombre.
- Una cuenta no aparece en **Añadir cuentas…**: ya pertenece a otro cliente, o tu usuario no tiene acceso a ella.

## Tarea: importar el Excel de objetivos
**Cuándo usarlo:** al crear el cliente y cada vez que cambie el plan.

1. En **Importar Excel de objetivos**, elige el archivo. El formato esperado tiene las pestañas «ROAS» (plan mensual por tipo), «CR» (clics), «Objetivos ROAS» (mercados) y «META y BING».
2. Pulsa **Vista previa**. Revisa las cifras y los **Avisos de validación**. Todavía no se ha guardado nada: si cambias de pestaña, la app te avisa de que se perderá.
3. Pulsa **Guardar como objetivos activos**. Se crea una versión nueva, el análisis pasa a usarla y la app te lleva a **Objetivos** para que veas lo guardado.
4. Para volver a un Excel anterior, en **Versiones de objetivos** pulsa **Restaurar** en esa fila. La activa lleva **● activa**.

La pestaña **Objetivos** muestra lo que hay guardado: **ROAS anual por tipo de campaña (Google Ads)**, **ROAS por mercado**, los objetivos de Meta y Bing y el **Plan mensual** de cada año.

**Errores frecuentes:**
- **«Este cliente aún no tiene objetivos guardados…»** en las pestañas de análisis: falta pulsar **Guardar como objetivos activos**.
- Un aviso de validación indica qué pestaña o fila no se ha podido leer; corrige el Excel y vuelve a pulsar **Vista previa**.

## Tarea: conectar Bing y Meta
**Cuándo usarlo:** el cliente invierte también en Microsoft Ads o en Meta y quieres verlo frente a su objetivo de canal.

1. En **Reglas y umbrales**:
   - **Hoja de Bing (enlace de Google Sheets)**: pega el enlace de la hoja con los datos de Bing (incluida la pestaña, con su `gid`). La hoja debe estar compartida como Lector con la cuenta de servicio de la app.
   - **Tabla de Meta en BigQuery (proyecto.dataset.tabla)**: la tabla de Funnel con los datos de Meta, compartida como BigQuery Data Viewer con la cuenta de servicio.
2. Pulsa **Guardar reglas**. Aparecen **Bing** y **Meta** en el selector de canal.

Si no sabes cuál es la cuenta de servicio, el propio mensaje de error al leer la hoja o la tabla te dice qué correo compartir.

## Tarea: ajustar las reglas y el semáforo
1. En **Reglas y umbrales**, edita las palabras (separadas por comas, sin distinguir mayúsculas):
   - **Marca: el nombre de la campaña contiene**.
   - **Demand Gen: el nombre contiene** (además, toda campaña del canal Demand Gen cuenta como Demand Gen).
   - **Genéricas siempre: el nombre contiene** (ganan a Marca).
   - **Excluir del análisis: el nombre contiene** (no cuentan en ningún tipo ni en el total).
2. **Países de América**: códigos de país que cuentan como América.
3. Semáforo: **Verde desde (% objetivo)**, **Ámbar desde (%)**, y cuándo una campaña tiene **Datos insuficientes** (**Insuficiente: menos de (conversiones)** **y menos de (% inv. del tipo)**).
4. Pulsa **Guardar reglas**. El análisis se recalcula con las reglas nuevas en la siguiente carga.

El detalle de cómo se aplican está en [Reglas de clasificación](reglas-de-clasificacion.md).

## Tarea: cambiar las cuentas de un cliente
1. En **Cuentas (N)**, añade con **Añadir cuentas…** o quita con **✕**. Corrige **País** o **Mercado** si hace falta.
2. Pulsa **Guardar cuentas**.

Solo puedes tocar las cuentas a las que tienes acceso; las demás del cliente se conservan.

## Tarea: borrar un cliente
Pulsa **Borrar cliente** y confirma. Se borran sus objetivos, versiones e historial, y no se puede deshacer. Solo puede hacerlo quien tiene acceso a todas las cuentas del cliente.

## Guion del vídeo
Vídeo: `/guia/05-roas-configurar.mp4` · 2 min · demo: Viajes Aurora, Excel de objetivos ficticio `objetivos-viajes-aurora.xlsx`.

### Escena 1 — Nuevo cliente
**Voz:** «En ROAS Analysis se trabaja por cliente. Para crear uno, ve a Configuración, pulsa Nuevo cliente y elige la sugerencia con el nombre de sus cuentas: se añaden todas de golpe.»
**Pantalla:** ROAS Analysis → pestaña «Configuración» → «+ Nuevo cliente» → pulsar la sugerencia «Viajes Aurora».

### Escena 2 — País y mercado
**Voz:** «Revisa el país y el mercado de cada cuenta. España, Europa o América salen del final del nombre, pero puedes corregirlos. Después, crea el cliente.»
**Pantalla:** resaltar las columnas País y Mercado → escribir el nombre → resaltar «Crear cliente con N cuentas» → pulsarlo → volver a «Configuración».

### Escena 3 — Importar el Excel
**Voz:** «Ahora sube el Excel de objetivos y pulsa Vista previa. Revisa las cifras y los avisos, y cuando esté bien, guárdalo como objetivos activos.»
**Pantalla:** «Importar Excel de objetivos» → elegir el archivo → «Vista previa» → resaltar la tabla → «Guardar como objetivos activos».

### Escena 4 — Reglas, Bing y Meta
**Voz:** «En Reglas y umbrales decides qué es Marca, Genéricas o Demand Gen por el nombre de la campaña, los umbrales del semáforo y, si el cliente los tiene, la hoja de Bing y la tabla de Meta.»
**Pantalla:** bajar a «Reglas y umbrales» → resaltar las palabras de Marca → resaltar «Hoja de Bing» y «Tabla de Meta» → resaltar «Guardar reglas».
