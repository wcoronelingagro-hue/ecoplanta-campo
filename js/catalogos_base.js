/*
 * ECOPLANTA Campo – Catálogos base (los mismos en la app y en el servidor).
 * Este archivo es JavaScript ES5 válido en el navegador y en Google Apps Script:
 * en el servidor se pega tal cual como el archivo «Catalogos.gs».
 * Tomados de las planillas de control vigentes (21/11/2026) y de los informes de fauna.
 * Después de la primera configuración, los catálogos se editan en la hoja CATALOGOS de Google Sheets.
 *
 * Columnas: [lista, valor, dato1, dato2]
 *   TIPO_ACTIVIDAD: dato1 = lista de su catálogo, dato2 = carpeta de las fotos
 *   CAT_FAUNA:      dato1 = grupo biológico, dato2 = nombre científico (vacío si no está confirmado)
 *   TIPO_RESIDUO:   dato1 = destino habitual
 *   MATERIAL:       dato1 = proceso de origen habitual, dato2 = destinos válidos separados por «;»
 */
var CATALOGO_BASE = [
  // ---------- Registro fotográfico ----------
  ['TIPO_ACTIVIDAD', 'Fauna silvestre (avistamiento)', 'CAT_FAUNA', '01_FAUNA_SILVESTRE'],
  ['TIPO_ACTIVIDAD', 'Vivero', 'CAT_VIVERO', '02_VIVERO'],
  ['TIPO_ACTIVIDAD', 'Fitorremediación', 'CAT_FITO', '03_FITORREMEDIACION'],
  ['TIPO_ACTIVIDAD', 'Señales internas y pasos de fauna', 'CAT_SENALES', '04_SENALES_PASOS_FAUNA'],
  ['TIPO_ACTIVIDAD', 'Rescate y liberación de fauna', 'CAT_RESCATE', '05_RESCATE_LIBERACION'],
  ['TIPO_ACTIVIDAD', 'Mantenimiento de barreras físicas', 'CAT_BARRERAS', '06_BARRERAS_FISICAS'],

  // Especies de la base MFS-1 (enero a octubre de 2026); nombre científico solo donde las fichas ya lo traen
  ['CAT_FAUNA', 'Alcaraván', 'Ave', 'Vanellus chilensis'],
  ['CAT_FAUNA', 'Andarríos patiamarillo', 'Ave', 'Tringa flavipes'],
  ['CAT_FAUNA', 'Bichofué o bienteveo', 'Ave', 'Pitangus sulphuratus'],
  ['CAT_FAUNA', 'Canario costeño', 'Ave', ''],
  ['CAT_FAUNA', 'Caracara', 'Ave', ''],
  ['CAT_FAUNA', 'Carpintero buchipecoso', 'Ave', 'Colaptes punctigula'],
  ['CAT_FAUNA', 'Carpintero lineado', 'Ave', 'Dryocopus lineatus'],
  ['CAT_FAUNA', 'Columbina', 'Ave', ''],
  ['CAT_FAUNA', 'Corocora negra', 'Ave', ''],
  ['CAT_FAUNA', 'Corocora roja', 'Ave', ''],
  ['CAT_FAUNA', 'Garrapatero', 'Ave', ''],
  ['CAT_FAUNA', 'Gavilán caminero', 'Ave', 'Rupornis magnirostris'],
  ['CAT_FAUNA', 'Gavilán chimachima', 'Ave', ''],
  ['CAT_FAUNA', 'Guacharaca culirroja', 'Ave', 'Ortalis ruficauda'],
  ['CAT_FAUNA', 'Mielero', 'Ave', 'Coereba flaveola'],
  ['CAT_FAUNA', 'Mirla', 'Ave', 'Turdus sp.'],
  ['CAT_FAUNA', 'Perdiz de monte', 'Ave', ''],
  ['CAT_FAUNA', 'Pericos', 'Ave', ''],
  ['CAT_FAUNA', 'Reinita amarilla', 'Ave', 'Setophaga petechia'],
  ['CAT_FAUNA', 'Suelda crestinegra', 'Ave', 'Myiozetetes cayanensis'],
  ['CAT_FAUNA', 'Tortolita común', 'Ave', ''],
  ['CAT_FAUNA', 'Turpial montañero', 'Ave', 'Icterus chrysater'],
  ['CAT_FAUNA', 'Volatinero negro', 'Ave', 'Volatinia jacarina'],
  ['CAT_FAUNA', 'Zorzal', 'Ave', ''],
  ['CAT_FAUNA', 'Iguana verde', 'Reptil', 'Iguana iguana'],
  ['CAT_FAUNA', 'Culebra de arena rayada', 'Reptil', ''],
  ['CAT_FAUNA', 'Falsa coral', 'Reptil', ''],
  ['CAT_FAUNA', 'Lagarto verde', 'Reptil', ''],
  ['CAT_FAUNA', 'Morrocoy', 'Reptil', ''],
  ['CAT_FAUNA', 'Serpiente ojo de gato', 'Reptil', ''],
  ['CAT_FAUNA', 'Mico', 'Mamífero', ''],
  ['CAT_FAUNA', 'Murciélago', 'Mamífero', ''],
  ['CAT_FAUNA', 'Oso hormiguero gigante', 'Mamífero', ''],
  ['CAT_FAUNA', 'Oso melero', 'Mamífero', ''],
  ['CAT_FAUNA', 'Ratón de campo', 'Mamífero', ''],
  ['CAT_FAUNA', 'Sapo', 'Anfibio', 'Rhinella sp.'],
  ['CAT_FAUNA', 'Tarántula', 'Arácnido', ''],
  ['CAT_FAUNA', 'Abeja', 'Insecto', ''],
  ['CAT_FAUNA', 'Avispa', 'Insecto', ''],
  ['CAT_FAUNA', 'Cigarra o chicharra', 'Insecto', ''],
  ['CAT_FAUNA', 'Mariposa', 'Insecto', ''],
  ['CAT_FAUNA', 'Otra especie (describir en la observación)', '', ''],

  // Ficha MFS-1: condiciones ambientales
  ['CONDICIONES', 'Día soleado', '', ''],
  ['CONDICIONES', 'Día parcialmente nublado', '', ''],
  ['CONDICIONES', 'Día nublado', '', ''],
  ['CONDICIONES', 'Llovizna', '', ''],
  ['CONDICIONES', 'Lluvia', '', ''],
  ['CONDICIONES', 'Noche', '', ''],

  ['CAT_VIVERO', 'Siembra o germinación', '', ''],
  ['CAT_VIVERO', 'Repique o trasplante', '', ''],
  ['CAT_VIVERO', 'Riego', '', ''],
  ['CAT_VIVERO', 'Fertilización', '', ''],
  ['CAT_VIVERO', 'Control fitosanitario', '', ''],
  ['CAT_VIVERO', 'Deshierbe', '', ''],
  ['CAT_VIVERO', 'Etiquetado e inventario', '', ''],
  ['CAT_VIVERO', 'Despacho de plántulas', '', ''],
  ['CAT_VIVERO', 'Otra actividad (describir en la observación)', '', ''],

  ['CAT_FITO', 'Siembra o establecimiento', '', ''],
  ['CAT_FITO', 'Riego', '', ''],
  ['CAT_FITO', 'Aplicación de enmiendas o inóculo', '', ''],
  ['CAT_FITO', 'Control de arvenses', '', ''],
  ['CAT_FITO', 'Evaluación de crecimiento', '', ''],
  ['CAT_FITO', 'Muestreo de suelo', '', ''],
  ['CAT_FITO', 'Poda o cosecha de biomasa', '', ''],
  ['CAT_FITO', 'Otra actividad (describir en la observación)', '', ''],

  ['CAT_SENALES', 'Inspección de señal interna', '', ''],
  ['CAT_SENALES', 'Limpieza de señal interna', '', ''],
  ['CAT_SENALES', 'Reparación o reposición de señal interna', '', ''],
  ['CAT_SENALES', 'Instalación de señal nueva', '', ''],
  ['CAT_SENALES', 'Inspección de paso de fauna', '', ''],
  ['CAT_SENALES', 'Limpieza de paso de fauna', '', ''],
  ['CAT_SENALES', 'Mantenimiento de señal de cruce de fauna', '', ''],
  ['CAT_SENALES', 'Otra actividad (describir en la observación)', '', ''],

  ['CAT_RESCATE', 'Rescate', '', ''],
  ['CAT_RESCATE', 'Ahuyentamiento', '', ''],
  ['CAT_RESCATE', 'Valoración del individuo', '', ''],
  ['CAT_RESCATE', 'Liberación', '', ''],
  ['CAT_RESCATE', 'Remisión a centro de atención y valoración', '', ''],
  ['CAT_RESCATE', 'Otra actividad (describir en la observación)', '', ''],

  ['CAT_BARRERAS', 'Inspección de barrera', '', ''],
  ['CAT_BARRERAS', 'Reparación de malla o cerco', '', ''],
  ['CAT_BARRERAS', 'Reposición de postes', '', ''],
  ['CAT_BARRERAS', 'Limpieza de la barrera', '', ''],
  ['CAT_BARRERAS', 'Instalación de barrera nueva', '', ''],
  ['CAT_BARRERAS', 'Otra actividad (describir en la observación)', '', ''],

  ['SITIO', 'Instalaciones administrativas', '', ''],
  ['SITIO', 'Área de compostaje', '', ''],
  ['SITIO', 'Área de cultivo', '', ''],
  ['SITIO', 'Área de fitorremediación', '', ''],
  ['SITIO', 'Zona arbórea de fitorremediación', '', ''],
  ['SITIO', 'Biorremediación III', '', ''],
  ['SITIO', 'Vivero', '', ''],
  ['SITIO', 'Área de granja', '', ''],
  ['SITIO', 'Unidad Térmica', '', ''],
  ['SITIO', 'Canal – piscinas de evaporación', '', ''],
  ['SITIO', 'Cerco perimetral', '', ''],

  // ---------- Planilla de ENTRADAS ----------
  ['ORIGEN', 'Mantenimiento de zonas verdes y poda', '', ''],
  ['ORIGEN', 'Aprovechamiento forestal, desmonte y descapote', '', ''],
  ['ORIGEN', 'Casino, restaurante o campamento', '', ''],
  ['ORIGEN', 'Planta de tratamiento de aguas residuales', '', ''],
  ['ORIGEN', 'Actividad agropecuaria', '', ''],
  ['ORIGEN', 'Agroindustria', '', ''],
  ['ORIGEN', 'Área de cultivo (traslado interno)', '', ''],
  ['ORIGEN', 'Otro (describir en observaciones)', '', ''],

  ['TIPO_RESIDUO', 'Material vegetal leñoso (troncos, ramas, poda)', 'Chipeado', ''],
  ['TIPO_RESIDUO', 'Material vegetal verde (pasto, hojas, rocería)', 'Chipeado', ''],
  ['TIPO_RESIDUO', 'Residuos de alimentos (casino, cocina)', 'Estabilización', ''],
  ['TIPO_RESIDUO', 'Estiércol y gallinaza', 'Estabilización', ''],
  ['TIPO_RESIDUO', 'Lodos orgánicos (PTAR, trampa de grasas)', 'Estabilización', ''],
  ['TIPO_RESIDUO', 'Residuos agroindustriales (cascarilla, bagazo, raquis, pulpa)', 'Compostaje', ''],
  ['TIPO_RESIDUO', 'Cascarilla de arroz carbonizada', 'Compostaje', ''],
  ['TIPO_RESIDUO', 'Material del área de cultivo (suelo fitorremediado)', 'Trómel (Área 1)', ''],
  ['TIPO_RESIDUO', 'Ceniza de raquis de palma', 'Compostaje', ''],
  ['TIPO_RESIDUO', 'Lodos de palma (planta extractora)', 'Estabilización', ''],
  ['TIPO_RESIDUO', 'Otro (describir en observaciones)', '', ''],

  ['DESTINO_ENTRADA', 'Compostaje', '', ''],
  ['DESTINO_ENTRADA', 'Chipeado', '', ''],
  ['DESTINO_ENTRADA', 'Estabilización', '', ''],
  ['DESTINO_ENTRADA', 'Trómel (Área 1)', '', ''],

  ['RECEPCION', 'Aceptado', '', ''],
  ['RECEPCION', 'Condicionado', '', ''],
  ['RECEPCION', 'Rechazado', '', ''],

  ['UNIDAD', 'kg', '', ''],
  ['UNIDAD', 't', '', ''],
  ['UNIDAD', 'm³', '', ''],

  // ---------- Planilla de SALIDAS ----------
  ['PROCESO_SALIDA', 'Chipeado', '', ''],
  ['PROCESO_SALIDA', 'Estabilización', '', ''],
  ['PROCESO_SALIDA', 'Trómel (Área 1)', '', ''],
  ['PROCESO_SALIDA', 'Compostaje (pilas)', '', ''],

  ['MATERIAL', 'Chip', 'Chipeado', 'Área de cultivo;Mezcla Área 3 (a pilas)'],
  ['MATERIAL', 'MO estabilizada', 'Estabilización', 'Área de cultivo;Mezcla Área 3 (a pilas)'],
  ['MATERIAL', 'Grueso del trómel (> 8 mm)', 'Trómel (Área 1)', 'Mezcla Área 3 (a pilas)'],
  ['MATERIAL', 'Acondicionador de suelos (fino del trómel)', 'Trómel (Área 1)', 'Empaque Área 3'],
  ['MATERIAL', 'Compost maduro (fertilizante)', 'Compostaje (pilas)', 'Empaque Área 3'],
  ['MATERIAL', 'Rechazo (gruesos e impropios)', 'Trómel (Área 1);Chipeado', 'Rechazo del trómel'],
  ['MATERIAL', 'Otro (describir en observaciones)', '', ''],

  ['DESTINO_SALIDA', 'Área de cultivo', '', ''],
  ['DESTINO_SALIDA', 'Mezcla Área 3 (a pilas)', '', ''],
  ['DESTINO_SALIDA', 'Empaque Área 3', '', ''],
  ['DESTINO_SALIDA', 'Rechazo del trómel', '', ''],

  ['PRESENTACION', 'Granel', '', ''],
  ['PRESENTACION', 'Sacos', '', ''],
  ['MEDICION_GRANEL', 'Báscula', '', ''],
  ['MEDICION_GRANEL', 'Capacidad de volqueta', '', ''],

  // ---------- Planilla de ESTABILIZACIÓN Y MADURACIÓN ----------
  ['PROCESO_EVAL', 'Estabilización de MO', '', ''],
  ['PROCESO_EVAL', 'Compostaje', '', ''],

  ['UBICACION', 'Pila 1 (Área 2)', '', ''],
  ['UBICACION', 'Pila 2 (Área 2)', '', ''],
  ['UBICACION', 'Pila 3 (Área 2)', '', ''],
  ['UBICACION', 'Pila 4 (Área 2)', '', ''],

  ['OLOR', 'Conforme', '', ''],
  ['OLOR', 'No conforme', '', ''],
  ['VECTORES', 'Ausentes', '', ''],
  ['VECTORES', 'Presentes', '', ''],
  ['LABORATORIO', 'No requiere', '', ''],
  ['LABORATORIO', 'Listo para enviar', '', ''],
  ['LABORATORIO', 'Enviado', '', ''],
  ['LABORATORIO', 'Cumple', '', ''],
  ['LABORATORIO', 'No cumple', '', '']
];

