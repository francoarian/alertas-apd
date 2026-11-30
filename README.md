# Alertas APD (Actos Públicos Digitales - ABC)

Revisa cada 30 minutos (7 a 23 h) las ofertas de **Morón, Ituzaingó y La Matanza**,
nivel **Técnico Profesional**, y te manda un **email** cuando aparece un cargo que está
dentro de las incumbencias de tu título (Técnico en Electrónica, Id Oficial 9737).
Corre gratis en GitHub Actions, así que no necesitás tener la compu prendida.

## Puesta en marcha (una sola vez, ~10 minutos)

1. **Creá una cuenta en GitHub** (si no tenés) y un repositorio **privado** nuevo, p. ej. `alertas-apd`.
   Subí estos archivos (`agente.py`, `config.json`, `.github/workflows/alertas.yml`, este README).
2. **Contraseña de aplicación de Gmail**: entrá a https://myaccount.google.com/apppasswords
   (requiere verificación en 2 pasos activada), creá una llamada "alertas" y copiá las 16 letras.
3. En el repo: **Settings → Secrets and variables → Actions → New repository secret** y creá:
   - `SMTP_USER` = tu Gmail
   - `SMTP_PASS` = la contraseña de aplicación (16 letras, sin espacios)
   - `MAIL_TO` = (opcional) otro email donde recibir los avisos
4. Pestaña **Actions** → "Alertas APD" → **Run workflow** para probarlo ya.
   Abrí el resultado: deberías ver líneas como `MORON: 230 ofertas recibidas`.

La primera vez te va a llegar un email con **todas** las ofertas abiertas que coinciden; después,
solo las nuevas.

## Cambiar filtros

Editá `config.json`: distritos, niveles, turnos o la lista de incumbencias (código → nombre).
Si actualizás tu título o sumás otro, agregá sus códigos de área.

## Si algo falla

- **`0 ofertas recibidas` o error de conexión en los 3 distritos**: es posible que ABC bloquee
  pedidos desde servidores fuera de Argentina (GitHub corre en EE.UU.). En ese caso se puede
  correr el mismo `agente.py` en tu compu con el Programador de tareas de Windows.
- **Llegan ofertas pero no coincide ninguna** cuando sabés que hay: corré `python agente.py --debug`
  (o mirá el log) para ver los nombres reales de los campos y ajustar `CAMPOS_AREA` en `agente.py`.
- `python agente.py --prueba` muestra qué avisaría, sin mandar email.

> Nota: según tu listado, tu título **requiere conjunción con título o capacitación docente**.
