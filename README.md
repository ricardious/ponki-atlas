# Ponki Atlas

Bóveda de Obsidian para organizar proyectos, recursos, apuntes y sesiones de estudio. Incluye el tema Crimson y el plugin Atlas ya compilado. Solo necesitas Node si quieres desarrollar el plugin.

## Abrir en una PC nueva

Con GitHub CLI autenticado en una cuenta con acceso al repositorio privado, ejecuta el siguiente comando.

```bash
gh repo clone ricardious/ponki-atlas "$HOME/ponki-atlas"
```

1. En Obsidian 1.10 o posterior elige **Abrir carpeta como bóveda** y selecciona `ponki-atlas`. La raíz del repositorio es la bóveda.
2. Si confías en el código, permite el complemento de la comunidad **Ponki Atlas**. También puedes mantener el modo restringido y abrir `Atlas/Inicio.md` para usar las vistas nativas.
3. En **Ajustes → Complementos principales** verifica **Bases**, **Notas diarias** y, si quieres insertar plantillas manualmente, **Plantillas**. El diario usa `05 Daily` y la plantilla `06 Templates/Daily.md`.
4. Pulsa **Ctrl+P → Ponki Atlas: Abrir Inicio**. Las carpetas y las Bases ya están preparadas. La gráfica se llena al completar sesiones.

Si ya tienes una bóveda, clona en una carpeta nueva y revisa tu configuración anterior antes de mover notas.

## Conectar PonkiOS

En la PC del worker, desde el repositorio de PonkiOS, ejecuta este comando si quieres que sus próximas notas se escriban en esta bóveda.

```bash
uv run ponki notes configure --vault "$HOME/ponki-atlas"
```

El comando cambia la ruta del worker. Los apuntes previos se quedan en su ubicación original.

## Actualizar y proteger tus datos

Con Obsidian cerrado, desde la raíz de la bóveda, comprueba tus cambios antes de actualizar.

```bash
git status --short
git pull --ff-only
```

**El repositorio distribuye la bóveda inicial.** Git ignora las notas nuevas, los adjuntos, el espacio de trabajo de Obsidian y el historial de Atlas. Los cambios en las Bases, las plantillas y la configuración ya versionada sí se registran. Revisa el diff antes de compartirlos. El plugin no hace commits ni sincroniza archivos con GitHub. Mantén un respaldo independiente de tus notas.

## Dos formas de abrir Inicio

- **Panel de Atlas**. La pestaña reúne los epiciclos, el paisaje, Focus con cubo, historial, gráficas y calendario. Pulsa **Abrir base** para consultar o editar proyectos y recursos con las herramientas nativas de Obsidian.
- **Nota de Obsidian**. Abre `Atlas/Inicio.md` en modo lectura. Contiene dos vistas incrustadas, sin JavaScript. Funciona con Atlas desactivado si Bases está activo.

`Atlas/Projects.base` consulta las notas de proyectos. `Atlas/Resources.base` reúne recursos, áreas y apuntes de Universidad, excluyendo `Propuestas/`. Cada base ofrece tabla y tarjetas. Los filtros personalizados solo afectan a la base. Los resúmenes del panel mantienen su propia selección. Al editar una propiedad en Bases se cambia el Markdown original. Si editas notas generadas por PonkiOS, el worker conserva tus modificaciones y puede guardar nuevas versiones en `Propuestas/`.

## Diario y tareas

Abre el diario de hoy desde Atlas. Si falta, el comando nativo de **Notas diarias** crea el archivo con la plantilla configurada. Escribe directamente en el editor de Obsidian. Al volver al panel, podrás añadir tareas al final de esa nota. El calendario permite abrir notas de otras fechas cuando ya existen.

| Carpeta | Cómo la usa Atlas |
| --- | --- |
| `00 Inbox/` | Bandeja de entrada |
| `01 Projects/` | Un proyecto por nota. Las casillas completadas determinan el porcentaje. |
| `02 Areas/`, `03 Resources/` | Lecturas y accesos por carpeta |
| `04 Archives/` | Archivo fuera de la agenda |
| `05 Daily/` | Carpeta sugerida para Notas diarias. Obsidian decide la ruta efectiva. |
| `06 Templates/` | Plantillas fuera del índice |
| `Universidad/` | Lectura de apuntes de PonkiOS, excepto `Propuestas/`. Atlas no escribe en esta carpeta. |

Atlas admite nombres de fecha completa como `YYYY-MM-DD` y `YYYY/MM/YYYY-MM-DD`. Si Notas diarias está desactivado, puede leer diarios existentes de la carpeta de respaldo de Atlas con formato `YYYY-MM-DD`, sin crear otros. La configuración y el comando de Notas diarias se detectan mediante interfaces internas de Obsidian. Si cambian en una actualización, puedes abrir el diario desde Obsidian. El plugin respeta tus preferencias de Notas diarias.

### Calendario y tareas

En una nota de proyecto puedes usar propiedades de fecha y casillas normales. Ejemplo ficticio:

```markdown
---
entrega: 2027-03-12
examen: 2027-03-18
---
# Proyecto de ejemplo
- [ ] Preparar el esquema
- [ ] Revisar el borrador 📅 2027-03-10
```

El calendario lee `entrega` o `due`, y `examen` o `exam`. Usa fechas ISO sin hora. Las tareas de proyectos y diarios permiten `📅 YYYY-MM-DD` o `@YYYY-MM-DD`. Las fechas son locales. **Hoy** incluye las casillas del diario de hoy y las tareas de proyectos activas sin fecha, vencidas o para hoy. Al marcar una tarea Atlas verifica que el archivo y la línea no hayan cambiado. Para retirar un proyecto de las tarjetas, usa `estado: completado` o muévelo al archivo.

El calendario lee lo publicado en Markdown. No consulta UEDi, Telegram ni las credenciales locales de PonkiOS. Configurar una bóveda en el worker no importa por sí solo todos los vencimientos de Moodle. Las sugerencias priorizan la fecha más próxima y después una lectura reciente.

### Focus y privacidad

Elige 15, 25 o 50 minutos. El cubo muestra cinco etapas. Al terminar, la gráfica semanal y el mapa de 17 semanas suman los minutos al día de finalización. Una pausa conserva el tiempo restante. Reiniciar o cambiar la duración descarta el avance de la sesión actual. El temporizador sigue contando por hora local aunque cierres la pestaña.

El historial combina las últimas modificaciones de archivos con acciones de Atlas. El plugin guarda preferencias, rutas, actividad, tiempo restante y minutos diarios en `.obsidian/plugins/ponki-atlas/data.json`. Este archivo puede sincronizarse junto con la bóveda. Evita publicarlo. No hay coordinación de temporizadores entre dispositivos.

## Desarrollo

El código fuente está en `.development/`, separado de las notas. Usa Node 22.23 o posterior.

```bash
cd .development
npm ci
npm run lint
npm test
npm run build
```

El build actualiza el plugin y el tema en `.obsidian/`. Ejecuta `npm run init:vault` para recuperar las Bases y la nota de Inicio si faltan. Se respetan los archivos existentes.

[Documentación de Bases](https://obsidian.md/help/bases/syntax) · [API de Obsidian](https://github.com/obsidianmd/obsidian-api) · [PonkiOS](https://github.com/ricardious/ponki-os)
