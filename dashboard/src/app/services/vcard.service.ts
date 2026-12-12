import { Injectable } from '@angular/core';

/**
 * Genera y descarga la tarjeta de contacto en formato vCard 3.0 (.vcf).
 *
 * Android e iOS reconocen este formato y ofrecen importar el contacto en su
 * aplicación de contactos. No se puede agregar automáticamente: el sistema
 * siempre pide confirmación al usuario.
 */
@Injectable({
  providedIn: 'root',
})
export class VCardService {
  /**
   * Construye el contenido vCard de un cliente.
   *
   * @param client - Cliente recibido del API.
   * @returns El texto vCard listo para guardar.
   */
  build(client: any): string {
    const firstName = this.clean(client?.firtsName);
    const lastName = this.clean(client?.lastName);
    const fullName =
      `${firstName} ${lastName}`.trim() ||
      this.clean(client?.userName) ||
      'Contacto';

    const lines: string[] = [
      'BEGIN:VCARD',
      'VERSION:3.0',
      `N:${this.escape(lastName)};${this.escape(firstName)};;;`,
      `FN:${this.escape(fullName)}`,
    ];

    const phones = this.uniquePhones([
      client?.phone,
      client?.phone2,
      client?.phone3,
    ]);

    phones.forEach((phone) => {
      lines.push(`TEL;TYPE=CELL:${this.escape(phone)}`);
    });

    if (this.clean(client?.email)) {
      lines.push(`EMAIL;TYPE=INTERNET:${this.escape(client.email)}`);
    }

    if (this.clean(client?.website)) {
      lines.push(`URL:${this.escape(client.website)}`);
    }

    if (this.clean(client?.description)) {
      lines.push(`NOTE:${this.escape(client.description)}`);
    }

    const socials: Array<[string, any]> = [
      ['linkedin', client?.linkedin],
      ['instagram', client?.instagram],
      ['facebook', client?.facebook],
      ['x', client?.x],
      ['tiktok', client?.tiktok],
      ['youtube', client?.youtube],
      ['spotify', client?.spotify],
      ['twitch', client?.twitch],
    ];

    socials.forEach(([type, value]) => {
      const url = this.asUrl(value);

      if (url) {
        lines.push(`X-SOCIALPROFILE;TYPE=${type}:${this.escape(url)}`);
      }
    });

    lines.push('END:VCARD');

    return lines.join('\r\n');
  }

  /**
   * Descarga el vCard del cliente con un nombre de archivo legible.
   *
   * @param client - Cliente recibido del API.
   */
  download(client: any): void {
    const content = this.build(client);
    const blob = new Blob([content], { type: 'text/vcard;charset=utf-8' });
    const url = URL.createObjectURL(blob);

    const link = document.createElement('a');
    link.href = url;
    link.download = `${this.fileName(client)}.vcf`;
    link.style.display = 'none';

    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    // Libera el Blob después de que el navegador inicie la descarga.
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  private clean(value: any): string {
    return `${value ?? ''}`.trim();
  }

  private escape(value: any): string {
    return this.clean(value)
      .replace(/\\/g, '\\\\')
      .replace(/\r?\n/g, '\\n')
      .replace(/;/g, '\\;')
      .replace(/,/g, '\\,');
  }

  private uniquePhones(values: any[]): string[] {
    const seen = new Set<string>();
    const phones: string[] = [];

    values.forEach((value) => {
      const phone = this.clean(value);
      const key = phone.replace(/\D/g, '');

      if (phone && key && !seen.has(key)) {
        seen.add(key);
        phones.push(phone);
      }
    });

    return phones;
  }

  private asUrl(value: any): string {
    const text = this.clean(value);
    return /^https?:\/\//i.test(text) ? text : '';
  }

  private fileName(client: any): string {
    const base = `${this.clean(client?.firtsName)}_${this.clean(
      client?.lastName
    )}`
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^\w-]+/g, '_')
      .replace(/^_+|_+$/g, '');

    return (
      base || this.clean(client?.userName) || 'contacto'
    );
  }
}
