import { Component, Input, OnDestroy, OnInit, ViewChild } from '@angular/core';
import * as moment from 'moment';
import { AlertController } from '@ionic/angular';
import { CommonService } from 'src/app/provider/common/common.service';
import { ParkingService } from 'src/app/provider/parking/parking.service';
import { PkPickerComponent } from '../pk-picker/pk-picker.component';

// Staff (surface = admin) — web ka "Parking Bookings" screen
// Tab 1: All Bookings (filters + In / Out / Cancel / Delete)
// Tab 2: New Booking (Site, Zone, Time, Vehicle type, Registration, Slot)
@Component({
  selector: 'app-parking-staff',
  templateUrl: './parking-staff.component.html',
  styleUrls: ['../parking-mgt.page.scss'],   // page ki styles hi use karte hain
})
export class ParkingStaffComponent implements OnInit, OnDestroy {

  @Input() user: any = {};

  tab: 'list' | 'new' = 'list';

  // Masters
  siteArr: any = [];

  // ---------------- All Bookings ----------------
  bookingArr: any = [];
  total = 0;
  page = 1;
  hasMore = false;
  isLoading = false;
  search = '';
  fStatus = '';
  fSite: any = '';
  fZone: any = '';
  fZoneArr: any = [];
  statusArr = [
    { value: '', label: 'All statuses' },
    { value: 'scheduled', label: 'Scheduled' },
    { value: 'checked_in', label: 'Checked In' },
    { value: 'checked_out', label: 'Checked Out' },
    { value: 'cancelled', label: 'Cancelled' },
  ];

  // ---------------- New Booking ----------------
  sessionId = '';
  site_id: any = '';
  zone_id: any = '';
  zoneArr: any = [];
  // Valid From / To (ion-datetime value)
  validFrom = moment().format();
  validTo = moment().add(1, 'day').format();
  vehicleClass = 'four_wheeler';
  vehicleNo = '';
  vehicleTypes = [
    { value: 'two_wheeler', label: '2-Wheeler' },
    { value: 'four_wheeler', label: '4-Wheeler' },
    { value: 'heavy', label: 'Heavy' },
  ];
  slotArr: any = [];
  slotRows: any = [];
  isSlotLoading = false;
  selectedSlot: any = null;
  holdSeconds = 0;
  private holdTimer: any = null;
  isSaving = false;

  constructor(
    private common: CommonService,
    private httpParking: ParkingService,
    private alertCtrl: AlertController,
  ) { }

  ngOnInit() {
    this.httpParking.staffSites().subscribe({
      next: (data: any) => { this.siteArr = data?.data || []; },
      error: () => { },
    });
    this.getBookings();
  }

  ngOnDestroy() {
    this.releaseAll();
  }

  // viewer sirf dekh sakta hai
  get canEdit() {
    return this.user?.role !== 'viewer';
  }

  get canDelete() {
    return this.user?.role === 'super_admin' || this.user?.role === 'tenant_admin';
  }

  changeTab(tab: any) {
    this.tab = tab;
    if (tab === 'new' && !this.sessionId) {
      this.newBooking();
    }
  }

  // ======================= All Bookings =======================

  getBookings(event?: any) {
    if (!event) {
      this.page = 1;
      this.bookingArr = [];
    }
    this.isLoading = true;
    this.httpParking.staffBookings({
      site_id: this.fSite,
      parking_zone_id: this.fZone,
      status: this.fStatus,
      page: this.page,
      limit: 50,
    }).subscribe({
      next: (data: any) => {
        this.bookingArr = this.bookingArr.concat(data?.data || []);
        this.total = data?.pagination?.total ?? this.bookingArr.length;
        this.hasMore = this.page < (data?.pagination?.total_pages || 1);
      },
      error: (err: any) => {
        this.isLoading = false;
        event?.target?.complete();
        this.common.presentToast(this.errMsg(err), 'danger');
      },
      complete: () => {
        this.isLoading = false;
        event?.target?.complete();
      }
    });
  }

  // Infinite scroll — agla page
  loadMore(event: any) {
    this.page++;
    this.getBookings(event);
  }

  onFilterSite() {
    this.fZone = '';
    this.fZoneArr = [];
    if (this.fSite) {
      this.httpParking.staffZones(this.fSite).subscribe({
        next: (data: any) => { this.fZoneArr = data?.data || []; },
        error: () => { },
      });
    }
    this.getBookings();
  }

  // Search API me nahi hai — code / vehicle number se yahin filter
  get listArr() {
    const q = (this.search || '').trim().toUpperCase();
    if (!q) { return this.bookingArr; }
    return this.bookingArr.filter((b: any) =>
      (b.booking_code || '').toUpperCase().includes(q) ||
      (b.vehicle_registration || '').toUpperCase().includes(q));
  }

