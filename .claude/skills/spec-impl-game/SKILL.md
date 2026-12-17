---
name: spec-impl-game
description: Implementa un spec de juego aprobado igual que /spec-impl (mismas fases, rama spec-NN-slug, pasos con pausas) y, al terminar, lanza de uno en uno los agentes skin-designer, mobile-porter y game-performance-booster sobre el juego recién implementado, con confirmación antes de cada uno.
disable-model-invocation: true
argument-hint: <NN-spec-name>
allowed-tools: Read, Glob, Grep, Edit, Write, AskUserQuestion, Agent, Bash(git status:*), Bash(git branch:*), Bash(git checkout:*), Bash(git log:*), Bash(git diff:*), Bash(git stash:*), Bash(cat:*), Bash(ls:*), Bash(npm run lint:*), Bash(npm run dev:*), Bash(curl:*)
---

# /spec-impl-game — Implementar un spec de juego + skins + móvil + rendimiento

## Session context

Estado actual del repositorio:
!`git status --short`

Rama actual:
!`git branch --show-current`

Specs disponibles:
!`ls specs/ 2>/dev/null || echo "La carpeta specs/ no existe"`

Configuración de creación de rama:
!`cat specs/.spec-config.yml 2>/dev/null || echo "AutoCreateBranch: true (default, no config file)"`

Juegos reales existentes (`lib/games/`):
!`ls lib/games/ 2>/dev/null || echo "lib/games/ no existe"`

---

## Instrucciones

Este comando es **`/spec-impl` + tres agentes al final**. Responde en español. Sigue las fases en orden estricto y **no avances si la anterior no terminó bien**.

---

### Fases 1–4 — Exactamente las de `/spec-impl`

1. Lee **completo** `.claude/skills/spec-impl/SKILL.md`. Es la fuente única de las fases 1–4: no las reinterpretes ni las resumas.
2. Aplica sus **fases 1, 2, 3 y 4 al pie de la letra** con el argumento `$ARGUMENTS` y el contexto de sesión de arriba (es el mismo que usa `/spec-impl`).
3. Todas sus reglas siguen vigentes: validar que el estado signifique «Aprobado», comprobar el working tree, rama `spec-NN-slug` según `AutoCreateBranch`, mostrar objetivo/alcance/plan/criterios, pedir confirmación antes del paso 1, **pausa tras cada paso**, nunca hacer commits automáticos, parar ante ambigüedades y no implementar nada fuera de alcance.
4. Comprobación adicional tras la fase 2: si el spec **no es de un juego** (su plan no crea `lib/games/<slug>/` ni registra el juego en `REAL_GAMES`), avisa de que este comando es para juegos y sugiere usar `/spec-impl`. Espera la decisión del usuario.
5. **Única excepción:** al terminar el último paso del plan **no** muestres el mensaje final de `/spec-impl` («All steps of the plan are implemented…»). Pasa a la fase 5.

---

### Fase 5 — Preparar los agentes

1. Determina el `id` del juego: la clave nueva en `REAL_GAMES` de `lib/games/registry.ts` (coincide con el slug de la migración `supabase/migrations/*_add_game_<slug>.sql`). Compruébalo leyendo el registro. Si el juego no quedó registrado, para y explica por qué: los agentes solo trabajan con juegos de `REAL_GAMES`.
2. Ejecuta `npm run lint`. Si falla, muestra los errores y corrígelos (dentro del alcance del spec) antes de seguir.
3. Comprueba el servidor de desarrollo con `curl -s -o /dev/null -w "%{http_code}" http://localhost:3000/api/health`. Si no responde, arráncalo con `npm run dev` **en segundo plano** y vuelve a comprobarlo. `skin-designer` y `mobile-porter` usan Playwright contra `localhost:3000`; `game-performance-booster` levanta su propio build de producción en `:3100`.
4. Muestra:

   ```
   ✅ Todos los pasos del plan están implementados.

   Juego:  <id>
   Rama:   spec-NN-slug
   Lint:   OK
   Dev:    http://localhost:3000

   Siguiente: skin-designer revisará e implementará los skins clásico / neón / retro de <id>.
   ¿Lanzo skin-designer?
   ```

   Espera confirmación explícita. No lances nada sin ella.

---

### Fase 6 — Agente `skin-designer`

Los agentes se lanzan **uno después del otro, nunca en paralelo**. En esta fase solo se lanza `skin-designer`.

1. Lanza el agente con `subagent_type: "skin-designer"` y un prompt que incluya, como mínimo:
   - Juego objetivo explícito: `<id>` (para que no devuelva la lista de juegos).
   - Que es un juego recién implementado según `specs/NN-slug.md`, en la rama `spec-NN-slug`.
   - Que el servidor de desarrollo ya está en `http://localhost:3000`.
   - Que **no haga commits** ni cambie de rama.
