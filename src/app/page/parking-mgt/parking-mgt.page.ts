import { Component, OnDestroy, OnInit, ViewChild } from '@angular/core';
import * as moment from 'moment';
import { AlertController } from '@ionic/angular';
import { forkJoin } from 'rxjs';
import * as qrcodeNs from 'qrcode-generator';
import { CommonService } from 'src/app/provider/common/common.service';
import { ParkingService } from 'src/app/provider/parking/parking.service';
import { ParkingStaffComponent } from './parking-staff/parking-staff.component';
import { PkPickerComponent } from './pk-picker/pk-picker.component';

// library CommonJS (`export =`) aur ESM (default) dono roop me aati hai
const makeQr: any = (qrcodeNs as any).default || qrcodeNs;

// Flow (employee): SSO -> My bookings -> Book parking (Vehicle, Org, Site, Zone, Time, Slot) -> QR
@Component({
  selector: 'app-parking-mgt',
  templateUrl: './parking-mgt.page.html',
  styleUrls: ['./parking-mgt.page.scss'],
})
export class ParkingMgtPage implements OnInit, OnDestroy {

  @ViewChild(ParkingStaffComponent) staff?: ParkingStaffComponent;
  @ViewChild(PkPickerComponent) picker!: PkPickerComponent;   // sab selects ka search picker

  // ---------------- Session ----------------
  isSigningIn = false;
  signInError = '';
  surface = '';            // 'portal' (employee) | 'admin' (staff)
  user: any = {};
  tenant_id: any = '';

  // ---------------- Home : my bookings ----------------
  bookingArr: any = [];
  isBookingLoading = false;
  segment: 'upcoming' | 'past' = 'upcoming';

  // Booking detail + QR
  isDetailOpen = false;
  booking: any = {};
  qrSrc = '';

  // ---------------- Vehicles ----------------
  vehicleArr: any = [];
  isVehicleOpen = false;
  newVehicleType = 'four_wheeler';
  newVehicleNumber = '';
  isVehicleSaving = false;
  vehicleTypes = [
    { value: 'two_wheeler', label: 'Two-wheeler' },
    { value: 'four_wheeler', label: 'Four-wheeler' },
    { value: 'heavy', label: 'Heavy' },
  ];

  // ---------------- Book parking ----------------
  isBookOpen = false;
  sessionId = '';
  vehicle: any = null;

  siteAll: any = [];       // sab sites (org list bhi isi se)
  orgArr: any = [];
  organisation_id: any = '';
  siteArr: any = [];       // selected org ki sites
  site_id: any = '';
  zoneArr: any = [];
  zone_id: any = '';
  isZoneLoading = false;

  // Valid From / To (ion-datetime value)
  validFrom = moment().format();
  validTo = moment().add(1, 'day').format();

  slotArr: any = [];
  slotRows: any = [];      // [{ label: 'A', slots: [] }]
  isSlotLoading = false;
  selectedSlot: any = null;
  holdSeconds = 0;
  private holdTimer: any = null;
  isSubmitting = false;

  constructor(
    private common: CommonService,
    private httpParking: ParkingService,
    private alertCtrl: AlertController,
  ) { }

  ngOnInit() {
    this.signIn();
  }

  ionViewWillLeave() {
    this.releaseAll();
  }

  ngOnDestroy() {
    this.releaseAll();
  }

  // ======================= SSO =======================

  signIn() {
    this.isSigningIn = true;
    this.signInError = '';
    this.httpParking.signIn().subscribe({
      next: (data: any) => {
        this.isSigningIn = false;
        this.surface = data.surface || 'portal';
        this.user = data.user || {};
        this.tenant_id = this.user.tenant_id;
        if (this.surface !== 'portal') { return; }   // staff: parking-staff component apna data khud laata hai
        this.vehicleArr = this.user.vehicles || [];
        this.getMyBookings();
        // Pehli baar aaye user ke paas vehicle nahi hai — pahle vehicle add karwao
        if (data.needs_vehicle) {
          this.isVehicleOpen = true;
          this.common.presentToast('Please add a vehicle before booking parking', 'primary');
        }
      },
      error: (err: any) => {
        this.isSigningIn = false;
        this.signInError = this.errMsg(err, "Couldn't connect to Parking");
      }
    });
  }

  // ======================= Home =======================

