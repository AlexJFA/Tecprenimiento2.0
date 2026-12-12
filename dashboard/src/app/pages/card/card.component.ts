import { ComponentService } from '../../services/component.service';
import { CardService } from '../../services/card.service';
import { Component, inject, input, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { TecCard, TecComponent, Client } from '../../models/client';
import { SocialbtnComponent } from '../../component/socialbtn/socialbtn.component';
import {
  ActivatedRoute,
  Router,
  ActivatedRouteSnapshot,
  Params,
} from '@angular/router';
import { AvatarComponent } from '../../component/headerCard/avatar/avatar.component';
import { TitleComponent } from '../../component/headerCard/title/title.component';
import { DescriptionComponent } from '../../component/headerCard/description/description.component';
import { PhoneComponent } from '../../component/linksContact/phone/phone.component';
import { YoutubeComponent } from '../../component/linksContact/youtube/youtube.component';
import { WebsiteComponent } from '../../component/linksContact/website/website.component';
import { EmailComponent } from '../../component/linksContact/email/email.component';
// import { ClientsService } from '../../services/clients.service';
import { map } from 'rxjs';
import { SpotifyComponent } from '../../component/linksContact/spotify/spotify.component';
import { TwitchComponent } from '../../component/linksContact/twitch/twitch.component';
import { MapComponent } from '../../component/linksContact/map/map.component';
import { MyFileComponent } from '../../component/linksContact/my-file/my-file.component';
import { ClientsService } from '../../services/clients.service';
import { VCardService } from '../../services/vcard.service';

@Component({
  selector: 'app-card',
  standalone: true,
  imports: [
    CommonModule,
    AvatarComponent,
    TitleComponent,
    DescriptionComponent,
    PhoneComponent,
    YoutubeComponent,
    WebsiteComponent,
    EmailComponent,
    SocialbtnComponent,
    SpotifyComponent,
    TwitchComponent,
    MapComponent,
    MyFileComponent,
  ],
  templateUrl: './card.component.html',
  styleUrl: './card.component.css',
})
export class CardModel1Component implements OnInit {
  public router = inject(Router);
  public activateRouter = inject(ActivatedRoute);
  public CardService = inject(CardService);
  public ClientsService = inject(ClientsService);
  public vcardService = inject(VCardService);

  public clientCard?: TecCard;
  public PropertyClient?: any;
  public propertyClientFilter: any = [];
  public img?: any;
  public userName?: string;
  /** Mensaje para el usuario cuando la tarjeta no se puede mostrar. */
  public errorMessage?: string;

  // ngOnInit(): void {
  //   // trae el card del usuario con el idCard que nos trae por parametro desde el componentes clientes
  //   this.userName = this.activateRouter.snapshot.params['userName'];
  //   console.log(this.userName);
  //   const idCard = this.activateRouter.snapshot.params['idCard'];
  //   this.CardService.getOneClientCard(idCard).subscribe((data) => {
  //     this.clientCard = data;

  //     // trae el usuario desde el componentes clientes
  //     this.PropertyClient = this.CardService.getUser();
  //     // console.log(this.PropertyClient);

  //     Object.keys(this.PropertyClient).map((key) => {
  //       const value = this.PropertyClient[key];
  //       // console.log(`Key: ${key}, Value: ${value}`);

  //       // filtrar los valores vacios hace push del objeto con todas sus propiedades ya filtradas al array propertyClientFilter
  //       if (value !== '') {
  //         // propertyClientFilter.push({ ...propertyClientFilter, [key]: value });
  //         this.propertyClientFilter.push({ [key]: value });
  //       }
  //     });
  //     // console.log(this.propertyClientFilter);

  //     this.ngOnInit2()

  //   });
  // }

  ngOnInit(): void {
    this.userName = this.activateRouter.snapshot.params['userName'];

    if (!this.userName) {
      this.errorMessage =
        'No se indicó el userName del cliente para mostrar su tarjeta.';
      return;
    }

    this.ClientsService.getOneClient(this.userName).subscribe({
      next: (data) => {
        // datos del cliente (se muestran aunque todavía no tenga tarjeta)
        this.PropertyClient = data;
        this.propertyClientFilter = this.buildPropertyClientFilter(data);

        if (!data?.idCard) {
          this.errorMessage =
            'Este cliente todavía no tiene una tarjeta asignada. Asígnale una desde el panel de clientes.';
          return;
        }

        // trae el diseño de la tarjeta usando el idCard del cliente
        this.CardService.getOneClientCard(`${data.idCard}`).subscribe({
          next: (card) => {
            this.clientCard = card;
          },
          error: () => {
            this.errorMessage =
              'No se pudo cargar el diseño de la tarjeta del cliente.';
          },
        });
      },
      error: () => {
        this.errorMessage = `No existe un cliente con el userName "${this.userName}".`;
      },
    });
  }

  /**
   * Descarga la tarjeta de contacto (.vcf) del cliente actual.
   */
  saveContact() {
    if (!this.PropertyClient) {
      return;
    }

    this.vcardService.download(this.PropertyClient);
  }

  /**
   * Convierte las propiedades del cliente en el arreglo que consumen los
   * componentes de la tarjeta (avatar, título, botones...).
   *
   * @param client - Cliente recibido del API.
   * @returns Arreglo de objetos `{ [propiedad]: valor }`.
   */
  private buildPropertyClientFilter(client: any): any[] {
    const properties: any[] = [];

    Object.keys(client || {}).forEach((key) => {
      const value = client[key];

      // se mantiene el filtro original: solo se descartan las cadenas vacías
      if (value !== '') {
        properties.push({ [key]: value });
      }
    });

    return properties;
  }
}
