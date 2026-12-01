import { Component, OnInit } from '@angular/core';
import { CommonService } from 'src/app/provider/common/common.service';
import { db } from '../../provider/local-db/local-db.service';
import { liveQuery } from 'dexie';
import { AlertController, LoadingController, MenuController, ModalController, Platform, } from '@ionic/angular';
import { Router } from '@angular/router';
import { SosComponent } from './sos/sos.component';
import { App } from '@capacitor/app';
import { LoginService } from 'src/app/provider/login/login.service';
import { InAppBrowser } from '@awesome-cordova-plugins/in-app-browser/ngx';
import { ActiveTrip, LiveTrackerService, TripModule } from 'src/app/provider/live-tracker/live-tracker.service';
import { ComplaintService } from 'src/app/provider/complaint/complaint.service';
import { environment } from 'src/environments/environment';
import { firstValueFrom, take } from 'rxjs';
import { stat } from 'fs';
import { cordovaInstance } from '@awesome-cordova-plugins/core';
// CKMS - cambro QR scan
import { TodayOrderService } from 'src/app/provider/today-order/today-order.service';
import { CambroStatusComponent } from './cambro-status/cambro-status.component';
import { SpaceMgtService } from 'src/app/provider/space-mgt/space-mgt.service';
@Component({
  selector: 'app-list-master',
  templateUrl: './list-master.page.html',
  styleUrls: ['./list-master.page.scss'],
})
export class ListMasterPage implements OnInit {
  notiticationCount = 0;
  userData: any = [];
  userName!: string;
  eventChange = false;
  didEnter = false;
  isLoading!: boolean;
  isInternet!: boolean;
  DGArr: any = [];
  subs: any;
  count = 0;
  appUpdate: any = {};
  currentVersion!: string;
  isAndroid!: boolean;
  isPunchIn = false;
  /** Trip card tap par API chal rahi hai - do tap = do API na ho */
  tripCardBusy = false;
  /** CKMS - QR se cambro status dekhna hai (barcode page se wapas aane par) */
  isScanQr!: boolean;
  loading: any;
  /** Space Mgt - FMS SSO chal raha hai, double tap par dobara na chale */
  isFmsLoading = false;
  constructor(
    private common: CommonService,
    private alertController: AlertController,
    private router: Router,
    private modalCtrl: ModalController,
    private menuCtrl: MenuController,
    private platform: Platform,
    private httpLogin: LoginService,
    private liveTracker: LiveTrackerService,
    private httpComplaint: ComplaintService,
    private httpTo: TodayOrderService,
    private loadingController: LoadingController,
    private iab: InAppBrowser,
    private httpSpace: SpaceMgtService,) {
    const user = localStorage.getItem('user');
    if (user) {
      this.userData = JSON.parse(user);
      this.userName = this.userData.user_name;      
    }
  }

  ngOnInit(): void {
    this.common.getAppVersionObs().pipe(take(1)).subscribe(data => {
      this.appUpdate = data;
      if (this.platform.is('android')) {
        this.isAndroid = true;
        App.getInfo().then(res => {
          const curVersion = res.version.toString();
          this.currentVersion = curVersion.toString();
          if (this.appUpdate.is_view && this.appUpdate.forceupdate && (this.appUpdate.vesrion !== this.currentVersion)) {
            this.openPlayStore(this.appUpdate.url);
            this.common.presentToast('Please Update your App', 'warning');
          } else if (!this.appUpdate.status) {
            this.getAppVersion();
          }
        });
      }
    });
    this.getPunchStatus();
  }

  getAppVersion() {
    let platform;
    if (this.platform.is('android')) {
      platform = 'android';
    } else if (this.platform.is('ios')) {
      platform = 'ios';
    } else {
      platform = 'android'
    }
    this.httpLogin.getAppVersion(platform).subscribe({
      next: (data) => {
        this.appUpdate = data;
        if (this.appUpdate.is_view && this.appUpdate.forceupdate && (this.appUpdate.vesrion !== this.currentVersion)) {
          this.openPlayStore(this.appUpdate.url);
          this.common.presentToast('Please Update your App', 'warning');
        }
      },
      error: () => {

      },
      complete: () => {

      }
    })
  }