/* Parámetros de las alertas y de la app: [clave, valor, descripción] (confirmados por William el 21/11/2026). */
var CONFIG_BASE = [
  ['T_MAX', 65, 'Temperatura del lote por encima de la cual se voltea (°C)'],
  ['T_MIN_ACTIVA', 45, 'Temperatura mínima en fase activa; por debajo, revisar humedad y voltear (°C)'],
  ['DIAS_FASE_ACTIVA', 30, 'Días desde la conformación del lote que se consideran fase activa'],
  ['O2_MIN', 10, 'O₂ por debajo del cual se voltea (%)'],
  ['H_MIN', 40, 'Humedad por debajo de la cual se humedece con microorganismos eficientes (%)'],
  ['H_MAX', 65, 'Humedad por encima de la cual se voltea para airear (%)'],
  ['PH_MIN', 6.0, 'pH mínimo; fuera del rango, revisar la pila'],
  ['PH_MAX', 8.5, 'pH máximo; fuera del rango, revisar la pila'],
  ['DIAS_VOLTEO', 7, 'Días máximos sin voltear antes del recordatorio'],
  ['ME_PROPORCION', 0.10, 'Litros de microorganismos por litro de agua (100 L en 1000 L de agua; 20 L por cada 200 L)'],
  ['ME_FUENTE', 'Microorganismos activos', 'Fuente de los microorganismos eficientes'],
  ['T_ME_MAX', 45, 'Por encima de esta temperatura se avisa que los microorganismos pierden viabilidad (°C; mueren a 55 °C)'],
  ['FOTO_MAX_PX', 2048, 'Lado mayor de las fotos guardadas (px)'],
  ['FOTO_CALIDAD', 0.85, 'Calidad JPEG de las fotos (0 a 1)'],
  ['SESION_DIAS', 30, 'Días que dura la sesión en el celular sin volver a ingresar']
];

/* Volquetas: [placa, capacidad (m³), observación] – las mismas de las planillas de entradas y salidas. */
var VEHICULOS_BASE = [
  ['KOK304', 14, 'Doble troque (Soluxionar); capacidad usual de doble troque, por medir'],
  ['LQL120', 14, 'Volqueta (tiquete 13002); capacidad de doble troque, por medir'],
  ['JOX302', 14, 'Furgón según el tiquete 12705; se asume la capacidad de doble troque, por medir']
];
