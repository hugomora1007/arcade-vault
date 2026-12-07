---
name: circuit-runner-skins
description: Paletas clasico/neon/retro de circuit-runner (2026-12-07), corrección del contorno del bit y contrastes
metadata:
  type: project
---

`circuit-runner` (spec 12, 2026-12-07). Paleta en `lib/games/circuit-runner/skins.ts`; antes había un único `PALETTE` en `constants.ts` (eliminado).

**Corrección del clásico:** el bit (`#e6fbff`, núcleo `#00f5ff`) sobre los pulsos cian y los relés verdes solo daba 1.26 / 1.25:1. Se añadió el token `bitOutline` (contorno de 2 px del color del fondo) en los 3 skins: con contorno, 14.79 / 14.94. También se movieron a la paleta los glows que estaban fijos en el código (`pulseGlow` 10, `bitGlow` 12 en el clásico).

**neon:** bit `#00f5ff` (cyan, como el jugador de asteroides), paquetes `#ff006e`, ráfagas `#f5ff00`, pulsos `#00ff88`, relés y borde de los puertos `#ffcf3a`, fondo `#0a0a0f`, líneas del bus magenta al 22 %, glow 14.

**retro:** rampa ámbar común; bit `#ffe9b8` (el más brillante) con núcleo oscuro `#8e5600`; plataformas más tenues que el bit (pulso `#d98f00` 2.23:1, relé `#efa819` 1.71:1); peligros `#e89a00` (paquete) y `#be7b00` (ráfaga); muerte del bit `#b87400`; glow 2 y scanlines `rgba(0,0,0,0.28)`.

Mínimos entidad/fondo: 4.74 (clásico, bitDead/disipador) · 4.76 (neón) · 4.52 (retro, energía baja). Sin texto en canvas. El relé apagado (solo contorno) queda en 1.95 / 2.90 / 2.59: es intencionado, porque indica que no hay plataforma.

**Why:** hay que mantener coherencia con los demás juegos (los mismos tokens en neón y el mismo ámbar en retro). Ver [[paletas-comunes]].
**How to apply:** en juegos donde el jugador viaja sobre plataformas del mismo tono, se usa un contorno oscuro (`*Outline`) en lugar de cambiar los colores originales del clásico.