  openPlayStore(url: string) {    
    this.iab.create(url, '_system', 'location=no,zoom=yes');
  }

  downloadApp(url: string) {
    if (url) {
      this.common.presentToast('Please install latest application', 'secondary');
      this.common.openDoc(url);
    } else {
      this.common.presentToast('Download URL not found', 'warning');
    }
  }

  openBarcode() {
    this.isScanQr = true;
    this.router.navigateByUrl('/barcode');
  }

  ionViewWillEnter() {
    // CKMS - barcode page se cambro ka QR lekar laute hain, tab home ka normal
    // load nahi chalta, sirf cambro status kholte hain
    if (this.isScanQr) {
      // Lautte hi reset - bina scan ke back aane par flag atka rehta tha, phir home
      // ka normal load band aur ticket/PM ka QR bhi cambro samajh liya jaata tha
      this.isScanQr = false;
      const bar = this.common.getBarcode();
      if (bar) {
        this.common.setBarcode('');
        this.presentLoading().then(preLoad => {
          this.httpTo.getCambroStatus(bar).subscribe({
            next: (data) => {
              if (data.status) {
                this.openCambroStatus(data.data);
              } else {
                this.common.presentToast(data.msg, 'warning');
              }
            },
            error: () => {
              this.dismissloading();
              this.common.presentToast(environment.errMsg, 'danger');
            },
            complete: () => {
              this.dismissloading();
            }
          });
        });
        return;
      }
      // Scan nahi hua - neeche home ka normal load chalne do
    }

    this.subs = this.common.getHomeLoadStatus().subscribe(val => {
      if (val) {
        this.changeEvent();
      }
    });
    this.didEnter = true;
    setTimeout(() => {
      this.subs.unsubscribe();
      this.didEnter = false;
    }, 1500);
    this.getHomeLoad();
    
  }

  async openCambroStatus(data: any) {
    const modal = await this.modalCtrl.create({
      component: CambroStatusComponent,
      cssClass: 'my-modal',
      backdropDismiss: false,
      componentProps: {
        data: data
      }
    });
    modal.onWillDismiss().then(disModal => {
      if (disModal.role == 'true') {
      }
    });
    modal.present();
  }

  async presentLoading() {
    this.loading = await this.loadingController.create({
      cssClass: 'my-custom-class',
      message: 'Please wait...',
    });
    await this.loading.present();
  }

  async dismissloading() {
    if (this.loading) {
      this.loading.dismiss();
    }
  }

  getHomeLoad() {
    this.common.checkInternet().then(res => {
      if (res) {
        this.isInternet = true;
        this.getOffLineCheckList();
        this.getNotification();
      } else {
        this.isInternet = false
      }
    });
  }

  async getOffLineCheckList() {
    const friendsObservable = liveQuery(() => db.checklist.where({ offline_save: "true" }).toArray());
    const sub = friendsObservable.subscribe({
      next: (data) => {
        this.DGArr = data;
        if (this.DGArr.length > 0 && this.count == 0) {
          this.count = 1;
          this.presentAlertConfirm();
        }
        setTimeout(() => {
          sub.unsubscribe();
        }, 1000);
      }
    });
  }

  async presentAlertConfirm() {
    const alert = await this.alertController.create({
      cssClass: 'my-custom-class',
      header: 'Offline Data',
      message: 'You have some offline Data Save, do you want to push to server',
      mode: 'ios',
      buttons: [{
        text: 'Cancel',
        handler: (data) => {

        }
      }, {
        text: 'YES',
        handler: (data) => {
          this.openPageRoute();
        }
      }]
    });
    await alert.present();
  }

  changeEvent() {
    this.eventChange = true;
    this.isLoading = true;
    setTimeout(() => {
      this.eventChange = false;
      this.isLoading = false;
      this.common.setHomeLoadStatus(false);
    }, 1500);
  }

