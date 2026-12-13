import { Component, OnChanges, OnDestroy, OnInit, Input } from '@angular/core';
import { UntypedFormControl, UntypedFormGroup } from '@angular/forms';
import { Subscription } from 'rxjs';
import { followDisabledState } from '../../control-state';
import { AmazingTimePickerService } from '@cloudinn/amazing-time-picker';
import * as moment_ from 'moment';
const moment = (moment_ as any).default ?? moment_;

@Component({
    standalone: false,
  selector: 'ng-time-picker',
  templateUrl: './time-picker.component.html',
  styleUrls: ['./time-picker.component.css']
})
export class TimePickerComponent implements OnChanges, OnInit, OnDestroy {
  @Input() formGroup: UntypedFormGroup;
  @Input() config;
  public selectedTime = new UntypedFormControl('');
  private disabledSubscription: Subscription;
  constructor(private atp: AmazingTimePickerService) { }

  ngOnInit() {
    this.formGroup.get([this.config.name]).valueChanges.subscribe(val => {
      if (!val || val === '') {
        this.selectedTime.setValue(val);
      }
    });
  }

  ngOnChanges() {
    this.disabledSubscription?.unsubscribe();
    this.disabledSubscription = followDisabledState(this.formGroup.get([this.config.name]), this.selectedTime);
  }

  ngOnDestroy() {
    this.disabledSubscription?.unsubscribe();
  }

  openTimePicker(time) {
    if (this.selectedTime.disabled) {
      return;
    }
    this.setTimes(time);
  }

  setTimes(initial_time) {
    const amazingTimePicker = this.atp.open({
      time: initial_time,
      changeToMinutes: true
    });
    const ctrl = this.formGroup.get([this.config.name]);
    ctrl.setValue(initial_time);
    amazingTimePicker.afterClose().subscribe(time => {
      time += ':00';
      ctrl.setValue(time);
      ctrl.markAsDirty();
      this.selectedTime.setValue(time);
    });
  }

}
