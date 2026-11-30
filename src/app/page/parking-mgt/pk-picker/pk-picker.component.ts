import { Component } from '@angular/core';

// Parking ka common select picker (search ke saath).
// Use: @ViewChild(PkPickerComponent) picker;
//      this.picker.open('Select Site', 'business-outline', list, current, (id) => { ... });
// list: [{ id, name }]
@Component({
  selector: 'app-pk-picker',
  templateUrl: './pk-picker.component.html',
  styleUrls: ['../parking-mgt.page.scss'],
})
export class PkPickerComponent {
  isOpen = false;
  title = '';
  icon = 'list-outline';
  items: any[] = [];
  value: any = '';
  search = '';
  private done: (id: any) => void = () => {};

  open(title: string, icon: string, items: any[], value: any, done: (id: any) => void) {
    this.title = title;
    this.icon = icon;
    this.items = items || [];
    this.value = value;
    this.done = done;
    this.search = '';
    this.isOpen = true;
  }

  get list(): any[] {
    const q = (this.search || '').trim().toLowerCase();
    return q ? this.items.filter(x => String(x.name || '').toLowerCase().includes(q)) : this.items;
  }

  select(item: any) {
    this.isOpen = false;
    if (item.id == this.value) { return; }   // same value -> kuch reset nahi
    this.done(item.id);
  }
}