  handleRefresh(event: any) {
    event.target.complete();
    this.isLoading = true;
    this.getHomeLoad();
    this.changeEvent();
    this.getNotification();
    this.loginPingApi();
  }

  loginPingApi() {
    this.httpLogin.loginPingApi().subscribe({
      next:(data: any) => {
        console.log(data);
        if (data.status) {
          let val = data.data.current_punch_status === 'IN' || data.data.current_punch_status === 'FORCE_PUNCH_IN' ? true: false;
          this.httpLogin.setPunchStatus(val);
          // punch_allowed bhi isi jawab me aata hai - saved user me daal do
          this.httpLogin.applyPunchAllowed(data.data);
        }
      },
      error:() => {

      },
      complete:() => {

      }
    });
  }

  /**
   * Chal rahi trip (localStorage se, wahi record jo guards ke liye rakha hai).
   * Getter hai taaki ticket card se trip shuru hote hi home par dikh jaye.
   */
  get activeTrip(): ActiveTrip | null {
    const trip = this.liveTracker.getLocalTrip();
    return trip?.active ? trip : null;
  }

  /** "12 min ago" jaisa - engineer ko andaaza rahe ki kab se chal rahi hai */
  get tripSince(): string {
    const at = this.activeTrip?.startedAt || 0;
    if (!at) {
      return 'just now';
    }
    const mins = Math.floor((Date.now() - at) / 60000);
    if (mins <= 0) {
      return 'just now';
    }
    if (mins < 60) {
      return `${mins} min ago`;
    }
    const h = Math.floor(mins / 60);
    return `${h}h ${mins % 60}m ago`;
  }

  /**
   * "Trip is active" card tap - server se is ticket ki trip ka haal poochho.
   *
   * Kyun: End Trip API server par chal gayi par response phone tak nahi pahuncha
   * (timeout / net gaya) to trip-end ka cleanup kabhi chala hi nahi. Ticket par
   * server se Work Now aa jaata hai par phone par trip "chalu" rehti hai - home card
   * atka, doosri ticket par Start block, Punch Out block, aur native har fix us
   * ticket ke trip_points me likhta rehta hai.
   *
   * Sirf status true + state 'completed' par, aur wo bhi user ke haan ke baad,
   * wahi teen kaam jo trip-end success par hote hain. Baaki har haalat (running,
   * none, status false, error) me sirf toast - phone ka record chhua nahi jaata.
   */
  async onTripCardTap(): Promise<void> {
    const trip = this.activeTrip;
    if (!trip || this.tripCardBusy) {
      return;
    }
    this.tripCardBusy = true;
    let res: any;
    try {
      await this.common.presentLoading('Checking trip status...');
      res = await firstValueFrom(this.httpComplaint.getTripState(trip.id));
    } catch (e) {
      console.error('trip-state', e);
      this.common.presentToast(environment.errMsg, 'danger');
      return;
    } finally {
      // Alert se pehle loader band - dono ek saath nahi
      this.common.dismissloading();
      this.tripCardBusy = false;
    }

    if (!res?.status) {
      this.common.presentToast(res?.msg || 'Could not check trip status', 'warning');
      return;
    }
    if (res.state === 'running') {
      this.common.presentToast('Trip is still running', 'warning');
      return;
    }
    if (res.state !== 'completed') {
      // 'none' ya koi anjaan state - server ke paas trip nahi, par phone ka record
      // apne aap nahi hataate; wo faisla alag hai
      this.common.presentToast('No completed trip found for this ticket', 'warning');
      return;
    }

    const alert = await this.alertController.create({
      header: 'Trip already completed',
      message: `This trip for ticket #${trip.id} is already completed on the server. `
        + 'Do you want to close it on this device?',
      mode: 'ios',
      buttons: [
        { text: 'Cancel', role: 'cancel' },
        {
          text: 'Close Trip',
          handler: () => {
            void this.closeCompletedTrip(trip.module as TripModule, trip.id);
          }
        }
      ]
    });
    await alert.present();
  }