  getMyBookings(event?: any) {
    this.isBookingLoading = true;
    this.httpParking.getMyBookings().subscribe({
      next: (data: any) => {
        this.bookingArr = data?.data || [];
      },
      error: (err: any) => {
        this.isBookingLoading = false;
        event?.target?.complete();
        this.common.presentToast(this.errMsg(err), 'danger');
      },
      complete: () => {
        this.isBookingLoading = false;
        event?.target?.complete();
      }
    });
  }

  handleRefresh(event: any) {
    if (this.surface === 'portal') {
      this.getMyBookings(event);
    } else if (this.staff) {
      this.staff.getBookings(event);   // staff: bookings list refresh
    } else {
      event.target.complete();
      this.signIn();
    }
  }

  get upcomingArr() {
    return this.bookingArr.filter((b: any) => b.status === 'scheduled' && !this.isPast(b.valid_to));
  }

  get pastArr() {
    return this.bookingArr.filter((b: any) => !(b.status === 'scheduled' && !this.isPast(b.valid_to)));
  }

  // Guide §9.4 — status ka label + colour
  badge(b: any): { label: string; color: string } {
    const ended = this.isPast(b.valid_to);
    if (b.status === 'cancelled') { return { label: 'Cancelled', color: 'red' }; }
    if (b.status === 'checked_out') { return { label: 'Checked Out', color: 'grey' }; }
    if (b.status === 'checked_in') { return ended ? { label: 'Overstay', color: 'amber' } : { label: 'Still parking', color: 'green' }; }
    if (ended) { return { label: 'Expired', color: 'red' }; }
    if (this.isPast(b.valid_from)) { return { label: 'Awaiting check-in', color: 'amber' }; }
    return { label: 'Scheduled', color: 'blue' };
  }

  openDetail(b: any) {
    this.booking = b;
    this.qrSrc = '';
    if (b.booking_code && (b.status === 'scheduled' || b.status === 'checked_in')) {
      try {
        const qr = makeQr(0, 'M');
        qr.addData(b.booking_code);   // kiosk raw code accept karta hai
        qr.make();
        this.qrSrc = qr.createDataURL(7, 8);
      } catch { /* QR na bane to sirf code dikhega */ }
    }
    this.isDetailOpen = true;
  }

  // ======================= Vehicles =======================

  getVehicles() {
    this.httpParking.getVehicles().subscribe({
      next: (data: any) => {
        this.vehicleArr = data?.data || [];
        // Booking form khula ho aur vehicle select na ho to default (pahli) vehicle lo
        if (this.isBookOpen && !this.vehicleArr.find((v: any) => v.id === this.vehicle?.id)) {
          this.vehicle = this.vehicleArr[0] || null;
        }
      },
      error: (err: any) => this.common.presentToast(this.errMsg(err), 'danger'),
    });
  }

  addVehicle() {
    const number = (this.newVehicleNumber || '').trim().toUpperCase();
    if (!number) {
      this.common.presentToast('Please enter the vehicle number', 'danger');
      return;
    }
    if (number.length > 64) {
      this.common.presentToast('Vehicle number is too long', 'danger');
      return;
    }
    this.isVehicleSaving = true;
    this.httpParking.addVehicle({
      vehicle_type: this.newVehicleType,
      vehicle_number: number,
      is_default: this.vehicleArr.length === 0,   // pahli vehicle default
    }).subscribe({
      next: () => {
        this.isVehicleSaving = false;
        this.newVehicleNumber = '';
        this.common.presentToast('Vehicle added', 'success');
        this.getVehicles();
      },
      error: (err: any) => {
        this.isVehicleSaving = false;
        this.common.presentToast(this.errMsg(err), 'danger');
      }
    });
  }

  setDefault(v: any) {
    if (v.is_default) { return; }
    this.httpParking.setDefaultVehicle(v.id).subscribe({
      next: () => this.getVehicles(),
      error: (err: any) => this.common.presentToast(this.errMsg(err), 'danger'),
    });
  }

  async deleteVehicle(v: any) {
    const alert = await this.alertCtrl.create({
      header: 'Delete vehicle',
      message: 'Remove ' + v.vehicle_number + '?',
      buttons: [
        { text: 'Cancel', role: 'cancel' },
        {
          text: 'Delete', role: 'destructive', handler: () => {
            this.httpParking.deleteVehicle(v.id).subscribe({
              next: () => {
                this.common.presentToast('Vehicle removed', 'success');
                this.getVehicles();
              },
              error: (err: any) => this.common.presentToast(this.errMsg(err), 'danger'),
            });
          }
        }
      ]
    });
    await alert.present();
  }

