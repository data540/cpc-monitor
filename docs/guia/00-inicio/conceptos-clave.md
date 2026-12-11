---
id: conceptos-clave
orden: 2
titulo: Conceptos clave
seccion: (todas)
video: no
actualizado: 2026-12-11
---

# Conceptos clave

Lo que conviene saber antes de tocar nada. Se aplica a todas las secciones.

## Cuentas y acceso
Cada persona ve solo las cuentas de Google Ads a las que tiene acceso con su usuario de Google. Si en un cliente ves solo parte de sus cuentas, los totales de ese cliente serán parciales y algunas funciones (borrar el cliente o ver su historial en ROAS Analysis) no estarán disponibles.

## Techo de CPC
Es el **Límite de puja máximo** de la estrategia de cartera de la campaña (tROAS o maximizar valor con límite). La app compara el **CPC Actual** con el **CPC Techo**:
- **Uso %** = CPC actual ÷ techo. Por encima del 80 % se pinta en ámbar y desde el 95 % en rojo: la campaña está pegada al límite y probablemente pierde tráfico rentable.
- Si la estrategia está en la MCC, Google no deja leer el techo: hay que apuntarlo a mano en [Config](../10-config/config.md).

## Niveles de las campañas
En Overview cada campaña tiene un estado: **ALERTA** (rojo), **AVISO** (ámbar), **INFO** (azul) o **ACTIVE** (verde, todo bien). Salen de combinar el uso del techo, la cuota de impresiones perdida y el ROAS frente al objetivo.

## Cuota de impresiones (IS)
- **IS** (Impression Share): porcentaje de impresiones que conseguiste sobre las posibles.
- **IS perdida por presupuesto**: impresiones que no salieron porque se acabó el presupuesto.
- **IS perdida por ranking**: impresiones perdidas por puja o calidad.
- **Top IS** y **Abs Top IS**: porcentaje de impresiones en la parte superior y en la primera posición.

## CPA de referencia
En CPA Analysis cada campaña se compara con su **CPA objetivo**. Si no tiene, con la **media de las campañas de CPA de la cuenta** (lo verás como *media cuenta*). La **Desviación** es cuánto se aleja el CPA real de esa referencia.

## ROAS, tipos y mercados
- **ROAS** = valor de conversión ÷ inversión, en veces (por ejemplo, 12,5 significa 12,5 € de valor por cada euro).
- **Tipos de campaña** en ROAS Analysis: **Marca**, **Genéricas** y **Demand Gen**. Se deciden por el nombre de la campaña; ver [Reglas de clasificación](../05-roas-analysis/reglas-de-clasificacion.md).
- **Mercados**: **España**, **Europa** y **América**, según el país que aparece al final del nombre de la cuenta.

## Semáforo de ROAS
- **Cumple**: ROAS en el objetivo o por encima (umbral configurable, por defecto 100 %).
- **En riesgo**: por debajo, pero cerca (por defecto desde el 90 %).
- **No cumple**: por debajo del umbral de riesgo.
- **Datos insuficientes**: menos de 10 conversiones y menos del 1 % de la inversión de su tipo (configurable).
- **Sin objetivo**: no hay objetivo con el que comparar.

## Importes y monedas
Los totales de ROAS Analysis están en EUR: las cuentas en otra moneda se convierten con el tipo medio del BCE del periodo. En CPA Analysis cada cuenta se muestra en su moneda.

## Análisis con IA y modelo
CPA Analysis, ROAS Analysis y Audit tienen análisis con IA. En **Modelo de IA** eliges la familia (ChatGPT o Claude); la app usa siempre la última versión de esa familia. Cada análisis muestra su coste estimado en **Coste del análisis**. Si el modelo elegido falla, la app prueba otro de forma automática.

## Caché de datos
Para no esperar a Google Ads cada vez, la app guarda los datos unos minutos. **↻ Actualizar** (en la barra lateral) fuerza una lectura nueva.

## La guía y el botón «?»
En el menú, **Guía** abre esta guía. En la cabecera de cada sección, el botón **?** abre a la derecha un panel con la guía de esa sección (texto y vídeo) para seguirla mientras trabajas. Ver [Usar la guía](../11-guia/guia.md).
