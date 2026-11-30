# Alertas APD

App para seguir las ofertas de **Actos Públicos Digitales** (ABC, Prov. de Buenos Aires) filtradas
por las incumbencias de cada persona, con **notificaciones al celular** apenas se publica algo nuevo.

**App:** https://francoarian.github.io/alertas-apd/

## Cómo funciona

- Cada 30 minutos (7 a 23 h) GitHub Actions corre `agente.py`: consulta ABC, filtra por perfil,
  actualiza los datos de la app (`docs/data/`) y manda push a los dispositivos suscriptos.
- La app (`docs/`) es una web instalable: se agrega a la pantalla de inicio y funciona como app.
- Cada persona elige su perfil en la app y activa los avisos. La suscripción llega al agente por un
  canal de ntfy y se guarda **cifrada** en `subs.enc`.

## Instalar la app en el celular

- **Android (Chrome):** abrir el link → "Instalar app" (o menú ⋮ → Instalar) → Activar notificaciones.
- **iPhone (Safari, iOS 16.4+):** abrir el link → Compartir → **Agregar a inicio** → abrir desde el
  ícono → Activar notificaciones.

Los avisos empiezan a llegar desde la siguiente revisión (hasta 30 min).

## Agregar otra persona

1. Sacar su PDF de *Puntajes de Título* en ABC.
2. En `config.json`, copiar un perfil y cambiar `nombre`, `slug` (sin espacios ni acentos),
   `titulo`, `distritos`, `niveles` e `incumbencias` (código → nombre).
3. Compartirle el link de la app (o `…/alertas-apd/?perfil=<slug>` para que entre directo a su perfil).

## Configuración única

- Secret **`VAPID_PRIVATE_KEY`** (Settings → Secrets and variables → Actions): clave para firmar
  las notificaciones. Sin él, la app funciona pero no se mandan avisos.
- GitHub Pages con *Source: GitHub Actions* (Settings → Pages).

## Si algo falla

- El punto verde/rojo de la app muestra si la última consulta a ABC anduvo.
- Logs: pestaña **Actions** → última corrida → paso "Buscar ofertas y avisar".
- `python agente.py --debug` muestra los campos crudos que devuelve ABC.

App no oficial. Los datos son los publicados por la DGCyE en Actos Públicos Digitales.
