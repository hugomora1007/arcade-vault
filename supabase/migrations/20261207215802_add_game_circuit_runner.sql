-- SPEC 12: añade Circuit Runner al catálogo de juegos.

insert into public.games (id, title, short, long, cat, cover, color, sort_order)
values (
  'circuit-runner',
  'CIRCUIT RUNNER',
  'Cruza la placa base sin quemar el bit.',
  'Guía a un bit de datos desde el puerto de entrada hasta los puertos de salida. Esquiva los paquetes del bus de datos y salta sobre pulsos y relés para cruzar el sustrato de cobre sin provocar un cortocircuito. Llena los cinco puertos para subir de nivel: cada nivel acelera el tráfico y te deja menos energía. Tres vidas.',
  'ARCADE',
  'cover-circuit',
  'cyan',
  13
);