  async changeStatus(b: any, status: string, label: string) {
    const alert = await this.alertCtrl.create({
      header: label,
      message: label + ' booking ' + b.booking_code + '?',
      buttons: [
        { text: 'No', role: 'cancel' },
        {
          text: 'Yes', handler: () => {
            this.httpParking.staffUpdateStatus(b.id, status).subscribe({
              next: () => {
                this.common.presentToast('Booking updated', 'success');
                this.getBookings();
              },
              error: (err: any) => this.common.presentToast(this.errMsg(err), 'danger'),
            });
          }
        }
      ]
    });
    await alert.present();
  }

  async deleteBooking(b: any) {
    const alert = await this.alertCtrl.create({
      header: 'Delete booking',
      message: 'Booking ' + b.booking_code + ' will be deleted permanently.',
      buttons: [
        { text: 'Cancel', role: 'cancel' },
        {
          text: 'Delete', role: 'destructive', handler: () => {
            this.httpParking.staffDeleteBooking(b.id).subscribe({
              next: () => {
                this.common.presentToast('Booking deleted', 'success');
                this.getBookings();
              },
              error: (err: any) => this.common.presentToast(this.errMsg(err), 'danger'),
            });
          }
        }
      ]
    });
    await alert.present();
  }

  statusLabel(s: string) {
    const st = this.statusArr.find(x => x.value === s);
    return st ? st.label : s;
  }

  statusColor(s: string) {
    return ({ scheduled: 'blue', checked_in: 'green', checked_out: 'grey', cancelled: 'red' } as any)[s] || 'grey';
  }

  // ======================= New Booking =======================

  newBooking() {
    this.releaseAll();
    this.sessionId = 'mobile_' + Date.now() + '_' + Math.random().toString(36).substring(2, 10);
    this.site_id = '';
    this.zone_id = '';
    this.zoneArr = [];
    this.vehicleNo = '';
    this.vehicleClass = 'four_wheeler';
    this.slotArr = [];
    this.slotRows = [];
    // Default: abhi se kal tak (24 ghante)
    this.validFrom = moment().format();
    this.validTo = moment().add(1, 'day').format();
  }

  // ---- Select picker (search ke saath) — sab selects isi se khulte hain ----
  @ViewChild(PkPickerComponent) picker!: PkPickerComponent;

  // list ko picker format { id, name } me
  private opts(list: any[], all?: string): any[] {
    const arr = (list || []).map((x: any) => ({ id: x.id, name: x.name }));
    return all ? [{ id: '', name: all }, ...arr] : arr;
  }

  nameOf(list: any[], id: any): string {
    const x = (list || []).find((o: any) => o.id == id);
    return x ? x.name : '';
  }

  get statusName(): string {
    const st = this.statusArr.find(x => x.value === this.fStatus);
    return st ? st.label : 'All statuses';
  }

  pickStatus() {
    const list = this.statusArr.map(x => ({ id: x.value, name: x.label }));
    this.picker.open('Select Status', 'flag-outline', list, this.fStatus, id => { this.fStatus = id; this.getBookings(); });
  }

  pickFilterSite() {
    this.picker.open('Select Site', 'business-outline', this.opts(this.siteArr, 'All sites'), this.fSite, id => { this.fSite = id; this.onFilterSite(); });
  }

  pickFilterZone() {
    this.picker.open('Select Zone', 'car-outline', this.opts(this.fZoneArr, 'All zones'), this.fZone, id => { this.fZone = id; this.getBookings(); });
  }

  pickSite() {
    this.picker.open('Select Site', 'business-outline', this.opts(this.siteArr), this.site_id, id => { this.site_id = id; this.onSiteChange(); });
  }

  pickZone() {
    if (!this.site_id) { return; }
    this.picker.open('Select Zone', 'car-outline', this.opts(this.zoneArr), this.zone_id, id => { this.zone_id = id; this.getSlots(); });
  }

  onSiteChange() {
    this.zone_id = '';
    this.zoneArr = [];
    this.clearSlots();
    if (!this.site_id) { return; }
    this.httpParking.staffZones(this.site_id).subscribe({
      next: (data: any) => { this.zoneArr = data?.data || []; },
      error: (err: any) => this.common.presentToast(this.errMsg(err), 'danger'),
    });
  }

