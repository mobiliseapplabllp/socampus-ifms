import { Injectable } from '@angular/core';
import {
  HttpRequest,
  HttpHandler,
  HttpEvent,
  HttpInterceptor,
  HttpHeaders,
  HttpErrorResponse
} from '@angular/common/http';
import { Observable, throwError } from 'rxjs';
import { catchError, tap } from 'rxjs/operators';
import { Router } from '@angular/router';
import { AlertController } from '@ionic/angular';
import { App } from '@capacitor/app';
import { environment } from 'src/environments/environment';
import { MailroomSession } from 'src/app/provider/mailroom/mailroom-session';

@Injectable()
export class TokenInterceptor implements HttpInterceptor {

  constructor(
    private router: Router,
    public alertController: AlertController) {
    }

    // if (!localStorage.getItem('token1')) {
    //   const mod = request.clone({
    //     headers: request.headers.set('Referer1', environment.ssoUrl)
    //   })
    //   return next.handle(mod);
    // } else {
    //   const userToken = localStorage.getItem('token1');
    //   const modifiedReq = request.clone({headers: request.headers.set('Authorization', `Bearer ${userToken}`).set('Accept', 'application/json').set('Referer1', environment.ssoUrl)});
    //   return next.handle(modifiedReq).pipe(tap(() => {},
    //     (err: any) => {
    //     if (err instanceof HttpErrorResponse) {
    //       if (err.status !== 401) {
    //        return;
    //       }
    //       localStorage.clear();
    //       this.router.navigateByUrl('/');
    //     }
    //   }));
    // }


  // FMS: Bearer token2. SSO validate wali call me abhi token2 hota hi nahi —
  // wo handoff token body me bhejti hai, isliye usme Authorization nahi lagate.
  private withFmsHeaders(request: HttpRequest<any>): HttpRequest<any> {
    const fmsToken = localStorage.getItem('token2');
    let headers = request.headers.set('Accept', 'application/json');
    if (fmsToken && request.url !== environment.fmsUrl + 'api/sso/embassy/validate') {
      headers = headers.set('Authorization', `Bearer ${fmsToken}`);
    }
    return request.clone({ headers });
  }

  intercept(request: HttpRequest<any>, next: HttpHandler): Observable<HttpEvent<any>> {
    // AI Studio is a third party API - it has its own X-API-Key, so do not leak
    // our Authorization/Referer1 headers to it (they also break CORS preflight).
    // web par URL cors-proxy prefix ke saath aata hai, isliye startsWith nahi - includes
    if (request.url.includes(environment.aiStudioUrl)) {
      return next.handle(request);
    }
    // Space Management (FMS) — alag backend, alag token (embassy jaisa).
    // FMS par sirf Bearer token2 jaata hai, token1 / Referer1 nahi.
    if (request.url.startsWith(environment.fmsUrl)) {
      return next.handle(this.withFmsHeaders(request));
    }
    // ===================== VMS (Visitor Management) - START =====================
    // VMS module ka part. VMS (Atithi) APIs ka apna token hai: `vms_token`.
    // Ye token VMS page khulte hi `sso/atithi` se aata hai (VmsService.ssoLogin).
    // - VMS APIs me IFMS ka token1/Referer1 nahi bhejna
    // - VMS ka 401 aane par IFMS se logout nahi karna
    // Note: `sso/atithi` khud IFMS API hai, wo neeche normal IFMS flow (token1) se jaata hai.
    // Mail Room Management — alag backend, apne do tokens (staff / portal) + X-Property-Id.
    // IFMS ka token1 yahan nahi jaata, aur Mailroom ka 401 IFMS se logout nahi karta
    // (MailroomService 401 par SSO dobara chala kar request retry karta hai).
    // Note: `sso/mailroom` khud IFMS API hai, wo neeche normal IFMS flow (token1) se jaata hai.
    // ===================== Parking (PMS) - START =====================
    // PMS ka apna token hai: `pms_token` (ParkingService.signIn se aata hai).
    // - PMS APIs me IFMS ka token1/Referer1 nahi bhejna
    // - PMS ka 401 aane par IFMS se logout nahi karna (ParkingService SSO dobara chala ke retry karta hai)
    // - sso/exchange me token nahi lagta (st_token body me jaata hai)
    // Note: `sso/initiate` khud IFMS API hai, wo neeche normal IFMS flow (token1) se jaata hai.
    if (request.url.startsWith(environment.pmsUrl)) {
      let pmsHeaders = request.headers.set('Accept', 'application/json');
      const pmsToken = localStorage.getItem('pms_token');
      if (pmsToken && !request.url.includes('/auth/sso/exchange')) {
        pmsHeaders = pmsHeaders.set('Authorization', `Bearer ${pmsToken}`);
      }
      return next.handle(request.clone({ headers: pmsHeaders }));
    }
    // ===================== Parking (PMS) - END =======================
    if (MailroomSession.isMailroomUrl(request.url)) {
      return next.handle(request.clone({ setHeaders: MailroomSession.headersFor(request.url) }));
    }
    if (request.url.includes(environment.vmsUrl)) {
      const vmsToken = localStorage.getItem('vms_token');
      if (!vmsToken) {
        return next.handle(request);
      }
      const vmsReq = request.clone({
        headers: request.headers.set('Authorization', `Bearer ${vmsToken}`).set('Accept', 'application/json')
      });
      return next.handle(vmsReq);
    }
    // ===================== VMS (Visitor Management) - END =======================
    if (!localStorage.getItem('token1')) {
      const mod = request.clone({
        headers: request.headers.set('Referer1', environment.referUrl).set('X-API-Source', 'Mobile')
      })
      return next.handle(mod);
    } else {
      const userToken = localStorage.getItem('token1');
      const modifiedReq = request.clone({headers: request.headers.set('Authorization', `Bearer ${userToken}`).set('Accept', 'application/json').set('Referer1', environment.referUrl).set('X-API-Source', 'Mobile')});
      return next.handle(modifiedReq).pipe(tap(() => {},
        (err: any) => {
        if (err instanceof HttpErrorResponse) {
          if (err.status !== 401) {
          return;
          }
          alert('Your Session is timeout please login again');
          this.router.navigateByUrl('/login',{replaceUrl: true});
        }
      }));
    }
  }

  async presentAlert() {
    const alert = await this.alertController.create({
      header: 'Logout',
      message: 'You Login on Mobile Or Desktop',
      buttons: [{
        text: 'Okay',
        handler: () => {

        }
      }]
    });
    await alert.present();
  }
}