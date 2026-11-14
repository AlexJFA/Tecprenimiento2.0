import { Component, inject, OnInit } from '@angular/core';
import {
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import swal from 'sweetalert';
import { NavbarComponent } from '../../component/navbar/navbar.component';
import { TecCard } from '../../models/client';
import { CardService } from '../../services/card.service';

/**
 * Estilos por defecto de una tarjeta nueva. Se precargan en el formulario para
 * poder crear una tarjeta valida sin escribir los diez campos.
 */
const DEFAULT_CARD = {
  backgroundColor: '#1c3b4d',
  avatarStyle: 'rounded-5',
  fontFamily: 'Arial',
  colorTitle: 'white',
  colorDescription: 'white',
  fontSizeTitle: '1.7rem',
  fontSizeDescription: '1.2rem',
  colorFontButtons: 'rgba(255, 255, 255, 0.929)',
  colorButtons: '#1c3b4d',
  hoverButtons: 'hover',
};

@Component({
  selector: 'app-cards',
  standalone: true,
  imports: [ReactiveFormsModule, NavbarComponent],
  templateUrl: './cards.component.html',
  styleUrl: './cards.component.css',
})
/**
 * Represents the CardsComponent class.
 * Lists the cards stored on the server and allows creating new ones. The id of
 * the created card is the value that the clients form uses as `idCard`.
 */
export class CardsComponent implements OnInit {
  public cards: TecCard[] = [];

  public cardService = inject(CardService);

  public cardForm: FormGroup = new FormGroup({
    backgroundColor: new FormControl(DEFAULT_CARD.backgroundColor, Validators.required),
    avatarStyle: new FormControl(DEFAULT_CARD.avatarStyle, Validators.required),
    fontFamily: new FormControl(DEFAULT_CARD.fontFamily, Validators.required),
    colorTitle: new FormControl(DEFAULT_CARD.colorTitle, Validators.required),
    colorDescription: new FormControl(DEFAULT_CARD.colorDescription, Validators.required),
    fontSizeTitle: new FormControl(DEFAULT_CARD.fontSizeTitle, Validators.required),
    fontSizeDescription: new FormControl(DEFAULT_CARD.fontSizeDescription, Validators.required),
    colorFontButtons: new FormControl(DEFAULT_CARD.colorFontButtons, Validators.required),
    colorButtons: new FormControl(DEFAULT_CARD.colorButtons, Validators.required),
    hoverButtons: new FormControl(DEFAULT_CARD.hoverButtons, Validators.required),
  });

  /** Formulario del modal de edición, con los mismos diez campos. */
  public updateForm: FormGroup = new FormGroup({
    backgroundColor: new FormControl(DEFAULT_CARD.backgroundColor, Validators.required),
    avatarStyle: new FormControl(DEFAULT_CARD.avatarStyle, Validators.required),
    fontFamily: new FormControl(DEFAULT_CARD.fontFamily, Validators.required),
    colorTitle: new FormControl(DEFAULT_CARD.colorTitle, Validators.required),
    colorDescription: new FormControl(DEFAULT_CARD.colorDescription, Validators.required),
    fontSizeTitle: new FormControl(DEFAULT_CARD.fontSizeTitle, Validators.required),
    fontSizeDescription: new FormControl(DEFAULT_CARD.fontSizeDescription, Validators.required),
    colorFontButtons: new FormControl(DEFAULT_CARD.colorFontButtons, Validators.required),
    colorButtons: new FormControl(DEFAULT_CARD.colorButtons, Validators.required),
    hoverButtons: new FormControl(DEFAULT_CARD.hoverButtons, Validators.required),
  });

  /** Tarjeta seleccionada para editar (se muestra el id en el modal). */
  public cardToUpdate?: TecCard;

  /** Tarjeta seleccionada para eliminar. */
  public cardToDelete?: TecCard;

  ngOnInit(): void {
    this.getall();
  }

  /**
   * Retrieves all the cards from the server.
   */
  getall() {
    this.cardService.getClientCards().subscribe({
      next: (data) => {
        this.cards = data;
      },
      error: () => {
        swal({
          title: 'Error',
          text: 'No se pudieron cargar las tarjetas',
          icon: 'error',
          timer: 3000,
        });
      },
    });
  }

  /**
   * Creates a new card with the values of the form and refreshes the list.
   */
  create() {
    this.cardService.createCard(this.cardForm.value).subscribe({
      next: (data: any) => {
        swal({
          title: `${data.title}`,
          text: `${data.message}`,
          icon: `${data.status}`,
          timer: 3000,
        });

        this.getall();
        this.cardForm.reset(DEFAULT_CARD);
      },
      error: (err) => {
        const message =
          err?.error?.message || 'No se pudo crear la tarjeta';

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
   * Guarda la tarjeta seleccionada y precarga el formulario de edición.
   *
   * @param index - Posición de la tarjeta en el arreglo `cards`.
   */
  getLocalOneCard(index: number) {
    const card = this.cards[index];

    if (!card) {
      return;
    }

    this.cardToUpdate = card;
    this.updateForm.reset({
      backgroundColor: card.backgroundColor,
      avatarStyle: card.avatarStyle,
      fontFamily: card.fontFamily,
      colorTitle: card.colorTitle,
      colorDescription: card.colorDescription,
      fontSizeTitle: card.fontSizeTitle,
      fontSizeDescription: card.fontSizeDescription,
      colorFontButtons: card.colorFontButtons,
      colorButtons: card.colorButtons,
      hoverButtons: card.hoverButtons,
    });
  }

  /**
   * Guarda la tarjeta seleccionada para confirmar su eliminación.
   *
   * @param index - Posición de la tarjeta en el arreglo `cards`.
   */
  getIndex(index: number) {
    this.cardToDelete = this.cards[index];
  }

  /**
   * Envía los cambios del formulario de edición y refresca la lista.
   */
  update() {
    const cardId = this.cardToUpdate?.cardId;

    if (!cardId) {
      return;
    }

    this.cardService.updateCard(`${cardId}`, this.updateForm.value).subscribe({
      next: (data: any) => {
        swal({
          title: `${data.title}`,
          text: `${data.message}`,
          icon: `${data.status}`,
          timer: 3000,
        });

        this.getall();
        this.closeModal('updateCardModal');
      },
      error: (err) => {
        const message =
          err?.error?.message || 'No se pudo actualizar la tarjeta';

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
   * Elimina la tarjeta seleccionada y refresca la lista.
   *
   * Los clientes que la tenían asignada quedan con `idCard` en NULL.
   */
  delet() {
    const cardId = this.cardToDelete?.cardId;

    if (!cardId) {
      return;
    }

    this.cardService.deleteCard(`${cardId}`).subscribe({
      next: (data: any) => {
        swal({
          title: `${data.title}`,
          text: `${data.message}`,
          icon: `${data.status}`,
          timer: 3000,
        });

        this.cardToDelete = undefined;
        this.getall();
        this.closeModal('deleteCardModal');
      },
      error: (err) => {
        const message =
          err?.error?.message || 'No se pudo eliminar la tarjeta';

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
   * Cierra un modal de Bootstrap por su id.
   *
   * Bootstrap ignora `hide()` mientras el modal sigue en la animación de
   * apertura, así que en ese caso se oculta en cuanto termina de mostrarse.
   */
  private closeModal(id: string) {
    const modalElement = document.getElementById(id);
    const bs = (window as any).bootstrap;

    if (!modalElement || !bs?.Modal) {
      return;
    }

    const modal = bs.Modal.getOrCreateInstance(modalElement);
    const hide = () => modal.hide();

    if ((modal as any)._isTransitioning) {
      const onShown = () => {
        modalElement.removeEventListener('shown.bs.modal', onShown);
        hide();
      };

      modalElement.addEventListener('shown.bs.modal', onShown);
      return;
    }

    hide();
  }
}
