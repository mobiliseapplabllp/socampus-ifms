import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

import { IonicModule } from '@ionic/angular';

import { ParkingMgtPageRoutingModule } from './parking-mgt-routing.module';

import { ParkingMgtPage } from './parking-mgt.page';
import { ParkingStaffComponent } from './parking-staff/parking-staff.component';

@NgModule({
  imports: [
    CommonModule,
    FormsModule,
    IonicModule,
    ParkingMgtPageRoutingModule
  ],
  declarations: [ParkingMgtPage, ParkingStaffComponent]
})
export class ParkingMgtPageModule {}