  /** Wahi cleanup jo trip-end success par hota hai - endTrip, clearTrip, local record */
  private async closeCompletedTrip(module: TripModule, id: string): Promise<void> {
    try {
      await this.liveTracker.endTrip(module, id);
      await this.liveTracker.clearTrip(module, id);
      this.liveTracker.clearLocalTrip();
      this.common.presentToast('Trip closed on this device', 'success');
    } catch (e: any) {
      // Native mana kar de (doosri trip active) to aadha saaf mat karo
      console.error('closeCompletedTrip', e);
      this.common.presentToast(e?.message || 'Could not close the trip', 'warning');
    }
  }

  /** Avatar me naam ke do akshar - "Prince Gupta" -> "PG" */
  get initials(): string {
    const parts = (this.userName || '').trim().split(/\s+/).filter(Boolean);
    if (!parts.length) {
      return 'U';
    }
    const first = parts[0][0];
    const last = parts.length > 1 ? parts[parts.length - 1][0] : '';
    return (first + last).toUpperCase();
  }

  /** Chip par tap - Availability side menu me hi hai */
  openMenu() {
    void this.menuCtrl.open('app-menu');
  }

  openPageRoute() {
    this.router.navigateByUrl('/list-master/offline-data');
  }

  // Raise Request: SoCampus AI ka raise page app ke andar (_blank = in-app webview) khulta hai.
  // Host environment.socampusAiUrl se, username login wale user ka (har baar taza, taaki
  // user badalne par purana username na jaye).
  openRaisePage() {
    let user: any = this.userData;
    try { user = JSON.parse(localStorage.getItem('user') || 'null') || this.userData; } catch { /* purana hi */ }
    const username = user?.username;
    if (!username) {
      this.common.presentToast('User details not found, please login again', 'warning');
      return;
    }
    const url = `${environment.socampusAiUrl}m/raise?username=${encodeURIComponent(username)}`;
    this.iab.create(url, '_blank', 'location=no,toolbar=yes,hideurlbar=yes,closebuttoncaption=Close,zoom=no');
  }

  testRoute(url: string) {
    this.router.navigateByUrl(url);
  }

  // Space Management (embassy ke facility booking jaisa):
  // Step 1: app backend se handoff token (sirf 2 min chalta hai), turant step 2.
  spaceMgt() {
    if (this.isFmsLoading) { return; }
    this.isFmsLoading = true;
    this.common.presentLoading().then(() => {
      this.httpSpace.ssoInitiate().subscribe({
        next: (data: any) => {
          if (data?.status && data?.token) {
            this.fmsValidate(data.token);
          } else {
            this.fmsFail(data?.msg);
          }
        },
        error: () => this.fmsFail()
      });
    });
  }

  // Step 2: FMS se asli token + user. token2 FMS ki saari APIs me jaata hai.
  fmsValidate(ssoToken: string) {
    this.httpSpace.ssoValidate(ssoToken).subscribe({
      next: (data: any) => {
        const row = data?.data || data;
        if (row?.token) {
          this.isFmsLoading = false;
          this.common.dismissloading();
          localStorage.setItem('token2', row.token);
          localStorage.setItem('fmsUser', JSON.stringify(row.user || {}));
          this.router.navigateByUrl('/space-mgt');
        } else {
          this.fmsFail(data?.msg);
        }
      },
      error: () => this.fmsFail()
    });
  }

  fmsFail(msg?: string) {
    this.isFmsLoading = false;
    this.common.dismissloading();
    this.common.presentToast(msg || 'FMS login failed', 'danger');
  }

  async openSosModal() {
    const modal = await this.modalCtrl.create({
      component: SosComponent,
      componentProps: {}
    });
    modal.present();
  }
  notification(url: string) {
    this.router.navigateByUrl(url);
  }

  getNotification() {
    const obj = {
      status: 'unread'
    }
    this.httpLogin.getNotification(obj).subscribe({
      next: (data) => {
        if (data.status) {
          this.notiticationCount = data.count;
        } else {
          this.notiticationCount = 0;
        }
      }
    });
  }

  getPunchStatus() {
    this.httpLogin.getPunchStatus().subscribe((status: any) => {      
      this.isPunchIn = status;      
    });
  }
}
