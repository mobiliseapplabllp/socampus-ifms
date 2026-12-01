import { AfterViewInit, Component, ElementRef, HostListener, Input, NgZone, OnDestroy, OnInit, ViewChild } from '@angular/core';
import { Router } from '@angular/router';
import { CommonService } from 'src/app/provider/common/common.service';
import { ListMasterService } from 'src/app/provider/list-master/list-master.service';

@Component({
  selector: 'app-menu',
  templateUrl: './menu.component.html',
  styleUrls: ['./menu.component.scss'],
})
export class MenuComponent  implements OnInit, AfterViewInit, OnDestroy {
  @Input() didEnter: any;
  loading: any;
  myMenu: any = [];
  menuTemp: any = [];
  menuNew: any = [];
  /** Sab services ek line me - scroller isi par chalta hai */
  menuItems: any = [];
  /** Search ke baad jo tile dikhne hain - khali search par poori list */
  filteredItems: any = [];
  searchText = '';
  /** Ek page me hamesha 3 line - column screen ki chaudai se nikalte hain */
  readonly rowsPerPage = 3;
  colsPerPage = 3;
  /** filteredItems ke page - har page poori screen jitna, dots isi se bante hain */
  pages: any[][] = [];
  activePage = 0;
  private onScrollerScroll = () => this.syncActivePage();
  @ViewChild('scroller') scroller?: ElementRef<HTMLElement>;
  result: any = [];
  isQrScanning = false;
  isInternet!: boolean;
  userData: any = [];
  constructor(
    private httpList: ListMasterService,
    private router: Router,
    private common: CommonService,
    private zone: NgZone,
  ) { }

  ngAfterViewInit() {
    // Zone ke bahar - warna har scroll event par poora change detection chalta
    // aur khisakna dheema lagta. Zone me tabhi aate hain jab page badle
    this.zone.runOutsideAngular(() => {
      this.scroller?.nativeElement.addEventListener('scroll', this.onScrollerScroll, { passive: true });
    });
  }

  ngOnDestroy() {
    this.scroller?.nativeElement.removeEventListener('scroll', this.onScrollerScroll);
  }

  @HostListener('window:resize')
  onResize() {
    if (this.calcCols() !== this.colsPerPage) {
      this.buildPages();
    }
  }

  /** Phone par 3, chaudi screen (tablet / landscape) par zyada - tile ~105px se chhota na ho */
  calcCols() {
    const sidePadding = 34;
    const gap = 10;
    const minTile = 105;
    const fit = Math.floor((window.innerWidth - sidePadding + gap) / (minTile + gap));
    return Math.max(3, fit);
  }

  buildPages() {
    this.colsPerPage = this.calcCols();
    const perPage = this.colsPerPage * this.rowsPerPage;
    const pages: any[][] = [];
    for (let i = 0; i < this.filteredItems.length; i += perPage) {
      pages.push(this.filteredItems.slice(i, i + perPage));
    }
    this.pages = pages;
    // Nayi list hamesha pehle page se dikhe, pichhli scroll jagah se nahi
    this.activePage = 0;
    if (this.scroller) {
      this.scroller.nativeElement.scrollLeft = 0;
    }
  }

  syncActivePage() {
    const el = this.scroller?.nativeElement;
    if (!el || !el.clientWidth) {
      return;
    }
    const page = Math.round(el.scrollLeft / el.clientWidth);
    if (page !== this.activePage) {
      this.zone.run(() => this.activePage = page);
    }
  }

  goToPage(index: number) {
    const el = this.scroller?.nativeElement;
    if (el) {
      el.scrollTo({ left: index * el.clientWidth, behavior: 'smooth' });
    }
  }

  ngOnInit() {
    const user = localStorage.getItem('user');
    if (user) {
      this.userData = JSON.parse(user);
    }
    this.common.checkInternet().then(res => {
      if (res) {
        this.isInternet = true;
        this.getMenuDetail();
      } else {
        let temp: any = JSON.parse(localStorage.getItem('home_menu')!);
        this.chunkedArray(temp);
      }
    });
  }

  ngOnChanges() {
    if (this.didEnter && this.isQrScanning && this.isInternet) {
      this.isQrScanning = false
      let bar = this.common.getBarcode();
      if (bar) {
        let token, fullurl;
        token = localStorage.getItem('token1');
        fullurl = bar + '?token=' + token;
        this.common.setBarcode('');
        this.common.openDoc(fullurl);
      }
    }
  }

  getMenuDetail() {
    this.common.presentLoading().then(preLoad => {
      this.httpList.getMenuDetail().then(data => {
        this.common.dismissloading();
        this.result = data;
        if (this.result.status == true) {
          this.myMenu = this.result.data[0].submenu;
          // if (this.userData.user_type === 'Driver') {
          //   const obj1 = [{
          //     icon_path: 'assets/meal/i1.png',
          //     smnu_desc: 'Order Dispatch',
          //     link: '/t-order/1'
          //   }]
          //   for (var i = 0; i < obj1.length; i++) {
          //     this.myMenu.unshift(obj1[i]);
          //   }
          // } else {
          //   const obj = [{
          //     icon_path: 'assets/meal/i1.png',
          //     smnu_desc: 'Order Dispatch',
          //     link: '/t-order/4'
          //   }, {
          //     icon_path: 'assets/meal/i2.png',
          //     smnu_desc: 'Order Received',
          //     link: '/t-order/2'
          //   }, {
          //     icon_path: 'assets/meal/i2.png',
          //     smnu_desc: 'Packing',
          //     link: 'today-order/order-pack'
          //   }];
          //   for (var i = 0; i < obj.length; i++) {
          //     this.myMenu.unshift(obj[i]);
          //   }
          // }
          this.chunkedArray(this.myMenu)
          localStorage.setItem('home_menu', JSON.stringify(this.myMenu));
        }
      }, err => {
        this.common.dismissloading();
      });
    });
  }

  chunkedArray(array: any) {
    // Seedhi list - naye scroller ko yahi chahiye. Chunk wala purana hisaab abhi
    // rehne diya hai taaki kuch aur uspar tika ho to na toote
    this.menuItems = Array.isArray(array) ? [...array] : [];
    this.applySearch();
    const perChunk = 2
    const result = array.reduce((resultArray: any, item: any, index: any) => {
      const chunkIndex = Math.floor(index/perChunk)
      if(!resultArray[chunkIndex]) {
        resultArray[chunkIndex] = []
      }
      resultArray[chunkIndex].push(item)
      return resultArray
    }, [])
    this.menuTemp = [...result];
    this.menuNew = [];
    for (var i = 0 ; i < this.menuTemp.length; i++) {
      this.menuNew.push({menu: this.menuTemp[i]});
    }
  }

  onSearch(value: string) {
    this.searchText = value || '';
    this.applySearch();
  }

  clearSearch() {
    this.onSearch('');
  }

  applySearch() {
    const term = this.searchText.trim().toLowerCase();
    this.filteredItems = !term ? this.menuItems : this.menuItems.filter((item: any) =>
      String(item?.smnu_desc ?? '').toLowerCase().includes(term)
    );
    this.buildPages();
  }

  openPage(data: any) {
    if (data.link === 'barcode_history') {
      this.isQrScanning = true;
      this.router.navigateByUrl('/barcode');
      return
    }
    if (data.link == 'not') {
      this.common.presentToast('Not activated yet', 'warning' );
      return;
    }
    this.router.navigateByUrl(data.link);
  }
}