  vehicleLabel(type: string) {
    const t = this.vehicleTypes.find(x => x.value === type);
    return t ? t.label : (type || '-');
  }

  // ======================= Book parking =======================

  openBook() {
    this.resetBooking();
    this.sessionId = 'mobile_' + Date.now() + '_' + Math.random().toString(36).substring(2, 10);
    // Default: abhi se kal tak (24 ghante)
    this.validFrom = moment().format();
    this.validTo = moment().add(1, 'day').format();
    this.isBookOpen = true;

    this.common.presentLoading().then(() => {
      forkJoin({
        prefill: this.httpParking.getPrefill(),
        sites: this.httpParking.getSites(this.tenant_id),
      }).subscribe({
        next: (res: any) => {
          const pre = res.prefill?.data || {};
          this.vehicleArr = pre.vehicles || this.vehicleArr;
          this.vehicle = pre.defaultVehicle || this.vehicleArr[0] || null;
          this.siteAll = res.sites?.data || [];
          this.buildOrgs();

          // Profile ke default site / zone pahle se select
          const defSite = this.siteAll.find((s: any) => s.id === pre.user?.default_site_id);
          if (defSite) {
            this.organisation_id = defSite.organisation_id;
            this.onOrgChange(false);
            this.site_id = defSite.id;
            this.onSiteChange(pre.user?.default_parking_zone_id);
          }
        },
        error: (err: any) => {
          this.common.dismissloading();
          this.common.presentToast(this.errMsg(err), 'danger');
        },
        complete: () => this.common.dismissloading()
      });
    });
  }

  closeBook() {
    this.isBookOpen = false;
    this.releaseAll();
  }

  // Sites me se distinct organisations, naam se sort
  buildOrgs() {
    const map: any = {};
    this.siteAll.forEach((s: any) => {
      if (s.organisation_id && !map[s.organisation_id]) {
        map[s.organisation_id] = { id: s.organisation_id, name: s.organisation_name || ('Organisation ' + s.organisation_id) };
      }
    });
    this.orgArr = Object.keys(map).map(k => map[k]).sort((a: any, b: any) => a.name.localeCompare(b.name));
    // Sirf ek organisation ho to wahi select
    if (this.orgArr.length === 1 && !this.organisation_id) {
      this.organisation_id = this.orgArr[0].id;
      this.onOrgChange(false);
    }
  }

  // Org badla -> site, zone, slot sab reset
  onOrgChange(reset = true) {
    this.siteArr = this.siteAll.filter((s: any) => s.organisation_id === this.organisation_id);
    if (reset) {
      this.site_id = '';
      this.zoneArr = [];
      this.zone_id = '';
      this.clearSlots();
    }
  }

  // Site badli -> zones dobara, zone + slot reset
  onSiteChange(defaultZoneId?: any) {
    this.zone_id = '';
    this.zoneArr = [];
    this.clearSlots();
    if (!this.site_id) { return; }
    this.isZoneLoading = true;
    this.httpParking.getZones(this.site_id).subscribe({
      next: (data: any) => {
        this.zoneArr = data?.data || [];
        if (defaultZoneId && this.zoneArr.find((z: any) => z.id === defaultZoneId)) {
          this.zone_id = defaultZoneId;
          this.getSlots();
        }
      },
      error: (err: any) => {
        this.isZoneLoading = false;
        this.common.presentToast(this.errMsg(err), 'danger');
      },
      complete: () => { this.isZoneLoading = false; }
    });
  }

  // ---------------- Select picker (search ke saath) ----------------
  nameOf(list: any[], id: any): string {
    const x = (list || []).find((o: any) => o.id == id);
    return x ? x.name : '';
  }

  get zoneName(): string {
    const z = this.zoneArr.find((o: any) => o.id == this.zone_id);
    return z ? z.name + (z.code ? ' (' + z.code + ')' : '') : '';
  }

  pickOrg() {
    const list = this.orgArr.map((o: any) => ({ id: o.id, name: o.name }));
    this.picker.open('Select Organisation', 'git-network-outline', list, this.organisation_id, id => { this.organisation_id = id; this.onOrgChange(); });
  }

  pickSite() {
    const list = this.siteArr.map((o: any) => ({ id: o.id, name: o.name }));
    this.picker.open('Select Site', 'business-outline', list, this.site_id, id => { this.site_id = id; this.onSiteChange(); });
  }

