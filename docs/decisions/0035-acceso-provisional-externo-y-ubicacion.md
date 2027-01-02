# 0035 — Acceso provisional con persona externa y ubicación completa

---

## Contexto

El registro de acceso provisional debía permitir registrar a personas que no forman parte de la
plantilla general, como hacía el modal de la aplicación anterior (`cardless_registry` con
`person_id` opcional y datos capturados manualmente). Además, el registro actual solo guardaba
el edificio de ingreso; la operación necesita la ubicación completa (edificio y piso) tanto para
personal del inventario como para personas externas.

---

## Alternativas

1. Crear un registro en `personnel` para cada persona externa: reutiliza el vínculo existente,
   pero contamina la plantilla, los indicadores y las reglas de personal, además de exigir
   datos obligatorios que una visita no tiene.
2. Catálogo separado de visitantes externos: permitiría reutilizar y buscar visitantes
   frecuentes, pero agrega tabla, CRUD, alcance y reglas de duplicados que no se pidieron; la
   aplicación anterior tampoco tenía un catálogo separado.
3. Guardar los datos externos dentro de `provisional_access_entries` (elegida): `person_id`
   pasa a ser opcional y se agregan nombres, apellidos, número de empleado opcional y unidad
   organizacional externa con un check que exige exactamente una modalidad (persona del
   inventario o persona externa). No hay tablas ni pantallas nuevas y los registros históricos
   conservan su vínculo.
4. Guardar el piso como texto libre frente a una FK a `floors`: se usa `floor_id` con FK
   compuesta `(floor_id, building_id)` a `floors (id, building_id)` para garantizar que el piso
   pertenezca al edificio. La columna queda nullable para registros históricos sin piso; las
   altas y el escaneo de pases lo exigen en la aplicación.
5. Permitir unidad organizacional opcional en la persona externa frente a obligatoria: se
   mantiene obligatoria y elegida entre las unidades del alcance del actor, como la
   dependencia del modal anterior, para que el alcance, las métricas, los filtros y el ZIP por
   unidad funcionen sin casos especiales.

---

## Decisión

- La migración `0043` hace nullable `person_id`, agrega `floor_id`, los datos externos y sus
  restricciones; un check exige persona del inventario o datos externos completos (nombres,
  apellidos y unidad externa).
- El servidor expone pisos por edificio y unidades del alcance en
  `GET /api/provisional-access/options`; la búsqueda de personas devuelve su edificio y piso
  base para precargar la ubicación.
- El alta manual y la corrección aceptan persona del inventario o persona externa; la
  ubicación (edificio y piso) es obligatoria en altas y en el escaneo de pases temporales. El
  servidor valida que el piso pertenezca al edificio y que la unidad externa esté en el alcance.
- La persona externa se guarda con estado al registrar `without_media` y sin medio de
  inventario; los pases temporales siguen siendo solo para personas del inventario.
- Listado, búsqueda, alcance, métricas y exportaciones usan la unidad de la persona del
  inventario o la unidad externa capturada; el detalle exportado incluye edificio y piso. En
  métricas, cada registro externo se cuenta como una persona propia porque no hay vínculo con
  el inventario.
- El modal de registro usa un solo formulario con datos de la persona y busca coincidencias al
  escribir; si se elige una se vincula y se deshabilitan los campos de identidad, y si no se
  elige ninguna se registra directamente como persona externa. El panel de escaneo pide
  edificio y piso; la corrección permite ajustar ubicación y, en registros externos, sus datos.
  Las capacidades no cambian.

---

## Consecuencias

- Los registros históricos sin piso se conservan y se muestran como «—»; al corregirlos se
  puede completar la ubicación.
- No existe un catálogo reutilizable de visitantes externos ni historial agrupado entre
  registros externos; cada registro guarda sus propios datos.
- El alcance de un registro externo depende del edificio y de la unidad elegida; una unidad o
  edificio fuera de alcance responde 404.
- La exportación de detalle agrega la columna Piso y los reportes métricos mantienen las
  mismas hojas y filtros.

---

## Forma de revertir

Agregar una migración nueva que elimine las columnas externas, `floor_id`, sus índices,
restricciones y el check de modalidad, y vuelva a exigir `person_id` no nulo; antes habría que
eliminar o convertir los registros externos existentes. En código, retirar los campos externos
y de piso de esquemas, servicios, modal, edición, escaneo y exportaciones, y volver a pedir
solo el edificio. No hay datos históricos nuevos que conservar fuera de la propia tabla.
