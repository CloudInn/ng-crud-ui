import { ComponentFixture, TestBed, waitForAsync } from '@angular/core/testing';
import { UntypedFormControl, UntypedFormGroup } from '@angular/forms';
import { Subject } from 'rxjs';

import { TimePickerComponent } from './time-picker.component';

describe('TimePickerComponent', () => {
  let component: TimePickerComponent;
  let fixture: ComponentFixture<TimePickerComponent>;

  beforeEach(waitForAsync(() => {
    TestBed.configureTestingModule({
      declarations: [ TimePickerComponent ]
    })
    .compileComponents();
  }));

  beforeEach(() => {
    fixture = TestBed.createComponent(TimePickerComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});

describe('TimePickerComponent disabled state', () => {
  const atp = { open: jasmine.createSpy('open') };
  let picker: TimePickerComponent;
  let outer: UntypedFormControl;

  beforeEach(() => {
    outer = new UntypedFormControl(null);
    atp.open.calls.reset();
    picker = new TimePickerComponent(atp as any);
    picker.formGroup = new UntypedFormGroup({ at: outer });
    picker.config = { name: 'at', label: 'At' };
    picker.ngOnChanges();
  });

  it('disables its input while the form control is disabled', () => {
    outer.disable();

    expect(picker.selectedTime.disabled).toBeTrue();

    outer.enable();

    expect(picker.selectedTime.enabled).toBeTrue();
  });

  it('marks the form changed once a time is picked', () => {
    const closed = new Subject<string>();
    atp.open.and.returnValue({ afterClose: () => closed });

    picker.openTimePicker('14:00:00');
    closed.next('09:30');

    expect(outer.value).toBe('09:30:00');
    expect(outer.dirty).toBeTrue();
  });

  it('does not open the time picker while disabled', () => {
    outer.disable();

    picker.openTimePicker('14:00:00');

    expect(atp.open).not.toHaveBeenCalled();
  });
});