2. **Espera a que termine.** No lances `mobile-porter` mientras `skin-designer` siga en marcha.
3. Si en lugar de trabajar devuelve una pregunta (p. ej. qué juego), trasládasela al usuario tal cual y vuelve a lanzarlo con la respuesta.
4. Cuando termine, el usuario no ve su informe: resúmelo tú (skins creados o corregidos, contrastes calculados, decisiones marcadas «pendiente de revisar», capturas en `.playwright-mcp/skins/`) y muestra `git diff --stat`.
5. Pregunta:

   ```
   skin-designer ha terminado. Revisa el diff de los skins.
   ¿Lanzo mobile-porter para /juegos/<id>/jugar?
   ```

   Espera confirmación explícita.

---

### Fase 7 — Agente `mobile-porter`

1. Lanza el agente con `subagent_type: "mobile-porter"` y un prompt que incluya, como mínimo:
   - Ruta objetivo explícita: `/juegos/<id>/jugar` (solo esa ruta).
   - Que es un juego recién implementado (`specs/NN-slug.md`) y que los skins ya están aplicados.
   - Que el servidor de desarrollo ya está en `http://localhost:3000`.
   - Que **no haga commits** ni cambie de rama.
2. **Espera a que termine.** Si devuelve una pregunta, trasládasela al usuario y relánzalo con la respuesta.
3. Resume su informe (viewports revisados, overflow, objetivos táctiles, errores de consola, decisiones «pendiente de revisar», capturas en `.playwright-mcp/mobile/`) y muestra `git diff --stat`.
4. Pregunta:

   ```
   mobile-porter ha terminado. Revisa el diff del móvil.
   ¿Lanzo game-performance-booster para <id>?
   ```

   Espera confirmación explícita.

---

### Fase 8 — Agente `game-performance-booster`

1. Lanza el agente con `subagent_type: "game-performance-booster"` y un prompt que incluya, como mínimo:
   - Juego objetivo explícito: `<id>` (para que no devuelva la lista de juegos).
   - Que es un juego recién implementado (`specs/NN-slug.md`) con los skins y la revisión móvil ya aplicados.
   - Que mida contra el **build de producción** en `http://localhost:3100` (`npm run build && npx next start -p 3100`), no contra el servidor de desarrollo de `:3000`, siguiendo el protocolo de `references/performance.md`.
   - Que **no haga commits** ni cambie de rama.
2. **Espera a que termine.** Si devuelve una pregunta, trasládasela al usuario y relánzalo con la respuesta.
3. Resume su informe (tabla antes → después por perfil y skin, anti-patrones encontrados y arreglados, decisiones «pendiente de revisar», capturas en `.playwright-mcp/perf/`, lo que propone como spec aparte) y muestra `git diff --stat`.
4. Mensaje final:

   ```
   ✅ Spec implementado + skins + revisión móvil + rendimiento.

   Pendiente: prueba en un móvil real con ?fps=1 sobre el build de
   producción y apúntala en references/performance.md.

   Siguiente paso: verifica uno a uno los criterios de aceptación del spec.
   Si todos pasan, actualiza references/implemented-games.md si procede,
   cambia el estado del spec a "Implementado" y haz el commit final antes
   de abrir el PR de esta rama.
   ```

   Como en `/spec-impl`, el commit es decisión y orden del usuario.

---

## Resumen del comportamiento esperado

```
/spec-impl-game 12-mi-juego

  Fases 1–4  →  Igual que /spec-impl: localiza el spec, valida "Aprobado",
                crea/cambia a spec-12-mi-juego, muestra el resumen e
                implementa paso a paso con pausas
  Fase 5     →  id del juego en REAL_GAMES, npm run lint, servidor dev
                Pregunta: ¿Lanzo skin-designer?
  Fase 6     →  skin-designer (juego <id>) → espera → resumen + diff
                Pregunta: ¿Lanzo mobile-porter?
  Fase 7     →  mobile-porter (/juegos/<id>/jugar) → espera → resumen + diff
                Pregunta: ¿Lanzo game-performance-booster?
  Fase 8     →  game-performance-booster (<id>, build en :3100) → espera
                → resumen + diff
                Recuerda prueba en móvil real, verificar criterios, marcar "Implementado" y commit

/spec-impl-game 11  (estado: Implementado)

  Fase 2     →  ❌ se detiene con el mensaje estándar de /spec-impl
                No crea rama, no toca código, no lanza agentes
```