  get timeError(): string {
    if (!this.validFrom || !this.validTo) { return 'Both Valid From and Valid To are required'; }
    if (new Date(this.validTo).getTime() <= new Date(this.validFrom).getTime()) { return 'Valid To must be after Valid From'; }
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

  // Zone ya time badla — slots dobara (sab vehicle types ke)
  getSlots() {
    this.clearSlots();
    if (!this.zone_id || this.timeError) { return; }
    this.isSlotLoading = true;
    this.httpParking.getAvailability({
      tenant_id: this.user.tenant_id,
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

  // Vehicle type button par "free/total"
  countOf(type: string) {
    const list = this.slotArr.filter((s: any) => s.vehicle_class === type);
    return list.filter((s: any) => s.is_available).length + '/' + list.length;
  }

  selectClass(type: string) {
    if (this.vehicleClass === type) { return; }
    this.vehicleClass = type;
    this.releaseSelected();   // class badli to purana slot match nahi karega
  }

  buildRows() {
    const rows: any = {};
    this.slotArr.forEach((s: any) => {
      const r = Number(s.row_index) || 0;
      (rows[r] = rows[r] || []).push(s);
    });
    this.slotRows = Object.keys(rows).map(Number).sort((a, b) => a - b).map(r => ({
      label: String.fromCharCode(65 + (r % 26)),
      slots: rows[r].sort((a: any, b: any) => (Number(a.col_index) || 0) - (Number(b.col_index) || 0)),
    }));
  }

  slotClass(s: any) {
    if (this.selectedSlot?.id === s.id) { return 'slot-on'; }
    if (!s.is_available) { return 'slot-off'; }
    if (s.vehicle_class !== this.vehicleClass) { return 'slot-other'; }
    return 'slot-free';
  }

  pickSlot(s: any) {
    if (this.selectedSlot?.id === s.id) {
      this.releaseSelected();
      return;
    }
    if (this.slotClass(s) !== 'slot-free') { return; }
    this.releaseSelected();
    this.httpParking.holdSlot(s.id, this.sessionId, this.user.tenant_id, this.site_id).subscribe({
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
    return Math.floor(this.holdSeconds / 60) + ':' + ('0' + (this.holdSeconds % 60)).slice(-2);
  }

  releaseSelected() {
    if (this.selectedSlot) {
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

  releaseAll() {
    this.stopHold();
    this.selectedSlot = null;
    if (this.sessionId) {
      this.httpParking.releaseSession(this.sessionId).subscribe({ error: () => { } });
    }
  }

  createBooking() {
    const plate = (this.vehicleNo || '').trim().toUpperCase();
    if (!this.site_id || !this.zone_id) { this.common.presentToast('Please select Site and Zone', 'danger'); return; }
    if (this.timeError) { this.common.presentToast(this.timeError, 'danger'); return; }
    if (!plate) { this.common.presentToast('Please enter the vehicle registration', 'danger'); return; }
    if (!this.selectedSlot) { this.common.presentToast('Please select a slot', 'danger'); return; }

    this.isSaving = true;
    this.common.presentLoading().then(() => {
      this.httpParking.staffCreateBooking({
        site_id: this.site_id,
        parking_zone_id: this.zone_id,
        parking_space_id: this.selectedSlot.id,
        vehicle_registration: plate,
        vehicle_class: this.vehicleClass,
        valid_from: this.toApi(this.validFrom),
        valid_to: this.toApi(this.validTo),
        session_id: this.sessionId,
        metadata: { source: 'mobile_staff' },
      }).subscribe({
        next: () => {
          this.isSaving = false;
          this.common.dismissloading();
          this.common.presentToast('Booking created', 'success');
          this.stopHold();
          this.selectedSlot = null;
          this.sessionId = '';
          this.tab = 'list';
          this.getBookings();
        },
        error: (err: any) => {
          this.isSaving = false;
          this.common.dismissloading();
          this.common.presentToast(this.errMsg(err), 'danger');
          if (err?.status === 409) { this.getSlots(); }
        }
      });
    });
  }

  // ======================= Helper =======================

  // 'Invalid range' web jaisa — to <= from
  periodText(b: any) {
    const mins = Math.round((new Date(b.valid_to).getTime() - new Date(b.valid_from).getTime()) / 60000);
    if (!(mins > 0)) { return 'Invalid range'; }
    const d = Math.floor(mins / 1440);
    const h = Math.floor((mins % 1440) / 60);
    const m = mins % 60;
    return [d ? d + 'd' : '', h ? h + 'h' : '', m ? m + 'm' : ''].filter(Boolean).join(' ');
  }

  vehicleLabel(type: string) {
    const t = this.vehicleTypes.find(x => x.value === type);
    return t ? t.label : (type || '-');
  }

  toApi(v: string) {
    return (v || '').replace('T', ' ').substring(0, 16) + ':00';
  }

  errMsg(err: any) {
    return err?.error?.message || err?.message || 'Something went wrong. Please try again.';
  }
}
