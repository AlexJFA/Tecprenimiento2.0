import { Component, DoCheck, inject, OnInit } from '@angular/core';
import { Client, TecCard } from '../../models/client';
import swal from 'sweetalert';
import { ClientsService } from '../../services/clients.service';
import {
  AbstractControl,
  FormArray,
  FormControl,
  FormGroup,
  FormsModule,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { NavbarComponent } from '../../component/navbar/navbar.component';
import { CardService } from '../../services/card.service';
import { Router, RouterLink } from '@angular/router';

/** Valida que el enlace sea http/https (agrega https:// si falta). */
function httpUrlValidator(control: AbstractControl): ValidationErrors | null {
  const value = `${control.value ?? ''}`.trim();

  if (!value) {
    return { required: true };
  }

  const candidate = /^https?:\/\//i.test(value) ? value : `https://${value}`;

  try {
    const url = new URL(candidate);
    return url.protocol === 'http:' || url.protocol === 'https:'
      ? null
      : { url: true };
  } catch {
    return { url: true };
  }
}

/**
 * Normaliza una URL igual que el API (agrega https:// y usa la forma
 * canónica de URL) para comparar enlaces repetidos.
 */
function normalizeUrlForCompare(value: any): string {
  const text = `${value ?? ''}`.trim();

  if (!text) {
    return '';
  }

  const candidate = /^https?:\/\//i.test(text) ? text : `https://${text}`;

  try {
    return new URL(candidate).toString();
  } catch {
    return text.toLowerCase();
  }
}

/** Marca el FormArray como inválido si hay dos enlaces con la misma URL. */
function uniqueUrlsValidator(control: AbstractControl): ValidationErrors | null {
  const array = control as FormArray;

  if (!array?.controls) {
    return null;
  }

  const seen = new Set<string>();
  let hasDuplicate = false;

  for (const group of array.controls) {
    const url = normalizeUrlForCompare(group.get('url')?.value);

    if (!url) {
      continue;
    }

    if (seen.has(url)) {
      hasDuplicate = true;
    } else {
      seen.add(url);
    }
  }

  return hasDuplicate ? { duplicateUrl: true } : null;
}

@Component({
  selector: 'app-clients',
  standalone: true,
  imports: [FormsModule, ReactiveFormsModule, NavbarComponent, RouterLink],
  templateUrl: './clients.component.html',
  styleUrl: './clients.component.css',
})
/**
 * Represents the ClientsComponent class.
 * This component is responsible for managing the clients data.
 */
export class ClientsComponent implements OnInit {
  public clients: Client[] = [];

  // tarjetas disponibles para asignar a un cliente (campo idCard)
  public cards: TecCard[] = [];

  public oneClientForm: FormGroup = new FormGroup({
    userId: new FormControl('', Validators.required),
  });

  public createForm: FormGroup = new FormGroup({
    userId: new FormControl('') || null || undefined,
    firtsName: new FormControl('', Validators.required),
    lastName: new FormControl('', Validators.required),
    email: new FormControl('', [Validators.required, Validators.email]),
    phone: new FormControl('', Validators.required),
    phone2: new FormControl(''),
    phone3: new FormControl(''),
    instagram: new FormControl(''),
    linkedin: new FormControl(''),
    website: new FormControl(''),
    photo: new FormControl(null),
    description: new FormControl(''),
    spotify: new FormControl(''),
    facebook: new FormControl(''),
    youtube: new FormControl(''),
    x: new FormControl(''),
    tiktok: new FormControl(''),
    twitch: new FormControl(''),
    idCard: new FormControl(null),
    map: new FormControl(''),
    myfile: new FormControl(''),
    userName: new FormControl(''),
    customLinks: new FormArray([], uniqueUrlsValidator),
  });

  public updateForm: FormGroup = new FormGroup({
    userId: new FormControl('') || null || undefined,
    firtsName: new FormControl(''),
    lastName: new FormControl(''),
    email: new FormControl(''),
    phone: new FormControl(''),
    phone2: new FormControl(''),
    phone3: new FormControl(''),
    instagram: new FormControl(''),
    linkedin: new FormControl(''),
    website: new FormControl(''),
    photo: new FormControl(''),
    photoNew: new FormControl(null),
    description: new FormControl(''),
    spotify: new FormControl(''),
    facebook: new FormControl(''),
    youtube: new FormControl(''),
    x: new FormControl(''),
    tiktok: new FormControl(''),
    twitch: new FormControl(''),
    idCard: new FormControl(null),
    map: new FormControl(''),
    myfile: new FormControl(''),
    userName: new FormControl(''),
    customLinks: new FormArray([], uniqueUrlsValidator),
  });

  public deleteForm: FormGroup = new FormGroup({
    userId: new FormControl('', Validators.required),
  });

  // --------------------------------------- inyect of dependencies ---------------------------------------
  // inject the ClientsService
  public router = inject(Router);
  // inject the ClientsService
  public clientService = inject(ClientsService);

  public cardService = inject(CardService);

  // --------------------------------------- methods ---------------------------------------
  ngOnInit(): void {
    // get all clients
    this.getall();

    // get all cards to fill the idCard select
    this.getallCards();
  }

  // get all clients
  getall() {
    this.clientService.getClients().subscribe((data) => {
      this.clients = data;
    });
  }

  // get all cards available for the idCard field
  getallCards() {
    this.cardService.getClientCards().subscribe({
      next: (data) => {
        this.cards = data;
      },
      error: () => {
        this.cards = [];
      },
    });
  }

  // get one client
  getOne() {
    let userId = this.oneClientForm.value.userId;
    this.clientService.getOneClient(userId).subscribe((data) => {});
  }

  /**
   * Creates a new client.
   *
   * @remarks
   * This method creates a new client by sending a POST request to the server with the client data.
   * It retrieves the client data from the `createForm` FormGroup and appends it to a FormData object.
   * The FormData object is then sent to the server using the `addClient` method of the `clientService`.
   * After a successful response from the server, the method displays a modal alert with the response message,
   * retrieves all clients using the `getall` method, and resets the `createForm` FormGroup.
   */

  /**
   * Handles the file selection event.
   */
  public file: File | null = null;

  onFileSelect(event: any) {
    if (event.target.files.length > 0) {
      this.file = event.target.files[0];
      // this.createForm.get('photo')?.setValue(file);
    }
    return;
  }

  create() {
    // const client: Client = this.createForm.value;

    // La foto es obligatoria para el API (lee req.files.photo), pero el input
    // file no puede marcarse como `required` en un FormControl de Angular
    // porque su valor siempre es null. Se valida aquí.
    if (!this.file) {
      swal({
        title: 'Falta la foto',
        text: 'Selecciona una foto para crear el cliente',
        icon: 'warning',
        timer: 3000,
      });
      return;
    }

    const formData = new FormData();
    formData.append('firtsName', this.createForm.get('firtsName')?.value);
    formData.append('lastName', this.createForm.get('lastName')?.value);
    formData.append('email', this.createForm.get('email')?.value);
    formData.append('phone', this.createForm.get('phone')?.value);
    this.appendOptional(formData, 'phone2', this.createForm.get('phone2')?.value);
    this.appendOptional(formData, 'phone3', this.createForm.get('phone3')?.value);
    this.appendOptional(formData, 'instagram', this.createForm.get('instagram')?.value);
    this.appendOptional(formData, 'linkedin', this.createForm.get('linkedin')?.value);
    this.appendOptional(formData, 'website', this.createForm.get('website')?.value);
    formData.append('photo', this.file as Blob);
    this.appendOptional(formData, 'description', this.createForm.get('description')?.value);
    this.appendOptional(formData, 'spotify', this.createForm.get('spotify')?.value);
    this.appendOptional(formData, 'facebook', this.createForm.get('facebook')?.value);
    this.appendOptional(formData, 'youtube', this.createForm.get('youtube')?.value);
    this.appendOptional(formData, 'x', this.createForm.get('x')?.value);
    this.appendOptional(formData, 'tiktok', this.createForm.get('tiktok')?.value);
    this.appendOptional(formData, 'twitch', this.createForm.get('twitch')?.value);
    const idCard = this.createForm.get('idCard')?.value;
    if (idCard !== null && idCard !== undefined && idCard !== '') {
      formData.append('idCard', `${idCard}`);
    }
    this.appendOptional(formData, 'map', this.createForm.get('map')?.value);
    this.appendOptional(formData, 'myfile', this.createForm.get('myfile')?.value);
    this.appendOptional(formData, 'userName', this.createForm.get('userName')?.value);

    const customLinks = this.customLinksPayload(this.createForm);
    if (customLinks.length) {
      formData.append('customLinks', JSON.stringify(customLinks));
    }

    let backendResponse: any = {};
    this.clientService.addClient(formData).subscribe({
      next: (data) => {
        backendResponse = data;

        //   // modal of alert
        swal({
          title: `${backendResponse.title}`,
          text: `${backendResponse.message}`,
          icon: `${backendResponse.status}`,
          timer: 3000,
        });

        //   // get all clients
        this.getall();

        // reset the form and close the modal
        this.createForm.reset();
        this.customLinksOf(this.createForm).clear();
        this.file = null;

        // limpiar también el input file (su valor del DOM no lo toca reset())
        const photoInput = document.getElementById(
          'photoAddClient'
        ) as HTMLInputElement | null;
        if (photoInput) {
          photoInput.value = '';
        }

        this.closeModal('addClientModal');
      },
      error: (error) => {
        const message =
          error?.error?.message || 'No se pudo crear el cliente';

        swal({
          title: 'Error',
          text: `${message}`,
          icon: 'error',
          timer: 3000,
        });
      },
    });
  }

  /**
   * Cierra un modal de Bootstrap por su id (window.bootstrap no tiene tipos).
   */
  private closeModal(id: string) {
    const modalElement = document.getElementById(id);
    const bs = (window as any).bootstrap;

    if (modalElement && bs?.Modal) {
      bs.Modal.getOrCreateInstance(modalElement).hide();
    }
  }

  /**
   * Añade un campo opcional al FormData solo si tiene un valor real.
   *
   * `FormData.append(clave, null)` guarda la cadena "null", que luego se
   * escribe tal cual en la base de datos (por eso aparecían userName "null").
   */
  private appendOptional(formData: FormData, key: string, value: any) {
    if (value === null || value === undefined) {
      return;
    }

    const text = `${value}`.trim();

    if (text === '' || text === 'null' || text === 'undefined') {
      return;
    }

    formData.append(key, text);
  }

  // get one client to update
  /**
   * Retrieves and updates a single client based on the provided userId.
   */
  getBackEndOneUpdateClient() {
    // let userId = this.oneClientForm.value.userId;

    // get the client by userId and set the values to the form

    // this.clientService.getOneClient(userId).subscribe((data) => {
    //   this.updateForm.setValue({
    //     userId: data.userId,
    //     firtsName: data.firtsName,
    //     lastName: data.lastName,
    //     country: data.country,
    //     email: data.email,
    //     phone: data.phone,
    //     instagram: data.instagram,
    //     linkedin: data.linkedin,
    //     website: data.website,
    //     photo: data.photo,
    //   });
    // });

    // reset the form
    this.oneClientForm.reset();
  }

  getLocalOneClient(index: number) {
    const client = this.clients[index];

    // set the values to the form
    this.updateForm.patchValue({
      userId: client.userId,
      firtsName: client.firtsName,
      lastName: client.lastName,
      email: client.email,
      phone: client.phone,
      phone2: client.phone2,
      phone3: client.phone3,
      instagram: client.instagram,
      linkedin: client.linkedin,
      website: client.website,
      photo: client.photo,
      photoNew: this.file as Blob,
      description: client.description,
      spotify: client.spotify,
      facebook: client.facebook,
      youtube: client.youtube,
      x: client.x,
      tiktok: client.tiktok,
      twitch: client.twitch,
      idCard: client.idCard,
      map: client.map,
      myfile: client.myfile,
      userName: client.userName,
    });

    this.setCustomLinks(this.updateForm, client.customLinks ?? []);

    return;
  }

  /** Devuelve el FormArray de enlaces personalizados de un formulario. */
  customLinksOf(form: FormGroup): FormArray {
    return form.get('customLinks') as FormArray;
  }

  /** Máximo de enlaces personalizados por cliente (igual que el API). */
  public readonly maxCustomLinks = 15;

  /**
   * Agrega una fila de enlace (máximo 15) y la desplaza a la vista para que
   * se note de inmediato, sin tener que hacer scroll manual.
   *
   * @param form - Formulario de crear o editar cliente.
   * @param modalId - Id del modal que contiene el formulario.
   */
  addCustomLink(form: FormGroup, modalId: string) {
    const links = this.customLinksOf(form);

    if (links.length >= this.maxCustomLinks) {
      return;
    }

    links.push(this.newCustomLink());

    // Espera a que Angular pinte la nueva fila antes de hacer scroll/focus.
    setTimeout(() => {
      const modal = document.getElementById(modalId);
      const rows = modal?.querySelectorAll('.linkRow');
      const lastRow = rows?.[rows.length - 1] as HTMLElement | undefined;

      lastRow?.scrollIntoView({ behavior: 'smooth', block: 'center' });

      const titleInput = lastRow?.querySelector(
        'input[formcontrolname="title"]'
      ) as HTMLInputElement | null;

      titleInput?.focus({ preventScroll: true });
    }, 50);
  }

  /**
   * Indica si la URL de una fila está repetida en otro enlace del formulario.
   */
  isDuplicateUrl(form: FormGroup, index: number): boolean {
    const array = this.customLinksOf(form);
    const url = normalizeUrlForCompare(array.at(index)?.get('url')?.value);

    if (!url) {
      return false;
    }

    return array.controls.some(
      (group, otherIndex) =>
        otherIndex !== index &&
        normalizeUrlForCompare(group.get('url')?.value) === url
    );
  }

  /** Quita una fila de enlace. */
  removeCustomLink(form: FormGroup, index: number) {
    this.customLinksOf(form).removeAt(index);
  }

  /** Mueve una fila hacia arriba (-1) o hacia abajo (1). */
  moveCustomLink(form: FormGroup, index: number, direction: -1 | 1) {
    const links = this.customLinksOf(form);
    const target = index + direction;

    if (target < 0 || target >= links.length) {
      return;
    }

    const control = links.at(index);
    links.removeAt(index);
    links.insert(target, control);
  }

  private newCustomLink(link?: any): FormGroup {
    return new FormGroup({
      title: new FormControl(link?.title ?? '', Validators.required),
      description: new FormControl(link?.description ?? ''),
      url: new FormControl(link?.url ?? '', [
        Validators.required,
        httpUrlValidator,
      ]),
    });
  }

  private setCustomLinks(form: FormGroup, links: any[]) {
    const array = this.customLinksOf(form);
    array.clear();

    (Array.isArray(links) ? links : []).forEach((link) => {
      array.push(this.newCustomLink(link));
    });
  }

  private customLinksPayload(form: FormGroup) {
    return this.customLinksOf(form).controls
      .map((control) => {
        const value = control.value;

        return {
          title: `${value.title ?? ''}`.trim(),
          description: `${value.description ?? ''}`.trim(),
          url: `${value.url ?? ''}`.trim(),
        };
      })
      .filter((link) => link.title || link.url);
  }

  // update a client
  update() {
    const formData = new FormData();
    const client: Client = this.updateForm.value;
    const id = this.updateForm.get('userId')?.value;
    let backendResponse: any = {};

    // en caso de que tenga un archivo, se agrega el archivo al formData
    if (this.file) {
      formData.append('firtsName', this.updateForm.get('firtsName')?.value);
      formData.append('lastName', this.updateForm.get('lastName')?.value);
      formData.append('email', this.updateForm.get('email')?.value);
      formData.append('phone', this.updateForm.get('phone')?.value);
      this.appendOptional(formData, 'phone2', this.updateForm.get('phone2')?.value);
      this.appendOptional(formData, 'phone3', this.updateForm.get('phone3')?.value);
      this.appendOptional(formData, 'instagram', this.updateForm.get('instagram')?.value);
      this.appendOptional(formData, 'linkedin', this.updateForm.get('linkedin')?.value);
      this.appendOptional(formData, 'website', this.updateForm.get('website')?.value);
      this.appendOptional(formData, 'photo', this.updateForm.get('photo')?.value);
      formData.append('photoNew', this.file as Blob);
      this.appendOptional(formData, 'description', this.updateForm.get('description')?.value);
      this.appendOptional(formData, 'spotify', this.updateForm.get('spotify')?.value);
      this.appendOptional(formData, 'facebook', this.updateForm.get('facebook')?.value);
      this.appendOptional(formData, 'youtube', this.updateForm.get('youtube')?.value);
      this.appendOptional(formData, 'x', this.updateForm.get('x')?.value);
      this.appendOptional(formData, 'tiktok', this.updateForm.get('tiktok')?.value);
      this.appendOptional(formData, 'twitch', this.updateForm.get('twitch')?.value);
      const idCard = this.updateForm.get('idCard')?.value;
      if (idCard !== null && idCard !== undefined && idCard !== '') {
        formData.append('idCard', `${idCard}`);
      }
      this.appendOptional(formData, 'map', this.updateForm.get('map')?.value);
      this.appendOptional(formData, 'myfile', this.updateForm.get('myfile')?.value);
      this.appendOptional(formData, 'userName', this.updateForm.get('userName')?.value);

      const customLinks = this.customLinksPayload(this.updateForm);
      // Se envía siempre (aunque sea []) para poder borrar todos los enlaces
      formData.append('customLinks', JSON.stringify(customLinks));

      this.clientService.updateClient(formData, id).subscribe((data) => {
        backendResponse = data;

        // modal of alert
        swal({
          title: `${backendResponse.title}`,
          text: `${backendResponse.message}`,
          icon: `${backendResponse.status}`,
          timer: 3000,
          buttons: [false],
        });

        // get all clients
        this.getall();

        // reset the form and the file
        this.updateForm.reset();
        this.customLinksOf(this.updateForm).clear();
        this.file = null;  
      });
      return;
    }else{
      // en caso de que este sin archivo soolo enviamos el client
    client.customLinks = this.customLinksPayload(this.updateForm);
    this.clientService.updateClient(client, id).subscribe((data) => {
      backendResponse = data;

      // modal of alert
      swal({
        title: `${backendResponse.title}`,
        text: `${backendResponse.message}`,
        icon: `${backendResponse.status}`,
        timer: 3000,
        buttons: [false],
      });

      // get all clients
      this.getall();

      // reset the form
      this.updateForm.reset();
      this.customLinksOf(this.updateForm).clear();
      return;
    });
    }
  }

  // get one client to delete
  public clientToDelete?: Client;

  // get the index of the client to delete
  getIndex(index: number) {
    this.clientToDelete = this.clients[index];
    return;
  }

  /**
   * Abre la tarjeta pública del cliente en una pestaña nueva.
   *
   * Se usa el origen actual (localhost en desarrollo, web.tecprendimiento.com en
   * producción) en lugar de una URL fija: si se abre el dominio de producción
   * desde local, el cliente recién creado no existe allí y la página sale vacía.
   *
   * @param index - The index of the client in the clients array.
   */
  navigateToCardPage(index: number): void {
    const client = this.clients[index];
    const userName = `${client.userName ?? ''}`.trim();

    // registros antiguos pueden tener la cadena "null" en vez de NULL
    if (!userName || userName === 'null' || userName === 'undefined') {
      swal({
        title: 'Sin userName',
        text: 'Edita el cliente y asígnale un userName para generar el enlace de su tarjeta.',
        icon: 'warning',
        timer: 4000,
      });
      return;
    }

    const url = `${window.location.origin}/card/${encodeURIComponent(
      userName
    )}`;

    window.open(url, '_blank');
    return;
  }

  // delete a client
  delet() {
    let backendResponse: any = {};
    if (this.clientToDelete && this.clientToDelete.userId) {
      this.clientService
        .deleteClient(this.clientToDelete.userId)
        .subscribe((data) => {
          backendResponse = data;

          // modal of alert
          swal({
            title: `${backendResponse.title}`,
            text: `${backendResponse.message}`,
            icon: `${backendResponse.status}`,
            timer: 3000,
          });

          // get all clients
          this.getall();

          // reset the form
          this.deleteForm.reset();
          return;
        });
    }
  }

  // ---------------------------------  Seccion de cards  ---------------------------------------------

  // getLocalOneClientToCard(index: number) {
  // const client = this.clients[index];

  // this.router.navigate(['/card', client.userId]);
  // this.router.navigateByUrl('/card');

  // this.clientService.getClientCard(client.userId).subscribe((data) => {
  //   this.card = data;
  // });

  // }
}