  pickZone() {
    const list = this.zoneArr.map((z: any) => ({ id: z.id, name: z.name + (z.code ? ' (' + z.code + ')' : '') }));
    this.picker.open('Select Zone', 'car-outline', list, this.zone_id, id => { this.zone_id = id; this.onZoneChange(); });
  }

  get vehicleTypeName(): string {
    const t = this.vehicleTypes.find(x => x.value === this.newVehicleType);
    return t ? t.label : '';
  }

  pickVehicleType() {
    const list = this.vehicleTypes.map(t => ({ id: t.value, name: t.label }));
    this.picker.open('Select Vehicle Type', 'car-sport-outline', list, this.newVehicleType, id => { this.newVehicleType = id; });
  }

  onZoneChange() {
    this.getSlots();
  }

  // Time badla -> slots dobara
  onTimeChange() {
    if (this.zone_id) { this.getSlots(); }
  }

  // Vehicle badli -> class badal sakti hai, isliye hold chhod do
  selectVehicle(v: any) {
    if (this.vehicle?.id === v.id) { return; }
    this.vehicle = v;
    this.releaseSelected();
  }

  get timeError(): string {
    if (!this.validFrom || !this.validTo) { return 'Both Valid From and Valid To are required'; }
    const from = new Date(this.validFrom).getTime();
    const to = new Date(this.validTo).getTime();
    if (to <= from) { return 'Valid To must be after Valid From'; }
    if (from < Date.now() - 5 * 60 * 1000) { return 'Valid From cannot be in the past'; }
    return '';
  }

  get duration(): string {
    if (this.timeError) { return ''; }
    const mins = Math.round((new Date(this.validTo).getTime() - new Date(this.validFrom).getTime()) / 60000);
    const d = Math.floor(mins / 1440);
    const h = Math.floor((mins % 1440) / 60);
    const m = mins % 60;
    return [d ? d + 'd' : '', h ? h + 'h' : '', m ? m + 'm' : ''].filter(Boolean).join(' ');
  }

  getSlots() {
    this.clearSlots();
    if (!this.zone_id || this.timeError) { return; }
    this.isSlotLoading = true;
    this.httpParking.getAvailability({
      tenant_id: this.tenant_id,
      site_id: this.site_id,
      parking_zone_id: this.zone_id,
      valid_from: this.toApi(this.validFrom),
      valid_to: this.toApi(this.validTo),
      session_id: this.sessionId,
    }).subscribe({
      next: (data: any) => {
        this.slotArr = data?.data || [];
        this.buildRows();
      },
      error: (err: any) => {
        this.isSlotLoading = false;
        this.common.presentToast(this.errMsg(err), 'danger');
      },
      complete: () => { this.isSlotLoading = false; }
    });
  }

  // row_index -> A, B, C...  col_index ke hisaab se sort
  buildRows() {
    const rows: any = {};
    this.slotArr.forEach((s: any) => {
      const r = Number(s.row_index) || 0;
      (rows[r] = rows[r] || []).push(s);
    });
    this.slotRows = Object.keys(rows).map(Number).sort((a, b) => a - b).map(r => ({
      label: this.rowLabel(r),
      slots: rows[r].sort((a: any, b: any) => (Number(a.col_index) || 0) - (Number(b.col_index) || 0)),
    }));
  }

  rowLabel(i: number) {
    let s = '';
    let n = i;
    do { s = String.fromCharCode(65 + (n % 26)) + s; n = Math.floor(n / 26) - 1; } while (n >= 0);
    return s;
  }

  canPick(s: any) {
    return s.is_available && this.vehicle && s.vehicle_class === this.vehicle.vehicle_type;
  }

  slotClass(s: any) {
    if (this.selectedSlot?.id === s.id) { return 'slot-on'; }
    if (!s.is_available) { return 'slot-off'; }
    if (!this.vehicle || s.vehicle_class !== this.vehicle.vehicle_type) { return 'slot-other'; }
    return 'slot-free';
  }

