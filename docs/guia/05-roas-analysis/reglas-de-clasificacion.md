---
id: roas-reglas
orden: 6
titulo: ROAS Analysis · Reglas de clasificación
seccion: roas-analysis
video: no
actualizado: 2026-12-11
---

# Reglas de clasificación

## Para qué sirve
Explicar cómo decide la app si una campaña es Marca, Genéricas o Demand Gen, y cómo replicar esa clasificación en Google Ads para que las cifras coincidan.

## Cómo se clasifica cada campaña
La app mira el **nombre de la campaña** (y, para Demand Gen, también el tipo de campaña de Google Ads). No distingue mayúsculas, y «contiene» vale en cualquier parte del nombre. Las reglas se aplican en este orden y gana la primera que se cumple:

| Orden | Regla | Resultado |
|---|---|---|
| 1 | El nombre contiene una palabra de **Excluir del análisis** (por defecto AGENCIA) | Excluida: no cuenta en ningún tipo ni en el total |
| 2 | El tipo de campaña es Demand Gen, o el nombre contiene una palabra de **Demand Gen** (por defecto DEMAND, DGEN) | Demand Gen |
| 3 | El nombre contiene una palabra de **Genéricas siempre** (por defecto RUTA) | Genéricas |
| 4 | El nombre contiene una palabra de **Marca** (por defecto MARCA, BRAND) | Marca |
| 5 | Todo lo demás | Genéricas |

Las palabras se cambian en **Configuración → Reglas y umbrales** ([cómo](configurar-cliente.md#tarea-ajustar-las-reglas-y-el-semáforo)). Las campañas excluidas aparecen en los avisos del análisis con su inversión.

## Filtros equivalentes en Google Ads
Con las palabras por defecto, en la vista de Campañas de Google Ads (varios filtros se combinan con «Y»):

- **Marca**: Nombre de la campaña contiene `marca` · Nombre de la campaña no contiene `agencia`.
- **Demand Gen**: Tipo de campaña = Demand Gen · Nombre de la campaña no contiene `agencia`.
- **Genéricas**: Nombre de la campaña no contiene `marca` · no contiene `agencia` · Tipo de campaña ≠ Demand Gen.
- **Total**: Nombre de la campaña no contiene `agencia`.

Si alguna campaña lleva a la vez la palabra de Genéricas siempre y la de Marca, o lleva la de Demand Gen sin ser de ese tipo, hace falta un filtro más; compruébalo antes en la pestaña **Campañas** filtrando por tipo.

## Para que las cifras cuadren
- **Columnas**: la app usa **Conversiones** y **Valor de conv.** (no «Todas las conv.»). ROAS = Valor de conv. ÷ Coste.
- **Fechas**: el periodo del análisis termina ayer; usa en Google Ads exactamente las fechas que se ven bajo el título.
- **Campañas**: entran todas las que tuvieron impresiones en el periodo, también las pausadas o eliminadas. En Google Ads quita el filtro de estado.
- **Moneda**: la app convierte a EUR con el tipo medio del BCE del periodo; Google Ads muestra cada cuenta en su moneda.
- **Cuentas**: si en la app tienes un filtro de cuentas, compara con esas mismas cuentas.

## Mercados
El mercado sale del país del final del nombre de la cuenta: ES es España, los códigos de **Países de América** son América y cualquier otro país, Europa. Se puede corregir cuenta a cuenta en **Configuración → Cuentas**.

## Datos insuficientes
Una campaña se marca **Datos insuficientes** (y no se juzga) si tiene menos conversiones que el mínimo **y** menos peso que el mínimo en la inversión de su tipo. Por defecto: menos de 10 conversiones y menos del 1 %.
