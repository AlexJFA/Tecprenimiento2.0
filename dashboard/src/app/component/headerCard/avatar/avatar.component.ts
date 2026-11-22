import { Component, inject, Input, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { TecCard } from '../../../models/client';
import { map, first } from 'rxjs';
import { CardService } from '../../../services/card.service';
import { provideHttpClient } from '@angular/common/http';
import { environment } from '../../../../environments/environment';

@Component({
  selector: 'app-avatar',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './avatar.component.html',
  styleUrl: './avatar.component.css',
})
export class AvatarComponent implements OnInit {
  // @Input() allComponents: any;
  // @Input() PropertyClient: any;
  @Input() clientCard: any;
  @Input() avatar: any;
  // @Input() lastName: any;

  public src?: string;
  public forma?: string;

  private CardService = inject(CardService);
  ngOnInit() {
    const properties = Array.isArray(this.avatar) ? this.avatar : [];
    const photo = properties.find((item: any) => item?.photo)?.photo;
    const firtsName =
      properties.find((item: any) => item?.firtsName)?.firtsName ?? "";
    const lastName =
      properties.find((item: any) => item?.lastName)?.lastName ?? "";

    // El cliente ya guarda la URL completa de la foto (PUBLIC_API_URL). Solo se
    // construye con el nombre para registros antiguos que no tengan `photo`.
    this.src =
      photo || `${environment.apiUrl}uploads/${firtsName}_${lastName}.jpg`;

    this.forma = this.clientCard?.avatarStyle;
  }
}