  // Slot tap: same slot dobara = chhodo, naya slot = purana chhodo, naya hold
  pickSlot(s: any) {
    if (this.selectedSlot?.id === s.id) {
      this.releaseSelected();
      return;
    }
    if (!this.vehicle) {
      this.common.presentToast('Please select a vehicle first', 'danger');
      return;
    }
    if (!this.canPick(s)) { return; }
    this.releaseSelected();
    this.httpParking.holdSlot(s.id, this.sessionId, this.tenant_id, this.site_id).subscribe({
      next: (data: any) => {
        this.selectedSlot = s;
        this.startHold(data?.data?.hold_duration_seconds || 300);
      },
      error: (err: any) => {
        this.common.presentToast(this.errMsg(err), 'danger');
        if (err?.status === 409) { this.getSlots(); }
      }
    });
  }

  startHold(seconds: number) {
    this.stopHold();
    this.holdSeconds = seconds;
    this.holdTimer = setInterval(() => {
      this.holdSeconds--;
      if (this.holdSeconds <= 0) {
        this.stopHold();
        this.selectedSlot = null;
        this.common.presentToast('Your slot hold has expired. Please select again.', 'danger');
      }
    }, 1000);
  }

  stopHold() {
    if (this.holdTimer) { clearInterval(this.holdTimer); }
    this.holdTimer = null;
    this.holdSeconds = 0;
  }

  get holdText() {
    const m = Math.floor(this.holdSeconds / 60);
    const s = ('0' + (this.holdSeconds % 60)).slice(-2);
    return m + ':' + s;
  }

  releaseSelected() {
    if (this.selectedSlot && this.sessionId) {
      this.httpParking.releaseSlot(this.selectedSlot.id, this.sessionId).subscribe({ error: () => { } });
    }
    this.selectedSlot = null;
    this.stopHold();
  }

  clearSlots() {
    this.releaseSelected();
    this.slotArr = [];
    this.slotRows = [];
  }

  // Screen band / page chhoda — is session ke saare hold chhodo
  releaseAll() {
    this.stopHold();
    this.selectedSlot = null;
    if (this.sessionId) {
      this.httpParking.releaseSession(this.sessionId).subscribe({ error: () => { } });
    }
  }

  confirmBooking() {
    if (!this.vehicle) { this.common.presentToast('Please select a vehicle', 'danger'); return; }
    if (!this.site_id || !this.zone_id) { this.common.presentToast('Please select Organisation, Site and Zone', 'danger'); return; }
    if (this.timeError) { this.common.presentToast(this.timeError, 'danger'); return; }
    if (!this.selectedSlot) { this.common.presentToast('Please select a slot', 'danger'); return; }

    this.isSubmitting = true;
    this.common.presentLoading().then(() => {
      this.httpParking.createBooking({
        site_id: this.site_id,
        parking_zone_id: this.zone_id,
        parking_space_id: this.selectedSlot.id,
        vehicle_registration: this.vehicle.vehicle_number,
        vehicle_class: this.vehicle.vehicle_type,
        portal_user_vehicle_id: this.vehicle.id,
        valid_from: this.toApi(this.validFrom),
        valid_to: this.toApi(this.validTo),
        session_id: this.sessionId,
        metadata: { channel: 'mobile_app' },
      }).subscribe({
        next: (data: any) => {
          this.isSubmitting = false;
          this.common.dismissloading();
          this.stopHold();
          this.selectedSlot = null;
          this.isBookOpen = false;
          this.common.presentToast('Booking confirmed', 'success');
          this.getMyBookings();
          if (data?.data) { this.openDetail(data.data); }
        },
        error: (err: any) => {
          this.isSubmitting = false;
          this.common.dismissloading();
          this.common.presentToast(this.errMsg(err), 'danger');
          // 409 = slot abhi kisi ne le liya — slots refresh
          if (err?.status === 409) { this.getSlots(); }
        }
      });
    });
  }

  resetBooking() {
    this.releaseAll();
    this.sessionId = '';
    this.vehicle = null;
    this.siteAll = [];
    this.orgArr = [];
    this.organisation_id = '';
    this.siteArr = [];
    this.site_id = '';
    this.zoneArr = [];
    this.zone_id = '';
    this.slotArr = [];
    this.slotRows = [];
  }

  // ======================= Helper =======================

  isPast(dt: any) {
    return !!dt && new Date(dt).getTime() < Date.now();
  }

  // 'YYYY-MM-DDTHH:mm' -> 'YYYY-MM-DD HH:mm:ss' (API format, local time)
  toApi(v: string) {
    return (v || '').replace('T', ' ').substring(0, 16) + ':00';
  }

  errMsg(err: any, fallback = 'Something went wrong. Please try again.') {
    return err?.error?.message || err?.message || fallback;
  }
}
