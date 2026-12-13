import { Component, OnChanges, OnDestroy, OnInit, Input } from '@angular/core';
import { UntypedFormControl } from '@angular/forms';
import { Subscription } from 'rxjs';
import { followDisabledState } from '../../control-state';
import * as moment_ from 'moment';
const moment = (moment_ as any).default ?? moment_;

@Component({
    standalone: false,
  selector: 'ng-date-time-picker',
  templateUrl: './date-time-picker.component.html',
  styleUrls: ['./date-time-picker.component.css']
})
export class DateTimePickerComponent implements OnChanges, OnInit, OnDestroy {
  @Input() formGroup;
  @Input() config;
  public selectedMoment = new UntypedFormControl(null);
  private disabledSubscription: Subscription;
  constructor() { }

  ngOnInit() {
    this.selectedMoment.valueChanges.subscribe(res => {
      // mat-datepicker has no time component, so this is date-only now; the null guard matches
      // it emitting null when the field is cleared.
      if (res) {
        const momentValue = moment(res).format('YYYY-MM-DD');
        this.setValue(momentValue);
      }
    });
  }

  ngOnChanges() {
    this.disabledSubscription?.unsubscribe();
    this.disabledSubscription = followDisabledState(this.formGroup.get([this.config.name]), this.selectedMoment);
  }

  ngOnDestroy() {
    this.disabledSubscription?.unsubscribe();
  }

  setValue(value) {
    const ctrl = this.formGroup.get([this.config.name]);
    ctrl.setValue(value);
    ctrl.markAsDirty();
  }

}
