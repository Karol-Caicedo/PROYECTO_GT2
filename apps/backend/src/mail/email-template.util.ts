export function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');
}

export interface BrandedEmailOptions {
  preheader: string;
  heading: string;
  greeting: string;
  bodyHtml: string;
  ctaLabel?: string;
  ctaUrl?: string;
  badge?: {
    label: string;
    background: string;
    color: string;
  };
  footnote?: string;
}

export function renderBrandedEmail(options: BrandedEmailOptions): string {
  const safePreheader = escapeHtml(options.preheader);
  const safeHeading = escapeHtml(options.heading);
  const safeGreeting = escapeHtml(options.greeting);
  const safeFootnote = options.footnote ? escapeHtml(options.footnote) : '';

  const badgeHtml = options.badge
    ? `<p style="margin: 0 0 16px;">
         <span style="display: inline-block; padding: 6px 14px; border-radius: 999px; background: ${options.badge.background}; color: ${options.badge.color}; font-size: 13px; font-weight: 700;">
           ${escapeHtml(options.badge.label)}
         </span>
       </p>`
    : '';

  const ctaHtml =
    options.ctaLabel && options.ctaUrl
      ? `<table role="presentation" cellspacing="0" cellpadding="0" border="0" style="margin: 24px 0 20px;">
           <tr>
             <td style="border-radius: 8px; background: #026D9E;">
               <a href="${escapeHtml(options.ctaUrl)}" target="_blank" rel="noopener noreferrer"
                  style="display: inline-block; padding: 13px 24px; font-family: 'Segoe UI', Arial, sans-serif; font-size: 15px; font-weight: 700; color: #FFFFFF; text-decoration: none; border-radius: 8px;">
                 ${escapeHtml(options.ctaLabel)}
               </a>
             </td>
           </tr>
         </table>
         <div style="margin: 0 0 18px; padding: 12px 14px; background: #F4F8FB; border: 1px solid #C5D4E2; border-radius: 8px;">
           <p style="margin: 0 0 6px; font-size: 12px; font-weight: 700; color: #435769;">
             Si el botón no funciona, copia y pega este enlace en tu navegador:
           </p>
           <p style="margin: 0; font-size: 12px; line-height: 1.45; word-break: break-all; color: #026D9E;">
             ${escapeHtml(options.ctaUrl)}
           </p>
         </div>`
      : '';

  const footnoteHtml = safeFootnote
    ? `<p style="margin: 16px 0 0; font-size: 13px; line-height: 1.5; color: #435769;">${safeFootnote}</p>`
    : '';

  return `<!doctype html>
<html lang="es">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${safeHeading}</title>
  </head>
  <body style="margin: 0; padding: 0; background-color: #F4F8FB; font-family: 'Segoe UI', Arial, sans-serif; color: #162636;">
    <span style="display: none; max-height: 0; overflow: hidden; opacity: 0;">${safePreheader}</span>
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color: #F4F8FB; padding: 28px 16px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width: 560px; background-color: #FFFFFF; border: 1px solid #C5D4E2; border-radius: 12px; overflow: hidden;">
            <tr>
              <td style="background-color: #026D9E; padding: 20px 28px; border-bottom: 4px solid #F7D13E;">
                <p style="margin: 0; font-size: 11px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; color: #D6ECF7;">
                  Universidad del Pacífico
                </p>
                <p style="margin: 4px 0 0; font-size: 18px; font-weight: 700; color: #FFFFFF;">
                  Sistema de Gestión de Pasantías
                </p>
              </td>
            </tr>
            <tr>
              <td style="padding: 28px;">
                <h1 style="margin: 0 0 14px; font-size: 20px; line-height: 1.3; color: #014464;">
                  ${safeHeading}
                </h1>
                <p style="margin: 0 0 14px; font-size: 15px; line-height: 1.6; color: #162636;">
                  ${safeGreeting}
                </p>
                ${badgeHtml}
                <div style="font-size: 15px; line-height: 1.6; color: #162636;">
                  ${options.bodyHtml}
                </div>
                ${ctaHtml}
                ${footnoteHtml}
              </td>
            </tr>
            <tr>
              <td style="padding: 16px 28px; background-color: #F4F8FB; border-top: 1px solid #E8F0F6;">
                <p style="margin: 0; font-size: 12px; line-height: 1.5; color: #435769;">
                  Mensaje automático del Sistema de Gestión de Pasantías — Universidad del Pacífico. Por favor no respondas a este correo.
                </p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;
}
