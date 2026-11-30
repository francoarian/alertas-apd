# Alertas APD (Actos Públicos Digitales - ABC)

Revisa cada 30 minutos (7 a 23 h) las ofertas de **Morón, Ituzaingó y La Matanza**,
nivel **Técnico Profesional**, y te manda una **notificación al celular** cuando aparece un
cargo dentro de las incumbencias de tu título (Técnico en Electrónica, Id Oficial 9737).
Corre gratis en GitHub Actions: no necesitás tener la compu prendida.

## Puesta en marcha (2 minutos)

1. Instalá la app **ntfy** en el celular (Play Store / App Store, es gratis, sin cuenta).
2. En la app tocá **+** (Suscribirse a un tema) y escribí exactamente: `apd-999a2f1f75a2`
   (dejá el servidor por defecto, ntfy.sh). En Android, permití las notificaciones.
3. En GitHub: pestaña **Actions** → **Alertas APD** → **Run workflow** → **Run workflow**.
   Te tiene que llegar un "Aviso de prueba" al celular, y en el log vas a ver
   cuántas ofertas trajo de cada distrito.

Después funciona solo. La primera vez te avisa todas las ofertas abiertas que coinciden;
después, solo las nuevas. Tocando la notificación se abre Actos Públicos Digitales.

> El nombre del canal funciona como contraseña: no lo compartas.
> Si querés cambiarlo, editá `ntfy_topic` en `config.json` y suscribite al nuevo nombre.

## Cambiar filtros / agregar otra persona

`config.json` tiene una lista de `perfiles`, uno por persona. Cada perfil tiene su nombre,
su canal de ntfy (`ntfy_topic`, distinto para cada uno), distritos, niveles, turnos e
incumbencias (código → nombre, sacados del PDF de *Puntajes de Título* de ABC).
Para sumar a alguien, copiá un perfil, cambiá esos datos y que esa persona se suscriba a su
canal en la app ntfy. Con `"activo": false` se pausa un perfil.

## Si algo falla

- **`0 ofertas recibidas` o error de conexión en los 3 distritos**: ABC podría bloquear
  pedidos desde servidores fuera de Argentina (GitHub corre en EE.UU.). Alternativa: correr
  `agente.py` en una compu con el Programador de tareas de Windows.
- **Llegan ofertas pero no coincide ninguna** cuando sabés que hay: mirá la salida de
  `python agente.py --debug` y ajustá `CAMPOS_AREA` en `agente.py`.
- `python agente.py --prueba` muestra qué avisaría, sin mandar nada.

## Email (opcional)

Si además querés email: cargá los secrets `SMTP_USER` y `SMTP_PASS` (contraseña de
aplicación de Gmail) en Settings → Secrets and variables → Actions.

> Tu título **requiere conjunción con título o capacitación docente**.
