import { inject, Injectable } from '@angular/core';
import { Client, TecCard } from '../models/client';
import { Observable } from 'rxjs';
import { HttpClient, HttpHeaders, HttpParams } from '@angular/common/http';
import { ClientsService } from './clients.service';
import { environment } from '../../environments/environment';

@Injectable({
  providedIn: 'root',
})
export class CardService {
  private _url: string = environment.apiUrl;

  // inject HttpClient here
  public _http = inject(HttpClient);
  public ClientsService = inject(ClientsService);

  /**
   * Retrieves an Observable that emits an array of TecCard objects representing
   * the cards stored on the server.
   *
   * @return {Observable<TecCard[]>} An Observable that emits an array of TecCard
   * objects.
   */
  getClientCards(): Observable<TecCard[]> {
    // let headers = this.headers;
    return this._http.get<TecCard[]>(`${this._url}listCards`);
  }

  /**
   * Retrieves an Observable that emits a single TecCard object representing
   * a card stored on the server, identified by the provided id.
   *
   * @param id - The id of the card to be retrieved.
   * @return {Observable<TecCard>} An Observable that emits a single TecCard
   * object.
   */
  getOneClientCard(id: string): Observable<TecCard> {

      //retorna la carta del cliente que treamos pasando el id  por parametro
    return this._http.get<TecCard>(`${this._url}listCards/${id}`);
  }

  /**
   * Creates a new card on the server.
   *
   * @param card - The card data to create.
   * @return {Observable<TecCard>} An Observable that emits the created card.
   */
  createCard(card: Partial<TecCard>): Observable<TecCard> {
    const headers = new HttpHeaders({
      authorization: `${localStorage.getItem('tokenAdmin')}`,
    });

    return this._http.post<TecCard>(`${this._url}newCard`, card, { headers });
  }

  /**
   * Updates an existing card on the server.
   *
   * @param id - The id of the card to update.
   * @param card - The card fields to update.
   * @return {Observable<TecCard>} An Observable that emits the updated card.
   */
  updateCard(id: number | string, card: Partial<TecCard>): Observable<TecCard> {
    const headers = new HttpHeaders({
      authorization: `${localStorage.getItem('tokenAdmin')}`,
    });

    return this._http.patch<TecCard>(`${this._url}updateCard/${id}`, card, {
      headers,
    });
  }

  /**
   * Deletes a card on the server.
   *
   * @param id - The id of the card to delete.
   * @return {Observable<any>} An Observable that emits the API response.
   */
  deleteCard(id: number | string): Observable<any> {
    const headers = new HttpHeaders({
      authorization: `${localStorage.getItem('tokenAdmin')}`,
    });

    return this._http.delete(`${this._url}deleteCard/${id}`, { headers });
  }

  // getClientCard(id: string): TecCard {
  //   return new TecCard(
  //     '3',
  //     id,
  //     'Alexander Figueredo',
  //     '#222222'
  //     // 'brown'
  //   );
  // }

  public user?: any;

  setOneUser(user: any): Observable<any> {
    return (this.user = user);
  }
  getUser(): Observable<any> {
    return this.user;
  }

  getImg(): Observable<any> {
    return this._http.get(`http:/api.tecprendimiento.com/uploads/${this.user.firtsName}_${this.user.lastName}.jpg`);
  }
}
