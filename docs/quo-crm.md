# Activar Quo en el CRM de PrimeTV

Cada reserva nueva guardada desde la web o el CRM busca el teléfono exacto en Quo. Si no existe, crea el contacto con nombre y teléfono. Las reservas anteriores se mantienen en el CRM.

## Configuración

1. Crea una clave de API de Quo y guárdala en el servidor como `QUO_API_KEY`. Este ajuste activa la sincronización de contactos. [Autenticación de Quo](https://www.quo.com/docs/2026-03-30/authentication)
2. Busca el número que usará PrimeTV en `GET /phone-numbers` y guarda su ID `PN…` como `QUO_PHONE_NUMBER_ID`. [Números de Quo](https://www.quo.com/docs/2026-03-30/phone-numbers/list-phone-numbers)
3. Crea un webhook con la API versionada `2026-03-30`. Usa `https://www.primetvnashville.com/api/sms/quo`, el ID anterior en `resourceIds`, y los eventos `message.received`, `message.delivered`, `message.failed` y `message.undelivered`. Guarda la clave `whsec_…` devuelta por Quo como `QUO_WEBHOOK_KEY`. [Crear el webhook](https://www.quo.com/docs/2026-03-30/webhooks/create-a-new-webhook)
4. Verifica en **Settings → Trust** que el número tiene aprobado el registro A2P 10DLC para los mensajes y las formas de consentimiento que usarás. Selecciona `SMS_PROVIDER=quo` y empieza con `SMS_MODE=dry-run`. Cambia a `SMS_MODE=live` cuando estés listo para enviar desde ese número. Si el registro incluye consentimiento por teléfono, activa también `QUO_PHONE_CONSENT_LIVE=true`. [Registro en Quo](https://learn.quo.com/setting-up-quo/registering-for-business-texting/step-by-step-registration/)

## Prueba de activación

- Crea una reserva de prueba con un número interno. Repite con el mismo número y revisa que Quo conserve un solo contacto. En modo de prueba, la confirmación aceptada aparece en el CRM como `dry-run`.
- En modo real, usa otro teléfono interno para comprobar la confirmación, la respuesta y la baja con `STOP`. Revisa la entrega en el historial del CRM. Para probar el botón de reseñas, usa una reserva interna marcada como completada con consentimiento web para solicitudes de reseña.
- La confirmación automática requiere el consentimiento de esa reserva. El enlace opcional dentro del correo de confirmación sigue dando permiso para recordatorios. Para volver a usar el proveedor anterior, `SMS_PROVIDER=twilio` dirige los SMS del CRM a Twilio.
