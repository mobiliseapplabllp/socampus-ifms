import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable, throwError } from 'rxjs';
import { catchError, map, switchMap } from 'rxjs/operators';
import { environment } from 'src/environments/environment';


@Injectable({
  providedIn: 'root'
})
export class ParkingService {

  static readonly TOKEN_KEY = 'pms_token';
  static readonly USER_KEY = 'pms_user';
  static readonly SURFACE_KEY = 'pms_surface';

  private readonly PMS_APP_ID = 80;
  private base = environment.pmsUrl;

  constructor(private http: HttpClient) { }



  ssoInitiate(): Observable<any> {
    return this.http.post(environment.url + 'sso/initiate', {
      app_id: this.PMS_APP_ID,
      app_link: this.base + '/auth/sso/socampus',
    });
  }

  ssoExchange(stToken: string): Observable<any> {
    return this.http.post(this.base + '/auth/sso/exchange', { token: stToken });
  }


  signIn(): Observable<any> {
    return this.ssoInitiate().pipe(
      switchMap((res: any) => {
        const st = res?.data?.st_token || res?.st_token || res?.data?.token || res?.token;
        if (!st) {
          return throwError(() => ({ error: { message: res?.msg || res?.message || 'Parking sign-in token not received' } }));
        }
        return this.ssoExchange(st);
      }),
      map((res: any) => {
        const data = res?.data;
        if (!res?.success || !data?.token) {
          throw { error: { message: res?.message || 'Parking sign-in failed' } };
        }
        localStorage.setItem(ParkingService.TOKEN_KEY, data.token);
        localStorage.setItem(ParkingService.USER_KEY, JSON.stringify(data.user || {}));
        localStorage.setItem(ParkingService.SURFACE_KEY, data.surface || 'portal');
        return data;
      }),
    );
  }

  clearSession() {
    localStorage.removeItem(ParkingService.TOKEN_KEY);
    localStorage.removeItem(ParkingService.USER_KEY);
    localStorage.removeItem(ParkingService.SURFACE_KEY);
  }

  getUser(): any {
    try { return JSON.parse(localStorage.getItem(ParkingService.USER_KEY) || '{}'); } catch { return {}; }
  }


  private withAuth<T>(call: () => Observable<T>): Observable<T> {
    return call().pipe(
      catchError((err: any) => err?.status === 401
        ? this.signIn().pipe(switchMap(() => call()))
        : throwError(() => err)),
    );
  }



  getPrefill(): Observable<any> {
    return this.withAuth(() => this.http.get(this.base + '/portal/bookings/prefill'));
  }


  getSites(tenantId: any): Observable<any> {
    return this.http.get(this.base + '/portal/sites?tenant_id=' + tenantId);
  }

  getZones(siteId: any): Observable<any> {
    return this.http.get(this.base + '/portal/zones?site_id=' + siteId);
  }


  getAvailability(p: { tenant_id: any; site_id: any; parking_zone_id: any; valid_from: string; valid_to: string; session_id: string }): Observable<any> {
    const qs = Object.keys(p).map(k => k + '=' + encodeURIComponent((p as any)[k])).join('&');
    return this.http.get(this.base + '/public/parking-spaces/availability?' + qs);
  }


  holdSlot(spaceId: any, sessionId: string, tenantId: any, siteId: any): Observable<any> {
    return this.http.post(this.base + '/public/parking-spaces/' + spaceId + '/hold',
      { session_id: sessionId, tenant_id: tenantId, site_id: siteId });
  }

  releaseSlot(spaceId: any, sessionId: string): Observable<any> {
    return this.http.post(this.base + '/public/parking-spaces/' + spaceId + '/release', { session_id: sessionId });
  }

  releaseSession(sessionId: string): Observable<any> {
    return this.http.post(this.base + '/public/parking-spaces/release-session', { session_id: sessionId });
  }



  createBooking(data: any): Observable<any> {
    return this.withAuth(() => this.http.post(this.base + '/portal/bookings', data));
  }


  getMyBookings(): Observable<any> {
    return this.withAuth(() => this.http.get(this.base + '/portal/bookings/mine'));
  }



  getVehicles(): Observable<any> {
    return this.withAuth(() => this.http.get(this.base + '/portal/vehicles'));
  }

  addVehicle(data: { vehicle_type: string; vehicle_number: string; is_default: boolean }): Observable<any> {
    return this.withAuth(() => this.http.post(this.base + '/portal/vehicles', data));
  }

  setDefaultVehicle(id: any): Observable<any> {
    return this.withAuth(() => this.http.put(this.base + '/portal/vehicles/' + id, { is_default: true }));
  }

  deleteVehicle(id: any): Observable<any> {
    return this.withAuth(() => this.http.delete(this.base + '/portal/vehicles/' + id));
  }


  staffBookings(filters: any): Observable<any> {
    const qs = Object.keys(filters)
      .filter(k => filters[k] !== '' && filters[k] !== null && filters[k] !== undefined)
      .map(k => k + '=' + encodeURIComponent(filters[k])).join('&');
    return this.withAuth(() => this.http.get(this.base + '/parking-bookings?' + qs));
  }


  staffUpdateStatus(id: any, status: string): Observable<any> {
    return this.withAuth(() => this.http.put(this.base + '/parking-bookings/' + id, { status }));
  }


  staffDeleteBooking(id: any): Observable<any> {
    return this.withAuth(() => this.http.delete(this.base + '/parking-bookings/' + id));
  }

  staffSites(): Observable<any> {
    return this.withAuth(() => this.http.get(this.base + '/sites?page=1&limit=100'));
  }

  staffZones(siteId: any): Observable<any> {
    return this.withAuth(() => this.http.get(this.base + '/parking-zones?site_id=' + siteId + '&is_active=true&page=1&limit=100'));
  }

  staffCreateBooking(data: any): Observable<any> {
    return this.withAuth(() => this.http.post(this.base + '/parking-bookings', data));
  }
}
